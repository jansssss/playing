'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { layout, route, visibleInput } = require('../network.js');

function labels(data, stage) {
  const { input, output } = route(data, stage);
  return [data.inputs[input]?.[0], data.outputs[output]];
}

test('시장 분석에서 단계가 섞이거나 반복돼도 같은 입력과 작업을 연결한다', () => {
  const market = layout('treasury');
  const stages = ['risk', 'liquidity', 'surebet', 'oddeven', 'spread', 'arb', 'basis', 'product', 'balance', 'pnl'];
  assert.equal(new Set(stages.map(stage => route(market, stage).input)).size, 10);
  assert.deepEqual(labels(market, 'spread'), ['거래소 호가', '차익 분석']);
  assert.deepEqual(labels(market, 'surebet'), ['경기 배당', '확률 분석']);
  assert.deepEqual(labels(market, 'balance'), ['체결 내역', '손익 정산']);
  assert.deepEqual(labels(market, 'spread'), ['거래소 호가', '차익 분석']);
});

test('고객 의뢰의 원본과 처리 자료가 프로젝트에 맞게 바뀐다', () => {
  assert.deepEqual(labels(layout('pdf'), 'scan'), ['스캔 이미지', '자료 처리']);
  assert.deepEqual(labels(layout('scrape'), 'crawl'), ['상품 정보', '자료 처리']);
  assert.deepEqual(labels(layout('research'), 'desk'), ['참고 문헌', '자료 처리']);
  assert.deepEqual(labels(layout('bugfix'), 'logs'), ['오류 로그', '자료 처리']);
});

test('모든 작업 경로는 유효한 출력을 가리키고 완료하면 강조가 해제된다', () => {
  for (const type of ['treasury', 'pdf', 'scrape', 'research', 'bugfix', 'audit']) {
    const data = layout(type);
    assert.equal(data.inputs.length, 10);
    assert.equal(data.outputs.length, 4);
    for (const [name, stages, output] of data.inputs) {
      assert.ok(data.outputs[output]);
      for (const key of stages.split(' ')) {
        assert.deepEqual(labels(data, key), [name, data.outputs[output]]);
      }
    }
    assert.deepEqual(labels(data, undefined), [undefined, undefined]);
  }
});

test('작은 화면은 현재 입력을 포함한 5개, 확대하면 전체 10개를 표시한다', () => {
  const indices = Array.from({ length: 10 }, (_, i) => i);
  for (const selected of indices) {
    const compact = indices.filter(i => visibleInput(i, selected, 164));
    assert.equal(compact.length, 5);
    assert.ok(compact.includes(selected));
    assert.deepEqual(compact.map(i => Math.floor(i / 2)), [0, 1, 2, 3, 4]);
    assert.ok(indices.every(i => visibleInput(i, selected, 165)));
  }
});
