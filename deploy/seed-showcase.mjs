import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';
import { hashPassword } from '../dist/libs/common/authentication/password.utils.js';
import { TicketInventoryService } from '../dist/libs/common/ticket-inventory/ticket-inventory.service.js';

const merchantId = 'c82f46e4-7fab-4dae-aa77-aea4808c82ba';
const sql = new URL('./showcase.sql', import.meta.url);
const searchEventsSql = new URL('./showcase-search-events.sql', import.meta.url);

export const showcaseAccounts = [
  { role: 'User', email: 'guest@nibiru.test', name: 'Showcase Guest' },
  { role: 'Dashboard', email: 'organizer@nibiru.test', name: 'Nibiru Showcase' },
  { role: 'Office', email: 'office@nibiru.test', name: 'Showcase Office' },
];

export async function showcaseExists(database) {
  const [{ seeded }] = await database.query('SELECT EXISTS (SELECT 1 FROM merchants WHERE id = $1) AS seeded', [merchantId]);
  return seeded;
}

async function seedAccounts(manager, passwords) {
  const [user, dashboard, office] = showcaseAccounts;
  const [userHash, dashboardHash, officeHash] = await Promise.all(
    showcaseAccounts.map(({ role }) => hashPassword(passwords[role])),
  );
  const [{ id: customerId }] = await manager.query(
    'INSERT INTO customers (email, display_name, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [user.email, user.name, userHash],
  );
  await manager.query('INSERT INTO merchants (id, email, display_name, password_hash) VALUES ($1, $2, $3, $4)', [
    merchantId, dashboard.email, dashboard.name, dashboardHash,
  ]);
  const [{ id: officeId }] = await manager.query(`
    WITH admin AS (
      INSERT INTO users (email, display_name, password_hash) VALUES ($1, $2, $3) RETURNING id
    ), granted AS (
      INSERT INTO user_roles (user_id, role_id)
      SELECT admin.id, role.id FROM admin CROSS JOIN roles AS role WHERE role.code = 'office-admin'
      RETURNING user_id
    )
    SELECT user_id AS id FROM granted
  `, [office.email, office.name, officeHash]);
  await manager.query('CREATE TEMP TABLE showcase_accounts (customer_id uuid, merchant_id uuid, office_id uuid) ON COMMIT DROP');
  await manager.query('INSERT INTO showcase_accounts VALUES ($1, $2, $3)', [customerId, merchantId, officeId]);
}

async function openShowcaseSales(manager) {
  const [{ id: eventId }] = await manager.query("SELECT id FROM showcase_events WHERE slug = 'festival'");
  const tiers = await manager.query(`
    SELECT id, name, capacity, price_minor AS "priceMinor", currency,
      sale_starts_at AS "saleStartsAt", sale_ends_at AS "saleEndsAt"
    FROM event_ticket_tiers WHERE event_id = $1 ORDER BY position
  `, [eventId]);
  const inventory = new TicketInventoryService();
  inventory.onModuleInit();
  try {
    for (let attempt = 0; attempt < 40 && !inventory.isReady; attempt++) await setTimeout(250);
    if (!inventory.isReady) throw new Error('Redis did not become ready for showcase ticket inventory.');
    const inventoryId = randomUUID();
    await inventory.seed(inventoryId, tiers);
    await manager.query('UPDATE events SET ticket_inventory_id = $1 WHERE id = $2', [inventoryId, eventId]);
  } finally {
    inventory.onModuleDestroy();
  }
}

export function seedShowcase(database, passwords) {
  return database.transaction(async (manager) => {
    const alreadySeeded = await showcaseExists(manager);
    if (!alreadySeeded) {
      const [{ hasData }] = await manager.query(`
        SELECT (EXISTS (SELECT 1 FROM events) OR EXISTS (SELECT 1 FROM customers)
          OR EXISTS (SELECT 1 FROM merchants) OR EXISTS (SELECT 1 FROM users)
          OR EXISTS (SELECT 1 FROM analytics_activity)) AS "hasData"
      `);
      if (hasData) return 'Skipped showcase seeding because the database already contains data.';

      await seedAccounts(manager, passwords);
      await manager.query(await readFile(sql, 'utf8'));
    }

    const [{ added }] = await manager.query(await readFile(searchEventsSql, 'utf8'), [merchantId]);
    if (alreadySeeded) {
      return added ? `Added ${added} events to the showcase catalog.` : 'Showcase data already exists.';
    }

    await openShowcaseSales(manager);
    return 'Showcase accounts, events, analytics, and ticket inventory are ready.';
  });
}
