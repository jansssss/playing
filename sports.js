'use strict';

// Local fixture clock and score generator. The dashboard alone posts the net
// result, at a project boundary, using the exact prices saved at execution.
const Sports = (() => {
  const minute = 60000;
  const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  // Typical elapsed minutes, trailing score range and winning margin.
  const profiles = {
    축구: [110, 0, 2, 3], 농구: [120, 71, 106, 19], 야구: [175, 0, 6, 6],
    아이스하키: [145, 0, 4, 4], 미식축구: [190, 10, 31, 17],
    배구: [105, 0, 2], 핸드볼: [80, 20, 31, 8], 럭비: [100, 10, 28, 14],
    크리켓: [215, 121, 190, 30], e스포츠: [115, 0, 1],
  };

  // For a common payout P, the net is P × (1 - sum(1/odds)).
  // Size the legs in cents before booking, with room for rounding each leg.
  function price(odds, targetCents = int(505, 994)) {
    const edge = 1 - odds.reduce((sum, o) => sum + 1 / o, 0);
    const payout = targetCents / edge;
    const cents = odds.map(o => Math.round(payout / o));
    const cost = cents.reduce((sum, c) => sum + c, 0);
    return { currency: 'USD', stakes: cents.map(c => c / 100), total: cost / 100 };
  }

  function upgradePending(state) {
    for (const r of state.pending) {
      if (r.currency !== 'USD') Object.assign(r, price(r.odds));
    }
  }

  function book(state, project, step, ticket, now) {
    const id = project + '/' + step;
    const existing = state.pending.find(r => r.id === id) || state.history.find(r => r.id === id);
    if (existing) return existing;
    const duration = profiles[ticket.sport][0] + int(-8, 15);
    // Mix live markets with fixtures that have yet to start.
    const wait = Math.random() < 0.55 ? int(18, 55) : duration + int(5, 45);
    const end = Math.ceil(now / minute + wait) * minute;
    const entry = { ...ticket, id, project, booked: now, start: end - duration * minute, end };
    state.pending.push(entry);
    state.pending.sort((a, b) => a.end - b.end);
    return entry;
  }

  function result(entry, now) {
    const { odds, stakes, sport, total } = entry;
    const weights = odds.map(o => 1 / o);
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    let index = 0;
    while (index < odds.length - 1 && (roll -= weights[index]) > 0) index++;
    const [, min, max, margin] = profiles[sport];
    const low = int(min, max);
    const high = margin ? low + int(1, margin) : max + 1;
    const score = index === 0 ? [high, low] : index === odds.length - 1 ? [low, high] : [low, low];
    const gross = stakes[index] * odds[index];
    const payout = entry.currency === 'USD' ? Math.round(gross * 100) / 100 : gross;
    const net = entry.currency === 'USD' ? Math.round((payout - total) * 100) / 100 : payout - total;
    return { ...entry, index, score, payout, net, settled: now };
  }

  // Pop just one ticket so each animated credit can be saved independently.
  function settleNext(state, now) {
    const entry = state.pending[0];
    if (!entry || entry.end > now) return null;
    const settled = result(entry, now);
    state.pending.shift();
    state.history.unshift(settled);
    if (state.history.length > 60) state.history.length = 60;
    return settled;
  }

  return { price, upgradePending, book, settleNext };
})();
if (typeof module !== 'undefined') module.exports = Sports;
