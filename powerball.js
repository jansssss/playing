'use strict';

const Powerball = (() => {
  const day = 86400000, period = 300000, kst = 9 * 3600000;
  const source = 'https://named.net/data/minigame/nball/powerball5/recent.json';
  const dateOf = t => new Date(t + kst).toISOString().slice(0, 10);
  const validBall = n => Number.isInteger(n) && n >= 0 && n <= 9;
  const parity = n => n % 2 ? '홀' : '짝';
  const key = r => 'N5/' + r.date + '/' + r.daily;
  const clock = t => new Date(t + kst).toISOString().slice(11, 19);

  // N Powerball runs at :04:35, :09:35, ... :59:35 KST. The feed may be
  // written a few seconds earlier. Stop new picks 15 seconds before the draw.
  function slot(date, daily) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const start = Date.parse(date + 'T00:00:00+09:00');
    if (!Number.isFinite(start) || dateOf(start) !== date || !Number.isInteger(daily) || daily < 1 || daily > 288) return null;
    const draw = start + daily * period - 25000;
    return { date, daily, time: clock(draw), draw, cutoff: draw - 15000, release: draw };
  }
  function next(now) {
    const target = now + 40000;
    return slot(dateOf(target), Math.floor(((target + kst) % day) / period) + 1);
  }
  function predict(records, project, now, stake, results = []) {
    const target = next(now);
    const existing = records.find(r => key(r) === key(target));
    if (existing) return existing;
    const history = (results.length ? results : records)
      .filter(r => validBall(r.ball) && r.draw <= now).slice(-40);
    const seq = history.map(r => r.ball % 2);
    const odd = seq.reduce((a, b) => a + b, 0);
    const side = odd * 2 === seq.length ? Math.floor(Math.random() * 2) : Number(odd * 2 > seq.length);
    const entry = { ...target, project, made: now, side, stake, ball: null, seq };
    records.push(entry);
    return entry;
  }
  const integer = v => (typeof v === 'string' && /^\d+$/.test(v)) ? Number(v) : Number.isSafeInteger(v) ? v : NaN;

  // Only accept the five-minute game. Validate number six against Named's
  // separate parity field, never against the general balls' sum.
  function parse(text) {
    const marker = 'Markdown Content:';
    if (text.startsWith('Title:') && text.includes(marker)) text = text.slice(text.indexOf(marker) + marker.length).trim();
    const data = JSON.parse(text);
    const rows = Array.isArray(data) ? data : [data];
    if (!rows.length || rows.length > 1000) throw Error('네임드 5분 회차 목록을 확인해 주세요.');
    const found = new Map();
    for (const r of rows) {
      const single = Array.isArray(r?.ball) && r.game_type_id === '2' && r.ball.length === 6;
      const stamp = single ? String(r.create_dt).replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3 $4:$5:$6') : r?.insert_time;
      const s = slot(single ? r.date : r?.reg_date, integer(r?.date_round));
      const round = integer(single ? r.times : r?.round);
      const ball = integer(single ? r.ball[5] : r?.powerball);
      const general = (single ? r.ball.slice(0, 5) : [1,2,3,4,5].map(i => r?.['ball_' + i])).map(integer);
      const written = Date.parse(String(stamp).replace(' ', 'T') + '+09:00');
      const sign = single ? r.pow_ball_oe : r?.powerball_odd_even;
      const expected = single ? parity(ball) : ball % 2 ? 'ODD' : 'EVEN';
      if (!s || !Number.isSafeInteger(round) || round < 1 || round % 1000 !== s.daily ||
          !validBall(ball) || sign !== expected || new Set(general).size !== 5 ||
          !general.every(n => Number.isInteger(n) && n >= 1 && n <= 28) ||
          !Number.isFinite(written) || Math.abs(written - s.draw) > 25000) {
        throw Error('네임드 N파워볼 5분의 회차·시간·번호·홀짝을 확인할 수 없습니다.');
      }
      const old = found.get(key(s));
      if (old && (old.ball !== ball || old.round !== round)) throw Error('같은 회차에 다른 결과가 있습니다.');
      found.set(key(s), { ...s, ball, round, general, written });
    }
    return found;
  }
  function match(records, found, now) {
    const changes = [];
    for (const r of records) {
      const actual = found.get(key(r));
      if (!actual || r.draw !== actual.draw || !Number.isFinite(r.made) || r.made >= Math.min(actual.cutoff, actual.written) ||
          now < Math.max(actual.draw, actual.written)) continue;
      if (validBall(r.ball)) {
        if (r.ball !== actual.ball) throw Error('이미 정산한 회차와 번호가 다릅니다. 기존 정산을 유지합니다.');
        continue;
      }
      const hit = r.side === actual.ball % 2;
      changes.push({ entry: r, ball: actual.ball, round: actual.round, hit, delta: hit ? r.stake * 0.96 : -r.stake });
    }
    return changes;
  }
  return { validBall, parity, next, key, predict, parse, match, source, clock };
})();
if (typeof module !== 'undefined') module.exports = Powerball;
