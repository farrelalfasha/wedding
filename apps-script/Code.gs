/** Wedding invitation backend. Paste into Extensions > Apps Script of your Google Sheet. */
const SHEETS = {
  RSVP: ['Timestamp', 'Full Name', 'Attendance', 'Message', 'Hide Wish', 'Request ID'],
  Gifts: ['Gift ID', 'Product Name', 'Quantity', 'Image URL'],
  'Gift Claims': ['Timestamp', 'Gift ID', 'Guest Name', 'Request ID']
};

/** Run once from the editor. Safe to run again: existing data is kept. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(name => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow()) return;
    sh.appendRow(SHEETS[name]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#5b1020').setFontColor('#ffffff');
    if (name === 'Gifts') {
      [['bedcover', 'Bed Cover Set', 4], ['pillow', 'Pillow Set', 2], ['lamp', 'Standing Lamp', 2],
       ['kettle', 'Electric Kettle', 1], ['coffee', 'Coffee Maker', 1], ['vacuum', 'Vacuum Cleaner', 1],
       ['airfryer', 'Air Fryer', 1], ['diffuser', 'Diffuser', 1], ['purifier', 'Air Purifier', 1]]
        .forEach(r => sh.appendRow([r[0], r[1], r[2], '']));
    }
  });
}

function doGet() {
  return json(state());
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return json({ ok: false, error: 'SPAM' });
    const name = clean(d.name, 80);
    const requestId = clean(d.requestId, 60);
    if (!name || !requestId) return json({ ok: false, error: 'INVALID' });

    // Only one submission is processed at a time, so the first guest gets the gift.
    lock.waitLock(20000);
    let error = '';
    if (d.action === 'rsvp') {
      if (['Attending', 'Not Attending'].indexOf(d.attendance) < 0) return json({ ok: false, error: 'INVALID' });
      if (!rows('RSVP').some(r => r[5] === requestId)) {
        append('RSVP', [new Date(), name, d.attendance, clean(d.message, 500), '', requestId]);
      }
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
    } else {
      error = 'INVALID';
    }
    SpreadsheetApp.flush();
    const out = state();
    if (error) { out.ok = false; out.error = error; }
    return json(out);
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: 'SERVER' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

/** Public data only: no attendance, no names of gift givers. */
function state() {
  const claims = rows('Gift Claims');
  return {
    ok: true,
    wishes: rows('RSVP').filter(r => r[3] && !r[4]).slice(-100).reverse()
      .map(r => ({ name: String(r[1]), message: String(r[3]) })),
    gifts: rows('Gifts').filter(r => r[0]).map(r => ({
      id: String(r[0]), name: String(r[1]), max: Number(r[2]),
      image: String(r[3]), taken: claims.filter(c => c[1] === r[0]).length
    }))
  };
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
