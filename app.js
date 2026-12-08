(() => {
const C = window.WEDDING;
const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const get = path => path.split('.').reduce((o, k) => o[k], C);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);

$$('[data-text]').forEach(e => e.textContent = get(e.dataset.text));
$$('.names').forEach(e => e.textContent = `${C.groom.short} & ${C.bride.short}`);

// Photos load only if the file exists; otherwise the maroon gradient stays.
$$('[data-bg]').forEach(e => {
  const key = e.dataset.bg === 'hero' && innerWidth >= 700 ? 'heroWide' : e.dataset.bg;
  const src = C.media[key], img = new Image();
  img.onload = () => e.style.backgroundImage = `url("${src}")`;
  img.src = src;
});
C.media.gallery.forEach(src => {
  const img = el('img'); img.alt = 'Pre-wedding photo'; img.loading = 'lazy';
  img.onerror = () => img.remove(); img.src = src; $('#strip').append(img);
});
const video = $('#video'); video.onerror = () => video.remove(); video.src = C.media.video;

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
const guest = new URLSearchParams(location.search).get('to');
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

// Fade-in
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('js');
  const io = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('show'); io.unobserve(x.target); } }));
  $$('.reveal').forEach(e => io.observe(e));
}

// Backend: Google Apps Script, or this browser only in preview mode
const demo = !C.apiUrl;
$('#demo').hidden = !demo;
const store = { wishes: [], claims: {} };
async function api(body) {
  if (demo) {
    if (body?.action === 'rsvp' && body.message) store.wishes.unshift({ name: body.name, message: body.message });
    if (body?.action === 'claim') {
      const g = C.gifts.find(x => x.id === body.giftId);
      if ((store.claims[g.id] || 0) >= g.max) return { ok: false, error: 'FULL' };
      store.claims[g.id] = (store.claims[g.id] || 0) + 1;
    }
    return { ok: true, wishes: store.wishes, gifts: C.gifts.map(g => ({ ...g, taken: store.claims[g.id] || 0 })) };
  }
  // text/plain avoids a CORS preflight, which Apps Script cannot answer
  const res = await fetch(body ? C.apiUrl : `${C.apiUrl}?t=${Date.now()}`,
    body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) } : {});
  return res.json();
}

let last = '';
function render(data) {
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
  try { const data = await api(); if (data.ok) render(data); } catch (e) { /* retry on next poll */ }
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
    if (!data.ok) {
      status.textContent = data.error === 'FULL' ? 'Sorry, someone just chose this gift. Please pick another.'
        : data.error === 'DUPLICATE' ? 'You have already chosen this gift.' : 'Not saved. Please try again.';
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
  const form = e.target, body = { ...Object.fromEntries(new FormData(form)), action: 'rsvp', requestId: rsvpId };
  if (await send(form, body, 'Thank you! Your RSVP has been received.')) { form.reset(); rsvpId = uid(); }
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

$('#copy').onclick = async e => {
  const btn = e.target;
  try { await navigator.clipboard.writeText(C.bank.number); btn.textContent = 'Copied ✓'; }
  catch (err) { btn.textContent = C.bank.number; }
};
})();
