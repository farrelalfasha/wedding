(() => {
const C = window.WEDDING;
const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const get = path => path.split('.').reduce((o, k) => o[k], C);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);

$$('[data-text]').forEach(e => e.textContent = get(e.dataset.text));
$$('.names').forEach(e => e.textContent = `${C.bride.short} & ${C.groom.short}`);

// Photos load only if the file exists; otherwise the maroon gradient stays.
$$('[data-bg]').forEach(e => {
  const wide = e.dataset.bg + 'Wide';
  const key = innerWidth >= 700 && C.media[wide] ? wide : e.dataset.bg;
  const src = C.media[key], img = new Image();
  img.onload = () => e.style.backgroundImage = `url("${src}")`;
  img.src = src;
});
C.media.gallery.forEach(src => {
  const img = el('img'); img.alt = 'Pre-wedding photo'; img.loading = 'lazy';
  img.onerror = () => img.remove(); img.src = src; $('#strip').append(img);
});
const video = $('#video'); video.onerror = () => video.remove(); video.src = C.media.video;

// Gallery arrows
const strip = $('#strip'), prev = $('#prev'), next = $('#next');
const arrows = () => {
  prev.disabled = strip.scrollLeft < 8;
  next.disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8;
};
prev.onclick = () => strip.scrollBy({ left: -strip.clientWidth * 0.7, behavior: 'smooth' });
next.onclick = () => strip.scrollBy({ left: strip.clientWidth * 0.7, behavior: 'smooth' });
strip.addEventListener('scroll', arrows, { passive: true });
strip.addEventListener('load', arrows, true);
addEventListener('resize', arrows);

// Maps and Calendar
const q = encodeURIComponent(C.mapsQuery);
$$('.maps').forEach(a => a.href = `https://www.google.com/maps/search/?api=1&query=${q}`);
$('#map').src = `https://maps.google.com/maps?q=${q}&z=15&output=embed`;
const stamp = s => new Date(s).toISOString().replace(/[-:]|\.\d{3}/g, '');
const cal = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
  action: 'TEMPLATE', text: C.calendarTitle, dates: `${stamp(C.start)}/${stamp(C.end)}`,
  details: C.calendarDescription, location: `${C.venue}, ${C.address}`, ctz: 'Asia/Jakarta'
});
$$('.cal').forEach(a => a.href = cal);

// Countdown
const tick = () => {
  const t = Math.max(0, Math.floor((new Date(C.start) - Date.now()) / 1000));
  $('#d').textContent = Math.floor(t / 86400);
  $('#h').textContent = Math.floor(t / 3600) % 24;
  $('#m').textContent = Math.floor(t / 60) % 60;
  $('#s').textContent = t % 60;
};
tick(); setInterval(tick, 1000);

// Cover, guest name (?to=Name) and music
const params = new URLSearchParams(location.search);
const guest = params.get('to');
const code = params.get('g') || '';
if (guest) {
  $('#guest').hidden = false; $('#guest strong').textContent = guest;
  $('#form [name=name]').value = guest;
}
const audio = $('#audio'), music = $('#music');
audio.src = C.media.music;
audio.onplay = () => music.classList.add('on');
audio.onpause = () => music.classList.remove('on');
audio.onerror = () => music.hidden = true;
music.onclick = () => audio.paused ? audio.play().catch(() => {}) : audio.pause();
$('#open').onclick = () => {
  $('#cover').classList.add('gone'); document.body.classList.remove('locked'); window.scrollTo(0, 0);
  if (!audio.error) { music.hidden = false; audio.play().catch(() => {}); }
};
video.onplay = () => audio.pause();

// Pax dropdown: the limit comes from the Guests tab, so it cannot be changed through the link.
const pax = $('#form [name=pax]');
let paxMax = 1;
function setPax(max) {
  paxMax = max;
  const chosen = Number(pax.value);
  pax.replaceChildren(...Array.from({ length: max }, (_, i) => new Option(i + 1, i + 1)));
  pax.value = Math.min(chosen || 1, max);
}
const showPax = () => {
  const on = $('#form [name=attendance]:checked')?.value === 'Attending';
  $('#paxRow').hidden = !on; $('#phoneRow').hidden = !on;
};
$$('#form [name=attendance]').forEach(r => r.onchange = showPax);

// WhatsApp number: tidied to 628xx here and again on the server. '' = empty, null = not an Indonesian mobile number.
function normPhone(raw) {
  let s = String(raw || '').replace(/\D/g, '');
  if (!s) return '';
  if (s.startsWith('00')) s = s.slice(2);
  if (s.startsWith('620')) s = '62' + s.slice(3);
  else if (s.startsWith('0')) s = '62' + s.slice(1);
  else if (s.startsWith('8')) s = '62' + s;
  return /^628\d{7,12}$/.test(s) ? s : null;
}
const phoneField = $('#form [name=phone]');
phoneField.onblur = () => { const n = normPhone(phoneField.value); if (n) phoneField.value = n; };

// Fade-in
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('js');
  const io = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('show'); io.unobserve(x.target); } }));
  $$('.reveal').forEach(e => io.observe(e));
}

// Backend: Google Apps Script, or this browser only in preview mode
// Entrance ticket: drawn as one image so guests can save or screenshot it.
const TICKET_KEY = 'wedding_ticket';
let myTicket = (params.get('t') || '').trim().toUpperCase().slice(0, 20);   // reminder links open the ticket with ?t=
try { myTicket = myTicket || localStorage.getItem(TICKET_KEY) || ''; } catch (e) { /* storage blocked */ }
let shownKey = '', ticketJob = Promise.resolve();


async function drawTicket(t) {
  try {
    await Promise.all([document.fonts.load('500 26px Cinzel'), document.fonts.load('400 64px "Great Vibes"'), document.fonts.load('300 22px Jost')]);
  } catch (e) { /* fall back to system fonts */ }
  const W = 640, H = 960, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const bg = x.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#6b1427'); bg.addColorStop(1, '#2e0711');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c7a46c'; x.lineWidth = 3; x.strokeRect(24, 24, W - 48, H - 48);
  x.textAlign = 'center';
  const text = (s, y, font, color) => { x.font = font; x.fillStyle = color || '#fff'; x.fillText(s, W / 2, y); };
  text('ENTRANCE TICKET', 92, '500 26px Cinzel, serif', '#c7a46c');
  text(`${C.bride.short} & ${C.groom.short}`, 172, '400 64px "Great Vibes", cursive');
  text(C.dateText, 228, '300 26px Jost, sans-serif');
  text(`${C.timeText} · ${C.venue}`, 264, '300 22px Jost, sans-serif');
  const qr = qrcode(0, 'M'); qr.addData('WED:' + t.code); qr.make();
  const n = qr.getModuleCount(), cell = Math.floor(300 / n), px = cell * n;
  const PW = 420, py = 285, ox = (W - px) / 2, oy = py + (PW - px) / 2;   // white margin of 4+ modules around the QR
  x.fillStyle = '#fff'; x.fillRect((W - PW) / 2, py, PW, PW);
  x.fillStyle = '#2e0711';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect(ox + c * cell, oy + r * cell, cell, cell);
  text(t.code, 744, '500 24px Cinzel, serif', '#c7a46c');
  let size = 40;
  x.font = `500 ${size}px Cinzel, serif`;
  while (x.measureText(t.name).width > W - 110 && size > 20) { size -= 2; x.font = `500 ${size}px Cinzel, serif`; }
  text(t.name, 800, `500 ${size}px Cinzel, serif`);
  text(`${t.pax} ${t.pax > 1 ? 'guests' : 'guest'}`, 848, '300 28px Jost, sans-serif', '#c7a46c');
  text('Please show this QR code at the entrance', 910, '300 20px Jost, sans-serif', 'rgba(255,255,255,.7)');
  return cv.toDataURL('image/png');
}
async function showTicket(t) {
  const key = [t.code, t.name, t.pax].join('|');
  if (key === shownKey) return;
  shownKey = key;
  const url = await drawTicket(t);
  $('#ticketImg').src = url; $('#ticketSave').href = url;
  $('#ticketBox').hidden = false;
  myTicket = t.code;
  try { localStorage.setItem(TICKET_KEY, t.code); } catch (e) { /* storage blocked */ }

  // Auto-upload gambar PNG kartu e-ticket ke Google Drive (sekali per sesi)
  const uploadKey = 'uploaded_' + t.code;
  let alreadyUploaded = false;
  try { alreadyUploaded = sessionStorage.getItem(uploadKey) === '1'; } catch (e) {}
  if (!alreadyUploaded && !demo && C.apiUrl) {
    fetch(C.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'upload_ticket',
        ticket: t.code,
        name: t.name,
        image: url
      })
    })
      .then(r => r.json())
      .then(res => { if (res && res.ok) try { sessionStorage.setItem(uploadKey, '1'); } catch (e) {} })
      .catch(() => {});
  }
}
function hideTicket() {
  shownKey = ''; myTicket = ''; $('#ticketBox').hidden = true;
  try { localStorage.removeItem(TICKET_KEY); } catch (e) { /* storage blocked */ }
}
function syncTicket(t) { ticketJob = t && t.code ? showTicket(t) : (myTicket ? Promise.resolve(hideTicket()) : Promise.resolve()); }

const demo = !C.apiUrl;
$('#demo').hidden = !demo;
const store = { wishes: [], claims: {}, ticket: null };
async function api(body) {
  if (demo) {
    if (body?.action === 'rsvp' && body.message) store.wishes.unshift({ name: body.name, message: body.message });
    if (body?.action === 'claim') {
      const g = C.gifts.find(x => x.id === body.giftId);
      if ((store.claims[g.id] || 0) >= g.max) return { ok: false, error: 'FULL' };
      store.claims[g.id] = (store.claims[g.id] || 0) + 1;
    }
    if (body?.action === 'rsvp') store.ticket = body.attendance === 'Attending' ? { code: 'TDEMO00000000', name: body.name, pax: Number(body.pax) || 1 } : null;
    return { ok: true, ticket: store.ticket || null, wishes: store.wishes, gifts: C.gifts.map(g => ({ ...g, taken: store.claims[g.id] || 0 })) };
  }
  // text/plain avoids a CORS preflight, which Apps Script cannot answer
  const res = await fetch(body ? C.apiUrl : `${C.apiUrl}?_=${Date.now()}&g=${encodeURIComponent(code)}&t=${encodeURIComponent(myTicket)}`,
    body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, code }) } : {});
  return res.json();
}

let last = '';
function render(data) {
  if (data.guest) {
    if (data.guest.max !== paxMax) setPax(data.guest.max);
    const field = $('#form [name=name]');
    if (!field.value) field.value = data.guest.name;
  }
  const snapshot = JSON.stringify([data.wishes, data.gifts]);
  if (snapshot === last) return;
  last = snapshot;
  $('#wishes').replaceChildren(...(data.wishes.length ? data.wishes.map(w => {
    const box = el('div', 'wish'); box.append(el('b', '', w.name), el('p', '', w.message)); return box;
  }) : [el('p', 'intro', 'Be the first to send your wishes.')]));
  $('#gifts').replaceChildren(...data.gifts.map(g => {
    const left = Math.max(0, g.max - g.taken);
    const card = el('article', left ? 'gift' : 'gift full'), pic = el('div', 'pic', g.image ? '' : 'Photo soon');
    if (g.image) { const img = el('img'); img.src = g.image; img.alt = g.name; img.loading = 'lazy'; pic.append(img); }
    const btn = el('button', 'btn', left ? 'Choose' : 'Taken');
    btn.type = 'button'; btn.disabled = !left; btn.onclick = () => openClaim(g);
    card.append(pic, el('h3', '', g.name), el('small', '', `${left} of ${g.max} available`), btn);
    return card;
  }));
}
async function refresh() {
  try { const data = await api(); if (data.ok) { render(data); syncTicket(data.ticket); } } catch (e) { /* retry on next poll */ }
}
refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

async function send(form, body, success) {
  const status = form.querySelector('.status'), btn = form.querySelector('.btn.solid');
  btn.disabled = true; status.textContent = 'Sending…';
  try {
    const data = await api(body);
    if (data.gifts) render(data);
    if (data.ok && body.action === 'rsvp') syncTicket(data.ticket);
    if (!data.ok) {
      status.textContent = data.error === 'FULL' ? 'Sorry, someone just chose this gift. Please pick another.'
        : data.error === 'DUPLICATE' ? 'You have already chosen this gift.'
        : data.error === 'PHONE' ? 'Please check your WhatsApp number, for example 0812 3456 7890.' : 'Not saved. Please try again.';
      return false;
    }
    status.textContent = success; return true;
  } catch (e) {
    status.textContent = 'Connection problem. Please try again.'; return false;
  } finally { btn.disabled = false; }
}

// The same request id is reused on retry, so a weak connection cannot create double rows.
let rsvpId = uid();
$('#form').onsubmit = async e => {
  e.preventDefault();
  const form = e.target, body = { ...Object.fromEntries(new FormData(form)), action: 'rsvp', requestId: rsvpId, ticket: myTicket };
  const attending = body.attendance === 'Attending';
  const phone = attending ? normPhone(body.phone) : '';
  if (phone === null) {
    form.querySelector('.status').textContent = 'Please check your WhatsApp number, for example 0812 3456 7890.';
    phoneField.focus(); return;
  }
  body.phone = phone;
  const ok = await send(form, body, attending ? 'Thank you! Your RSVP has been received. Your entrance ticket is below.' : 'Thank you! Your RSVP has been received.');
  if (ok) {
    form.reset(); showPax(); rsvpId = uid();
    await ticketJob;
    if (attending) $('#ticketBox').scrollIntoView({ behavior: 'smooth' });
  }
};

let claim = {};
function openClaim(g) {
  claim = { giftId: g.id, requestId: uid() };
  $('#claimTitle').textContent = g.name;
  $('#claimForm').reset(); $('#claimForm .status').textContent = '';
  $('#claimForm [name=name]').value = guest || '';
  $('#claimForm .solid').hidden = false; $('#cancel').textContent = 'Cancel';
  $('#claim').showModal();
}
$('#cancel').onclick = () => $('#claim').close();
$('#claimForm').onsubmit = async e => {
  e.preventDefault();
  const body = { ...claim, action: 'claim', name: new FormData(e.target).get('name') };
  if (await send(e.target, body, 'Reserved for you. Thank you so much!')) {
    $('#claimForm .solid').hidden = true; $('#cancel').textContent = 'Close';
  }
};

// Money gift confirmation
let moneyId = uid();
const money = $('#money'), moneyName = money.elements.name, anon = money.elements.anonymous;
moneyName.value = guest || '';
$('#sent').onchange = e => { $('#moneyFields').hidden = !e.target.checked; money.querySelector('.status').textContent = ''; };
anon.onchange = () => { moneyName.disabled = anon.checked; };
money.onsubmit = async e => {
  e.preventDefault();
  const body = { action: 'money', requestId: moneyId, name: anon.checked ? 'Anonymous' : moneyName.value };
  if (await send(money, body, 'Thank you so much for your kindness!')) {
    $('#sent').checked = false; $('#moneyFields').hidden = true; moneyId = uid();
  }
};

// Bank details, money gift and wishlist stay hidden until the guest asks for them.
$('#giftToggle').onclick = e => {
  $('#giftBox').hidden = false; e.currentTarget.hidden = true; e.currentTarget.setAttribute('aria-expanded', 'true');
};

$('#copy').onclick = async e => {
  const btn = e.target;
  try { await navigator.clipboard.writeText(C.bank.number); btn.textContent = 'Copied ✓'; }
  catch (err) { btn.textContent = C.bank.number; }
};
})();
