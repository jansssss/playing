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
  assert.equal(op.meter(account, day, 1000, engines, 20).charge, 1);
  assert.equal(op.meter(account, day, 15999, engines, 20).charge, 0);
  const restored = JSON.parse(JSON.stringify(account));
  assert.equal(op.meter(restored, day, 16000, engines, 20).charge, 1);
  assert.equal(restored.cents, 2);
  assert.deepEqual(op.meter(restored, day, HOUR, engines, 20), {enabled:false,charge:0});
  assert.equal(restored.cents, 2);
});

test('오늘의 수익에 따라 비용이 달라지며 닫은 시간은 청구하지 않고 자정에는 일별 비용을 초기화', () => {
  const account = {};
  const first = op.meter(account, day, 0, engines, 30).charge;
  const next = op.meter(account, day, 1800000, engines, 130).charge;
  assert.ok(next > first);
  assert.equal(account.cents, first + next);
  assert.equal(op.meter({}, day, 0, engines, 199).charge, 4);
  const midnight = op.meter(account, '2026-12-19', 1801000, engines, 0);
  assert.equal(account.cents, midnight.charge);
  assert.equal(midnight.charge, 0);
  assert.equal(op.meter(account, '2026-12-19', 1801100, engines, 11).charge, 1);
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

test('한 달간 거래, 지연 정산, 고객 의뢰, API 비용과 홀짝 손익을 합산한 일별 분포', t => {
  let seed = 20261218;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const days = [];
  let tickets = [];
  for (let d = 1; d <= 31; d++) {
    let net = 10, lastPick = -300;
    const date = '2026-12-' + String(d).padStart(2, '0');
    const goal = op.target(date), account = {};
    const rev = { today: net, total: net, hist: [0], day: date };
    const add = amount => {
      op.post(rev, account, amount, 1);
      net = rev.today;
      assert.ok(net >= 10 && net <= 200);
    };
    const client = random() < .6 ? 240 + Math.floor(random()*540) : -1;
    for (let m = 0; m < 1440; m++) {
      const now = m * 60000, time = d * 1440 + m;
      if (client === m) add(40 + 14 * random());
      if (m % 16 === 0) {
        for (const r of tickets) if (r.end <= time) add(r.amount);
        tickets = tickets.filter(r => r.end > time);
      }
      if (m % 16 === 9 && net >= 10 && net < goal && m - lastPick >= 240) {
        add(random() < .5 ? 8 : -10);
        lastPick = m;
      }
      if (m % 16 < 12 && m % 16 !== 9 && m !== client) {
        const sports = m % 16 < 4, amount = sports ? 5 + 5 * random() : 1 + random() * 24;
        const reserved = tickets.reduce((s,ticket) => s + ticket.amount, 0);
        if (op.canEnter(now, net, reserved, amount, goal)) {
          if (sports) tickets.push({end:time + 18 + 170 * random(), amount});
          else add(amount);
        }
      }
      if (m % 300 < 35) {
        const capped = engines.map(st => ({waitUntil: now + st.waitUntil}));
        for (let s = 0; s < 60; s += 15) add(-op.meter(account,date,now+s*1000,capped,net).charge / 100);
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
