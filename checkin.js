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
  if (data.stats) { counter(data.stats); renderDashboard(data.stats); }
  return data;
}
const counter = s => $('#counter').textContent = `Masuk ${s.checked} dari ${s.attending} orang`;

// ---------- dashboard ----------
function renderDashboard(s) {
  if (!s) return;
  const pct = s.attending > 0 ? Math.min(100, Math.round((s.checked / s.attending) * 100)) : 0;
  $('#dPct').textContent = `${pct}%`;
  $('#dProgText').textContent = `${s.checked} dari ${s.attending} orang hadir`;
  $('#dFill').style.width = `${pct}%`;
  $('#dChecked').textContent = s.checked ?? 0;
  $('#dNotArrived').textContent = s.notYetArrived ?? Math.max(0, (s.attending || 0) - (s.checked || 0));
  $('#dAttending').textContent = s.attending ?? 0;
  $('#dInvited').textContent = s.invited ?? 0;
  $('#dResponses').textContent = s.responses ?? 0;
  $('#dNotAttending').textContent = s.notAttending ?? 0;
  $('#dWalkins').textContent = s.walkins ?? 0;
  $('#dVvip').textContent = s.vvip ?? 0;
  $('#dReminders').textContent = s.reminders ?? 0;
}

// ---------- tabs ----------
let currentTab = 'scan';
function switchTab(tab) {
  currentTab = tab;
  ['scan', 'list', 'dash'].forEach(t => {
    const view = $('#tab-' + t);
    if (view) view.hidden = t !== tab;
  });
  document.querySelectorAll('#bnav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'list') renderList();
  if (tab === 'dash') call({ action: 'stats' }).catch(() => {});
}
$('#bnav').onclick = e => {
  const btn = e.target.closest('button[data-tab]');
  if (btn) switchTab(btn.dataset.tab);
};
$('#dashRefresh').onclick = async () => {
  const btn = $('#dashRefresh');
  btn.disabled = true; btn.textContent = 'Memuat…';
  try { await call({ action: 'stats' }); } catch (e) { /* ignore */ }
  finally { btn.disabled = false; btn.textContent = 'Perbarui'; }
};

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
  $('#login').hidden = true; $('#app').hidden = false; $('#bnav').hidden = false;
  reload();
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
    const label = LABEL[guest.category] || '';
    card.append(el('div', 'sub', `${guest.pax} orang${label && guest.category !== 'Digital' ? ' · ' + label : ''}`));
  }
  if (extra) card.append(...[].concat(extra));
  result.append(card); result.hidden = false;
  result.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function showError(data) {
  beep(false);
  if (data.error === 'BAD_PIN' || data.error === 'LOCKED' || data.error === 'NO_PIN') { show('bad', errors[data.error]); return; }
  show('bad', 'TIKET TIDAK VALID', null, el('div', 'sub', 'Kode tidak dikenal atau tamu tidak hadir. Coba cari nama tamu di daftar.'));
}
function showAlready(g, scanned) {
  beep(false);
  show('warn', scanned ? 'QR DITOLAK' : 'SUDAH MASUK SEMUA', g,
    el('div', 'sub', `Semua ${g.pax} orang sudah tercatat masuk${g.time ? ' sejak ' + g.time : ''}`));
}
function showOk(data) {
  beep(true);
  const g = data.guest;
  show('ok', 'SILAKAN MASUK', g, el('div', 'sub', `${data.added} orang dicatat masuk${g.remaining ? ` · sisa ${g.remaining} belum datang` : ''}`));
}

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
      const data = await call({ action: 'mark', ref: g.ref, count: n, requestId: uid() });
      data.ok ? (data.status === 'OK' ? showOk(data) : showAlready(data.guest, false)) : showError(data);
      reload();
    } catch (e) { go.disabled = false; show('bad', 'Tidak ada koneksi. Coba lagi.'); }
  };
  const note = g.rsvp === 'Belum RSVP' ? 'Belum RSVP · dicatat sebagai hadir' : g.rsvp === 'RSVP tidak hadir' ? 'RSVP tidak hadir · dicatat sebagai hadir' : '';
  show('ok', 'Tiket valid', g, [el('div', 'sub', `Sudah masuk ${g.checked} dari ${g.pax} orang`), ...(note ? [el('div', 'sub', note)] : []), row, go]);
}

// ---------- scanning ----------
let busy = false, lastCam = '', lastSeen = 0;
async function onScan(text) {
  if (busy) return;
  busy = true;
  try {
    if (!text.startsWith('WED:')) { showError({ error: 'INVALID' }); return; }
    const data = await call({ action: 'lookup', code: text.slice(4) });
    data.ok ? (data.status === 'OK' ? showStepper(data.guest) : showAlready(data.guest, true)) : showError(data);
  } catch (e) {
    show('bad', 'Tidak ada koneksi. Coba scan lagi.'); lastCam = '';
  } finally { busy = false; }
}

let stream = null, timer = 0;
const video = $('#video'), canvas = $('#canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
function loop() {
  if (!stream) return;
  if (currentTab === 'scan' && !busy && video.readyState >= 2 && video.videoWidth) {
    const w = 640, h = Math.round(video.videoHeight * w / video.videoWidth);
    canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const hit = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
    if (hit && hit.data) {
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
    $('#camMsg').textContent = 'Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau pindah ke tab List Tamu.';
  }
}
function stopCamera() { clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; }
$('#camBtn').onclick = startCamera;

// ---------- guest list ----------
const LABEL = { Digital: 'Digital', VVIP: 'VVIP', Sesepuh: 'Sesepuh', RSVP: 'RSVP situs', 'Walk-in': 'Dadakan' };
const SHOW_MAX = 150;
let people = [], filter = 'all', loadSeq = 0;

async function reload() {
  const seq = ++loadSeq;
  try {
    const data = await call({ action: 'list' });
    if (seq !== loadSeq || !data.ok) return;
    people = data.guests; renderList();
  } catch (e) { $('#listInfo').textContent = 'Daftar belum bisa dimuat. Periksa koneksi.'; }
}
function renderList() {
  const q = $('#q').value.trim().toLowerCase();
  const rows = people.filter(g => (!q || g.name.toLowerCase().includes(q))
    && (filter === 'all' || (filter === 'todo' ? g.remaining > 0 : g.checked > 0)));
  $('#listInfo').textContent = rows.length > SHOW_MAX
    ? `Menampilkan ${SHOW_MAX} dari ${rows.length} tamu. Ketik nama untuk mempersempit.` : `${rows.length} tamu`;
  $('#found').replaceChildren(...(rows.length ? rows.slice(0, SHOW_MAX).map(g => {
    const b = el('button', g.remaining ? 'row' : 'row dim'); b.type = 'button';
    const who = el('span', 'who');
    const meta = [LABEL[g.category] || g.category, g.category === 'Digital' ? g.rsvp : ''].filter(Boolean).join(' · ');
    who.append(el('b', '', g.name), el('small', '', meta));
    b.append(who, el('span', 'cnt', `${g.checked}/${g.pax} masuk`));
    b.onclick = () => g.remaining > 0 ? showStepper(g) : showAlready(g, false);
    return b;
  }) : [el('p', 'msg', people.length ? 'Tidak ada yang cocok. Untuk tamu baru, pakai form tambah tamu di bagian atas.' : 'Belum ada tamu di daftar.')]));
}
$('#q').oninput = renderList;
$('#chips').onclick = e => {
  const f = e.target.dataset && e.target.dataset.f;
  if (!f) return;
  filter = f;
  document.querySelectorAll('#chips button').forEach(b => b.classList.toggle('on', b.dataset.f === f));
  renderList();
};
setInterval(() => { if (!document.hidden && !$('#app').hidden && !busy) reload(); }, 30000);

// ---------- walk-in ----------
let walkId = uid();
$('#walkForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button'); btn.disabled = true;
  try {
    const data = await call({ action: 'walkin', name: f.name.value, count: f.count.value, requestId: walkId });
    if (data.ok) {
      showOk(data);
      f.reset(); f.count.value = 1; walkId = uid();
      $('#walkDetails').open = false;
      reload();
    } else showError(data);
  } catch (err) { show('bad', 'Tidak ada koneksi. Coba lagi.'); } finally { btn.disabled = false; }
};

window.Checkin = { onScan };
})();
