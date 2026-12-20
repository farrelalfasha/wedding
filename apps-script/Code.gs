/** Wedding invitation backend. Paste into Extensions > Apps Script of your Google Sheet. */
const SITE_URL = 'https://farrelalfasha.github.io/wedding/';
const REMINDER_AT = '2027-01-24T09:00:00+07:00';   // 24 January 2027, 09.00 WIB

// Column positions (0-based). New columns are only ever added on the right.
const C = { TIME: 0, NAME: 1, ATT: 2, MSG: 3, HIDE: 4, REQ: 5, PAX: 6, GUEST: 7, TICKET: 8, CHECKED: 9, CHECKTIME: 10, SOURCE: 11, PHONE: 12 };
const G = { NAME: 0, MAX: 1, CODE: 2, LINK: 3, CAT: 4, CHECKED: 5, TIME: 6 };
const CATEGORIES = ['Digital', 'VVIP', 'Sesepuh'];
const SHEETS = {
  RSVP: ['Timestamp', 'Full Name', 'Attendance', 'Message', 'Hide Wish', 'Request ID', 'Pax', 'Guest Code',
         'Ticket Code', 'Checked-in Pax', 'Check-in Time', 'Source', 'WhatsApp'],
  Guests: ['Guest Name', 'Max Pax', 'Code', 'Invitation Link', 'Category', 'Checked-in Pax', 'Check-in Time'],
  Gifts: ['Gift ID', 'Product Name', 'Quantity', 'Image URL'],
  'Gift Claims': ['Timestamp', 'Gift ID', 'Guest Name', 'Request ID'],
  'Money Gifts': ['Timestamp', 'Name', 'Request ID'],
  Settings: ['Setting', 'Value'],
  Reminders: ['Ticket Code', 'Name', 'WhatsApp', 'Pax', 'Status', 'Sent At', 'Message', 'Manual Link']
};
const STAFF_ACTIONS = ['lookup', 'mark', 'list', 'walkin', 'stats'];

/** Edit this text here or, after setup, in the Settings tab (cell B2). {name}, {pax} and {ticket_link} are filled per guest. */
const DEFAULT_REMINDER = [
  'Halo {name} 👋',
  '',
  'Kami mengingatkan bahwa pernikahan Alfasha & Sydney akan dilaksanakan pada:',
  '',
  '📅 Minggu, 31 Januari 2027',
  '🕚 Pukul 11.00 WIB',
  '📍 The Gaia Hotel Bandung',
  'Jl. Dr. Setiabudi No. 430, Bandung',
  'https://www.google.com/maps/search/?api=1&query=The+Gaia+Hotel+Bandung',
  '',
  'Tiket masuk Anda berlaku untuk {pax} orang. Mohon tunjukkan QR tiket kepada panitia di pintu masuk:',
  '{ticket_link}',
  '',
  'Sampai jumpa di hari bahagia kami 🤍',
  'Alfasha & Sydney'
].join('\n');

/** Run once from the editor. Safe to run again: existing data is kept. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(name => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    const isNew = !sh.getLastRow();
    sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#5b1020').setFontColor('#ffffff');
    if (name === 'Gifts' && isNew) {
      [['bedcover', 'Bed Cover Set', 4], ['pillow', 'Pillow Set', 2], ['lamp', 'Standing Lamp', 2],
       ['kettle', 'Electric Kettle', 1], ['coffee', 'Coffee Maker', 1], ['vacuum', 'Vacuum Cleaner', 1],
       ['airfryer', 'Air Fryer', 1], ['diffuser', 'Diffuser', 1], ['purifier', 'Air Purifier', 1]]
        .forEach(r => sh.appendRow([r[0], r[1], r[2], '']));
    }
    if (name === 'Settings' && isNew) {
      sh.appendRow(['Reminder message', DEFAULT_REMINDER]);
      sh.appendRow(['Placeholders', 'Use {name}, {pax} and {ticket_link} in the message. Each guest gets their own values.']);
      sh.appendRow(['Reminder time', '24 January 2027, 09.00 WIB. Only guests who RSVP "Attending" and gave a WhatsApp number receive it.']);
      sh.setColumnWidth(1, 160); sh.setColumnWidth(2, 640);
      sh.getRange('B2:B4').setWrap(true).setVerticalAlignment('top');
      sh.getRange('A2:A4').setVerticalAlignment('top');
    }
    if (name === 'Guests') {
      // Empty Category counts as Digital.
      sh.getRange(2, G.CAT + 1, 998, 1).setDataValidation(SpreadsheetApp.newDataValidation()
        .requireValueInList(CATEGORIES, true).setAllowInvalid(true).build());
    }
    if (name === 'RSVP') sh.getRange(2, C.PHONE + 1, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat('@');
    if (name === 'Reminders') sh.getRange(2, 3, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat('@');
  });

  // The Dashboard formulas are rewritten every time so they always match the current columns.
  const d = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard');
  d.getRange(1, 1, 10, 2).setValues([
    ['Dashboard', ''],
    ['Invited (total Max Pax in Guests)', '=SUM(Guests!B2:B)'],
    ['Responses received', '=COUNTA(RSVP!B2:B)'],
    ['Attending (people, incl. VVIP and Sesepuh)',
      '=SUMIFS(RSVP!G2:G,RSVP!C2:C,"Attending")+SUMIFS(Guests!B2:B,Guests!E2:E,"VVIP")+SUMIFS(Guests!B2:B,Guests!E2:E,"Sesepuh")'],
    ['Not attending (responses)', '=COUNTIF(RSVP!C2:C,"Not Attending")'],
    ['Checked in (people)', '=SUM(RSVP!J2:J)+SUM(Guests!F2:F)'],
    ['Not yet arrived (people)', '=B4-B6'],
    ['Walk-ins (people)', '=SUMIFS(RSVP!J2:J,RSVP!L2:L,"Walk-in")'],
    ['VVIP and Sesepuh (people)', '=SUMIFS(Guests!B2:B,Guests!E2:E,"VVIP")+SUMIFS(Guests!B2:B,Guests!E2:E,"Sesepuh")'],
    ['Reminders sent', '=COUNTIF(Reminders!E2:E,"Sent")']
  ]);
  d.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#5b1020').setFontColor('#ffffff');
}

/** Adds the "Wedding" menu to the spreadsheet. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Wedding')
    .addItem('Create guest links', 'makeLinks')
    .addItem('Set staff PIN', 'setStaffPin')
    .addItem('Unlock check-in', 'unlockCheckin')
    .addSeparator()
    .addSubMenu(SpreadsheetApp.getUi().createMenu('Reminder')
      .addItem('Preview recipients', 'previewReminders')
      .addItem('Set WhatsApp token', 'setWhatsAppToken')
      .addItem('Send a test message', 'sendTestReminder')
      .addItem('Schedule reminder (24 Jan 2027, 09.00 WIB)', 'scheduleReminder')
      .addItem('Send reminders now', 'sendRemindersNow'))
    .addSeparator()
    .addItem('Clear test data', 'clearTestData')
    .addToUi();
}

/**
 * Fill Guest Name, Max Pax and Category (Digital, VVIP or Sesepuh; empty = Digital), then run this.
 * Digital guests get a personal link. VVIP and Sesepuh get no link and no QR. They only get an internal code
 * so the check-in list can tell them apart.
 */
function makeLinks() {
  const sh = SpreadsheetApp.getActive().getSheetByName('Guests');
  const data = rows('Guests');
  if (!data.length) return;
  const unknown = [];
  const out = data.map((r, i) => {
    if (!r[G.NAME]) return [r[G.CODE], r[G.LINK]];
    const raw = String(r[G.CAT] || '').trim().toLowerCase();
    if (raw && CATEGORIES.map(c => c.toLowerCase()).indexOf(raw) < 0) unknown.push(i + 2);
    const code = r[G.CODE] || newGuestCode();
    const link = categoryOf(r) === 'Digital' ? SITE_URL + '?g=' + code + '&to=' + encodeURIComponent(r[G.NAME]) : '';
    return [code, link];
  });
  sh.getRange(2, G.CODE + 1, out.length, 2).setValues(out);
  if (unknown.length) {
    SpreadsheetApp.getUi().alert('Category not recognised in row(s) ' + unknown.join(', ') +
      '. These guests were treated as Digital. Use Digital, VVIP or Sesepuh.');
  }
}

/** The PIN is kept in Script Properties, never in the website files. */
function setStaffPin() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Staff PIN', 'Enter a PIN of at least 6 characters for the check-in staff:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pin = r.getResponseText().trim();
  if (pin.length < 6) { ui.alert('The PIN must be at least 6 characters.'); return; }
  PropertiesService.getScriptProperties().setProperty('STAFF_PIN', pin);
  ui.alert('Staff PIN saved.');
}

/** After 8 wrong PINs check-in locks for 10 minutes. This unlocks it right away. */
function unlockCheckin() {
  CacheService.getScriptCache().remove('pinfail');
  SpreadsheetApp.getUi().alert('Check-in unlocked.');
}

/** Deletes guest submissions and check-in counts. The Guests list itself (names, pax, category) and Gifts are kept. */
function clearTestData() {
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('Clear test data',
    'Delete ALL rows in RSVP, Gift Claims, Money Gifts and Reminders, and reset the check-in counts of VVIP and Sesepuh? ' +
    'The Guests names and the Gifts tab are kept. This cannot be undone.',
    ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  const ss = SpreadsheetApp.getActive();
  ['RSVP', 'Gift Claims', 'Money Gifts', 'Reminders'].forEach(name => {
    const sh = ss.getSheetByName(name);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getMaxColumns()).clearContent();
  });
  const g = ss.getSheetByName('Guests');
  if (g && g.getLastRow() > 1) g.getRange(2, G.CHECKED + 1, g.getLastRow() - 1, 2).clearContent();
  ui.alert('Done. Test data cleared.');
}

function categoryOf(r) {
  const v = String(r[G.CAT] || '').trim().toLowerCase();
  return v === 'vvip' ? 'VVIP' : v === 'sesepuh' ? 'Sesepuh' : 'Digital';
}
/** Digital guests: 1 to 3. VVIP and Sesepuh often bring family, so they may have up to 20. */
function maxPax(r, cat) {
  return Math.min(cat === 'Digital' ? 3 : 20, Math.max(1, Math.floor(Number(r[G.MAX])) || 1));
}
function newGuestCode() {
  return 'g' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

/** Only Digital guests have a personal link. Unknown or missing code = 1 pax. */
function findGuest(code) {
  const r = code ? rows('Guests').find(x => x[G.CODE] === code) : null;
  if (!r || categoryOf(r) !== 'Digital') return null;
  return { name: String(r[G.NAME]), max: maxPax(r, 'Digital') };
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  return json(state(p.g, p.t));
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return json({ ok: false, error: 'SPAM' });
    // Only one submission is processed at a time, so the first guest gets the gift
    // and two scanners can never double count the same ticket.
    lock.waitLock(20000);
    if (STAFF_ACTIONS.indexOf(d.action) >= 0) return json(staff(d));

    const name = clean(d.name, 80);
    const requestId = clean(d.requestId, 60);
    if (!name || !requestId) return json({ ok: false, error: 'INVALID' });

    let error = '';
    let ticketCode = '';
    if (d.action === 'rsvp') {
      if (['Attending', 'Not Attending'].indexOf(d.attendance) < 0) return json({ ok: false, error: 'INVALID' });
      if (d.attendance === 'Attending' && normPhone(d.phone) === null) return json({ ok: false, error: 'PHONE' });
      ticketCode = saveRsvp(d, name, requestId);
    } else if (d.action === 'claim') {
      const claims = rows('Gift Claims');
      if (!claims.some(r => r[3] === requestId)) {
        const gift = rows('Gifts').find(r => r[0] === d.giftId);
        const mine = claims.filter(r => r[1] === d.giftId);
        if (!gift) error = 'INVALID';
        else if (mine.some(r => String(r[2]).toLowerCase() === name.toLowerCase())) error = 'DUPLICATE';
        else if (mine.length >= Number(gift[2])) error = 'FULL';
        else append('Gift Claims', [new Date(), gift[0], name, requestId]);
      }
    } else if (d.action === 'money') {
      if (!rows('Money Gifts').some(r => r[2] === requestId)) append('Money Gifts', [new Date(), name, requestId]);
    } else {
      error = 'INVALID';
    }
    SpreadsheetApp.flush();
    const out = state(d.code, ticketCode);
    if (error) { out.ok = false; out.error = error; }
    return json(out);
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: 'SERVER' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

/**
 * Indonesian mobile number to 628xx format. Returns '' when empty, null when it is not a valid
 * Indonesian mobile number. The website does the same tidy-up so the guest sees the result.
 */
function normPhone(raw) {
  let s = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (!s) return '';
  if (s.indexOf('00') === 0) s = s.slice(2);
  if (s.indexOf('620') === 0) s = '62' + s.slice(3);      // +62 0812...
  else if (s.indexOf('0') === 0) s = '62' + s.slice(1);   // 0812...
  else if (s.indexOf('8') === 0) s = '62' + s;            // 812...
  return /^628\d{7,12}$/.test(s) ? s : null;
}

/** One row per guest: sending the form again updates the same row and keeps the same ticket. */
function saveRsvp(d, name, requestId) {
  const sh = SpreadsheetApp.getActive().getSheetByName('RSVP');
  const data = rows('RSVP');
  const guest = findGuest(d.code);
  const attending = d.attendance === 'Attending';
  const pax = attending ? Math.min(guest ? guest.max : 1, Math.max(1, Math.floor(Number(d.pax)) || 1)) : 0;
  const phone = attending ? normPhone(d.phone) || '' : '';

  const retry = data.findIndex(r => r[C.REQ] === requestId);
  if (retry >= 0) return String(data[retry][C.TICKET] || '');   // same request sent twice: change nothing

  let i = guest ? data.findIndex(r => r[C.GUEST] === d.code) : -1;
  // A device may only update its own earlier answer when the name matches, so a friend
  // using the same phone cannot overwrite it.
  if (i < 0 && d.ticket) {
    i = data.findIndex(r => r[C.TICKET] === d.ticket && String(r[C.NAME]).toLowerCase() === name.toLowerCase());
  }
  const message = clean(d.message, 500);
  if (i >= 0) {
    const row = pad(data[i], SHEETS.RSVP.length);
    row[C.NAME] = name; row[C.ATT] = d.attendance; row[C.REQ] = requestId; row[C.PAX] = pax;
    if (message) row[C.MSG] = message;
    if (phone) row[C.PHONE] = phone;
    if (!attending) row[C.PHONE] = '';
    if (attending && !row[C.TICKET]) row[C.TICKET] = newTicket(data);
    sh.getRange(i + 2, C.PHONE + 1).setNumberFormat('@');   // keeps 628... as text, never 6.28E+12
    sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
    return String(row[C.TICKET] || '');
  }
  const ticket = attending ? newTicket(data) : '';
  sh.getRange(sh.getLastRow() + 1, C.PHONE + 1).setNumberFormat('@');
  append('RSVP', [new Date(), name, d.attendance, message, '', requestId, pax, guest ? d.code : '', ticket, '', '', 'Website', phone]);
  return ticket;
}

/** Public data only: no attendance list, no names of gift givers. The ticket is returned only to its owner. */
function state(code, ticketCode) {
  const claims = rows('Gift Claims');
  const rsvp = rows('RSVP');
  let mine = ticketCode ? rsvp.find(r => r[C.TICKET] === ticketCode) : null;
  if (!mine && code) mine = rsvp.find(r => r[C.GUEST] === code);
  const ticket = mine && mine[C.ATT] === 'Attending' && mine[C.TICKET]
    ? { code: String(mine[C.TICKET]), name: String(mine[C.NAME]), pax: Number(mine[C.PAX]) || 1 } : null;
  return {
    ok: true,
    guest: findGuest(code),
    ticket: ticket,
    wishes: rsvp.filter(r => r[C.MSG] && !r[C.HIDE]).slice(-100).reverse()
      .map(r => ({ name: String(r[C.NAME]), message: String(r[C.MSG]) })),
    gifts: rows('Gifts').filter(r => r[0]).map(r => ({
      id: String(r[0]), name: String(r[1]), max: Number(r[2]),
      image: String(r[3]), taken: claims.filter(c => c[1] === r[0]).length
    }))
  };
}

// ---------- Check-in (staff only, protected by PIN) ----------

function staff(d) {
  const bad = checkPin(d.pin);
  if (bad) return { ok: false, error: bad };
  if (d.action === 'walkin') return walkin(d);
  if (d.action === 'list') ensureCodes();
  const entries = buildEntries();

  if (d.action === 'stats') return { ok: true, stats: stats(entries) };

  if (d.action === 'list') {
    const sorted = entries.slice().sort((a, b) => a.name.localeCompare(b.name, 'id'));
    return { ok: true, guests: sorted.map(pub), stats: stats(entries) };
  }

  if (d.action === 'lookup') {
    // A scanned QR: only a ticket that belongs to someone who is attending is valid.
    const code = String(d.code || '').trim().toUpperCase();
    const e = code ? entries.find(x => x.ticket && x.ticket === code) : null;
    if (!e || !e.attending) return { ok: false, error: 'INVALID', stats: stats(entries) };
    return { ok: true, status: e.pax - e.checked > 0 ? 'OK' : 'ALREADY', guest: pub(e), stats: stats(entries) };
  }

  // mark: from a scanned QR or picked from the list. Both use the same count, so they can never add up to more than the pax.
  const e = entries.find(x => x.ref === String(d.ref || ''));
  if (!e) return { ok: false, error: 'INVALID', stats: stats(entries) };
  return mark(e, d.count, d.requestId, entries);
}

/** Records how many people of this entry came in. A retry with the same requestId must not count twice. */
function mark(e, wanted, requestId, entries) {
  const cache = CacheService.getScriptCache();
  const key = 'ci_' + clean(requestId, 60);
  const seen = requestId ? cache.get(key) : null;
  if (seen) return JSON.parse(seen);
  const left = e.pax - e.checked;
  let out;
  if (left <= 0) {
    out = { ok: true, status: 'ALREADY', guest: pub(e), stats: stats(entries) };
  } else {
    const count = Math.min(left, Math.max(1, Math.floor(Number(wanted)) || left));
    record(e, count, requestId);
    const fresh = buildEntries();
    out = { ok: true, status: 'OK', added: count, guest: pub(fresh.find(x => x.ref === e.ref)), stats: stats(fresh) };
  }
  if (requestId) cache.put(key, JSON.stringify(out), 21600);
  return out;
}

function walkin(d) {
  const data = rows('RSVP');
  const name = clean(d.name, 80);
  const count = Math.min(20, Math.max(1, Math.floor(Number(d.count)) || 1));
  const requestId = clean(d.requestId, 60);
  if (!name || !requestId) return { ok: false, error: 'INVALID' };
  const old = data.find(r => r[C.REQ] === requestId);
  let ticket;
  if (old) {
    ticket = String(old[C.TICKET]);
  } else {
    const now = new Date();
    ticket = newTicket(data);
    append('RSVP', [now, name, 'Attending', '', '', requestId, count, '', ticket, count, now, 'Walk-in', '']);
  }
  const fresh = buildEntries();
  return { ok: true, status: 'OK', added: count, guest: pub(fresh.find(x => x.ticket === ticket)), stats: stats(fresh) };
}

/** Writes the new total to the place where this person's count lives. */
function record(e, count, requestId) {
  const ss = SpreadsheetApp.getActive();
  const now = new Date(), total = e.checked + count, time = e._time || now;
  if (e._kind === 'vip') {
    ss.getSheetByName('Guests').getRange(e._row, G.CHECKED + 1, 1, 2).setValues([[total, time]]);
  } else if (e._kind === 'new') {
    // A Digital guest who never sent the RSVP form: create the row now, at full Max Pax.
    append('RSVP', [now, e.name, 'Attending', '', '', 'mk_' + clean(requestId, 50), e.pax, e._code, '', total, now, 'Manual', '']);
  } else {
    const sh = ss.getSheetByName('RSVP');
    if (!e.attending) {   // RSVP said "Not Attending" but the guest came after all
      sh.getRange(e._row, C.ATT + 1).setValue('Attending');
      sh.getRange(e._row, C.PAX + 1).setValue(e.pax);
    }
    sh.getRange(e._row, C.CHECKED + 1, 1, 2).setValues([[total, time]]);
  }
}

/**
 * Everyone the staff can check in: every row of the Guests tab, plus website RSVPs without a personal
 * link, plus walk-ins. A Digital guest who also sent the RSVP form appears once, with the RSVP's pax.
 */
function buildEntries() {
  const guests = rows('Guests'), rsvp = rows('RSVP');
  const byGuest = {};
  rsvp.forEach((r, i) => { if (r[C.GUEST]) byGuest[r[C.GUEST]] = i; });
  const used = {}, list = [];

  guests.forEach((g, gi) => {
    const name = String(g[G.NAME] || '').trim();
    if (!name) return;
    const code = String(g[G.CODE] || ''), cat = categoryOf(g), max = maxPax(g, cat);
    if (cat !== 'Digital') {
      list.push({ ref: 'g:' + code, name: name, category: cat, pax: max, checked: Number(g[G.CHECKED]) || 0,
        _time: g[G.TIME], _kind: 'vip', _row: gi + 2, attending: true, rsvp: '', ticket: '' });
      return;
    }
    const ri = code && byGuest[code] !== undefined ? byGuest[code] : -1;
    if (ri < 0) {
      list.push({ ref: 'g:' + code, name: name, category: 'Digital', pax: max, checked: 0, _time: '', _kind: 'new',
        _code: code, attending: false, rsvp: 'Belum RSVP', ticket: '' });
      return;
    }
    used[ri] = true;
    const r = rsvp[ri], att = r[C.ATT] === 'Attending';
    list.push({ ref: 'g:' + code, name: name, category: 'Digital', pax: att ? Number(r[C.PAX]) || 1 : max,
      checked: Number(r[C.CHECKED]) || 0, _time: r[C.CHECKTIME], _kind: 'rsvp', _row: ri + 2,
      attending: att, rsvp: att ? 'RSVP hadir' : 'RSVP tidak hadir', ticket: String(r[C.TICKET] || '') });
  });

  rsvp.forEach((r, i) => {
    if (used[i] || r[C.ATT] !== 'Attending' || !r[C.TICKET]) return;
    list.push({ ref: 't:' + r[C.TICKET], name: String(r[C.NAME]), category: r[C.SOURCE] === 'Walk-in' ? 'Walk-in' : 'RSVP',
      pax: Number(r[C.PAX]) || 0, checked: Number(r[C.CHECKED]) || 0, _time: r[C.CHECKTIME], _kind: 'rsvp', _row: i + 2,
      attending: true, rsvp: '', ticket: String(r[C.TICKET]) });
  });
  return list;
}

/** What the check-in page may see. */
function pub(e) {
  const t = e._time;
  return {
    ref: e.ref, code: e.ticket, name: e.name, category: e.category, pax: e.pax, checked: e.checked,
    remaining: Math.max(0, e.pax - e.checked), rsvp: e.rsvp,
    time: t instanceof Date ? Utilities.formatDate(t, 'Asia/Jakarta', 'HH:mm') : String(t || ''),
    walkin: e.category === 'Walk-in'
  };
}

/** Expected people: VVIP, Sesepuh and everyone who is attending. Guests who have not answered are not counted until they come. */
function stats(entries) {
  let attending = 0, checked = 0;
  entries.forEach(e => { if (e.attending) attending += e.pax; checked += e.checked; });
  return { attending: attending, checked: checked };
}

/** Every Guests row needs a code to be found in the check-in list. This only fills empty ones. */
function ensureCodes() {
  const data = rows('Guests');
  if (!data.some(r => r[G.NAME] && !r[G.CODE])) return;
  const codes = data.map(r => [r[G.NAME] && !r[G.CODE] ? newGuestCode() : r[G.CODE]]);
  SpreadsheetApp.getActive().getSheetByName('Guests').getRange(2, G.CODE + 1, data.length, 1).setValues(codes);
}

/** Returns '' when the PIN is right, otherwise the reason. */
function checkPin(pin) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('pinfail') || 0);
  if (fails >= 8) return 'LOCKED';
  const real = PropertiesService.getScriptProperties().getProperty('STAFF_PIN');
  if (!real) return 'NO_PIN';
  if (String(pin || '') !== real) { cache.put('pinfail', String(fails + 1), 600); return 'BAD_PIN'; }
  cache.remove('pinfail');
  return '';
}

// ---------- WhatsApp reminders ----------
// Apps Script cannot send WhatsApp by itself, so messages go through the Fonnte gateway (fonnte.com).
// Without a token, the Reminders tab still lists every message with a "Manual Link" that opens WhatsApp.

function setWhatsAppToken() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Fonnte token', 'Paste the device token from your Fonnte account:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const token = r.getResponseText().trim();
  if (!token) return;
  PropertiesService.getScriptProperties().setProperty('WA_TOKEN', token);
  ui.alert('Token saved. Use "Send a test message" to check it.');
}

function getTemplate() {
  const sh = SpreadsheetApp.getActive().getSheetByName('Settings');
  const v = sh ? String(sh.getRange('B2').getValue() || '').trim() : '';
  return v || DEFAULT_REMINDER;
}

/** Only guests who are attending and gave a valid number. */
function reminderRecipients() {
  return rows('RSVP').filter(r => r[C.ATT] === 'Attending' && r[C.TICKET] && normPhone(r[C.PHONE]))
    .map(r => ({ ticket: String(r[C.TICKET]), name: String(r[C.NAME]), phone: normPhone(r[C.PHONE]), pax: Number(r[C.PAX]) || 1 }));
}

function buildMessage(template, rec) {
  const values = {
    name: rec.name, pax: String(rec.pax),
    ticket_link: SITE_URL + '?t=' + rec.ticket + '&to=' + encodeURIComponent(rec.name)
  };
  return template.replace(/\{(name|pax|ticket_link)\}/g, (m, k) => values[k]);
}

/** Keeps the Reminders tab up to date. Sent rows are never touched, so nobody gets the message twice. */
function syncReminders() {
  const sh = SpreadsheetApp.getActive().getSheetByName('Reminders');
  const template = getTemplate();
  const out = rows('Reminders').filter(r => r[0]).map(r => r.slice(0, 8));
  const index = {}, seen = {};
  out.forEach((r, i) => index[r[0]] = i);
  reminderRecipients().forEach(rec => {
    seen[rec.ticket] = true;
    const text = buildMessage(template, rec);
    const link = '=HYPERLINK("https://wa.me/' + rec.phone + '?text=' + encodeURIComponent(text) + '","Open WhatsApp")';
    const i = index[rec.ticket];
    if (i === undefined) {
      out.push([rec.ticket, rec.name, rec.phone, rec.pax, 'Pending', '', text, link]);
    } else if (out[i][4] !== 'Sent') {
      const r = out[i];
      r[1] = rec.name; r[2] = rec.phone; r[3] = rec.pax; r[6] = text; r[7] = link;
      if (r[4] === 'Skipped') r[4] = 'Pending';
    }
  });
  out.forEach(r => { if (!seen[r[0]] && r[4] !== 'Sent') r[4] = 'Skipped'; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 8).clearContent();
  if (out.length) {
    sh.getRange(2, 3, out.length, 1).setNumberFormat('@');
    sh.getRange(2, 1, out.length, 8).setValues(out);
  }
}

function previewReminders() {
  syncReminders();
  const attending = rows('RSVP').filter(r => r[C.ATT] === 'Attending');
  const withNumber = reminderRecipients().length;
  SpreadsheetApp.getUi().alert('Reminder recipients',
    withNumber + ' guest(s) will receive the reminder.\n' +
    (attending.length - withNumber) + ' attending guest(s) have no WhatsApp number and get nothing.\n\n' +
    'See the Reminders tab. The text comes from the Settings tab (cell B2).', SpreadsheetApp.getUi().ButtonSet.OK);
}

/** Returns '' on success, otherwise the reason. */
function sendWhatsApp(phone, text) {
  const token = PropertiesService.getScriptProperties().getProperty('WA_TOKEN');
  const res = UrlFetchApp.fetch('https://api.fonnte.com/send', {
    method: 'post', headers: { Authorization: token },
    payload: { target: phone, message: text, countryCode: '62' }, muteHttpExceptions: true
  });
  let body = {};
  try { body = JSON.parse(res.getContentText()); } catch (e) { /* not JSON */ }
  if (res.getResponseCode() === 200 && body.status === true) return '';
  return String(body.reason || body.detail || 'HTTP ' + res.getResponseCode()).slice(0, 120);
}

function sendTestReminder() {
  const ui = SpreadsheetApp.getUi();
  if (!PropertiesService.getScriptProperties().getProperty('WA_TOKEN')) { ui.alert('Set the WhatsApp token first.'); return; }
  const r = ui.prompt('Test message', 'Your own WhatsApp number (for example 0812 3456 7890):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const phone = normPhone(r.getResponseText());
  if (!phone) { ui.alert('That is not a valid Indonesian mobile number.'); return; }
  const text = buildMessage(getTemplate(), { ticket: 'TESTTICKET', name: 'Tamu Uji Coba', pax: 2, phone: phone });
  const err = sendWhatsApp(phone, text);
  ui.alert(err ? 'Not sent: ' + err : 'Sent to ' + phone + '. Check your WhatsApp. (The ticket link in this test does not open a real ticket.)');
}

/** Creates the one-time trigger for 24 January 2027, 09.00 WIB. */
function scheduleReminder() {
  const ui = SpreadsheetApp.getUi();
  const when = new Date(REMINDER_AT);
  if (when.getTime() < Date.now()) { ui.alert('24 January 2027, 09.00 WIB has already passed. Use "Send reminders now" instead.'); return; }
  if (!PropertiesService.getScriptProperties().getProperty('WA_TOKEN')) {
    ui.alert('Set the WhatsApp token first (Reminder > Set WhatsApp token). Without it nothing can be sent automatically.');
    return;
  }
  clearReminderTriggers();
  ScriptApp.newTrigger('runReminders').timeBased().at(when).create();
  ui.alert('Scheduled. Reminders go out on 24 January 2027 at 09.00 WIB to guests who are attending and gave a number. ' +
    'Check the Reminders tab afterwards; failures are marked there.');
}

function clearReminderTriggers() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'runReminders').forEach(t => ScriptApp.deleteTrigger(t));
}

function sendRemindersNow() {
  const ui = SpreadsheetApp.getUi();
  if (!PropertiesService.getScriptProperties().getProperty('WA_TOKEN')) { ui.alert('Set the WhatsApp token first.'); return; }
  syncReminders();
  const pending = rows('Reminders').filter(r => r[0] && r[4] !== 'Sent' && r[4] !== 'Skipped').length;
  if (ui.alert('Send now', 'Send the reminder to ' + pending + ' guest(s) right now?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  runReminders();
  ui.alert('Done. See the Reminders tab for the result of each message. If many guests are left, sending continues by itself in a few minutes.');
}

/** Trigger handler. Sends to everyone still pending; if time runs out it continues in a new run one minute later. */
function runReminders() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;   // another run is busy
  try {
    if (!PropertiesService.getScriptProperties().getProperty('WA_TOKEN')) {
      throw new Error('Reminders: the WhatsApp token is not set (Wedding > Reminder > Set WhatsApp token).');
    }
    syncReminders();
    const sh = SpreadsheetApp.getActive().getSheetByName('Reminders');
    const data = rows('Reminders');
    const started = Date.now();
    let sent = 0, failed = 0, left = 0, fatal = '';
    for (let i = 0; i < data.length; i++) {
      const r = data[i];
      if (!r[0] || r[4] === 'Sent' || r[4] === 'Skipped') continue;
      if (Date.now() - started > 240000) { left++; continue; }
      const err = sendWhatsApp(String(r[2]), String(r[6]));
      sh.getRange(i + 2, 5, 1, 2).setValues([[err ? 'Failed: ' + err : 'Sent', new Date()]]);
      if (err) {
        failed++;
        if (/token|quota/i.test(err)) { fatal = err; break; }   // no point trying the rest
      } else {
        sent++;
      }
      Utilities.sleep(2500);   // do not send a burst; WhatsApp may flag that as spam
    }
    if (left && !fatal) ScriptApp.newTrigger('runReminders').timeBased().after(60 * 1000).create();
    // Throwing makes Google email the script owner, so a problem on the day is not missed silently.
    if (fatal) throw new Error('Reminders stopped: ' + fatal + '. Sent: ' + sent + '.');
    if (failed) throw new Error('Reminders: ' + failed + ' message(s) failed, ' + sent + ' sent. See the Reminders tab.');
  } finally {
    lock.releaseLock();
  }
}

// ---------- helpers ----------

/** Starts with a letter so Google Sheets never turns the code into a number. */
function newTicket(data) {
  for (;;) {
    const code = 'T' + Utilities.getUuid().replace(/-/g, '').slice(0, 11).toUpperCase();
    if (!data.some(r => r[C.TICKET] === code)) return code;
  }
}
function pad(row, n) {
  const out = row.slice();
  while (out.length < n) out.push('');
  return out;
}
function rows(name) {
  return SpreadsheetApp.getActive().getSheetByName(name).getDataRange().getValues().slice(1);
}
function append(name, row) {
  SpreadsheetApp.getActive().getSheetByName(name).appendRow(row);
}
/** Trims text and stops it from being read as a spreadsheet formula. */
function clean(value, max) {
  const s = String(value || '').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
