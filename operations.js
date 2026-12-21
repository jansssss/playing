'use strict';

// All activity here is simulated. Rates convert one USD to legacy balance units.
const Operations = (() => {
  const DAY = 86400000, interval = 15000, MIN = 10, MAX = 200;
  // Mix the local calendar date so adjacent days vary, but reloads do not.
  function target(day) {
    let seed = 2166136261;
    for (const c of day) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
    seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b);
    return MIN + ((seed ^ (seed >>> 16)) >>> 0) % (MAX - MIN + 1);
  }
  const pace = (elapsed, goal) => MIN + (goal - MIN) * Math.min(1, Math.max(0, elapsed / DAY));

  function resetApi(account, day) {
    if (account.day !== day) Object.assign(account, { day, cents: 0, next: 0, fraction: 0 });
  }

  // Post in one step so the counter, available balance, history and API total agree.
  // Carry sub-cent charges across postings. A zero delta normalizes an old save.
  function post(rev, account, delta, rate) {
    resetApi(account, rev.day);
    const gross = rev.today + delta;
    const today = Math.max(MIN * rate, Math.min(MAX * rate, gross));
    const adjustment = Math.abs(today - gross) < rate * 1e-9 ? 0 : today - gross;
    if (adjustment < 0) {
      const cents = (account.fraction || 0) - adjustment / rate * 100;
      const charge = Math.round(cents);
      account.cents += charge;
      account.fraction = cents - charge;
    }
    rev.today = today;
    rev.total += delta + adjustment;
    rev.hist[rev.hist.length - 1] += delta + adjustment;
    return adjustment;
  }

  // Payouts are transfers of an existing balance, not a loss or API charge.
  const available = (total, rate) => Math.max(0, Math.floor(total / rate * 100 + 1e-8));
  function parseCents(value) {
    const input = String(value).trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(input)) return 0;
    const [whole, fraction = ''] = input.replace(/,/g, '').split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(cents) ? cents : 0;
  }
  function transfer(state, cents, rate, id, now) {
    if (!Number.isSafeInteger(cents) || cents <= 0 || !Number.isFinite(rate) || rate <= 0 ||
        !Number.isFinite(state.rev.total) || cents > available(state.rev.total, rate) ||
        state.payouts.some(row => row.id === id)) return null;
    const dollars = cents / 100, units = Math.min(state.rev.total, dollars * rate);
    const row = { id, src: 'paypal', d: '모의 전송 완료', t: now, v: -units, usdDelta: -dollars };
    state.rev.total -= units;
    if (state.rev.total < rate * 1e-9) state.rev.total = 0;
    state.payouts = [row, ...state.payouts].slice(0, 50);
    state.ledger = [row, ...state.ledger].slice(0, 14);
    return row;
  }

  // Charge once per started interval with all three subscriptions exhausted.
  // Never backfill calls for a closed browser, or repeat a paid interval on reload.
  function meter(account, day, now, engines, net) {
    resetApi(account, day);
    const enabled = engines.length === 3 && engines.every(st => st.waitUntil > now);
    let charge = 0;
    if (enabled && now >= account.next) {
      const spendable = Math.max(0, Math.floor((net - MIN) * 100 + 1e-8));
      charge = Math.min(spendable, 1 + Math.floor(Math.max(0, net) / 40), 4);
    }
    if (charge) {
      account.cents += charge;
      account.next = now + interval;
    }
    return { enabled, charge };
  }

  // Compare new opportunities to the day's pace before placing any order.
  // Existing bets and contracts always settle at their original amounts.
  function canEnter(elapsed, net, pending, expected, goal) {
    const booked = net + pending;
    return booked < pace(elapsed, goal) && booked + expected <= goal + 4;
  }

  function pendingSports(entries) {
    return entries.reduce((sum, r) =>
      sum + Math.max(...r.stakes.map((stake, i) => stake * r.odds[i])) - r.total, 0);
  }

  // Estimate closed-tab work only for the time missed. Include today's
  // already posted income and open orders, even across a midnight boundary.
  function offline(gap, elapsed, net, pending, day, priorDay) {
    const goal = target(day);
    const past = Math.max(0, gap - elapsed);
    const crossed = day !== priorDay;
    const base = crossed ? 0 : Math.max(MIN, net);
    const start = crossed ? 0 : pace(elapsed - gap, goal);
    const room = Math.max(0, pace(elapsed, goal) - base - pending);
    const today = Math.max(crossed ? MIN : 0, Math.min(pace(elapsed, goal) - start, room));
    let prior = 0;
    if (crossed) {
      const priorGoal = target(priorDay);
      const priorStart = Date.parse(priorDay);
      const wholeDays = Math.max(0, Math.round((Date.parse(day) - priorStart) / DAY) - 1);
      const partial = Math.min(DAY, Math.max(0, past - wholeDays * DAY));
      prior = Math.min((priorGoal - MIN) * partial / DAY, Math.max(0, priorGoal - net));
      // Long absences include the individual targets of the intervening dates.
      for (let i = 1; i <= wholeDays; i++) {
        prior += target(new Date(priorStart + i * DAY).toISOString().slice(0, 10));
      }
    }
    return { today, total: prior + today };
  }
  return { target, pace, post, meter, canEnter, pendingSports, offline, available, parseCents, transfer };
})();
if (typeof module !== 'undefined') module.exports = Operations;
