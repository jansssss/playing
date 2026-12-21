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
    // On shallow phone panels show one card per pair, favoring the active one.
    return index % 2 ? selected === index : selected !== index + 1;
  }

  // Small, original line icons and miniature diagrams. All artwork is local.
  const icons = [
    ['#85b9ff', 'M3 6h14v10H3zM3 6l11-3v3M17 10h-5v3h5'],
    ['#a0a5ff', 'M3 16V9h3v7zM9 16V4h3v12zM15 16V7h2v9z'],
    ['#7cd9eb', 'M4 4h12v12H4zM4 8h12M8 8v8M4 12h12'],
    ['#ecb4fe', 'M3 9a7 7 0 1 1 1 5M3 4v5h5M10 6v4l3 2'],
    ['#f5b37b', 'M5 3v14M3 7h4v6H3zM14 3v14M12 5h4v5h-4z'],
    ['#6fe0c1', 'M3 7h14l-4-4M17 13H3l4 4'],
    ['#98baff', 'M3 14l5-6 4 3 5-7M3 5l5 9 4-2 5 4'],
    ['#ebacbf', 'M3 6l7-3 7 3-7 3zM3 10l7 3 7-3M3 14l7 3 7-3'],
    ['#b4bccf', 'M6 3H4v14h12V3h-2M7 2h6v3H7zM7 11l2 2 4-5'],
    ['#78d3d4', 'M4 3h12v14H4zM7 7h6M7 10h6M7 13h3'],
  ];
  const charts = [
    '<circle cx="27" cy="20" r="15" stroke-dasharray="2 3"/><circle cx="27" cy="20" r="10" fill="#528bf622"/><path d="M16 11l11 9 11-7M27 20v13"/><g><circle cx="16" cy="11"/><circle cx="38" cy="13"/><circle cx="27" cy="33"/><circle cx="27" cy="20"/></g>',
    '<path d="M9 20l18-11h18M9 20h36M9 20l18 11h18" stroke-dasharray="2 3" opacity=".48"/><path d="M9 20L27 9h18"/><g><circle cx="27" cy="9"/><circle cx="27" cy="20" opacity=".45"/><circle cx="27" cy="31" opacity=".45"/><circle cx="9" cy="20"/></g>',
    '<path d="M5 35L49 5H5Z" fill="#579bff26" stroke="none"/><path d="M5 35L49 5"/><g><circle cx="10" cy="20"/><circle cx="13" cy="10"/><circle cx="21" cy="15"/><circle cx="28" cy="8"/><circle cx="37" cy="25" opacity=".42"/><circle cx="44" cy="18" opacity=".42"/><circle cx="26" cy="30" opacity=".42"/><circle cx="16" cy="23"/></g>',
    '<path d="M4 13h11v15H4zM7 18h5M7 22h4M15 20h6m13 0h6M40 15h10m-10 5h7m-7 5h5"/><rect x="21" y="13" width="13" height="14" rx="3" fill="#5997fe2e"/><path d="M24 20l2 2 5-5" stroke="#edf5ff"/>',
  ];
  const icon = ([color, path]) => `<svg aria-hidden="true" viewBox="0 0 20 20" style="color:${color}"><path d="${path}"/></svg>`;
  const chart = i => `<svg aria-hidden="true" viewBox="0 0 54 40">${charts[i]}</svg>`;

  function create(root) {
    const inputs = root.querySelector('.flow-inputs'), outputs = root.querySelector('.flow-outputs');
    const lines = root.querySelector('#flowLines'), hub = root.querySelector('.flow-hub');
    const engine = root.querySelector('#flowEngine');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let data, selected = -1;

    // Anchor curves to rendered cards, including after zoom, rotation or font load.
    // The particles follow the same cubic path in both directions of the fan.
    function connect() {
      if (root.hidden || !data) return;
      const box = root.getBoundingClientRect(), core = hub.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const cy = core.top - box.top + core.height / 2;
      const scale = Math.min(1.6, Math.max(.8, box.width / 520));
      function fan(column, incoming) {
        const cards = [...column.children].filter(c => !c.hidden);
        const edge = (incoming ? core.left : core.right) - box.left;
        const gradient = root.querySelector(incoming ? '#flowIn' : '#flowOut');
        return cards.map((card, i) => {
          const rect = card.getBoundingClientRect();
          const x = (incoming ? rect.right : rect.left) - box.left;
          const y = rect.top - box.top + rect.height / 2;
          const spread = (i / (cards.length - 1) - .5) * core.height * .91;
          const [x1, y1, x2, y2] = incoming ? [x, y, edge, cy + spread] : [edge, cy + spread, x, y];
          if (!i) {
            gradient.setAttribute('x1', x1);
            gradient.setAttribute('x2', x2);
          }
          const bend = (x2 - x1) * .4;
          const d = `M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
          const active = card.hasAttribute('aria-current');
          const duration = (1.6 + Math.hypot(x2 - x1, y2 - y1) / 145) * (active ? .75 : 1);
          const count = reducedMotion.matches ? 0 : active ? 3 : 2;
          const particles = Array.from({ length: count }, (_, j) => {
            const delay = -duration * ((i * .381 + j / count) % 1);
            return `<circle class="signal" r="${scale * (active ? 1.75 : 1.1)}"><animateMotion path="${d}" dur="${duration}s" begin="${delay}s" repeatCount="indefinite"/></circle>`;
          }).join('');
          return `<g class="${active ? 'active' : ''}"><path d="${d}" stroke="url(#${gradient.id})"/><circle cx="${x}" cy="${y}" r="${scale * 1.85}"/>${particles}</g>`;
        }).join('');
      }
      lines.innerHTML = fan(inputs, true) + fan(outputs, false);
    }

    function resize() {
      if (root.hidden) return;
      const height = root.clientHeight;
      [...inputs.children].forEach((card, i) => { card.hidden = !visibleInput(i, selected, height); });
      connect();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    observer.observe(hub);
    reducedMotion.addEventListener('change', connect);

    function select(key) {
      const { input, output } = route(data, key);
      selected = input;
      for (const node of root.querySelectorAll('[aria-current]')) node.removeAttribute('aria-current');
      if (input >= 0) {
        inputs.children[input].setAttribute('aria-current', 'step');
        outputs.children[output].setAttribute('aria-current', 'step');
      }
      resize();
    }
    function start(project) {
      data = layout(project.tpl);
      inputs.innerHTML = data.inputs.map(([label], i) =>
        `<div class="flow-card" role="listitem">${icon(icons[i])}${label}</div>`).join('');
      outputs.innerHTML = data.outputs.map((label, i) =>
        `<div class="flow-card" role="listitem">${label}${chart(i)}</div>`).join('');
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
        const card = outputs.querySelector('[aria-current]');
        card?.animate([{ borderColor: '#ffdb87', boxShadow: '0 0 18px #f9bb464f' }, {}], 1400);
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
