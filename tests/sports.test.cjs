'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sports = require('../sports.js');

const empty = () => ({ pending: [], history: [] });

test('두 사이트의 승패와 세 사이트의 승무패에서 결과별 최고 배당을 고른다', () => {
  const two = sports.compare([
    { book: 'bet365', odds: [2.10, 1.80] },
    { book: 'Pinnacle', odds: [1.85, 2.02] },
  ]);
  assert.deepEqual(two.books, ['bet365', 'Pinnacle']);
  assert.deepEqual(two.odds, [2.10, 2.02]);
  assert.equal(two.sum, 1 / 2.10 + 1 / 2.02);
  assert.ok(two.eligible);
  const three = sports.compare([
    { book: 'Unibet', odds: [2.1, 3.6, 3.5] },
    { book: 'Pinnacle', odds: [2.3, 3.2, 3.5] },
    { book: 'bet365', odds: [2.1, 3.1, 3.8] },
  ]);
  assert.deepEqual(three.books, ['Pinnacle', 'Unibet', 'bet365']);
  assert.deepEqual(three.odds, [2.3, 3.6, 3.8]);
  assert.ok(three.eligible);
});

test('단일 출처 및 확률 합 100% 이상인 조합은 주문 불가', () => {
  const s = empty();
  for (const quotes of [
    [{ book: 'A', odds: [2.1, 2.1] }],
    [{ book: 'A', odds: [2.1, 1.8] }, { book: 'A', odds: [1.8, 2.1] }],
    [{ book: 'A', odds: [2, 1.9] }, { book: 'B', odds: [1.9, 2] }],
    [{ book: 'A', odds: [1.99, 1.9] }, { book: 'B', odds: [1.9, 1.98] }],
  ]) {
    const best = sports.compare(quotes);
    assert.equal(best.eligible, false);
    if (best.sum >= 1) assert.equal(sports.price(best.odds), null);
    assert.equal(sports.book(s, 'X', 1, { sport: '농구', ...best }, 0), null);
  }
  assert.deepEqual(s, empty());
});

test('생성한 배당표는 사이트별로 차익이 없고 교차 체결한 가격과 출처가 정산까지 유지된다', () => {
  for (const three of [false, true]) {
    for (let i = 0; i < 500; i++) {
      const quotes = sports.market(three);
      assert.equal(new Set(quotes.map(q => q.book)).size, 5);
      for (const q of quotes) {
        assert.equal(q.odds.length, three ? 3 : 2);
        assert.ok(sports.implied(q.odds) > 1);
      }
      const { eligible, odds, books, sum } = sports.compare(quotes);
      assert.equal(eligible, sum < 1);
      if (!eligible) continue;
      const s = empty();
      const r = sports.book(s, 'X', i, { sport: three ? '축구' : '농구', odds, books, ...sports.price(odds) }, 0);
      const paid = sports.settleNext(JSON.parse(JSON.stringify(s)), r.end);
      assert.ok(paid.net >= 5 && paid.net < 10);
      for (const [j, name] of paid.books.entries()) {
        assert.equal(paid.odds[j], quotes.find(q => q.book === name).odds[j]);
        assert.equal(paid.odds[j], Math.max(...quotes.map(q => q.odds[j])));
      }
    }
  }
});

test('양방·삼방 모두 어느 결과에서든 센트 반올림 후 5달러 이상 10달러 미만', () => {
  for (const odds of [[1.54, 3.03], [2.06, 2.02], [2.04, 3.39, 5.10], [2.7, 3.6, 3.05]]) {
    for (let target = 505; target <= 994; target++) {
      const price = sports.price(odds, target);
      assert.equal(price.currency, 'USD');
      assert.equal(Math.round(price.total * 100), price.stakes.reduce((sum, v) => sum + Math.round(v * 100), 0));
      for (const [i, o] of odds.entries()) {
        const net = Math.round(price.stakes[i] * o * 100) - Math.round(price.total * 100);
        assert.ok(net >= 500 && net < 1000);
      }
    }
  }
});

test('이전 대기 주문만 한 번 재산정하고 종료 시각과 과거 정산 금액은 유지', () => {
  const s = empty();
  s.history.push({ id: 'old', net: 42 });
  const r = sports.book(s, 'A', 1, ticket('축구'), 0);
  const end = r.end;
  sports.upgradePending(s);
  const restored = JSON.parse(JSON.stringify(s));
  sports.upgradePending(restored);
  assert.deepEqual(restored, s);
  assert.deepEqual(s.history, [{id:'old', net:42}]);
  assert.equal(r.end, end);
  assert.equal(r.currency, 'USD');
  assert.equal(sports.settleNext(s, end - 1), null);
  const paid = sports.settleNext(s, end);
  assert.ok(paid.net >= 5 && paid.net < 10);
  assert.equal(paid.net, Math.round((paid.payout - paid.total) * 100) / 100);
});

function ticket(sport) {
  const odds = ['축구', '핸드볼', '럭비'].includes(sport) ? [2.7, 3.6, 3.05] : [1.85, 2.26];
  const sum = odds.reduce((s, o) => s + 1 / o, 0);
  return { sport, total: 1000, odds, books: ['Pinnacle', 'bet365', 'Unibet'].slice(0, odds.length), stakes: odds.map(o => 1000 / o / sum) };
}

test('체결 시 결과와 순손익 없음, 동일 프로젝트의 같은 단계는 한 번만 체결', () => {
  const s = empty();
  const first = sports.book(s, 'A', 1, ticket('축구'), 0);
  assert.equal(sports.book(s, 'A', 1, ticket('농구'), 1000), first);
  assert.equal(s.pending.length, 1);
  assert.equal(first.net, undefined);
  assert.equal(first.score, undefined);
  assert.ok(first.end >= 18 * 60000);
  assert.equal(sports.settleNext(s, first.end - 1), null);
  assert.equal(s.history.length, 0);
});

test('종료 순서대로 건별 정산, 중간에 다시 열어도 중복 없이 남은 건만 처리', () => {
  const s = empty();
  const future = sports.book(s, 'B', 2, ticket('배구'), 86400000);
  const late = sports.book(s, 'A', 2, ticket('농구'), 36000000);
  const early = sports.book(s, 'A', 1, ticket('축구'), 0);
  assert.equal(sports.settleNext(s, late.end).id, early.id);
  const saved = JSON.parse(JSON.stringify(s));
  assert.equal(sports.settleNext(saved, late.end).id, late.id);
  assert.equal(sports.settleNext(saved, late.end), null);
  assert.deepEqual(saved.history.map(r => r.id), [late.id, early.id]);
  assert.deepEqual(saved.pending, [future]);
  sports.book(saved, 'A', 1, ticket('축구'), 100);
  assert.equal(saved.pending.length, 1);
});

test('종목별 점수와 당첨 선택지 일치, 체결 당시 배분액 × 배당에서 총 주문액 차감', () => {
  const s = empty();
  for (const sport of ['축구','농구','야구','아이스하키','미식축구','배구','핸드볼','럭비','크리켓','e스포츠']) {
    for (let i = 0; i < 30; i++) {
      const t = ticket(sport);
      const entry = sports.book(s, sport, i, t, 0);
      const r = sports.settleNext(s, entry.end);
      const [h, a] = r.score;
      if (t.odds.length === 2) assert.notEqual(h, a);
      if (sport === '배구') assert.equal(Math.max(h, a), 3);
      if (sport === 'e스포츠') assert.equal(Math.max(h, a), 2);
      assert.equal(r.index, h > a ? 0 : h === a ? 1 : t.odds.length - 1);
      assert.equal(r.net, t.stakes[r.index] * t.odds[r.index] - t.total);
      assert.ok(r.net > 0);
    }
  }
  assert.equal(s.history.length, 60);
  assert.equal(s.pending.length, 0);
});

test('리그는 시즌 기간에만 열리고 연말 휴식기와 비시즌에는 닫힌다', () => {
  const open = (league, day) => sports.inSeason(league, day);
  // KBO는 겨울에 열리지 않고 3월 말 개막한다.
  assert.equal(open('KBO', '2026-12-23'), false);
  assert.equal(open('KBO', '2027-02-28'), false);
  assert.equal(open('KBO', '2027-04-15'), true);
  // 해를 넘기는 시즌과 겨울 휴식기
  assert.equal(open('프리미어리그', '2026-12-26'), true);
  assert.equal(open('NBA', '2027-01-03'), true);
  assert.equal(open('분데스리가', '2026-12-30'), false);
  assert.equal(open('분데스리가', '2027-01-20'), true);
  assert.equal(open('BBL', '2026-12-23'), true);
  assert.equal(open('BBL', '2027-03-01'), false);
  assert.equal(open('LCK', '2026-12-23'), false);
  assert.equal(open('K리그1', '2026-12-23'), false);
  // 이름이 없는 리그는 막지 않는다.
  assert.equal(open('없는 리그', '2026-12-23'), true);
});

test('어느 날짜에도 시즌 중인 리그가 남아 있다', () => {
  const names = Object.keys(sports.seasons);
  for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2028, 0, 1); t += 86400000) {
    const day = new Date(t).toISOString().slice(0, 10);
    assert.ok(names.filter(name => sports.inSeason(name, day)).length >= 5, day);
  }
});
