'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const pb = require('../powerball.js');

const at = time => Date.parse('2026-12-17T' + time + '+09:00');
const row = {
  reg_date: '2026-12-17', date_round: '195', round: '6350195',
  ball_1: '7', ball_2: '16', ball_3: '26', ball_4: '15', ball_5: '8',
  sum_odd_even: 'EVEN', powerball: '5', powerball_odd_even: 'ODD',
  insert_time: '2026-12-17 16:14:33',
};
const read = value => pb.parse(JSON.stringify(value));
const results = read([row]);
const pick = () => pb.predict([], 'test', at('16:12:00'), 10);

test('KST 하루 288회, 추첨 15초 전 마감 및 날짜 변경', () => {
  assert.equal(pb.next(at('00:00:00')).time, '00:04:35');
  assert.equal(pb.next(at('00:04:19')).daily, 1);
  assert.equal(pb.next(at('00:04:20')).daily, 2);
  assert.equal(pb.next(at('23:59:19')).daily, 288);
  assert.equal(pb.key(pb.next(at('23:59:20'))), 'N5/2026-12-18/1');
});

test('원본 목록, Reader 응답과 단건 결과 모두 일반볼 합 대신 마지막 공을 사용', () => {
  const wrapped = 'Title: \nURL Source: ' + pb.source + '\nMarkdown Content:\n' + JSON.stringify([row]);
  const single = {date: row.reg_date, date_round: 195, times: row.round, game_type_id: '2',
    ball: [7,16,26,15,8,5], pow_ball_oe: '홀', def_ball_oe: '짝', create_dt: '20261217161433'};
  assert.deepEqual(pb.parse(wrapped), results);
  assert.deepEqual(read(single), results);
  assert.equal(results.get(pb.key(pick())).ball, 5);
  assert.throws(() => read({...single, game_type_id: '1'}));
});

test('확인된 과거 번호로만 예측하고 같은 회차는 한 번만 저장', () => {
  const records = [];
  const history = [...results.values(), {ball: 2, draw: at('16:19:35')}];
  const entry = pb.predict(records, 'a', at('16:15:00'), 10, history);
  assert.equal(entry.side, 1);
  assert.deepEqual(entry.seq, [1]);
  assert.equal(pb.predict(records, 'b', at('16:16:00'), 10), entry);
  assert.equal(records.length, 1);
});

test('공개 전, 다른 날짜, 마감 후 저장된 예측은 정산하지 않음', () => {
  const r = pick();
  assert.deepEqual(pb.match([r], results, at('16:14:34')), []);
  assert.deepEqual(pb.match([{...r, date:'2026-12-16'}, {...r, made:r.cutoff},
    {...r, daily:194}, {...r, draw:r.draw + 1}], results, at('16:15:00')), []);
});

test('10달러 베팅 시 적중 +8달러, 미적중 -10달러, 새로고침 후 중복 정산 방지', () => {
  for (const side of [0, 1]) {
    const r = {...pick(), side};
    const [change] = pb.match([r], results, r.draw);
    assert.equal(change.hit, side === 1);
    assert.equal(change.delta, side ? 8 : -10);
    const saved = JSON.parse(JSON.stringify([{...r, ball:change.ball}]));
    assert.deepEqual(pb.match(saved, results, r.draw + 1000), []);
    assert.throws(() => pb.match(saved, read({...row, powerball:'7'}), r.draw));
  }
});

test('전날 288회 파워볼 0은 짝으로 판정', () => {
  const found = read({...row, reg_date:'2026-12-16', date_round:'288', round:'6349288',
    powerball:'0', powerball_odd_even:'EVEN', insert_time:'2026-12-16 23:59:33'});
  const r = pb.predict([], null, at('00:00:00') - 60000, 10);
  assert.equal(pb.match([{...r, side:0}], found, at('00:00:00'))[0].hit, true);
});

test('번호, 회차, 시각, 홀짝 오류 및 같은 회차의 상충 결과 거부', () => {
  for (const bad of [{powerball:''}, {powerball:'10'}, {powerball:null}, {ball_1:'8'},
    {powerball_odd_even:'EVEN'}, {round:'6350196'}, {date_round:'289'},
    {insert_time:'2026-12-17 16:09:33'}, {reg_date:'2026-02-30'}]) {
    assert.throws(() => read({...row, ...bad}));
  }
  assert.throws(() => read([row, {...row, powerball:'7'}]));
  assert.throws(() => read({date:row.reg_date, dailyRound:195, powerball:5}));
});
