# Ticket holds and cooldowns

A hold reserves stock while a guest checks out. The first successful hold starts a **10-minute window for that account and event**. The default limit is **four tickets per account per event**, shared across carts and tiers. A guest with multiple tabs can hold at most four tickets in total at the default limit.

## What guests see

- After placing a hold, guests see their tickets, total, and time remaining. **Pay** starts a simulated payment from that hold, and a successful result confirms the tickets. Confirming **Release tickets** returns that cart's stock to sale.
- Guests can release a cart and make another during the same window. The replacement cart uses the original deadline. Creating a cart or refreshing the page leaves that deadline in place.
- When the window ends, the account enters a **two-minute cooldown**. The guest sees a countdown to the next hold, even after refreshing the page. Other accounts can claim the stock as soon as it is released by cancellation or expiry.

For example, the first hold at 12:00 expires at 12:10. If the guest releases it at 12:03 and makes another at 12:04, the replacement still expires at 12:10. The next hold can start at 12:12 if stock is available.

## Backend enforcement

The customer API authenticates the account before passing its ID to Redis. An atomic Lua script checks the shared checkout window, per-account limit, sale window, and available stock. It decrements stock and writes the hold only when those checks pass. Redis stores the checkout window separately from the cart, so releasing a cart preserves the original deadline and cooldown. The expiry worker returns stock for expired holds.

`GET /events/:eventId/ticket-hold-window` returns `holdUntil`, `retryAt`, and `serverTime` as Unix timestamps in milliseconds. The first two fields are `null` when the account has no active window or cooldown. The guest app uses those timestamps for the countdown. The reserve endpoint rejects requests during cooldown with `409`, including requests sent directly to the API. Redis uses an absolute expiry for the account's window key. [Redis SET](https://redis.io/docs/latest/commands/set/) · [Redis PEXPIRETIME](https://redis.io/docs/latest/commands/PEXPIRETIME/)

At the default limit, holding all 500 tickets would require at least 125 accounts. The cooldown gives other guests a chance to reserve stock before the same accounts can try again. Coordinated abuse across multiple accounts remains possible.
