'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const op = require('../operations.js');
const HOUR = 3600000;
const day = '2026-12-18';
const engines = [1, 2, 3].map(x => ({waitUntil: x * HOUR}));

test('세 모델 한도에만 API 요금 발생, 재조회와 새로고침 중복 방지, 첫 복귀 시 중단', () => {
  const account = {};
  assert.equal(op.meter(account, day, 0, engines.slice(1)).enabled, false);
  const first = op.meter(account, day, 1000, engines).charge;
  assert.ok(first >= 7 && first <= 17, String(first));
  assert.equal(op.meter(account, day, 15999, engines).charge, 0);
  const restored = JSON.parse(JSON.stringify(account));
  const second = op.meter(restored, day, 16000, engines).charge;
  assert.ok(second >= 7 && second <= 17, String(second));
  assert.equal(restored.cents, first + second);
  assert.equal(restored.used, restored.cents);
  assert.deepEqual(op.meter(restored, day, HOUR, engines), {enabled: false, charge: 0, usage: null});
  assert.equal(restored.cents, first + second);
});

test('Fable 5.2 정가로 토큰 비용을 계산하고 시간당 약 30달러, 자정에 초기화', () => {
  assert.deepEqual(op.FABLE, {input: 8, output: 40, cacheRead: 0.2});
  assert.equal(op.usageCost({cacheRead: 1e6, input: 0, output: 0}), 0.2);
  assert.equal(op.usageCost({cacheRead: 0, input: 1e6, output: 0}), 8);
  assert.equal(op.usageCost({cacheRead: 0, input: 0, output: 1e6}), 40);
  assert.deepEqual(op.usage(4242), op.usage(4242));
  const account = {};
  let cost = 0;
  for (let t = 0; t < HOUR; t += 15000) {
    const {usage} = op.meter(account, day, t, engines);
    cost += op.usageCost(usage);
  }
  assert.ok(account.cents >= 2500 && account.cents <= 3200, String(account.cents));
  // Sub-cent usage carries over, so whole-cent charges match the token cost.
  assert.equal(account.cents, Math.floor(cost * 100 + 1e-9));
  assert.ok(account.tokens.cacheRead > account.tokens.input && account.tokens.input > account.tokens.output);
  const later = engines.map(st => ({waitUntil: st.waitUntil + 5 * HOUR}));
  const midnight = op.meter(account, '2026-12-19', HOUR + 1000, later);
  assert.equal(account.cents, midnight.charge);
  assert.equal(account.used, midnight.charge);
});

test('API 사용료는 하루 최소 10달러 보정 없이 오늘 수익을 마이너스까지 낮춘다', () => {
  const rate = 600;
  const rev = {today: 12 * rate, total: 500 * rate, hist: [0], day};
  const account = {};
  let spent = 0;
  for (let t = 0; t < HOUR; t += 15000) {
    const {charge} = op.meter(account, day, t, engines);
    spent += charge;
    assert.equal(op.post(rev, account, -charge / 100 * rate, rate), 0);
  }
  assert.ok(rev.today < 0);
  assert.ok(Math.abs(rev.today - (12 * rate - spent / 100 * rate)) < 1e-6);
  assert.ok(Math.abs(rev.total - (500 * rate - spent / 100 * rate)) < 1e-6);
  // Other losses still stop at $10 before API usage is taken off.
  const before = rev.today;
  assert.ok(Math.abs(op.post(rev, account, -5 * rate, rate) - 3 * rate) < 1e-6);
  assert.ok(Math.abs(rev.today - (before - 2 * rate)) < 1e-6);
});

test('실현 금액과 종료 대기 중인 스포츠 수익을 함께 고려해 추가 진입 제한', () => {
  const pending = op.pendingSports([{stakes:[50,50], odds:[2.1,2.1], total:100}]);
  assert.equal(pending, 5);
  assert.ok(op.canEnter(HOUR * 12, 62, 0, 12, 120));
  assert.ok(!op.canEnter(HOUR * 12, 62, pending, 12, 120));
  assert.ok(!op.canEnter(HOUR * 23, 110, 0, 22, 120));
});

test('오프라인 수익도 일별 속도를 따르고 날짜 전환 시 전날 수익을 오늘 몫과 분리', () => {
  const goal = op.target(day);
  assert.equal(op.offline(HOUR, 12 * HOUR, goal, 0, day, day).today, 0);
  assert.ok(Math.abs(op.offline(HOUR, 12 * HOUR, 10, 0, day, day).today - (goal - 10) / 24) < 1e-10);
  const midnight = op.offline(2 * HOUR, HOUR, 200, 0, day, '2026-12-17');
  assert.ok(Math.abs(midnight.today - op.pace(HOUR, goal)) < 1e-10);
  assert.equal(midnight.total, midnight.today);
  const longGap = op.offline(49 * HOUR, HOUR, 200, 0, day, '2026-12-15');
  assert.equal(longGap.total, longGap.today + op.target('2026-12-16') + op.target('2026-12-17'));
});

test('한 달간 거래, 지연 정산, 고객 의뢰와 Fable 5.2 API 비용을 합산한 일별 분포', t => {
  let seed = 20261218;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const days = [];
  let tickets = [];
  for (let d = 1; d <= 31; d++) {
    let net = 10;
    const date = '2026-12-' + String(d).padStart(2, '0');
    const goal = op.target(date), account = {};
    const rev = { today: net, total: net, hist: [0], day: date };
    const add = amount => {
      op.post(rev, account, amount, 1);
      net = rev.today;
      // The floor holds before metered API usage, the cap after it.
      const base = net + (account.used || 0) / 100;
      assert.ok(base >= 10 - 1e-9 && net <= 200 + 1e-9);
    };
    const client = random() < .6 ? 240 + Math.floor(random()*540) : -1;
    for (let m = 0; m < 1440; m++) {
      const now = m * 60000, time = d * 1440 + m;
      if (client === m) add(40 + 14 * random());
      if (m % 16 === 0) {
        for (const r of tickets) if (r.end <= time) add(r.amount);
        tickets = tickets.filter(r => r.end > time);
      }
      if (m % 16 < 12 && m !== client) {
        const sports = m % 16 < 4, amount = sports ? 5 + 5 * random() : 1 + random() * 24;
        const reserved = tickets.reduce((s,ticket) => s + ticket.amount, 0);
        if (op.canEnter(now, net, reserved, amount, goal)) {
          if (sports) tickets.push({end:time + 18 + 170 * random(), amount});
          else add(amount);
        }
      }
      // All three models wait about 31% of the day.
      if (m % 300 < 93) {
        const capped = engines.map(st => ({waitUntil: now + st.waitUntil}));
        for (let s = 0; s < 60; s += 15) add(-op.meter(account,date,now+s*1000,capped).charge / 100);
      }
    }
    days.push(net);
  }
  const mean = days.reduce((a,b) => a+b, 0)/days.length;
  t.diagnostic('mean $' + mean.toFixed(2) + ', min $' + Math.min(...days).toFixed(2) + ', max $' + Math.max(...days).toFixed(2));
  assert.ok(Math.min(...days) < 50 && Math.max(...days) > 160);
  assert.ok(new Set(days.map(Math.round)).size > 15);
});

test('일자별 목표는 10~200달러이고 같은 날짜에는 바뀌지 않는다', () => {
  const goals = new Set();
  for (let i = 0; i < 2000; i++) {
    const date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0,10);
    const goal = op.target(date);
    goals.add(goal);
    assert.ok(goal >= 10 && goal <= 200);
    assert.equal(op.target(date), goal);
    assert.equal(op.pace(0, goal), 10);
    assert.equal(op.pace(24 * HOUR, goal), goal);
  }
  assert.ok(goals.has(10) && goals.has(200));
});

test('200달러 초과분만 API에 추가하며 새로고침 시 중복 차감하지 않는다', () => {
  const rate = 620.25;
  const rev = { today: 190 * rate, total: 900 * rate, hist: [0], day };
  const api = { day, cents: 36, next: 100 };
  assert.equal(op.post(rev, api, 23 * rate, rate), -13 * rate);
  assert.equal(rev.today, 200 * rate);
  assert.equal(rev.total, 910 * rate);
  assert.equal(rev.hist[0], 10 * rate);
  assert.equal(api.cents, 1336);
  assert.equal(op.post(rev, api, 0, rate), 0);
  assert.equal(api.cents, 1336);
  assert.equal(op.post(rev, api, 5 * rate, rate), -5 * rate);
  assert.equal(api.cents, 1836);
  assert.equal(rev.total, 910 * rate);
  rev.day = '2026-12-19';
  rev.today = 0;
  assert.equal(op.post(rev, api, 0, rate), 10 * rate);
  assert.equal(api.cents, 0);
  assert.equal(rev.today, 10 * rate);
});

test('PayPal 800달러 전송은 누적 잔액에서만 한 번 차감하고 내역을 보존한다', () => {
  const rate = 580.5;
  const state = { rev: { total: 1200 * rate, today: 180 * rate, hist: [7] }, ledger: [], payouts: [] };
  const row = op.transfer(state, op.parseCents('800.00'), rate, 'P1', 101);
  assert.equal(row.src, 'paypal');
  assert.equal(row.d, '전송 완료');
  assert.equal(row.usdDelta, -800);
  assert.equal(row.v, -800 * rate);
  assert.equal(state.ledger[0], row);
  assert.deepEqual(state.rev, { total: 400 * rate, today: 180 * rate, hist: [7] });
  const saved = JSON.parse(JSON.stringify(state));
  assert.equal(op.transfer(saved, 100, rate, 'P1', 102), null);
  assert.equal(op.transfer(saved, 40001, rate, 'P2', 103), null);
  assert.equal(saved.payouts.length, 1);
  assert.equal(op.transfer(saved, op.available(saved.rev.total, rate), rate, 'P2', 104).usdDelta, -400);
  assert.equal(saved.rev.total, 0);
  assert.equal(saved.payouts[1].usdDelta, -800);
});

test('전송은 올바른 양수 달러 금액을 센트 단위로 받는다', () => {
  for (const value of ['', '0', '-1', '0.001', '1e3', 'Infinity', '1,00', '8달러', '1.2.0']) {
    assert.equal(op.parseCents(value), 0);
  }
  assert.equal(op.parseCents('1,234.5'), 123450);
  assert.equal(op.parseCents('0.01'), 1);
  assert.equal(op.parseCents('800'), 80000);
});
