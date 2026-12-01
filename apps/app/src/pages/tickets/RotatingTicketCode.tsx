import { useEffect, useState } from 'react';
import { toDataURL } from 'qrcode';

const stepMs = 30_000;

async function rotatingCode(key: CryptoKey, step: number) {
  const counter = new ArrayBuffer(8);
  new DataView(counter).setBigUint64(0, BigInt(step));
  const hash = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter));
  const offset = hash[hash.length - 1] & 15;
  const number = new DataView(hash.buffer).getUint32(offset) & 0x7fffffff;
  return String(number % 100_000_000).padStart(8, '0');
}

export function RotatingTicketCode({ credential, ticketKey, expiresAt }: {
  credential: { payload: string; signature: string }; ticketKey: CryptoKey; expiresAt: string;
}) {
  const [now, setNow] = useState(Date.now);
  const [current, setCurrent] = useState<{ code: string; src: string; step: number } | null>(null);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  const step = Math.floor(now / stepMs);
  const expired = Date.parse(expiresAt) <= now;
  const visible = current?.step === step ? current : null;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const { payload, signature } = credential;
  useEffect(() => {
    if (expired) return;
    let active = true;
    setCopied(false);
    setError(false);
    rotatingCode(ticketKey, step).then(async (otp) => {
      const code = `${payload}.${signature}.${otp}`;
      const src = await toDataURL(code, { width: 280, margin: 3, errorCorrectionLevel: 'M' });
      if (active) setCurrent({ code, src, step });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [ticketKey, step, expired, payload, signature]);

  if (expired) return <p className="muted">This ticket has expired.</p>;
  return (
    <div className="wallet-qr">
      {visible ? <img src={visible.src} alt="Rotating admission QR code" width="280" height="280" />
        : <p>{error ? 'The ticket code is unavailable.' : 'Generating the ticket code…'}</p>}
      <p>Refreshes in <strong role="timer">{Math.ceil(((step + 1) * stepMs - now) / 1000)}s</strong>.</p>
      {visible && <button className="button button--ghost" type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(visible.code); setCopied(true); }
        catch { setCopied(false); }
      }}>{copied ? 'Copied' : 'Copy current code'}</button>}
    </div>
  );
}
