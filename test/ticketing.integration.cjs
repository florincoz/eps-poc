const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { NestFactory } = require('@nestjs/core');
const { createClient } = require('@redis/client');
const { Pool } = require('pg');

const { TicketInventoryService } = require('../dist/apps/api/libs/common/src/ticket-inventory/ticket-inventory.service.js');

async function eventually(check) {
  const deadline = Date.now() + 5_000;
  do {
    if (await check()) return;
    await delay(50);
  } while (Date.now() < deadline);
  assert.fail('Timed out waiting for ticket inventory');
}

async function startApi(name, context) {
  const root = `../dist/apps/${name}`;
  const { AppModule } = require(`${root}/apps/${name}/src/app.module.js`);
  const { configureHttpApi } = require(`${root}/libs/common/src/http/configure-http-api.utils.js`);
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  context.after(() => app.close());
  configureHttpApi(app, 'UNUSED_TEST_CORS', 5173);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  return async (path, status, { method = 'GET', token, body } = {}) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    assert.equal(response.status, status, `${name} ${method} ${path}: ${text}`);
    return text ? JSON.parse(text) : undefined;
  };
}

async function startInventory(context) {
  assert.ok(process.env.REDIS_URL, 'Set REDIS_URL to a disposable Redis instance');
  const inventory = new TicketInventoryService();
  inventory.onModuleInit();
  context.after(() => inventory.onModuleDestroy());
  await eventually(() => inventory.isReady);
  return inventory;
}

function makeTier(name, capacity = 1) {
  return {
    id: randomUUID(), name, capacity, priceMinor: 5_000, currency: 'RON',
    saleStartsAt: new Date(Date.now() - 60_000), saleEndsAt: new Date(Date.now() + 1_800_000),
  };
}

test('organizer configuration and authenticated customer holds', async (context) => {
  assert.equal(process.env.SQL_DATABASE_DATABASE, 'eps_ticketing_verify', 'Use a disposable migrated ticketing database');
  process.env.API_SESSION_SECRET = randomBytes(32).toString('base64');
  process.env.DASHBOARD_SESSION_SECRET = randomBytes(32).toString('base64');
  process.env.TICKETING_ACCOUNT_LIMIT = '4';
  const inventory = await startInventory(context);
  const database = new Pool({
    host: process.env.SQL_DATABASE_HOST ?? '127.0.0.1',
    port: Number(process.env.SQL_DATABASE_PORT ?? 5432),
    database: process.env.SQL_DATABASE_DATABASE,
    user: process.env.SQL_DATABASE_USERNAME ?? 'eps',
    password: process.env.SQL_DATABASE_PASSWORD ?? 'eps_dev',
  });
  context.after(() => database.end());
  const dashboard = await startApi('dashboard-api', context);
  const customer = await startApi('api', context);
  const password = 'ticketing-test-password';
  const registerOrganizer = () => dashboard('/auth/register', 201, {
    method: 'POST', body: { email: `${randomUUID()}@example.invalid`, displayName: 'Organizer', password },
  });
  const organizer = await registerOrganizer();
  const outsider = await registerOrganizer();
  const { rows: [{ id: eventId }] } = await database.query(`
    INSERT INTO events (merchant_id, name, starts_at, status)
    VALUES ($1, 'Ticket inventory test', NOW() + INTERVAL '1 day', 'pending') RETURNING id
  `, [organizer.profile.id]);
  const eventPath = `/events/${eventId}`;
  const manage = (suffix, status, method = 'GET', body, token = organizer.accessToken) =>
    dashboard(`${eventPath}/ticketing${suffix}`, status, { method, token, body });

  assert.deepEqual(await manage('', 200), { enabled: false, tiers: [] });
  await manage('', 404, 'GET', undefined, outsider.accessToken);
  await manage('/tiers', 400, 'PUT', { tiers: [null] });
  const { id: unusedId, ...tier } = makeTier('Early Bird', 500);
  await manage('/tiers', 400, 'PUT', { tiers: [{ ...tier, saleEndsAt: tier.saleStartsAt }] });
  await manage('/tiers', 400, 'PUT', { tiers: [tier, { ...tier, currency: 'EUR' }] });
  const draft = await manage('/tiers', 200, 'PUT', { tiers: [{ ...tier, capacity: 400 }] });
  assert.equal(draft.tiers[0].capacity, 400);
  const saved = await manage('/tiers', 200, 'PUT', { tiers: [tier] });
  assert.equal(saved.tiers[0].capacity, 500);
  await manage('/open', 409, 'POST');
  await database.query("UPDATE events SET status = 'published' WHERE id = $1", [eventId]);
  assert.equal((await customer(eventPath, 200)).paidTicketsEnabled, undefined);
  await customer(`${eventPath}/ticket-tiers`, 404);
  const activations = await Promise.all([manage('/open', 200, 'POST'), manage('/open', 200, 'POST')]);
  assert.deepEqual(activations[0], activations[1]);
  assert.equal(activations[0].enabled, true);
  await manage('/tiers', 409, 'PUT', { tiers: [] });
  const details = await customer(eventPath, 200);
  assert.equal(details.paidTicketsEnabled, true);
  assert.equal(details.ticketInventoryId, undefined);
  const getAvailability = async () => (await customer(`${eventPath}/ticket-tiers`, 200)).tiers[0].available;
  assert.equal(await getAvailability(), 500);

  const registerCustomer = () => customer('/auth/register', 201, {
    method: 'POST', body: { email: `${randomUUID()}@example.invalid`, displayName: 'Guest', password, eventId },
  });
  const guests = await Promise.all([registerCustomer(), registerCustomer()]);
  const holdId = randomUUID();
  const holdPath = `${eventPath}/ticket-holds/${holdId}`;
  const token = guests[0].accessToken;
  const windowPath = `${eventPath}/ticket-hold-window`;
  await customer(windowPath, 401);
  const emptyWindow = await customer(windowPath, 200, { token });
  assert.equal(emptyWindow.holdUntil, null);
  assert.equal(emptyWindow.retryAt, null);
  const tierId = saved.tiers[0].id;
  const items = [{ tierId, quantity: 3 }];
  await customer(holdPath, 401, { method: 'PUT', body: { items } });
  await customer(holdPath, 400, { method: 'PUT', token, body: { items: [null] } });
  await customer(holdPath, 400, { method: 'PUT', token, body: { items: [...items, ...items] } });
  const reserve = (status, lines = items, id = holdId) => customer(`${eventPath}/ticket-holds/${id}`, status, {
    method: 'PUT', token, body: { items: lines },
  });
  const holds = await Promise.all([reserve(200), reserve(200)]);
  assert.equal(holds[0].id, holdId);
  assert.ok(holds.some((hold) => hold.expiresAt - hold.serverTime === 600_000));
  assert.equal(holds[0].expiresAt, holds[1].expiresAt);
  assert.equal(holds[0].totalMinor, 15_000);
  const activeWindow = await customer(windowPath, 200, { token });
  assert.equal(activeWindow.holdUntil, holds[0].expiresAt);
  assert.equal(activeWindow.retryAt - activeWindow.holdUntil, 120_000);
  await reserve(409, [{ tierId, quantity: 1 }]);
  await reserve(409, [{ tierId, quantity: 2 }], randomUUID());
  assert.equal(await getAvailability(), 497);
  await customer(holdPath, 404, { token: guests[1].accessToken });
  await customer(holdPath, 404, { method: 'DELETE', token: guests[1].accessToken });
  assert.equal((await customer(holdPath, 200, { token })).status, 'active');
  const cancellations = await Promise.all(Array.from({ length: 3 }, () => customer(holdPath, 200, { method: 'DELETE', token })));
  assert.ok(cancellations.every((hold) => hold.status === 'canceled'));
  assert.equal(await getAvailability(), 500);
  const windowAfterCancellation = await customer(windowPath, 200, { token });
  assert.equal(windowAfterCancellation.holdUntil, activeWindow.holdUntil);
  assert.equal(windowAfterCancellation.retryAt, activeWindow.retryAt);

  const { rows: [{ inventory_id: inventoryId }] } = await database.query(
    'SELECT ticket_inventory_id AS inventory_id FROM events WHERE id = $1', [eventId],
  );
  const expiringId = randomUUID();
  await inventory.reserve(inventoryId, guests[1].profile.id, expiringId, items, 4, {
    holdMilliseconds: 30, cooldownMilliseconds: 120_000,
  });
  await eventually(async () => await getAvailability() === 500);
  const expired = await customer(`${eventPath}/ticket-holds/${expiringId}`, 200, { token: guests[1].accessToken });
  assert.equal(expired.status, 'expired');
  context.diagnostic(`Stock was restored within ${expired.serverTime - expired.expiresAt} ms of expiry`);
  const expiredWindow = await customer(windowPath, 200, { token: guests[1].accessToken });
  assert.ok(expiredWindow.holdUntil <= expiredWindow.serverTime && expiredWindow.serverTime < expiredWindow.retryAt);
  const cooldown = await customer(`${eventPath}/ticket-holds/${randomUUID()}`, 409, {
    method: 'PUT', token: guests[1].accessToken, body: { items },
  });
  assert.match(cooldown.message, /ticket hold window ended\. Try again in \d+ seconds/);
  for (let attempt = 0; attempt < 10; attempt += 1) await reserve(409, [{ tierId, quantity: 5 }], randomUUID());
  await reserve(429, [{ tierId, quantity: 5 }], randomUUID());
  assert.equal(await getAvailability(), 500);
  await assert.rejects(database.query('UPDATE event_ticket_tiers SET issued_quantity = 501 WHERE id = $1', [tierId]), { code: '23514' });
});

test('Redis carts stay atomic through expiry, commit, and missing state', async (context) => {
  const inventory = await startInventory(context);
  const inventoryId = randomUUID();
  const early = makeTier('Early Bird', 2);
  const vip = makeTier('VIP');
  const closed = { ...makeTier('Closed'), saleEndsAt: new Date(Date.now() - 1_000) };
  const tiers = [early, vip, closed];
  const tierIds = tiers.map(({ id }) => id);
  await inventory.seed(inventoryId, tiers);
  const customerId = randomUUID();
  const vipHoldId = randomUUID();
  const vipItems = [{ tierId: vip.id, quantity: 1 }];
  const earlyItems = [{ tierId: early.id, quantity: 1 }];
  await inventory.reserve(inventoryId, customerId, vipHoldId, vipItems, 4);
  await assert.rejects(inventory.reserve(inventoryId, randomUUID(), randomUUID(), [...earlyItems, ...vipItems], 4), /not enough tickets/);
  await assert.rejects(inventory.reserve(inventoryId, randomUUID(), randomUUID(), [{ tierId: closed.id, quantity: 1 }], 4), /outside its sale window/);
  assert.deepEqual(await inventory.availability(inventoryId, tierIds), [2, 0, 1]);
  await inventory.cancel(inventoryId, customerId, vipHoldId);

  const paidId = randomUUID();
  const active = await inventory.reserve(inventoryId, customerId, paidId, [...earlyItems, ...vipItems], 4);
  const replay = await inventory.reserve(inventoryId, customerId, paidId, [...vipItems, ...earlyItems], 4);
  assert.equal(replay.expiresAt, active.expiresAt);
  const started = await inventory.beginPayment(inventoryId, customerId, paidId);
  assert.equal(started.status, 'processing');
  assert.equal(started.expiresAt - active.expiresAt, 120_000);
  assert.equal((await inventory.beginPayment(inventoryId, customerId, paidId)).expiresAt, started.expiresAt);
  await assert.rejects(inventory.cancel(inventoryId, customerId, paidId), /different state/);
  const paymentId = randomUUID();
  assert.equal((await inventory.commit(inventoryId, customerId, paidId, paymentId)).status, 'committed');
  assert.equal((await inventory.commit(inventoryId, customerId, paidId, paymentId)).status, 'committed');
  await assert.rejects(inventory.commit(inventoryId, customerId, paidId, randomUUID()), /different state/);
  await assert.rejects(inventory.reserve(inventoryId, customerId, randomUUID(), earlyItems, 2), /exceeds your ticket limit/);
  assert.deepEqual(await inventory.availability(inventoryId, tierIds), [1, 0, 1]);

  const lateCustomer = randomUUID();
  const shortId = randomUUID();
  await inventory.reserve(inventoryId, lateCustomer, shortId, earlyItems, 4, {
    holdMilliseconds: 250, cooldownMilliseconds: 120_000,
  });
  await inventory.beginPayment(inventoryId, lateCustomer, shortId, 20);
  await delay(275);
  const [, late] = await Promise.all([inventory.expireDue(inventoryId), inventory.commit(inventoryId, lateCustomer, shortId, randomUUID())]);
  assert.equal(late.status, 'expired');
  assert.deepEqual(await inventory.availability(inventoryId, tierIds), [1, 0, 1]);

  const redis = await createClient({ url: process.env.REDIS_URL }).connect();
  context.after(() => redis.destroy());
  await redis.del(`eps:tickets:{${inventoryId}}:deadlines`);
  await assert.rejects(inventory.reserve(inventoryId, customerId, randomUUID(), earlyItems, 4), /temporarily unavailable/);
  await assert.rejects(inventory.seed(inventoryId, tiers), /temporarily unavailable/);
});

test('new carts keep the same deadline and the cooldown gives another account a turn', async (context) => {
  const inventory = await startInventory(context);
  const inventoryId = randomUUID();
  const tier = makeTier('Early Bird', 4);
  await inventory.seed(inventoryId, [tier]);
  const timing = { holdMilliseconds: 1_000, cooldownMilliseconds: 1_000 };
  const repeatingCustomer = randomUUID();
  const otherCustomer = randomUUID();
  const halfTier = [{ tierId: tier.id, quantity: 2 }];
  const fullTier = [{ tierId: tier.id, quantity: 4 }];
  const reserve = (customerId, items) => inventory.reserve(inventoryId, customerId, randomUUID(), items, 4, timing);

  const first = await reserve(repeatingCustomer, halfTier);
  await delay(50);
  const parallelCart = await reserve(repeatingCustomer, halfTier);
  assert.equal(parallelCart.expiresAt, first.expiresAt);
  await inventory.cancel(inventoryId, repeatingCustomer, first.id);
  await inventory.cancel(inventoryId, repeatingCustomer, parallelCart.id);
  const replacement = await reserve(repeatingCustomer, fullTier);
  assert.equal(replacement.expiresAt, first.expiresAt);

  await delay(replacement.expiresAt - replacement.serverTime + 20);
  await assert.rejects(reserve(repeatingCustomer, fullTier), /ticket hold window ended/);
  const expired = await inventory.expireDue(inventoryId);
  assert.equal(expired[0].id, replacement.id);
  assert.deepEqual(await inventory.availability(inventoryId, [tier.id]), [4]);
  await assert.rejects(reserve(repeatingCustomer, fullTier), /ticket hold window ended/);
  const otherHold = await reserve(otherCustomer, fullTier);
  assert.equal(otherHold.status, 'active');
  await inventory.cancel(inventoryId, otherCustomer, otherHold.id);

  await delay(timing.cooldownMilliseconds);
  const nextWindow = await reserve(repeatingCustomer, fullTier);
  assert.equal(nextWindow.expiresAt - nextWindow.serverTime, timing.holdMilliseconds);
});

test('100,000 contenders for a 500-ticket tier', async (context) => {
  const inventory = await startInventory(context);
  const id = randomUUID();
  const tier = makeTier('Early Bird', 500);
  await inventory.seed(id, [tier]);
  const items = [{ tierId: tier.id, quantity: 1 }];
  const timings = [];
  const winners = [];
  const started = performance.now();
  for (let offset = 0; offset < 100_000; offset += 500) {
    await Promise.all(Array.from({ length: 500 }, async () => {
      const requestStart = performance.now();
      const customerId = randomUUID();
      const holdId = randomUUID();
      try {
        await inventory.reserve(id, customerId, holdId, items, 4);
        winners.push({ customerId, holdId });
      } catch (error) {
        assert.match(error.message, /not enough tickets/);
      } finally {
        timings.push(performance.now() - requestStart);
      }
    }));
  }
  const runtime = performance.now() - started;
  timings.sort((first, second) => first - second);
  const p95 = timings[Math.floor(timings.length * 0.95)].toFixed(1);
  context.diagnostic(`${Math.round(100_000_000 / runtime)} attempts/s, ${p95} ms p95, 500 requests in flight per batch`);
  assert.equal(winners.length, 500);
  assert.deepEqual(await inventory.availability(id, [tier.id]), [0]);
  await Promise.all(winners.slice(0, 10).map(({ customerId, holdId }) => inventory.cancel(id, customerId, holdId)));
  assert.deepEqual(await inventory.availability(id, [tier.id]), [10]);
});
