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

  // Months and days in local time: season start through playoffs, then the
  // main mid-season break. Ranges may cross the new year. Exact dates move
  // slightly each year, so these are typical calendars, not fixture lists.
  const seasons = {
    '프리미어리그': { on: ['08-15', '05-25'] },
    '라리가': { on: ['08-15', '05-31'], off: ['12-23', '01-02'] },
    '분데스리가': { on: ['08-22', '05-23'], off: ['12-22', '01-09'] },
    '세리에 A': { on: ['08-22', '05-31'], off: ['12-24', '12-26'] },
    '리그 1': { on: ['08-15', '05-23'], off: ['12-22', '01-02'] },
    '에레디비시': { on: ['08-08', '05-17'], off: ['12-22', '01-09'] },
    '포르투갈 1부': { on: ['08-08', '05-17'], off: ['12-24', '12-26'] },
    'K리그1': { on: ['02-21', '12-07'] },
    // From 2026-27 the J1 League runs August to May with a long winter break.
    'J1리그': { on: ['08-07', '05-30'], off: ['12-14', '02-19'] },
    '브라질 세리 A': { on: ['01-28', '12-06'] },
    'MLS': { on: ['02-21', '12-06'] },
    'NBA': { on: ['10-21', '06-20'] },
    'WNBA': { on: ['05-15', '10-20'] },
    'KBL': { on: ['10-03', '05-10'] },
    'WKBL': { on: ['11-15', '04-05'] },
    '유로리그': { on: ['10-01', '05-25'], off: ['12-24', '12-25'] },
    'KBO': { on: ['03-21', '10-31'] },
    'NPB': { on: ['03-27', '11-03'] },
    'MLB': { on: ['03-26', '11-05'] },
    'NHL': { on: ['10-07', '06-20'], off: ['12-24', '12-26'] },
    'NFL': { on: ['09-05', '02-12'] },
    'V리그 남자부': { on: ['10-18', '04-10'] },
    'V리그 여자부': { on: ['10-18', '04-10'] },
    '독일 HBL': { on: ['08-27', '06-15'], off: ['12-29', '02-05'] },
    'URC': { on: ['09-26', '06-14'] },
    'IPL': { on: ['03-20', '05-31'] },
    'BBL': { on: ['12-14', '01-25'] },
    'LCK': { on: ['01-14', '09-28'] },
    'LPL': { on: ['01-12', '09-15'] },
  };
  // `day` is a local YYYY-MM-DD key. Unknown leagues are always open.
  function inSeason(league, day) {
    const season = seasons[league];
    if (!season) return true;
    const date = day.slice(5);
    const within = ([from, to]) => from <= to ? date >= from && date <= to : date >= from || date <= to;
    return within(season.on) && !(season.off && within(season.off));
  }

  // Names are display labels only. Each row covers the same fixture and market.
  const sites = ['Pinnacle', 'bet365', 'Unibet', 'Betfair', 'William Hill', 'bwin', 'Betway', '888sport', 'Ladbrokes', 'Marathonbet'];
  const implied = odds => odds.reduce((s, o) => s + 1 / o, 0);

  function market(three) {
    const pool = sites.slice();
    const fair = three ? [int(30, 50) / 100, int(22, 30) / 100] : [int(34, 66) / 100];
    fair.push(1 - fair.reduce((a, b) => a + b));
    const wide = Math.random() < 0.55;
    return Array.from({ length: 5 }, (_, i) => {
      const book = pool.splice(int(0, pool.length - 1), 1)[0];
      const leg = i < fair.length ? i : int(0, fair.length - 1);
      // Each book slightly favors one outcome and spreads its own margin
      // over the rest. A single row always has positive overround.
      const offer = fair[leg] * (1 + (wide ? int(-35, -10) : int(6, 29)) / 1000);
      const scale = (1 + int(32, 65) / 1000 - offer) / (1 - fair[leg]);
      const odds = fair.map((p, j) => Math.round(100 / (j === leg ? offer : p * scale)) / 100);
      return { book, odds };
    });
  }

  function compare(quotes) {
    if (!quotes.length) return { books: [], odds: [], sum: Infinity, eligible: false };
    const winners = quotes[0].odds.map((_, i) =>
      quotes.reduce((best, row) => row.odds[i] > best.odds[i] ? row : best));
    const books = winners.map(row => row.book);
    const odds = winners.map((row, i) => row.odds[i]);
    const sum = implied(odds);
    const eligible = new Set(books).size >= 2 && sum < 1;
    return { books, odds, sum, eligible };
  }

  // For a common payout P, the net is P × (1 - sum(1/odds)).
  // Size the legs in cents before booking, with room for rounding each leg.
  function price(odds, targetCents = int(505, 994)) {
    const edge = 1 - implied(odds);
    if (!(edge > 0)) return null;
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
    if (ticket.books?.length !== ticket.odds.length || !ticket.books.every(Boolean) ||
        new Set(ticket.books).size < 2 || !(implied(ticket.odds) < 1)) return null;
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

  return { market, compare, implied, price, upgradePending, book, settleNext, inSeason, seasons };
})();
if (typeof module !== 'undefined') module.exports = Sports;
