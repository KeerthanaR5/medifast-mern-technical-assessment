// Shared geo & opening-hours utilities

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function isOpenNow(openingHours, now = new Date()) {
  try {
    if (!openingHours || typeof openingHours !== 'object') return null;
    const rule = openingHours[DAYS[now.getDay()]];
    if (!rule) return null;
    if (typeof rule === 'string' && rule.trim().toLowerCase() === 'closed') return false;
    const match = /^([0-2]?\d):([0-5]\d)-([0-2]?\d):([0-5]\d)$/.exec(String(rule).trim());
    if (!match) return null;
    const start = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
    const end = parseInt(match[3], 10) * 60 + parseInt(match[4], 10);
    const current = now.getHours() * 60 + now.getMinutes();
    return current >= start && current <= end;
  } catch {
    return null;
  }
}

module.exports = { isOpenNow };
