export const seedInventoryScript = `
local stock, deadlines = KEYS[1], KEYS[2]
if redis.call('EXISTS', stock, deadlines) ~= 0 then return {'UNAVAILABLE'} end
local tiers = cjson.decode(ARGV[1])
for _, tier in ipairs(tiers) do
  redis.call('HSET', stock, 'tier:' .. tier.id, cjson.encode(tier), 'available:' .. tier.id, tier.capacity,
    'held:' .. tier.id, 0, 'committed:' .. tier.id, 0)
end
redis.call('ZADD', deadlines, '+inf', 'ready')
redis.call('HSET', stock, 'ready', '1')
return {'OK'}
`;

const inventoryFunctions = `
local stock, deadlines = KEYS[1], KEYS[2]
local function isReady()
  return redis.call('HGET', stock, 'ready') == '1' and redis.call('ZSCORE', deadlines, 'ready') == 'inf'
end

local function pause()
  redis.call('HSET', stock, 'ready', '0')
  return {'UNAVAILABLE'}
end

local function currentTime()
  local time = redis.call('TIME')
  return time[1] * 1000 + math.floor(time[2] / 1000)
end

local function count(value)
  local number = tonumber(value)
  if not number or number < 0 or number ~= math.floor(number) or tostring(number) ~= value then return nil end
  return number
end

local function tierCounts(id)
  local fields = redis.call('HMGET', stock, 'tier:' .. id, 'available:' .. id, 'held:' .. id, 'committed:' .. id)
  if not fields[1] then
    if fields[2] or fields[3] or fields[4] then return nil, 'UNAVAILABLE' end
    return nil, 'UNKNOWN_TIER'
  end
  local decoded, tier = pcall(cjson.decode, fields[1])
  local available, held, committed = count(fields[2]), count(fields[3]), count(fields[4])
  if not decoded or type(tier) ~= 'table' or type(tier.saleStartsAt) ~= 'number' or type(tier.saleEndsAt) ~= 'number'
    or type(tier.priceMinor) ~= 'number' or not available or not held or not committed
    or available + held + committed ~= tier.capacity then
    return nil, 'UNAVAILABLE'
  end
  return {tier = tier, available = available, held = held, committed = committed}
end

if not isReady() then return {'UNAVAILABLE'} end
`;

export const availableInventoryScript = inventoryFunctions + `
local result = {'OK'}
for _, id in ipairs(ARGV) do
  local counts = tierCounts(id)
  if not counts then return pause() end
  table.insert(result, tostring(counts.available))
end
return result
`;

const holdFunctions = `
local holdKey = KEYS[3]
local member, customerId, holdId = ARGV[1], ARGV[2], ARGV[3]
local accountField = 'account:' .. customerId
local now = currentTime()

local function response(hold)
  return {'OK', cjson.encode(hold), tostring(now)}
end

local function release(hold, status, counter)
  local reserved = counter or 'held'
  local allocated = count(redis.call('HGET', stock, accountField))
  if not allocated or allocated < hold.quantity then return pause() end
  for _, item in ipairs(hold.items) do
    local counts = tierCounts(item.tierId)
    if not counts or counts[reserved] < item.quantity then return pause() end
  end
  for _, item in ipairs(hold.items) do
    redis.call('HINCRBY', stock, reserved .. ':' .. item.tierId, -item.quantity)
    redis.call('HINCRBY', stock, 'available:' .. item.tierId, item.quantity)
  end
  if allocated == hold.quantity then
    redis.call('HDEL', stock, accountField)
  else
    redis.call('HINCRBY', stock, accountField, -hold.quantity)
  end
  hold.status = status
  redis.call('ZREM', deadlines, member)
  redis.call('SET', holdKey, cjson.encode(hold), 'EX', 86400)
  return response(hold)
end

local encodedHold = redis.call('GET', holdKey)
local hold = encodedHold and cjson.decode(encodedHold) or nil
local indexedDeadline = redis.call('ZSCORE', deadlines, member)
local hasDeadline = hold ~= nil and (hold.status == 'active' or hold.status == 'processing')
if (hasDeadline and tonumber(indexedDeadline) ~= hold.expiresAt) or (not hasDeadline and indexedDeadline) then
  return pause()
end
`;

const holdWindowFunctions = `
local function readHoldWindow(key)
  local value = redis.call('GET', key)
  if not value then return {} end
  local holdUntil = count(value)
  local retryAt = redis.call('PEXPIRETIME', key)
  if not holdUntil or retryAt <= holdUntil then return nil end
  return {holdUntil = holdUntil, retryAt = retryAt}
end
`;

export const holdWindowScript = inventoryFunctions + holdWindowFunctions + `
local window = readHoldWindow(KEYS[3])
if not window then return pause() end
return {'OK', tostring(currentTime()), tostring(window.holdUntil or ''), tostring(window.retryAt or '')}
`;

export const reserveInventoryScript = inventoryFunctions + holdFunctions + holdWindowFunctions + `
local itemsJson, accountLimit = ARGV[4], tonumber(ARGV[5])
local holdMilliseconds, cooldownMilliseconds = tonumber(ARGV[6]), tonumber(ARGV[7])
if hold then
  if hold.request ~= itemsJson then return {'REQUEST_CONFLICT'} end
  if hasDeadline and hold.expiresAt <= now then return release(hold, 'expired') end
  return response(hold)
end

local windowKey = KEYS[5]
local window = readHoldWindow(windowKey)
if not window then return pause() end
local existingDeadline = window.holdUntil
if existingDeadline and existingDeadline <= now then
  local retryAfter = math.max(1, math.ceil((window.retryAt - now) / 1000))
  return {'HOLD_COOLDOWN', tostring(retryAfter)}
end

local rateKey = KEYS[4]
local attempts = redis.call('INCR', rateKey)
if attempts == 1 then redis.call('EXPIRE', rateKey, 60) end
if attempts > 12 then return {'RATE_LIMIT'} end

local items = cjson.decode(itemsJson)
local lines, quantity, totalMinor, currency = {}, 0, 0, nil
for _, item in ipairs(items) do
  local counts, error = tierCounts(item.tierId)
  if error == 'UNAVAILABLE' then return pause() end
  if error then return {error} end
  local tier = counts.tier
  if now < tier.saleStartsAt or now >= tier.saleEndsAt then return {'SALE_CLOSED'} end
  if item.quantity > counts.available then return {'SOLD_OUT'} end
  if currency and tier.currency ~= currency then return pause() end
  currency = tier.currency
  quantity = quantity + item.quantity
  totalMinor = totalMinor + item.quantity * tier.priceMinor
  table.insert(lines, {tierId = item.tierId, quantity = item.quantity, name = tier.name, priceMinor = tier.priceMinor})
end

local allocated = count(redis.call('HGET', stock, accountField) or '0')
if not allocated then return pause() end
if allocated + quantity > accountLimit then return {'ACCOUNT_LIMIT'} end

local expiresAt = existingDeadline or now + holdMilliseconds
if not existingDeadline then
  redis.call('SET', windowKey, tostring(expiresAt), 'PXAT', expiresAt + cooldownMilliseconds)
end
hold = {id = holdId, request = itemsJson, items = lines, quantity = quantity, currency = currency,
  totalMinor = totalMinor, status = 'active', expiresAt = expiresAt}
for _, item in ipairs(items) do
  redis.call('HINCRBY', stock, 'available:' .. item.tierId, -item.quantity)
  redis.call('HINCRBY', stock, 'held:' .. item.tierId, item.quantity)
end
redis.call('HINCRBY', stock, accountField, quantity)
redis.call('SET', holdKey, cjson.encode(hold))
redis.call('ZADD', deadlines, hold.expiresAt, member)
return response(hold)
`;

export const updateHoldScript = inventoryFunctions + holdFunctions + `
local action, value, intentId = ARGV[4], ARGV[5], ARGV[6]
if not hold then return {'NOT_FOUND'} end
if hasDeadline and hold.expiresAt <= now then
  return release(hold, 'expired')
end
if action == 'read' or action == 'sweep' then return response(hold) end
if hold.status == 'expired' then return response(hold) end

if action == 'cancel' then
  if hold.status == 'active' then return release(hold, 'canceled') end
  if hold.status == 'processing' or hold.status == 'committed' then return {'STATE_CONFLICT'} end
  return response(hold)
end

if action == 'begin' then
  if hold.status == 'processing' and (hold.paymentIntentId or '') == intentId then return response(hold) end
  if hold.status ~= 'active' then return {'STATE_CONFLICT'} end
  hold.status = 'processing'
  hold.paymentIntentId = intentId
  hold.originalExpiresAt = hold.expiresAt
  hold.expiresAt = hold.expiresAt + tonumber(value)
  redis.call('SET', holdKey, cjson.encode(hold))
  redis.call('ZADD', deadlines, hold.expiresAt, member)
  return response(hold)
end

if action == 'restore' then
  if hold.status == 'active' or hold.status == 'canceled' then return response(hold) end
  if hold.status ~= 'processing' or hold.paymentIntentId ~= intentId then return {'STATE_CONFLICT'} end
  hold.expiresAt = hold.originalExpiresAt
  if hold.expiresAt <= now then return release(hold, 'expired') end
  hold.status = 'active'
  hold.paymentIntentId = nil
  hold.originalExpiresAt = nil
  redis.call('SET', holdKey, cjson.encode(hold))
  redis.call('ZADD', deadlines, hold.expiresAt, member)
  return response(hold)
end

if action == 'refund' then
  if hold.status == 'canceled' then return response(hold) end
  if hold.paymentIntentId ~= intentId then return {'STATE_CONFLICT'} end
  if hold.status == 'processing' then return release(hold, 'canceled') end
  if hold.status == 'committed' and hold.paymentId == value then return release(hold, 'canceled', 'committed') end
  return {'STATE_CONFLICT'}
end

if hold.status == 'committed' and hold.paymentId == value then return response(hold) end
if hold.status ~= 'processing' or (hold.paymentIntentId or '') ~= intentId then return {'STATE_CONFLICT'} end
for _, item in ipairs(hold.items) do
  local counts = tierCounts(item.tierId)
  if not counts or counts.held < item.quantity then return pause() end
end
for _, item in ipairs(hold.items) do
  redis.call('HINCRBY', stock, 'held:' .. item.tierId, -item.quantity)
  redis.call('HINCRBY', stock, 'committed:' .. item.tierId, item.quantity)
end
hold.status = 'committed'
hold.paymentId = value
redis.call('SET', holdKey, cjson.encode(hold))
redis.call('ZREM', deadlines, member)
return response(hold)
`;

export const dueHoldsScript = inventoryFunctions + `
local result = {'OK'}
local now = currentTime()
local due = redis.call('ZRANGEBYSCORE', deadlines, '-inf', now, 'LIMIT', 0, tonumber(ARGV[1]))
for _, member in ipairs(due) do table.insert(result, member) end
return result
`;
