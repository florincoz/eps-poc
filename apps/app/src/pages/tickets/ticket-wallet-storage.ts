import { getWallet } from '../../api/ticket-wallet-api';
import type { OwnedTicketInterface } from '../../api/interfaces/owned-ticket.interface';

export type WalletTicket = Omit<OwnedTicketInterface, 'seed'> & { key: CryptoKey | null };
const storeName = 'wallets';
let cachedPage: Promise<boolean> | undefined;

export async function prepareTicket({ seed, ...ticket }: OwnedTicketInterface): Promise<WalletTicket> {
  const bytes = seed ? Uint8Array.from(atob(seed.replace(/-/g, '+').replace(/_/g, '/')), (character) => character.charCodeAt(0)) : null;
  const key = bytes ? await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']) : null;
  return { ...ticket, key };
}

async function openWallet() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('eventcore-tickets', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readOfflineWallet(userId: string): Promise<WalletTicket[] | undefined> {
  const database = await openWallet();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(storeName).objectStore(storeName).get(userId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
}

export async function writeOfflineWallet(userId: string, tickets: WalletTicket[]) {
  const database = await openWallet();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).put(tickets, userId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { database.close(); }
}

async function cacheWalletPage(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  await navigator.serviceWorker.register('/ticket-wallet-sw.js');
  const worker = await Promise.race([
    navigator.serviceWorker.ready.then((registration) => registration.active),
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 8000)),
  ]);
  if (!worker) return false;
  const assets = [...new Set(performance.getEntriesByType('resource').map(({ name }) => new URL(name))
    .filter((url) => url.origin === location.origin && (
      url.pathname.startsWith('/assets/') || (import.meta.env.DEV && /^\/(?:src\/|@(?:vite|fs|id)\/|@react-refresh$)/.test(url.pathname))
    )).map((url) => url.pathname + url.search))];
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => { channel.port1.close(); resolve(false); }, 8000);
    channel.port1.onmessage = ({ data }) => {
      window.clearTimeout(timer);
      channel.port1.close();
      resolve(data === 'ready');
    };
    worker.postMessage({ type: 'save-wallet', assets, development: import.meta.env.DEV }, [channel.port2]);
  });
}

export async function saveOfflineWallet(userId: string, tickets: WalletTicket[]): Promise<boolean> {
  await writeOfflineWallet(userId, tickets);
  if (!tickets.some((ticket) => ticket.credential && ticket.key)) return false;

  cachedPage ??= cacheWalletPage().catch(() => false).then((saved) => {
    if (!saved) cachedPage = undefined;
    return saved;
  });
  return cachedPage;
}

export async function saveLatestWallet(userId: string, accessToken: string): Promise<void> {
  const tickets = await getWallet(accessToken, AbortSignal.timeout(8000));
  await saveOfflineWallet(userId, await Promise.all(tickets.map(prepareTicket)));
}
