'use strict';

// A route joins one input, the engine running the current step and one task.
// Keep this mapping independent of the order (and repetition) of project steps.
const AgentFlow = (() => {
  const market = {
    title: '시장 분석',
    inputs: [
      ['운용 자금', 'risk', 0], ['가용 잔액', 'liquidity', 0],
      ['경기 배당', 'surebet', 1], ['추첨 기록', 'oddeven', 1],
      ['거래소 호가', 'spread mm', 2], ['교차 환율', 'arb', 2],
      ['현물·선물', 'basis', 2], ['상품 시세', 'product', 2],
      ['체결 내역', 'balance', 3], ['손익 원장', 'pnl', 3],
    ],
    outputs: ['한도 점검', '확률 분석', '차익 분석', '손익 정산'],
  };
  const materials = {
    pdf: ['원본 문서', '스캔 이미지', '거래 내역'],
    scrape: ['수집 주소', '상품 정보', '가격 자료'],
    bugfix: ['오류 로그', '소스 코드', '수정 이력'],
    research: ['참고 문헌', '시장 통계', '분석 자료'],
    audit: ['자산 목록', '점검 기록', '감사 자료'],
  };
  function layout(tpl) {
    if (tpl === 'treasury') return market;
    const [source, data, result] = materials[tpl] || ['원본 파일', '입력 자료', '작업 결과'];
    return {
      title: '고객 의뢰',
      inputs: [
        ['의뢰 내용', 'plan', 0], ['작업 범위', 'scope', 0],
        [source, 'review logs desk unlock', 1], ['표본 자료', 'pilot', 1],
        [data, 'scan deskew crawl match codefix size', 1],
        [result, 'convert reconcile elastic nonce sig cagr', 1],
        ['예외 항목', 'exception revise', 2], ['검수 기준', 'signoff', 2],
        ['작업 파일', 'export write auto', 1], ['납품 목록', 'deliver', 3],
      ],
      outputs: ['작업 기획', '자료 처리', '품질 검수', '최종 납품'],
    };
  }

  function route(data, key) {
    let input = data.inputs.findIndex(row => row[1].split(' ').includes(key));
    // A specialist client step uses the project's processed data.
    if (input < 0 && key && data !== market) input = 5;
    return { input, output: data.inputs[input]?.[2] };
  }

  function visibleInput(index, selected, height) {
    if (height >= 165) return true;
    // On shallow phone panels show one node per pair, favoring the active one.
    return index % 2 ? selected === index : selected !== index + 1;
  }

  // Abstract marks only: the names stay in the DOM for screen readers, the
  // panel shows shapes. All artwork is original and local.
  const glyphs = [
    ['#85b9ff', '<circle cx="10" cy="10" r="5.5"/><circle class="dot" cx="10" cy="10" r="1.7"/>'],
    ['#a0a5ff', '<path d="M10 3.6l6.4 6.4-6.4 6.4-6.4-6.4z"/>'],
    ['#7cd9eb', '<path d="M10 3.8l5.4 3.1v6.2L10 16.2l-5.4-3.1V6.9z"/>'],
    ['#ecb4fe', '<path d="M10 4.4l5.8 10H4.2z"/>'],
    ['#f5b37b', '<rect x="5.2" y="5.2" width="9.6" height="9.6" rx="1.6"/>'],
    ['#6fe0c1', '<circle cx="10" cy="10" r="5.8"/><circle cx="10" cy="10" r="2.6"/>'],
    ['#98baff', '<path d="M10 4.2v11.6M4.2 10h11.6"/>'],
    ['#ebacbf', '<path d="M10 4l5.9 4.3-2.3 6.9H6.4L4.1 8.3z"/>'],
    ['#b4bccf', '<circle cx="10" cy="10" r="5.5" stroke-dasharray="2 2.6"/><circle class="dot" cx="15.5" cy="10" r="1.6"/>'],
    ['#78d3d4', '<path d="M10 3.6l6.4 6.4-6.4 6.4-6.4-6.4z"/><path class="dot" d="M10 7.6l2.4 2.4-2.4 2.4-2.4-2.4z"/>'],
  ];
  // Larger sigils for the tasks; the inner group turns slowly.
  const sigils = [
    '<circle cx="20" cy="20" r="15.5" stroke-dasharray="1.6 3.4" class="faint"/><g class="spin"><circle cx="20" cy="20" r="9.5"/><circle class="dot" cx="29.5" cy="20" r="2.1"/><circle class="dot" cx="10.5" cy="20" r="1.3"/></g><circle class="dot core" cx="20" cy="20" r="2.4"/>',
    '<path d="M20 4.5l13.4 7.75v15.5L20 35.5 6.6 27.75v-15.5z" class="faint"/><g class="spin"><path d="M20 20v-8.6M20 20l7.45 4.3M20 20l-7.45 4.3"/><circle class="dot" cx="20" cy="11.4" r="1.7"/><circle class="dot" cx="27.45" cy="24.3" r="1.7"/><circle class="dot" cx="12.55" cy="24.3" r="1.7"/></g><circle class="dot core" cx="20" cy="20" r="2.2"/>',
    '<rect x="7.5" y="7.5" width="25" height="25" rx="2.5" class="faint"/><g class="spin"><path d="M20 9.2L30.8 20 20 30.8 9.2 20z"/><path d="M20 14.6l5.4 5.4-5.4 5.4-5.4-5.4z" class="faint"/></g><circle class="dot core" cx="20" cy="20" r="2"/>',
    '<circle cx="20" cy="20" r="15.5" class="faint"/><circle cx="20" cy="20" r="12" stroke-dasharray="5 2.6"/><g class="spin"><path d="M20 12.2l6.8 11.7H13.2z"/></g><circle class="dot core" cx="20" cy="20" r="1.9"/>',
  ];
  const node = (label, i, svg, style = '') =>
    `<div class="flow-node" role="listitem" data-i="${i}" style="${style}">${svg}<span class="sr">${label}</span></div>`;
  // Fixed per-node offsets keep the orbit loose but stable between frames.
  const depth = i => 1 - .12 * ((i * .618 + .31) % 1);
  const wobble = i => ((i * .377 + .2) % 1 - .5) * 6;

  // Angles that split an elliptical arc into equal lengths, so marks on a flat
  // orbit do not bunch up at its middle.
  function arc(rx, ry, span, count) {
    const steps = 96, a = span * Math.PI / 180, at = s => -a + 2 * a * s / steps, length = [0];
    for (let s = 1; s <= steps; s++) {
      length.push(length[s - 1] + Math.hypot(rx * (Math.cos(at(s)) - Math.cos(at(s - 1))), ry * (Math.sin(at(s)) - Math.sin(at(s - 1)))));
    }
    return Array.from({ length: count }, (_, i) => {
      const target = length[steps] * (count > 1 ? i / (count - 1) : .5);
      const s = Math.max(1, length.findIndex(v => v >= target - 1e-9));
      const part = length[s] - length[s - 1];
      return at(s - 1 + (part ? (target - length[s - 1]) / part : 0));
    });
  }

  function create(root) {
    const inputs = root.querySelector('.flow-inputs'), outputs = root.querySelector('.flow-outputs');
    const lines = root.querySelector('#flowLines'), hub = root.querySelector('.flow-hub');
    const engine = root.querySelector('#flowEngine');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let data, selected = -1;

    // Place the marks on a loose orbit around the hub, then draw curves from
    // each mark into the hub. Particles follow the same paths.
    function connect() {
      if (root.hidden || !data) return;
      const box = root.getBoundingClientRect(), core = hub.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const W = box.width, H = box.height;
      const cx = core.left - box.left + core.width / 2, cy = core.top - box.top + core.height / 2;
      const scale = Math.min(1.6, Math.max(.8, W / 520));
      const pad = Math.max(6, Math.min(26, H * .05));
      function orbit(column, incoming, span) {
        const marks = [...column.children].filter(c => !c.hidden);
        const size = marks[0]?.offsetWidth || 0;
        const ry = Math.max(0, Math.min(cy, H - cy) - pad - size / 2);
        const rx = Math.max(0, (incoming ? cx : W - cx) - pad - size / 2);
        const edge = (incoming ? core.left - 4 : core.right + 4) - box.left;
        const angles = arc(rx, ry, span, marks.length);
        const points = marks.map((mark, i) => {
          const k = +mark.dataset.i;
          const phi = angles[i] + wobble(k) * Math.PI / 180;
          const r = incoming ? depth(k) : 1 - (1 - depth(k)) * .5;
          const x = cx + (incoming ? -1 : 1) * rx * r * Math.cos(phi), y = cy + ry * r * Math.sin(phi);
          mark.style.left = `${x}px`;
          mark.style.top = `${y}px`;
          return [x, y, mark];
        });
        const gradient = root.querySelector(incoming ? '#flowIn' : '#flowOut');
        const far = points.length ? (incoming ? Math.min : Math.max)(...points.map(p => p[0])) : edge;
        gradient.setAttribute('x1', incoming ? far : edge);
        gradient.setAttribute('x2', incoming ? edge : far);
        const mesh = points.slice(1).map(([x, y], i) => `M${points[i][0]} ${points[i][1]}L${x} ${y}`).join('');
        const routes = points.map(([x, y, mark], i) => {
          const spread = (points.length > 1 ? i / (points.length - 1) - .5 : 0) * core.height * .8;
          const bend = Math.max(14, Math.abs(edge - x) * .45) * (incoming ? 1 : -1);
          const lead = `${x + (cx - x) * .4} ${y + (cy - y) * .4}`;
          const d = incoming
            ? `M${x} ${y} C${lead} ${edge - bend} ${cy + spread} ${edge} ${cy + spread}`
            : `M${edge} ${cy + spread} C${edge - bend} ${cy + spread} ${lead} ${x} ${y}`;
          const active = mark.hasAttribute('aria-current');
          const duration = (1.6 + Math.hypot(edge - x, cy - y) / 145) * (active ? .75 : 1);
          const count = reducedMotion.matches ? 0 : active ? 3 : 2;
          const particles = Array.from({ length: count }, (_, j) => {
            const delay = -duration * ((i * .381 + j / count) % 1);
            return `<circle class="signal" r="${scale * (active ? 1.75 : 1.1)}"><animateMotion path="${d}" dur="${duration}s" begin="${delay}s" repeatCount="indefinite"/></circle>`;
          }).join('');
          return `<g class="${active ? 'active' : ''}"><path d="${d}" stroke="url(#${gradient.id})"/>${particles}</g>`;
        }).join('');
        return (mesh ? `<path class="mesh" d="${mesh}"/>` : '') + routes;
      }
      lines.innerHTML = orbit(inputs, true, 64) + orbit(outputs, false, 50);
    }

    function resize() {
      if (root.hidden) return;
      const height = root.clientHeight;
      [...inputs.children].forEach((mark, i) => { mark.hidden = !visibleInput(i, selected, height); });
      connect();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    observer.observe(hub);
    reducedMotion.addEventListener('change', connect);

    function select(key) {
      const { input, output } = route(data, key);
      selected = input;
      for (const mark of root.querySelectorAll('[aria-current]')) mark.removeAttribute('aria-current');
      if (input >= 0) {
        inputs.children[input].setAttribute('aria-current', 'step');
        outputs.children[output].setAttribute('aria-current', 'step');
      }
      resize();
    }
    function start(project) {
      data = layout(project.tpl);
      inputs.innerHTML = data.inputs.map(([label], i) => {
        const [color, art] = glyphs[i % glyphs.length];
        const svg = `<svg aria-hidden="true" viewBox="0 0 20 20">${art}</svg>`;
        return node(label, i, svg, `--c:${color};--k:${(.78 + .22 * depth(i * 3 + 1)).toFixed(2)}`);
      }).join('');
      outputs.innerHTML = data.outputs.map((label, i) =>
        node(label, i, `<svg aria-hidden="true" viewBox="0 0 40 40">${sigils[i % sigils.length]}</svg>`)).join('');
      root.querySelector('#flowJob').textContent = data.title;
      root.querySelector('#flowId').textContent = project.id;
      root.classList.remove('sealed', 'faded');
      root.hidden = false;
      engine.textContent = '준비 중';
      select(project.plan[project.done]);
    }
    return {
      start, select,
      engine(name) { engine.textContent = name; },
      payout() {
        if (reducedMotion.matches) return;
        const mark = outputs.querySelector('[aria-current]');
        mark?.animate([{ borderColor: '#ffdb87', boxShadow: '0 0 0 4px #ffd27a2e, 0 0 22px #f9bb4699' }, {}], 1400);
      },
      seal() { engine.textContent = '완료'; root.classList.add('sealed'); },
      fade() { root.classList.add('faded'); },
      hide() { root.hidden = true; lines.replaceChildren(); },
      size() { return data.inputs.length + 1 + data.outputs.length; },
    };
  }
  return { create, layout, route, visibleInput };
})();
if (typeof module !== 'undefined') module.exports = AgentFlow;
