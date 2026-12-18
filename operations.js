'use strict';

// Local simulation only. Amounts in this module are USD, except for the
// integer cents kept by the API meter.
const Operations = (() => {
  const DAY = 86400000, interval = 15000;
  // A repeatable daily target leaves room on both sides for late settlements.
  function target(day) {
    let seed = 0;
    for (const c of day) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    return 110 + (seed >>> 0) % 31;
  }
  const pace = (elapsed, goal) => goal * Math.min(1, Math.max(0, elapsed / DAY));

  // Charge once per started interval with all three subscriptions exhausted.
  // Never backfill calls for a closed browser, or repeat a paid interval on reload.
  function meter(account, day, now, engines, net) {
    if (account.day !== day) Object.assign(account, { day, cents: 0, next: 0 });
    const enabled = engines.length === 3 && engines.every(st => st.waitUntil > now);
    let charge = 0;
    if (enabled && now >= account.next) {
      // Simulated API demand rises with daily earnings. Spread any unusually
      // large surplus over multiple calls instead of resetting the balance.
      charge = 1 + Math.min(3, Math.floor(Math.max(0, net) / 40))
        + Math.ceil(Math.max(0, net - 150) * 100 / 120);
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
    const today = Math.min(pace(Math.min(elapsed, gap), goal), Math.max(0, pace(elapsed, goal) - (past ? 0 : net) - pending));
    const priorGoal = target(priorDay);
    const prior = Math.floor(past / DAY) * 125 + Math.min(pace(past % DAY, priorGoal), Math.max(0, priorGoal - Math.max(net, 0)));
    return { today, total: prior + today };
  }
  return { target, pace, meter, canEnter, pendingSports, offline };
})();
if (typeof module !== 'undefined') module.exports = Operations;
