'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sports = require('../sports.js');

const empty = () => ({ pending: [], history: [] });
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
  return { sport, total: 1000, odds, stakes: odds.map(o => 1000 / o / sum) };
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
