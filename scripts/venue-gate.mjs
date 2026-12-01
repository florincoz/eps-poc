import { generateKeyPairSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createTlsServer } from 'node:https';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { VenueGateStore } from './venue-gate-store.mjs';

const directory = resolve(process.env.GATE_DATA_DIR || 'venue-gate-data');
const keyFile = resolve(directory, 'keys.json');
const command = process.argv[2] ?? 'serve';
const input = process.argv[3];

function initialize() {
  if (!existsSync(keyFile)) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    writeFileSync(keyFile, JSON.stringify({
      privateKey: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64url'),
      publicKey: publicKey.export({ format: 'der', type: 'spki' }).toString('base64url'),
      operatorToken: randomBytes(32).toString('base64url'),
    }), { mode: 0o600, flag: 'wx' });
  }
  console.log(JSON.parse(readFileSync(keyFile, 'utf8')).publicKey);
}

function serve(store, keys) {
  const require = createRequire(import.meta.url);
  const assets = new Map([
    ['/', ['text/html; charset=utf-8', new URL('./venue-scanner/index.html', import.meta.url)]],
    ['/scanner.js', ['text/javascript; charset=utf-8', new URL('./venue-scanner/scanner.js', import.meta.url)]],
    ['/jsqr.js', ['text/javascript; charset=utf-8', require.resolve('jsqr')]],
  ]);
  const host = process.env.GATE_HOST || '127.0.0.1';
  const port = Number(process.env.GATE_PORT || 3400);
  const cert = process.env.GATE_TLS_CERT;
  const key = process.env.GATE_TLS_KEY;
  if (Boolean(cert) !== Boolean(key)) throw new Error('Provide both TLS certificate and key');
  if (!cert && host !== '127.0.0.1' && host !== 'localhost' && host !== '::1') throw new Error('Configure TLS before exposing the scanner on the venue LAN');

  const handle = async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
    const send = (status, data) => {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(data));
    };
    const asset = assets.get(request.url);
    if (asset && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': asset[0] });
      return response.end(readFileSync(asset[1]));
    }
    const expected = Buffer.from(`Bearer ${keys.operatorToken}`);
    const received = Buffer.from(request.headers.authorization ?? '');
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return send(401, { message: 'Enter the gate operator token' });
    try {
      if (request.method === 'GET' && request.url === '/events') return send(200, store.events());
      if (request.method === 'POST' && request.url === '/scan') {
        const chunks = [];
        let length = 0;
        for await (const chunk of request) {
          length += chunk.length;
          if (length > 4096) return send(413, { message: 'Scan payload is too large' });
          chunks.push(chunk);
        }
        const { eventId, code, lane } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const result = store.scan(eventId, code, lane);
        return send(result.status === 'admitted' ? 200 : 409, result);
      }
      send(404, { message: 'Route not found' });
    } catch {
      send(400, { message: 'Scan unavailable. Direct the guest to a staffed gate.' });
    }
  };
  const server = cert ? createTlsServer({ cert: readFileSync(cert), key: readFileSync(key) }, handle) : createServer(handle);
  server.listen(port, host, () => {
    const target = host.includes(':') ? `[${host}]` : host;
    console.log(`Venue scanner listening on ${cert ? 'https' : 'http'}://${target}:${server.address().port}`);
  });
}

async function sync(store, eventId) {
  const base = process.env.OFFICE_API_URL?.replace(/\/$/, '');
  const token = process.env.OFFICE_ACCESS_TOKEN;
  if (!base || !token) throw new Error('Set OFFICE_API_URL and OFFICE_ACCESS_TOKEN before syncing');
  let exported = store.exportScans(eventId);
  while (exported.count) {
    const response = await fetch(`${base}/gates/${encodeURIComponent(eventId)}/scans`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(exported.batch), signal: AbortSignal.timeout(10_000),
    });
    const report = await response.json();
    if (!response.ok) throw new Error(`Sync failed (${response.status}). ${report.message ?? ''}`);
    if (!Number.isInteger(report.through) || report.through < exported.through) throw new Error('Invalid sync acknowledgment');
    store.acknowledge(eventId, exported.through);
    exported = store.exportScans(eventId);
  }
  console.log(`Scans synchronized through ${exported.through}.`);
}

if (command === 'init') {
  initialize();
} else {
  const keys = JSON.parse(readFileSync(keyFile, 'utf8'));
  const issuerKey = process.env.TICKET_SIGNING_PUBLIC_KEY;
  if (!issuerKey) throw new Error('Set the trusted TICKET_SIGNING_PUBLIC_KEY before opening the venue database');
  const store = new VenueGateStore(resolve(directory, 'venue.sqlite'), keys, issuerKey);
  if (command === 'serve') {
    serve(store, keys);
  } else {
    try {
      if (command === 'import' && input) console.log(JSON.stringify(store.importPackage(JSON.parse(readFileSync(input, 'utf8')))));
      else if (command === 'export' && input) console.log(JSON.stringify(store.exportScans(input, Number(process.argv[4] ?? 0)).batch));
      else if (command === 'sync' && input) await sync(store, input);
      else throw new Error('Use init, serve, import <file>, export <event-id> [after], or sync <event-id>');
    } finally { store.close(); }
  }
}
