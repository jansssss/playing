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
  const high = op.meter({}, day, 0, engines, 250).charge;
  assert.ok(high > next && high < 10000);
  const midnight = op.meter(account, '2026-12-19', 1801000, engines, 0);
  assert.equal(account.cents, midnight.charge);
  assert.equal(midnight.charge, 1);
});

test('실현 금액과 종료 대기 중인 스포츠 수익을 함께 고려해 추가 진입 제한', () => {
  const pending = op.pendingSports([{stakes:[50,50], odds:[2.1,2.1], total:100}]);
  assert.equal(pending, 5);
  assert.ok(op.canEnter(HOUR * 12, 57, 0, 12, 120));
  assert.ok(!op.canEnter(HOUR * 12, 57, pending, 12, 120));
  assert.ok(!op.canEnter(HOUR * 23, 110, 0, 22, 120));
});

test('오프라인 수익도 일별 속도를 따르고 날짜 전환 시 전날 수익을 오늘 몫과 분리', () => {
  const goal = op.target(day);
  assert.equal(op.offline(HOUR, 12 * HOUR, goal, 0, day, day).today, 0);
  assert.ok(Math.abs(op.offline(HOUR, 12 * HOUR, 0, 0, day, day).today - goal / 24) < 1e-10);
  const midnight = op.offline(2 * HOUR, HOUR, 200, 0, day, '2026-12-17');
  assert.ok(Math.abs(midnight.today - goal / 24) < 1e-10);
  assert.equal(midnight.total, midnight.today);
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
    let net = 0, lastPick = -300;
    const date = '2026-12-' + String(d).padStart(2, '0');
    const goal = op.target(date), account = {};
    const client = random() < .6 ? 240 + Math.floor(random()*540) : -1;
    for (let m = 0; m < 1440; m++) {
      const now = m * 60000, time = d * 1440 + m;
      if (client === m) net += 40 + 14 * random();
      if (m % 16 === 0) {
        for (const r of tickets) if (r.end <= time) net += r.amount;
        tickets = tickets.filter(r => r.end > time);
      }
      if (m % 16 === 9 && net >= 10 && net < goal && m - lastPick >= 240) {
        net += random() < .5 ? 8 : -10;
        lastPick = m;
      }
      if (m % 16 < 12 && m % 16 !== 9 && m !== client) {
        const sports = m % 16 < 4, amount = sports ? 5 + 5 * random() : 1 + random() * 24;
        const reserved = tickets.reduce((s,ticket) => s + ticket.amount, 0);
        if (op.canEnter(now, net, reserved, amount, goal)) {
          if (sports) tickets.push({end:time + 18 + 170 * random(), amount});
          else net += amount;
        }
      }
      if (m % 300 < 35) {
        const capped = engines.map(st => ({waitUntil: now + st.waitUntil}));
        for (let s = 0; s < 60; s += 15) net -= op.meter(account,date,now+s*1000,capped,net).charge / 100;
      }
    }
    days.push(net);
  }
  const mean = days.reduce((a,b) => a+b, 0)/days.length;
  const within = days.filter(x => x >= 100 && x <= 150).length;
  t.diagnostic('mean $' + mean.toFixed(2) + ', within range ' + within + '/31');
  assert.ok(mean >= 110 && mean <= 140);
  assert.ok(within >= 28);
});
