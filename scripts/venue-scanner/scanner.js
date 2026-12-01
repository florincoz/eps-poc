const get = (id) => document.getElementById(id);
const result = get('result');
const video = get('video');
const canvas = document.createElement('canvas');
const context = canvas.getContext('2d', { willReadFrequently: true });
let token = '';
let stream;
let submitting = false;
let previousCode = '';
let previousAt = 0;

async function request(path, body) {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(3_000),
  });
  return response.json();
}

get('connect').addEventListener('submit', async (event) => {
  event.preventDefault();
  token = get('token').value.trim();
  get('scanner').hidden = true;
  try {
    const rosters = await request('/events');
    if (!Array.isArray(rosters)) { result.textContent = rosters.message; return; }
    get('event').replaceChildren();
    for (const roster of rosters.filter(({ frozenAt }) => frozenAt !== null)) {
      get('event').add(new Option(roster.eventName, roster.eventId));
    }
    get('scanner').hidden = get('event').options.length === 0;
    result.textContent = get('scanner').hidden ? 'Import a finalized event roster first.' : 'Ready to scan.';
  } catch { result.textContent = 'Venue coordination is unavailable. Direct guests to a staffed gate.'; }
});

async function validate(code) {
  if (submitting || !get('lane').reportValidity() || !get('event').value) return;
  submitting = true;
  try {
    const scan = await request('/scan', { eventId: get('event').value, code, lane: get('lane').value });
    const labels = {
      admitted: 'Admit guest', 'already-admitted': 'This ticket has already been used', invalid: 'Invalid or expired ticket code',
      'roster-unavailable': 'The local roster is unavailable. Direct the guest to a staffed gate.',
    };
    result.textContent = labels[scan.status] ?? scan.message;
    if (scan.status === 'admitted') get('code').value = '';
  } catch { result.textContent = 'Venue coordination is unavailable. Direct the guest to a staffed gate.'; }
  finally { submitting = false; }
}

get('scan').addEventListener('submit', (event) => {
  event.preventDefault();
  void validate(get('code').value.trim());
});

function frame() {
  if (!stream) return;
  if (!submitting && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const qr = window.jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
    if (qr && (qr.data !== previousCode || Date.now() - previousAt > 2500)) {
      previousCode = qr.data;
      previousAt = Date.now();
      void validate(qr.data);
    }
  }
  window.requestAnimationFrame(frame);
}

get('camera').addEventListener('click', async () => {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = undefined;
    video.hidden = true;
    get('camera').textContent = 'Start camera';
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream;
    video.hidden = false;
    get('camera').textContent = 'Stop camera';
    window.requestAnimationFrame(frame);
  } catch { result.textContent = 'Camera unavailable. Paste a ticket code or open the scanner over HTTPS.'; }
});
