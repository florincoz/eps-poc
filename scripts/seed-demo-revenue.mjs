// Records synthetic ticket sales and refunds for the demo events through the office billing API, so the
// revenue analytics have figures. A backdated organizer fee is inserted directly because fee rules only
// apply to payments after their effective time. Use it only on a local demo database.
//
// Usage: ANALYTICS_DEMO=1 node --env-file=.env scripts/seed-demo-revenue.mjs
import pg from 'pg';

if (process.env.ANALYTICS_DEMO !== '1') {
  console.error('Set ANALYTICS_DEMO=1 to add synthetic ticket revenue to this database.');
  process.exit(1);
}

const officeApi = process.env.SEED_OFFICE_API ?? 'http://localhost:3002';
const source = 'demo-seed';
const dayMs = 86_400_000;

// Event name, ticket price in minor units (RON), orders, maximum tickets per order.
const ticketSales = [
  ['Jazz in the Attic', 9_000, 12, 2],
  ['Little Ears Family Concert', 4_500, 60, 4],
  ['Rooftop Sunset Sessions', 12_000, 50, 3],
  ['Watercolor Basics, Live Online', 6_000, 9, 1],
  ['Cluj Indie Night', 11_000, 70, 3],
  ['Slow Food Market & Wine Tasting', 7_000, 35, 2],
  ['Sunrise Yoga by the Bega', 4_000, 7, 1],
  ['Shadows: Contemporary Dance Premiere', 9_500, 30, 2],
  ['Apuseni Hiking Weekend', 45_000, 6, 1],
  ['Indie Film Night & Director Q&A', 3_500, 18, 2],
  ['Chef’s Table: Seven Courses', 65_000, 7, 2],
  ['Warehouse Techno Night', 15_000, 90, 3],
  ["Valentine's Candlelight Quartet", 18_000, 4, 2],
  ['Stargazing in the Carpathians', 22_000, 2, 1],
  ['Nibiru Festival 2027', 54_900, 120, 2],
  ['Beach, Please! Festival 2027', 69_900, 150, 2],
];
const euroShare = { 'Beach, Please! Festival 2027': [0.18, 13_900], 'Nibiru Festival 2027': [0.08, 10_900] };
const organizerFees = [
  ['organizer@nibiru.test', 'RON', 350],
  ['nibiru-organizer@nibiru.test', 'RON', 250],
  ['beach-organizer@nibiru.test', 'RON', 250],
];

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

async function call(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(officeApi + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}

async function insertBackdatedFees() {
  const client = new pg.Client({
    host: process.env.SQL_DATABASE_HOST ?? '127.0.0.1',
    port: Number(process.env.SQL_DATABASE_PORT ?? 5432),
    database: process.env.SQL_DATABASE_DATABASE ?? 'eps',
    user: process.env.SQL_DATABASE_USERNAME ?? 'eps',
    password: process.env.SQL_DATABASE_PASSWORD ?? 'eps_dev',
  });
  await client.connect();
  try {
    for (const [email, currency, perTicketMinor] of organizerFees) {
      await client.query(
        `INSERT INTO event_ticket_fee_rules (merchant_id, currency, per_ticket_minor, effective_at)
         SELECT merchant.id, $2, $3, now() - interval '90 days' FROM merchants AS merchant
         WHERE merchant.email = $1
           AND NOT EXISTS (SELECT 1 FROM event_ticket_fee_rules AS rule
             WHERE rule.merchant_id = merchant.id AND rule.event_id IS NULL)`,
        [email, currency, perTicketMinor],
      );
    }
  } finally {
    await client.end();
  }
}

async function runInBatches(tasks, size) {
  const results = [];
  for (let index = 0; index < tasks.length; index += size) {
    results.push(...(await Promise.all(tasks.slice(index, index + size).map((task) => task()))));
  }
  return results;
}

await insertBackdatedFees();

const login = await call('/auth/login', {
  method: 'POST',
  body: { email: process.env.OFFICE_ADMIN_EMAIL, password: process.env.OFFICE_ADMIN_PASSWORD },
});
if (login.status !== 200) {
  throw new Error('Set OFFICE_ADMIN_EMAIL and OFFICE_ADMIN_PASSWORD for an office administrator.');
}
const token = login.data.accessToken;
const events = await call('/events?status=published&limit=100', { token });
const eventIds = new Map(events.data.map((event) => [event.name, event.id]));

const now = Date.now();
const orders = [];
for (const [eventName, priceMinor, orderCount, maxTickets] of ticketSales) {
  const eventId = eventIds.get(eventName);
  if (!eventId) {
    console.warn(`Skipping ${eventName}: not published`);
    continue;
  }
  const random = seededRandom([...eventName].reduce((sum, character) => sum + character.charCodeAt(0), 0));
  for (let order = 1; order <= orderCount; order += 1) {
    const [euroPortion, euroPrice] = euroShare[eventName] ?? [0, 0];
    const inEuro = random() < euroPortion;
    const ticketCount = 1 + Math.floor(random() * maxTickets);
    const paidAt = new Date(now - 50 * dayMs * random() ** 1.6 - 10 * 60_000);
    const refund = random() < 0.07;
    orders.push({
      eventId,
      externalPaymentId: `${eventId.slice(0, 8)}-${order}`,
      currency: inEuro ? 'EUR' : 'RON',
      ticketCount,
      amountMinor: (inEuro ? euroPrice : priceMinor) * ticketCount,
      paidAt,
      refund,
    });
  }
}

let recorded = 0;
let refunds = 0;
let existing = 0;
await runInBatches(
  orders.map((order) => async () => {
    const payment = await call('/billing/ticket-payments', {
      method: 'POST',
      token,
      body: {
        eventId: order.eventId,
        source,
        externalPaymentId: order.externalPaymentId,
        currency: order.currency,
        ticketCount: order.ticketCount,
        amountMinor: order.amountMinor,
        paidAt: order.paidAt.toISOString(),
      },
    });
    if (payment.status === 409) {
      existing += 1;
      return;
    }
    if (payment.status >= 300) {
      throw new Error(`Payment failed: ${payment.status} ${JSON.stringify(payment.data)}`);
    }
    recorded += 1;
    if (!order.refund) {
      return;
    }
    const refundedAt = new Date(Math.min(order.paidAt.getTime() + 3 * dayMs, now - 60_000));
    const refund = await call(`/billing/ticket-payments/${payment.data.id}/refunds`, {
      method: 'POST',
      token,
      body: {
        externalRefundId: `${order.externalPaymentId}-refund`,
        refundedTickets: 1,
        amountMinor: Math.round(order.amountMinor / order.ticketCount),
        refundedAt: refundedAt.toISOString(),
      },
    });
    if (refund.status < 300) {
      refunds += 1;
    }
  }),
  8,
);

console.log(`Recorded ${recorded} demo ticket payments and ${refunds} refunds (${existing} already existed).`);
