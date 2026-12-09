(() => {
const C = window.WEDDING;
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

let pin = '';
try { pin = sessionStorage.getItem('checkin_pin') || ''; } catch (e) { /* storage blocked */ }

async function call(body) {
  const res = await fetch(C.apiUrl, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, pin })
  });
  const data = await res.json();
  if (data.stats) counter(data.stats);
  return data;
}
const counter = s => $('#counter').textContent = `Masuk ${s.checked} dari ${s.attending} orang`;

function beep(ok) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220; g.gain.value = 0.15; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + (ok ? 0.12 : 0.35));
  } catch (e) { /* no sound */ }
  try { navigator.vibrate && navigator.vibrate(ok ? 60 : [120, 60, 120]); } catch (e) { /* no vibration */ }
}

// ---------- login ----------
const errors = {
  BAD_PIN: 'PIN salah.', LOCKED: 'Terlalu banyak percobaan. Tunggu 10 menit atau buka kunci dari menu Wedding di Google Sheet.',
  NO_PIN: 'PIN belum dibuat. Buka Google Sheet, menu Wedding > Set staff PIN.', INVALID: 'Data tidak valid.', SERVER: 'Terjadi kesalahan server. Coba lagi.'
};
async function login(value) {
  pin = value;
  const data = await call({ action: 'stats' });
  if (!data.ok) { pin = ''; try { sessionStorage.removeItem('checkin_pin'); } catch (e) { /* ignore */ } throw new Error(errors[data.error] || 'Gagal masuk.'); }
  try { sessionStorage.setItem('checkin_pin', pin); } catch (e) { /* ignore */ }
  $('#login').hidden = true; $('#app').hidden = false;
}
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  const msg = $('#loginMsg'); msg.textContent = 'Memeriksa…';
  try { await login($('#pin').value); msg.textContent = ''; } catch (err) { msg.textContent = err.message || 'Tidak ada koneksi.'; }
};
$('#logout').onclick = () => { stopCamera(); try { sessionStorage.removeItem('checkin_pin'); } catch (e) { /* ignore */ } location.reload(); };
if (pin) login(pin).catch(() => {});

// ---------- result card ----------
const result = $('#result');
function show(kind, big, guest, extra) {
  result.replaceChildren();
  const card = el('div', 'card ' + kind);
  card.append(el('div', 'big', big));
  if (guest) {
    card.append(el('div', 'name', guest.name));
    card.append(el('div', 'sub', `${guest.pax} orang${guest.walkin ? ' · tamu dadakan' : ''}`));
  }
  if (extra) card.append(...[].concat(extra));
  result.append(card); result.hidden = false;
  result.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function showError(data) {
  beep(false);
  if (data.error === 'BAD_PIN' || data.error === 'LOCKED' || data.error === 'NO_PIN') { show('bad', errors[data.error]); return; }
  show('bad', 'TIKET TIDAK VALID', null, el('div', 'sub', 'Kode tidak dikenal atau tamu tidak hadir. Coba cari nama tamu.'));
}
function showAlready(g) {
  beep(false);
  show('warn', 'SUDAH CHECK-IN', g, el('div', 'sub', `Masuk ${g.checked} dari ${g.pax} orang${g.time ? ' sejak ' + g.time : ''}`));
}
function showOk(data) {
  beep(true);
  const g = data.guest;
  show('ok', 'SILAKAN MASUK', g, el('div', 'sub', `${data.added} orang dicatat masuk${g.remaining ? ` · sisa ${g.remaining} belum datang` : ''}`));
}

// Card with a counter, used when the staff wants to choose how many people came in.
function showStepper(g) {
  let n = g.remaining;
  const num = el('b', '', String(n));
  const minus = el('button', '', '−'), plus = el('button', '', '+');
  minus.type = plus.type = 'button';
  minus.onclick = () => { n = Math.max(1, n - 1); num.textContent = n; };
  plus.onclick = () => { n = Math.min(g.remaining, n + 1); num.textContent = n; };
  const row = el('div', 'step'); row.append(minus, num, plus);
  const go = el('button', 'go', 'Catat masuk'); go.type = 'button';
  go.onclick = async () => {
    go.disabled = true;
    try {
      const data = await call({ action: 'checkin', code: g.code, count: n, requestId: uid() });
      data.ok ? (data.status === 'OK' ? showOk(data) : showAlready(data.guest)) : showError(data);
    } catch (e) { show('bad', 'Tidak ada koneksi. Coba lagi.'); }
  };
  show('ok', 'Tiket valid', g, [el('div', 'sub', `Sudah masuk ${g.checked} dari ${g.pax} orang`), row, go]);
}

// ---------- scanning ----------
let busy = false, lastCam = '', lastSeen = 0;
async function onScan(text) {
  if (busy) return;
  busy = true;
  try {
    if (!text.startsWith('WED:')) { showError({ error: 'INVALID' }); return; }
    const code = text.slice(4);
    if ($('#quick').checked) {
      const data = await call({ action: 'checkin', code, requestId: uid() });
      data.ok ? (data.status === 'OK' ? showOk(data) : showAlready(data.guest)) : showError(data);
    } else {
      const data = await call({ action: 'lookup', code });
      data.ok ? (data.status === 'OK' ? showStepper(data.guest) : showAlready(data.guest)) : showError(data);
    }
  } catch (e) {
    show('bad', 'Tidak ada koneksi. Coba scan lagi.'); lastCam = '';
  } finally { busy = false; }
}

let stream = null, timer = 0;
const video = $('#video'), canvas = $('#canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
function loop() {
  if (!stream) return;
  if (!busy && video.readyState >= 2 && video.videoWidth) {
    const w = 640, h = Math.round(video.videoHeight * w / video.videoWidth);
    canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const hit = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
    if (hit && hit.data) {
      // A ticket that stays in front of the camera is counted once; it counts again after it has left the view.
      const now = Date.now(), same = hit.data === lastCam && now - lastSeen < 2500;
      lastCam = hit.data; lastSeen = now;
      if (!same) onScan(hit.data);
    }
  }
  timer = setTimeout(loop, 120);
}
async function startCamera() {
  $('#camMsg').textContent = '';
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    video.srcObject = stream; await video.play();
    $('#camBtn').hidden = true; loop();
  } catch (e) {
    stream = null;
    $('#camMsg').textContent = 'Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau pakai pencarian nama di bawah.';
  }
}
function stopCamera() { clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; }
$('#camBtn').onclick = startCamera;

// ---------- search by name ----------
let searchTimer = 0, searchSeq = 0;
$('#q').oninput = e => {
  clearTimeout(searchTimer);
  const q = e.target.value.trim(), seq = ++searchSeq;
  if (q.length < 2) { $('#found').replaceChildren(); return; }
  searchTimer = setTimeout(async () => {
    try {
      const data = await call({ action: 'search', q });
      if (seq !== searchSeq || !data.ok) return;
      $('#found').replaceChildren(...(data.guests.length ? data.guests.map(g => {
        const b = el('button', 'row'); b.type = 'button';
        b.append(el('span', '', g.name), el('small', '', `${g.checked}/${g.pax} masuk`));
        b.onclick = () => g.remaining > 0 ? showStepper(g) : showAlready(g);
        return b;
      }) : [el('p', 'msg', 'Nama tidak ditemukan. Gunakan form tamu dadakan di bawah.')]));
    } catch (err) { $('#found').replaceChildren(el('p', 'msg', 'Tidak ada koneksi.')); }
  }, 300);
};

// ---------- walk-in ----------
let walkId = uid();
$('#walkForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button'); btn.disabled = true;
  try {
    const data = await call({ action: 'walkin', name: f.name.value, count: f.count.value, requestId: walkId });
    if (data.ok) { showOk(data); f.reset(); f.count.value = 1; walkId = uid(); } else showError(data);
  } catch (err) { show('bad', 'Tidak ada koneksi. Coba lagi.'); } finally { btn.disabled = false; }
};

window.Checkin = { onScan };
})();
