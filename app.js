'use strict';
(() => {
  /* =====================================================================
   * utilities
   * ===================================================================== */
  const $ = (s, r = document) => r.querySelector(s);
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NF = new Intl.NumberFormat('en-US');
  const NF1 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const NF2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmt = (n) => (n < 0 ? '−' : '') + NF.format(Math.abs(n));
  const sn = (n) => (n < 0 ? '−' + Math.abs(n) : String(n));
  const snf = (v, d) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const hex8 = (n) => (n >>> 0).toString(16).padStart(8, '0');
  const usd = (v, d = 4) => {
    if (d === 2) return '$' + NF2.format(v);
    const i = Math.floor(v), f = Math.floor((v - i) * 10 ** d + 1e-7);
    return '$' + NF.format(i) + '.' + String(Math.min(f, 10 ** d - 1)).padStart(d, '0');
  };
  // Preserve the existing simulation units, including saved balances and active contracts.
  const KRW_PER_UNIT = 30000 / 13500;
  const FXR = { cur: 'USD', rate: 1353.5 };
  // Each exchange holds a $5,000 reserve. Coin arbitrage trades the full
  // reserve. Powerball picks are funded from today’s earnings.
  const RESERVE_USD = 5000, PB_STAKE_USD = 10;
  const usdUnits = (v) => v * FXR.rate / KRW_PER_UNIT;
  // Keep historical quote conversion and the client minimum for saved contracts.
  const CLIENT_KRW_PER_POINT = 8000, CLIENT_MIN_NET_KRW = 50000;
  const krwUnits = (w) => w / KRW_PER_UNIT;
  const dAuto = (v) => (Math.abs(v) < 1 ? 4 : 2);
  const won = (w) => { const a = Math.abs(w); return (w < 0 ? '−' : '') + '₩' + (a >= 100 ? NF.format(Math.round(a)) : a >= 1 ? NF1.format(a) : NF2.format(a)); };
  const money = (v, d) => {
    const krw = v * KRW_PER_UNIT, dollars = Math.abs(krw) / FXR.rate;
    if (FXR.cur === 'KRW') return won(krw);
    const precision = dollars < 0.01 ? (dollars > 0 && dollars < 0.0001 ? 6 : 4) : d ?? dAuto(dollars);
    return (v < 0 ? '−' : '') + usd(dollars, precision);
  };
  const M = (v, d) => `<span class="m" data-units="${v}" data-d="${d ?? 'a'}">${money(v, d)}</span>`;
  const dollarMarkup = dollars => `<span class="m" data-usd="${dollars}">${money(usdUnits(dollars))}</span>`;
  // The balance uses the rate at posting. Keep the original dollar amount
  // alongside it so a subsequent FX refresh cannot change a historical bet.
  const postedMoney = (units, dollars) =>
    money(FXR.cur === 'USD' && Number.isFinite(dollars) ? usdUnits(dollars) : units);
  const SUPS = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const SUBS = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
  const sup = (s) => String(s).replace(/\d/g, (c) => SUPS[c]);
  const sub = (s) => String(s).replace(/\d/g, (c) => SUBS[c]);
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; };
  const modpow = (b, e, m) => { let r = 1; b %= m; while (e > 0) { if (e % 2 === 1) r = (r * b) % m; b = (b * b) % m; e = Math.floor(e / 2); } return r; };
  const modinv = (a, m) => {
    let r0 = m, r1 = ((a % m) + m) % m, t0 = 0, t1 = 1;
    while (r1) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; }
    return ((t0 % m) + m) % m;
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const textLen = (html) => html.replace(/<[^>]*>/g, '').length;
  const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const randHex = (n) => { let s = ''; for (let i = 0; i < n; i++) s += ((Math.random() * 16) | 0).toString(16); return s; };
  const sumStr = (arr) => arr.map((v, i) => (i === 0 ? sn(v) : v < 0 ? ` − ${-v}` : ` + ${v}`)).join('');
  const fmtClock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
  const fmtShort = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h${pad(m)}m` : `${m}m${pad(s % 60)}s`; };
  const fmtMMSS = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600); return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
  const fmtDur = (ms) => {
    const s = Math.round(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
    return d ? `${d}d ${h % 24}h` : h ? `${h}h ${pad(m % 60)}m` : `${m}m ${pad(s % 60)}s`;
  };
  const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : (n / 1e3).toFixed(1) + 'K');

  /* =====================================================================
   * SHA-256 (synchronous, ASCII input) — used for real proof-of-work
   * ===================================================================== */
  const SHA = (() => {
    const K = new Uint32Array(64), H0 = new Uint32Array(8);
    for (let c = 2, n = 0; n < 64; c++) {
      let prime = true;
      for (let d = 2; d * d <= c; d++) if (c % d === 0) { prime = false; break; }
      if (!prime) continue;
      if (n < 8) H0[n] = (Math.pow(c, 1 / 2) * 4294967296) | 0;
      K[n++] = (Math.pow(c, 1 / 3) * 4294967296) | 0;
    }
    const W = new Uint32Array(64), H = new Uint32Array(8), M1 = new Uint32Array(16);
    function compress(M, o) {
      for (let i = 0; i < 16; i++) W[i] = M[o + i];
      for (let i = 16; i < 64; i++) {
        const a = W[i - 15], b = W[i - 2];
        const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const mj = (a & b) ^ (a & c) ^ (b & c);
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + S0 + mj) | 0;
      }
      H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    /** returns a shared Uint32Array(8) — copy it if you need to keep it */
    function hash(str) {
      const len = str.length, nb = (len + 72) >> 6;
      const M = nb === 1 ? M1.fill(0) : new Uint32Array(nb * 16);
      for (let i = 0; i < len; i++) M[i >> 2] |= (str.charCodeAt(i) & 255) << (24 - ((i & 3) << 3));
      M[len >> 2] |= 0x80 << (24 - ((len & 3) << 3));
      M[nb * 16 - 1] = len * 8;
      H.set(H0);
      for (let o = 0; o < M.length; o += 16) compress(M, o);
      return H;
    }
    const toHex = (h) => { let s = ''; for (let i = 0; i < 8; i++) s += hex8(h[i]); return s; };
    return { hash, toHex, hex: (str) => toHex(hash(str)) };
  })();

  function merkle(hashes) {
    if (!hashes.length) return '0'.repeat(64);
    let lvl = hashes.slice();
    while (lvl.length > 1) {
      const nx = [];
      for (let i = 0; i < lvl.length; i += 2) nx.push(SHA.hex(lvl[i] + (lvl[i + 1] ?? lvl[i])));
      lvl = nx;
    }
    return lvl[0];
  }

  /* =====================================================================
   * number theory helpers
   * ===================================================================== */
  const SIEVE_N = 1000000;
  const composite = new Uint8Array(SIEVE_N + 1);
  for (let i = 2; i * i <= SIEVE_N; i++) if (!composite[i]) for (let j = i * i; j <= SIEVE_N; j += i) composite[j] = 1;
  const primesIn = (lo, hi) => { const out = []; for (let i = Math.max(2, lo); i <= hi; i++) if (!composite[i]) out.push(i); return out; };
  const P_FACTOR = primesIn(1009, 8999);
  const P_MOD = primesIn(100003, 999983);
  const P_DLOG = primesIn(10007, 99991);
  const P_EC = P_DLOG.filter((p) => p % 4 === 3);

  // Pollard rho on n < 2^26.3 (all products stay below 2^53)
  function rho(n) {
    for (;;) {
      const c = randInt(1, 25);
      let x = 2, y = 2, d = 1, it = 0;
      const f = (v) => (v * v + c) % n;
      while (d === 1 && it < 200000) { x = f(x); y = f(f(y)); d = gcd(x - y, n); it++; }
      if (d !== 1 && d !== n) return { d, c, it };
    }
  }

  class Q {
    constructor(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; this.n = n / g; this.d = d / g; }
    add(o) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
    text() { return this.d === 1 ? sn(this.n) : `${sn(this.n)}/${this.d}`; }
    html() { return this.d === 1 ? sn(this.n) : `${this.n < 0 ? '−' : ''}<span class="frac"><span>${Math.abs(this.n)}</span><span>${this.d}</span></span>`; }
  }

  function polyHTML(c, v = 'x') {
    let s = '';
    for (let k = c.length - 1; k >= 0; k--) {
      const a = c[k]; if (!a) continue;
      s += s ? (a < 0 ? ' − ' : ' + ') : (a < 0 ? '−' : '');
      const abs = Math.abs(a);
      s += (abs === 1 && k > 0 ? '' : abs) + (k === 0 ? '' : `<i>${v}</i>` + (k > 1 ? `<sup>${k}</sup>` : ''));
    }
    return s || '0';
  }
  function polyText(c, v = 'x') {
    let s = '';
    for (let k = c.length - 1; k >= 0; k--) {
      const a = c[k]; if (!a) continue;
      s += s ? (a < 0 ? ' − ' : ' + ') : (a < 0 ? '−' : '');
      const abs = Math.abs(a);
      s += (abs === 1 && k > 0 ? '' : abs) + (k === 0 ? '' : v + (k > 1 ? sup(k) : ''));
    }
    return s || '0';
  }
  function linHTML(co, vars = ['x', 'y', 'z']) {
    let s = '';
    co.forEach((c, k) => {
      if (!c) return;
      s += s ? (c < 0 ? ' − ' : ' + ') : (c < 0 ? '−' : '');
      s += (Math.abs(c) === 1 ? '' : Math.abs(c)) + `<i>${vars[k]}</i>`;
    });
    return s || '0';
  }
  function antiText(c) {
    let s = '';
    for (let k = c.length - 1; k >= 0; k--) {
      if (!c[k]) continue;
      const q = new Q(c[k], k + 1), an = Math.abs(q.n), xv = 'x' + (k + 1 > 1 ? sup(k + 1) : '');
      s += s ? (q.n < 0 ? ' − ' : ' + ') : (q.n < 0 ? '−' : '');
      s += q.d === 1 ? (an === 1 ? xv : an + xv) : `${an === 1 ? '' : an}${xv}/${q.d}`;
    }
    return s || '0';
  }
  const det3 = (A) =>
    A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) -
    A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) +
    A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  const matHTML = (A, cls) => `<span class="mat ${cls}">${A.flat().map((v) => `<span>${sn(v)}</span>`).join('')}</span>`;

  /* =====================================================================
   * task generators — every answer is actually computed
   *   math · crypto · market · agent
   * ===================================================================== */
  const GEN = {
    modexp() {
      const m = pick(P_MOD), a = randInt(2, 997), e = randInt(100000, 2000000000);
      let r = 1, b = a % m, x = e; const pw = [];
      while (x > 0) {
        if (x % 2 === 1) r = (r * b) % m;
        b = (b * b) % m; x = Math.floor(x / 2);
        if (pw.length < 3) pw.push(b);
      }
      const bits = e.toString(2), pc = bits.replace(/0/g, '').length, red = e % (m - 1), r2 = modpow(a, red, m);
      return {
        key: 'MODEXP', ko: '모듈러 거듭제곱', en: 'square-and-multiply',
        expr: `${a}<sup>${e}</sup><span class="op">mod</span>${fmt(m)}`,
        steps: [
          `e = ${fmt(e)} = 0b${bits}`,
          `square-and-multiply · ${bits.length} rounds · popcount ${pc}`,
          `a^(2^k) mod m → ${pw.map(fmt).join(', ')}, …`,
          `Fermat reduction: e mod (m − 1) = ${fmt(red)}`,
          `${a}^${fmt(red)} mod ${fmt(m)} = ${fmt(r2)} · cross-check ✓`,
        ],
        answer: `≡ ${fmt(r)}`, answerText: String(r),
        cand: () => fmt(randInt(1, m - 1)),
      };
    },

    factor() {
      let p = pick(P_FACTOR), q = pick(P_FACTOR);
      while (q === p) q = pick(P_FACTOR);
      const n = p * q, { d, c, it } = rho(n);
      const lo = Math.min(d, n / d), hi = Math.max(d, n / d);
      return {
        key: 'FACTOR', ko: '소인수분해', en: 'Pollard ρ',
        expr: `${fmt(n)} = <i>p</i> · <i>q</i>`,
        steps: [
          `N = ${fmt(n)} · √N ≈ ${Math.sqrt(n).toFixed(3)}`,
          `Pollard ρ · f(x) = x² + ${c} mod N`,
          `Floyd cycle detection · ${fmt(it)} iterations`,
          `gcd(|x − y|, N) = ${fmt(d)}`,
          `N / ${fmt(d)} = ${fmt(n / d)}`,
          `Miller–Rabin: ${fmt(lo)} prime ✓ · ${fmt(hi)} prime ✓`,
        ],
        answer: `= ${fmt(lo)} × ${fmt(hi)}`, answerText: `${lo}x${hi}`,
        cand: () => `${fmt(pick(P_FACTOR))} × ${fmt(randInt(1000, 9999))}`,
      };
    },

    quadratic() {
      let r1 = randInt(-14, 14), r2 = randInt(-14, 14);
      while (r2 === r1) r2 = randInt(-14, 14);
      const a = randInt(1, 7), b = -a * (r1 + r2), c = a * r1 * r2;
      const D = b * b - 4 * a * c, sD = Math.sqrt(D), fac = 4 * a * c;
      const lo = Math.min(r1, r2), hi = Math.max(r1, r2);
      return {
        key: 'QUAD', ko: '이차방정식', en: 'quadratic formula',
        expr: `${polyHTML([c, b, a])} = 0`,
        steps: [
          `a = ${sn(a)}, b = ${sn(b)}, c = ${sn(c)}`,
          `D = b² − 4ac = ${fmt(b * b)} ${fac < 0 ? '+ ' + fmt(-fac) : '− ' + fmt(fac)} = ${fmt(D)}`,
          `√D = ${sD}`,
          `x = (−b ± √D) / 2a = (${sn(-b)} ± ${sD}) / ${2 * a}`,
          `Vieta: x₁ + x₂ = ${sn(r1 + r2)} · x₁·x₂ = ${sn(r1 * r2)} ✓`,
        ],
        answer: `<i>x</i> ∈ { ${sn(lo)}, ${sn(hi)} }`, answerText: `${lo},${hi}`,
        cand: () => `${sn(randInt(-20, 20))}, ${sn(randInt(-20, 20))}`,
      };
    },

    det() {
      const A = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randInt(-9, 9)));
      const minor = (j) => {
        const c = [0, 1, 2].filter((x) => x !== j);
        return A[1][c[0]] * A[2][c[1]] - A[1][c[1]] * A[2][c[0]];
      };
      const cof = [0, 1, 2].map((j) => (j % 2 ? -1 : 1) * minor(j));
      const terms = cof.map((cj, j) => A[0][j] * cj);
      const det = terms.reduce((s, v) => s + v, 0);
      const pos = A[0][0] * A[1][1] * A[2][2] + A[0][1] * A[1][2] * A[2][0] + A[0][2] * A[1][0] * A[2][1];
      const neg = A[0][2] * A[1][1] * A[2][0] + A[0][0] * A[1][2] * A[2][1] + A[0][1] * A[1][0] * A[2][2];
      return {
        key: 'DET3', ko: '행렬식', en: 'cofactor expansion',
        expr: `<span class="op">det</span>${matHTML(A, 'c3')}`,
        steps: [
          ...[0, 1, 2].map((j) => `a₁${sub(j + 1)}·C₁${sub(j + 1)} = ${sn(A[0][j])} · (${sn(cof[j])}) = ${sn(terms[j])}`),
          `Σ = ${sumStr(terms)} = ${sn(det)}`,
          `Sarrus: (${sn(pos)}) − (${sn(neg)}) = ${sn(pos - neg)} ✓`,
        ],
        answer: `= ${sn(det)}`, answerText: String(det),
        cand: () => sn(randInt(-999, 999)),
      };
    },

    integral() {
      const deg = randInt(2, 4);
      const c = Array.from({ length: deg + 1 }, () => randInt(-9, 9));
      if (!c[deg]) c[deg] = randInt(1, 7);
      const a = randInt(-3, 2), b = a + randInt(1, 4);
      const F = (x) => c.reduce((s, ck, k) => s.add(new Q(ck * Math.pow(x, k + 1), k + 1)), new Q(0));
      const Fb = F(b), Fa = F(a), I = Fb.sub(Fa);
      const f = (x) => c.reduce((s, ck, k) => s + ck * Math.pow(x, k), 0);
      const N = 64, h = (b - a) / N;
      let sm = f(a) + f(b);
      for (let i = 1; i < N; i++) sm += (i % 2 ? 4 : 2) * f(a + i * h);
      sm *= h / 3;
      const exact = I.n / I.d, err = Math.abs(sm - exact);
      return {
        key: 'INTEG', ko: '정적분', en: 'antiderivative · Simpson',
        expr: `<span class="bigop"><span class="lim">${sn(b)}</span><span class="bo">∫</span><span class="lim">${sn(a)}</span></span>(${polyHTML(c)}) <i>dx</i>`,
        steps: [
          `F(x) = ${antiText(c)} + C`,
          `F(${sn(b)}) = ${Fb.text()}`,
          `F(${sn(a)}) = ${Fa.text()}`,
          `F(${sn(b)}) − F(${sn(a)}) = ${I.text()}`,
          `Simpson n=64 → ${snf(sm, 8)} · |Δ| ${err < 1e-11 ? '< 1e−11' : '= ' + err.toExponential(2).replace('-', '−')}`,
        ],
        answer: `= ${I.html()}${I.d !== 1 ? ` <span class="approx">≈ ${snf(exact, 6)}</span>` : ''}`,
        answerText: I.text(),
        cand: () => snf(exact + rand(-1, 1) * Math.max(1, Math.abs(exact)), 4),
      };
    },

    system() {
      let A, D;
      do {
        A = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randInt(-7, 7)));
        D = det3(A);
      } while (D === 0 || A.some((r) => r.filter(Boolean).length < 2));
      const X = [randInt(-9, 9), randInt(-9, 9), randInt(-9, 9)];
      const B = A.map((r) => r[0] * X[0] + r[1] * X[1] + r[2] * X[2]);
      const Dk = [0, 1, 2].map((k) => det3(A.map((r, i) => r.map((v, j) => (j === k ? B[i] : v)))));
      const nm = ['x', 'y', 'z'];
      return {
        key: 'LINSYS', ko: '연립방정식', en: "Cramer's rule",
        expr: `<span class="sys">${A.map((r, i) => `<span>${linHTML(r)} = ${sn(B[i])}</span>`).join('')}</span>`,
        steps: [
          `Δ = det A = ${sn(D)}`,
          ...[0, 1, 2].map((k) => `Δ${nm[k]} = ${sn(Dk[k])} → ${nm[k]} = Δ${nm[k]} / Δ = ${sn(X[k])}`),
          `residual ‖Ax − b‖ = 0 ✓`,
        ],
        answer: `(<i>x</i>, <i>y</i>, <i>z</i>) = (${X.map(sn).join(', ')})`, answerText: X.join(','),
        cand: () => `(${[0, 0, 0].map(() => sn(randInt(-12, 12))).join(', ')})`,
      };
    },

    gcd() {
      const g = randInt(101, 99991);
      const m1 = randInt(10000, 90000);
      let m2 = randInt(10000, 90000);
      while (gcd(m1, m2) !== 1) m2 = randInt(10000, 90000);
      let a = g * m1, b = g * m2;
      if (a < b) [a, b] = [b, a];
      const lines = [];
      let x = a, y = b;
      while (y) { const q = Math.floor(x / y), r = x % y; lines.push(`${fmt(x)} = ${fmt(q)}·${fmt(y)} + ${fmt(r)}`); x = y; y = r; }
      const shown = lines.length > 6 ? [...lines.slice(0, 4), `⋯ ${lines.length - 5} more steps`, lines[lines.length - 1]] : lines;
      return {
        key: 'GCD', ko: '최대공약수', en: 'Euclidean algorithm',
        expr: `<span class="op">gcd</span>(${fmt(a)}, ${fmt(b)})`,
        steps: [...shown, `lcm = a·b / gcd = ${fmt((a / g) * b)}`],
        answer: `= ${fmt(g)}`, answerText: String(g),
        cand: () => fmt(randInt(100, 99999)),
      };
    },

    inverse() {
      const m = pick(P_MOD), a = randInt(1000, m - 1);
      let r0 = m, r1 = a, t0 = 0, t1 = 1;
      const qs = [];
      while (r1) {
        const q = Math.floor(r0 / r1);
        [r0, r1] = [r1, r0 - q * r1];
        [t0, t1] = [t1, t0 - q * t1];
        qs.push(q);
      }
      const inv = ((t0 % m) + m) % m, s = (1 - t0 * a) / m;
      return {
        key: 'MODINV', ko: '모듈러 역원', en: 'extended Euclid',
        expr: `${fmt(a)}<sup>−1</sup><span class="op">mod</span>${fmt(m)}`,
        steps: [
          `extended Euclid on (${fmt(m)}, ${fmt(a)})`,
          `${qs.length} division steps · q = [${qs.slice(0, 6).join(', ')}${qs.length > 6 ? ', …' : ''}]`,
          `Bézout: (${fmt(s)})·${fmt(m)} + (${fmt(t0)})·${fmt(a)} = 1`,
          `t = ${fmt(t0)} → ${fmt(inv)} (mod ${fmt(m)})`,
          `verify: ${fmt(a)} × ${fmt(inv)} mod ${fmt(m)} = ${(a * inv) % m} ✓`,
        ],
        answer: `≡ ${fmt(inv)}`, answerText: String(inv),
        cand: () => fmt(randInt(1, m - 1)),
      };
    },

    dlog() {
      for (;;) {
        const p = pick(P_DLOG), g = randInt(2, p - 2), xt = randInt(1000, p - 2), h = modpow(g, xt, p);
        const m = Math.ceil(Math.sqrt(p - 1));
        const tbl = new Map();
        let e = 1;
        for (let j = 0; j < m; j++) { if (!tbl.has(e)) tbl.set(e, j); e = (e * g) % p; }
        const fac = modpow(g, p - 1 - m, p);
        let gamma = h, I = -1, J = -1;
        for (let i = 0; i <= m; i++) {
          if (tbl.has(gamma)) { I = i; J = tbl.get(gamma); break; }
          gamma = (gamma * fac) % p;
        }
        const x = I * m + J;
        if (I < 0 || x <= 0 || modpow(g, x, p) !== h) continue;
        return {
          key: 'DLOG', ko: '이산 로그', en: 'baby-step giant-step',
          expr: `${g}<sup><i>x</i></sup> ≡ ${fmt(h)} <span class="op">(mod ${fmt(p)})</span>`,
          steps: [
            `m = ⌈√(p − 1)⌉ = ${m}`,
            `baby steps g^j, 0 ≤ j < ${m} · table ${tbl.size} entries`,
            `g^(−m) ≡ ${fmt(fac)} (mod ${fmt(p)})`,
            `giant steps γ ← γ·g^(−m) · hit at i = ${I}, j = ${J}`,
            `x = i·m + j = ${I}·${m} + ${J} = ${fmt(x)}`,
            `verify: ${g}^${x} mod ${fmt(p)} = ${fmt(modpow(g, x, p))} ✓`,
          ],
          answer: `<i>x</i> = ${fmt(x)}`, answerText: String(x),
          cand: () => fmt(randInt(1, p - 2)),
        };
      }
    },

    eigen() {
      const l1 = randInt(-9, 9);
      let l2 = randInt(-9, 9);
      while (l2 === l1) l2 = randInt(-9, 9);
      const k = randInt(-3, 3), l = randInt(-3, 3);
      const P = [[1 + k * l, k], [l, 1]], Pi = [[1, -k], [-l, 1 + k * l]];
      const PD = [[P[0][0] * l1, P[0][1] * l2], [P[1][0] * l1, P[1][1] * l2]];
      const A = [
        [PD[0][0] * Pi[0][0] + PD[0][1] * Pi[1][0], PD[0][0] * Pi[0][1] + PD[0][1] * Pi[1][1]],
        [PD[1][0] * Pi[0][0] + PD[1][1] * Pi[1][0], PD[1][0] * Pi[0][1] + PD[1][1] * Pi[1][1]],
      ];
      const tr = A[0][0] + A[1][1], dt = A[0][0] * A[1][1] - A[0][1] * A[1][0], disc = tr * tr - 4 * dt, sq = Math.sqrt(disc);
      const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
      return {
        key: 'EIGEN', ko: '고유값', en: 'characteristic polynomial',
        expr: `<span class="op">eig</span>${matHTML(A, 'c2 br')}`,
        steps: [
          `tr A = ${sn(tr)} · det A = ${sn(dt)}`,
          `p(λ) = ${polyText([dt, -tr, 1], 'λ')}`,
          `Δ = tr² − 4·det = ${fmt(disc)} · √Δ = ${sq}`,
          `λ = (${sn(tr)} ± ${sq}) / 2`,
          `v(${sn(l1)}) = (${sn(P[0][0])}, ${sn(P[1][0])}) · v(${sn(l2)}) = (${sn(P[0][1])}, ${sn(P[1][1])}) · (A − λI)v = 0 ✓`,
        ],
        answer: `λ ∈ { ${sn(hi)}, ${sn(lo)} }`, answerText: `${hi},${lo}`,
        cand: () => `${sn(randInt(-12, 12))}, ${sn(randInt(-12, 12))}`,
      };
    },

    series() {
      const p = pick([1, 2, 3]), n = randInt(300, 9999);
      const S = p === 1 ? (n * (n + 1)) / 2 : p === 2 ? (n * (n + 1) * (2 * n + 1)) / 6 : Math.pow((n * (n + 1)) / 2, 2);
      const form = p === 1 ? 'n(n+1)/2' : p === 2 ? 'n(n+1)(2n+1)/6' : '[n(n+1)/2]²';
      const subst = p === 1 ? `${n}·${n + 1}/2` : p === 2 ? `${n}·${n + 1}·${2 * n + 1}/6` : `(${n}·${n + 1}/2)²`;
      let chk = 0;
      for (let k = 1; k <= 10; k++) chk += Math.pow(k, p);
      return {
        key: 'SERIES', ko: '급수의 합', en: 'Faulhaber formula',
        expr: `<span class="bigop"><span class="lim">${n}</span><span class="bo">∑</span><span class="lim"><i>k</i>=1</span></span><i>k</i>${p > 1 ? `<sup>${p}</sup>` : ''}`,
        steps: [
          `closed form: Σk${p > 1 ? sup(p) : ''} = ${form}`,
          `n = ${fmt(n)}`,
          `= ${subst}`,
          `partial check: S(10) = ${chk} ✓`,
          `exact integer · ${String(S).length} digits`,
        ],
        answer: `= ${fmt(S)}`, answerText: String(S),
        cand: () => fmt(Math.floor(S * rand(0.3, 1.7))),
      };
    },

    fib() {
      const n = randInt(1000000, 2000000000), m = pick([1000000007, 998244353, 1000003]);
      const Mb = BigInt(m), bits = n.toString(2), trace = [];
      let a = 0n, b = 1n, k = 0;
      const marks = new Set([Math.floor(bits.length / 2), Math.floor((bits.length * 3) / 4)]);
      for (let idx = 0; idx < bits.length; idx++) {
        const c = (a * ((2n * b - a + Mb) % Mb)) % Mb;
        const d = (a * a + b * b) % Mb;
        k *= 2;
        if (bits[idx] === '1') { a = d; b = (c + d) % Mb; k += 1; } else { a = c; b = d; }
        if (marks.has(idx)) trace.push([k, a]);
      }
      return {
        key: 'FIB', ko: '피보나치 모듈러', en: 'fast doubling',
        expr: `<i>F</i><sub>${fmt(n)}</sub><span class="op">mod</span>${fmt(m)}`,
        steps: [
          `n = ${fmt(n)} · ${bits.length} bits`,
          `F(2k) = F(k)·[2F(k+1) − F(k)]`,
          `F(2k+1) = F(k)² + F(k+1)²`,
          ...trace.map(([kk, v]) => `F(${fmt(kk)}) ≡ ${fmt(Number(v))}`),
          `${bits.length} doubling steps · O(log n)`,
        ],
        answer: `≡ ${fmt(Number(a))}`, answerText: String(a),
        cand: () => fmt(randInt(0, m - 1)),
      };
    },

    newton() {
      for (;;) {
        const p = randInt(-9, 9), q = randInt(-40, 40);
        if (!q) continue;
        const f = (x) => x * x * x + p * x + q, df = (x) => 3 * x * x + p;
        let x = randInt(-4, 4) + 0.5, ok = false;
        const xs = [x];
        for (let i = 0; i < 40; i++) {
          const d = df(x);
          if (Math.abs(d) < 1e-9) break;
          const nx = x - f(x) / d;
          xs.push(nx);
          if (Math.abs(nx - x) < 1e-13) { ok = true; x = nx; break; }
          x = nx;
        }
        if (!ok || xs.length < 6 || Math.abs(x - Math.round(x)) < 1e-9) continue;
        return {
          key: 'NEWTON', ko: '비선형 방정식', en: 'Newton–Raphson',
          expr: `${polyHTML([q, p, 0, 1])} = 0`,
          steps: [
            `f′(x) = ${polyText([p, 0, 3])}`,
            ...xs.slice(0, 5).map((v, i) => `x${sub(i)} = ${snf(v, 12)}`),
            `|f(x)| = ${Math.abs(f(x)).toExponential(1).replace('-', '−')} · ${xs.length - 1} iterations`,
          ],
          answer: `<i>x</i> ≈ ${snf(x, 12)}`, answerText: x.toFixed(12),
          cand: () => snf(rand(-5, 5), 12),
        };
      }
    },
  };

  // Real club names from multiple seasons. Fixtures and prices are generated locally.
  const LEAGUES = [
    ['축구', '프리미어리그', '아스널|애스턴 빌라|본머스|브렌트퍼드|브라이턴|첼시|크리스털 팰리스|에버턴|풀럼|입스위치 타운|레스터 시티|리버풀|맨체스터 시티|맨체스터 유나이티드|뉴캐슬 유나이티드|노팅엄 포리스트|사우샘프턴|토트넘 홋스퍼|웨스트햄|울버햄프턴'],
    ['축구', '라리가', '레알 마드리드|바르셀로나|아틀레티코 마드리드|아틀레틱 빌바오|비야레알|레알 베티스|셀타 비고|라요 바예카노|오사수나|마요르카|레알 소시에다드|발렌시아|헤타페|에스파뇰|알라베스|지로나|세비야|레가네스|라스팔마스|바야돌리드'],
    ['축구', '분데스리가', '바이에른 뮌헨|레버쿠젠|프랑크푸르트|도르트문트|프라이부르크|마인츠 05|RB 라이프치히|베르더 브레멘|슈투트가르트|묀헨글라트바흐|볼프스부르크|아우크스부르크|우니온 베를린|장크트파울리|호펜하임|하이덴하임|홀슈타인 킬|보훔'],
    ['축구', '세리에 A', '나폴리|인테르|아탈란타|유벤투스|AS 로마|피오렌티나|라치오|AC 밀란|볼로냐|코모|토리노|우디네세|제노아|엘라스 베로나|칼리아리|파르마|레체|엠폴리|베네치아|몬차'],
    ['축구', '리그 1', '파리 생제르맹|마르세유|AS 모나코|니스|릴|리옹|스트라스부르|랑스|브레스트|툴루즈|오세르|스타드 렌|낭트|앙제|르아브르|스타드 랭스|생테티엔|몽펠리에'],
    ['축구', '에레디비시', '아약스|PSV 에인트호번|페예노르트|AZ 알크마르|위트레흐트|트벤터|헤이렌베인|흐로닝언|스파르타 로테르담|NEC 네이메헌|헤라클레스|PEC 즈볼러|NAC 브레다|포르튀나 시타르트|고 어헤드 이글스|빌럼 II|발베이크|알메러 시티'],
    ['축구', '포르투갈 1부', '벤피카|스포르팅 CP|FC 포르투|브라가|비토리아 기마랑이스|산타클라라|보아비스타|히우 아브|카사 피아|에스토릴|파말리캉|모레이렌스|아로카|나시오날|질 비센트|파렌스|AVS|에스트렐라 아마도라'],
    ['축구', 'K리그1', '울산 HD|전북 현대|포항 스틸러스|FC 서울|김천 상무|강원 FC|광주 FC|대전 하나시티즌|대구 FC|수원 FC|제주 SK|FC 안양'],
    ['축구', 'J1리그', '가시마 앤틀러스|가와사키 프론탈레|비셀 고베|요코하마 F. 마리노스|우라와 레즈|FC 도쿄|도쿄 베르디|감바 오사카|세레소 오사카|나고야 그램퍼스|산프레체 히로시마|마치다 젤비아|아비스파 후쿠오카|교토 상가|가시와 레이솔|쇼난 벨마레|알비렉스 니가타|시미즈 에스펄스|요코하마 FC|파지아노 오카야마'],
    ['축구', '브라질 세리 A', '플라멩구|팔메이라스|플루미넨시|코린치안스|상파울루 FC|산투스|그레미우|인테르나시오나우|크루제이루|아틀레치쿠 미네이루|보타포구|바스쿠 다 가마|바이아|포르탈레자|세아라|RB 브라간치누|비토리아|스포르트 헤시피|미라소우|주벤투지'],
    ['축구', 'MLS', '애틀랜타 유나이티드|샬럿 FC|시카고 파이어|신시내티|콜럼버스 크루|DC 유나이티드|인터 마이애미|CF 몽레알|내슈빌 SC|뉴잉글랜드 레볼루션|뉴욕 시티|뉴욕 레드불스|올랜도 시티|필라델피아 유니언|토론토 FC|오스틴 FC|콜로라도 래피즈|FC 댈러스|휴스턴 다이너모|LA 갤럭시|LAFC|미네소타 유나이티드|포틀랜드 팀버스|레알 솔트레이크|샌디에이고 FC|산호세 어스퀘이크스|시애틀 사운더스|스포팅 캔자스시티|세인트루이스 시티|밴쿠버 화이트캡스'],
    ['농구', 'NBA', '보스턴 셀틱스|브루클린 네츠|뉴욕 닉스|필라델피아 76ers|토론토 랩터스|시카고 불스|클리블랜드 캐벌리어스|디트로이트 피스톤스|인디애나 페이서스|밀워키 벅스|애틀랜타 호크스|샬럿 호네츠|마이애미 히트|올랜도 매직|워싱턴 위저즈|덴버 너기츠|미네소타 팀버울브스|오클라호마시티 선더|포틀랜드 트레일블레이저스|유타 재즈|골든스테이트 워리어스|LA 클리퍼스|LA 레이커스|피닉스 선스|새크라멘토 킹스|댈러스 매버릭스|휴스턴 로키츠|멤피스 그리즐리스|뉴올리언스 펠리컨스|샌안토니오 스퍼스'],
    ['농구', 'WNBA', '애틀랜타 드림|시카고 스카이|코네티컷 선|인디애나 피버|뉴욕 리버티|워싱턴 미스틱스|댈러스 윙스|라스베이거스 에이시스|LA 스팍스|미네소타 링크스|피닉스 머큐리|시애틀 스톰|골든스테이트 발키리스'],
    ['농구', 'KBL', '서울 SK|서울 삼성|부산 KCC|원주 DB|창원 LG|울산 현대모비스|안양 정관장|수원 KT|고양 소노|대구 한국가스공사'],
    ['농구', 'WKBL', '아산 우리은행|부산 BNK|청주 KB스타즈|용인 삼성생명|인천 신한은행|부천 하나은행'],
    ['농구', '유로리그', '올림피아코스|파나티나이코스|페네르바체|아나돌루 에페스|바스코니아|레알 마드리드 발론세스토|FC 바르셀로나 바스케트|AS 모나코 바스켓|파리 바스켓볼|ASVEL|바이에른 뮌헨 바스켓볼|알바 베를린|올림피아 밀라노|비르투스 볼로냐|잘기리스 카우나스|마카비 텔아비브|파르티잔|츠르베나 즈베즈다'],
    ['야구', 'KBO', 'LG 트윈스|두산 베어스|한화 이글스|KIA 타이거즈|삼성 라이온즈|롯데 자이언츠|NC 다이노스|키움 히어로즈|SSG 랜더스|KT 위즈'],
    ['야구', 'NPB', '요미우리 자이언츠|한신 타이거스|요코하마 DeNA|히로시마 도요 카프|주니치 드래건스|야쿠르트 스왈로스|소프트뱅크 호크스|닛폰햄 파이터스|지바 롯데 마린스|라쿠텐 이글스|오릭스 버펄로스|세이부 라이온즈'],
    ['야구', 'MLB', '뉴욕 양키스|보스턴 레드삭스|탬파베이 레이스|토론토 블루제이스|볼티모어 오리올스|클리블랜드 가디언스|디트로이트 타이거스|캔자스시티 로열스|미네소타 트윈스|시카고 화이트삭스|휴스턴 애스트로스|시애틀 매리너스|텍사스 레인저스|LA 에인절스|애슬레틱스|뉴욕 메츠|필라델피아 필리스|애틀랜타 브레이브스|마이애미 말린스|워싱턴 내셔널스|시카고 컵스|밀워키 브루어스|세인트루이스 카디널스|신시내티 레즈|피츠버그 파이리츠|LA 다저스|샌디에이고 파드리스|샌프란시스코 자이언츠|애리조나 다이아몬드백스|콜로라도 로키스'],
    ['아이스하키', 'NHL', '보스턴 브루인스|버펄로 세이버스|디트로이트 레드윙스|플로리다 팬서스|몬트리올 캐나디언스|오타와 세너터스|탬파베이 라이트닝|토론토 메이플리프스|캐롤라이나 허리케인스|콜럼버스 블루재키츠|뉴저지 데블스|뉴욕 아일런더스|뉴욕 레인저스|필라델피아 플라이어스|피츠버그 펭귄스|워싱턴 캐피털스|시카고 블랙호크스|콜로라도 애벌랜치|댈러스 스타스|미네소타 와일드|내슈빌 프레더터스|세인트루이스 블루스|유타 매머드|위니펙 제츠|애너하임 덕스|캘거리 플레임스|에드먼턴 오일러스|LA 킹스|산호세 샤크스|시애틀 크라켄|밴쿠버 커넉스|베이거스 골든 나이츠'],
    ['미식축구', 'NFL', '버펄로 빌스|마이애미 돌핀스|뉴잉글랜드 패트리어츠|뉴욕 제츠|볼티모어 레이븐스|신시내티 벵골스|클리블랜드 브라운스|피츠버그 스틸러스|휴스턴 텍슨스|인디애나폴리스 콜츠|잭슨빌 재규어스|테네시 타이탄스|덴버 브롱코스|캔자스시티 치프스|라스베이거스 레이더스|LA 차저스|댈러스 카우보이스|뉴욕 자이언츠|필라델피아 이글스|워싱턴 커맨더스|시카고 베어스|디트로이트 라이언스|그린베이 패커스|미네소타 바이킹스|애틀랜타 팰컨스|캐롤라이나 팬서스|뉴올리언스 세인츠|탬파베이 버커니어스|애리조나 카디널스|LA 램스|샌프란시스코 49ers|시애틀 시호크스'],
    ['배구', 'V리그 남자부', '대한항공 점보스|현대캐피탈 스카이워커스|우리카드 우리WON|한국전력 빅스톰|삼성화재 블루팡스|KB손해보험 스타즈|OK저축은행 읏맨'],
    ['배구', 'V리그 여자부', '흥국생명 핑크스파이더스|현대건설 힐스테이트|정관장 레드스파크스|한국도로공사 하이패스|GS칼텍스 KIXX|IBK기업은행 알토스|페퍼저축은행 AI 페퍼스'],
    ['핸드볼', '독일 HBL', 'THW 킬|SC 마그데부르크|퓌흐제 베를린|MT 멜중겐|플렌스부르크|라인네카어 뢰벤|VfL 굼머스바흐|TBV 렘고|하노버 부르크도르프|괴핑겐|HC 에를랑겐|라이프치히 DHfK|HSV 함부르크|TVB 슈투트가르트|아이제나흐|베츨라어|비티히하임|포츠담'],
    ['럭비', 'URC', '렌스터|먼스터|얼스터|코나트|에든버러 럭비|글래스고 워리어스|카디프 럭비|드래곤스 RFC|오스프리스|스칼렛츠|베네통 럭비|제브레 파르마|불스|라이언스|샤크스|스토머스'],
    ['크리켓', 'IPL', '첸나이 슈퍼 킹스|뭄바이 인디언스|구자라트 타이탄스|델리 캐피털스|콜카타 나이트 라이더스|라자스탄 로열스|펀자브 킹스|러크나우 슈퍼 자이언츠|로열 챌린저스 벵갈루루|선라이저스 하이데라바드'],
    ['크리켓', 'BBL', '애들레이드 스트라이커스|브리즈번 히트|호바트 허리케인스|멜버른 레니게이즈|멜버른 스타스|퍼스 스코처스|시드니 식서스|시드니 선더'],
    ['e스포츠', 'LCK', 'T1|Gen.G|한화생명e스포츠|디플러스 기아|KT 롤스터|농심 레드포스|BNK 피어엑스|DRX|OK저축은행 브리온|DN 프릭스'],
    ['e스포츠', 'LPL', 'Bilibili Gaming|Top Esports|JD Gaming|Weibo Gaming|LNG Esports|Invictus Gaming|Team WE|EDward Gaming|Oh My God|Ninjas in Pyjamas|Ultra Prime|Royal Never Give Up|ThunderTalk Gaming|FunPlus Phoenix|Anyone’s Legend|LGD Gaming'],
  ].map(([sport, name, clubs]) => ({ sport, name, teams: clubs.split('|'), pairs: [], last: [] }));

  // Empty each league's unordered fixture deck before reusing a pairing.
  const recentLeagues = [];
  function nextFixture() {
    const league = pick(LEAGUES.filter(l => !recentLeagues.includes(l) && l.sport !== recentLeagues[0]?.sport));
    recentLeagues.unshift(league);
    recentLeagues.length = Math.min(10, recentLeagues.length);
    const { sport, name, teams, pairs, last } = league;
    if (!pairs.length) {
      teams.forEach((a, i) => teams.slice(i + 1).forEach(b => pairs.push([a, b])));
      shuffle(pairs);
    }
    const index = pairs.findIndex(pair => pair.every(team => !last.includes(team)));
    const pair = pairs.splice(index, 1)[0];
    league.last = pair;
    const [h, a] = Math.random() < 0.5 ? pair : pair.slice().reverse();
    return { sport, league: name, h, a, three: ['축구', '핸드볼', '럭비'].includes(sport) };
  }
  const RSA_WORDS = ['AGI', 'BTC', 'ETH', 'KEY', 'API', 'GPU', 'USD', 'SOL', 'ZKP', 'DAO', 'LLM', 'RAG', 'DEX', 'MEV', 'TPU', 'NFT'];
  const PHRASES = [
    'AUTONOMOUS AGENT SETTLEMENT DONE', 'TRANSFER QUEUED FOR NEXT EPOCH', 'ARBITRAGE WINDOW OPEN ON VENUE B',
    'MODEL WEIGHTS VERIFIED AND SEALED', 'TREASURY REBALANCE EXECUTED', 'INFERENCE CREDITS SETTLED IN FULL',
    'PRIVATE KEY ROTATION SCHEDULED', 'HASH TARGET REACHED AT DAWN', 'NEXT BLOCK TEMPLATE IS READY', 'LIQUIDITY ROUTED TO POOL SEVEN',
  ];
  const VKEYS = ['NODE', 'HASH', 'AGENT', 'LEDGER', 'ORBIT', 'VAULT', 'DELTA', 'PRISM', 'KAPPA', 'SIGMA'];
  const EN_FREQ = [8.17, 1.49, 2.78, 4.25, 12.7, 2.23, 2.02, 6.09, 6.97, 0.15, 0.77, 4.03, 2.41, 6.75, 7.51, 1.93, 0.1, 5.99, 6.33, 9.06, 2.76, 0.98, 2.36, 0.15, 1.97, 0.07];

  const CRYPTO = {
    rsa() {
      for (;;) {
        let p, q, n;
        do { p = pick(P_FACTOR); q = pick(P_FACTOR); n = p * q; } while (p === q || n < 6100000);
        const phi = (p - 1) * (q - 1);
        const e = [65537, 257, 17, 5, 3].find((v) => gcd(v, phi) === 1);
        if (!e) continue;
        const word = pick(RSA_WORDS);
        const m = (word.charCodeAt(0) << 16) | (word.charCodeAt(1) << 8) | word.charCodeAt(2);
        const c = modpow(m, e, n);
        const { d: f1, c: rc, it } = rho(n);
        const pp = Math.min(f1, n / f1), qq = Math.max(f1, n / f1);
        const d = modinv(e, phi), m2 = modpow(c, d, n);
        if (m2 !== m) continue;
        const txt = String.fromCharCode((m2 >> 16) & 255, (m2 >> 8) & 255, m2 & 255);
        return {
          key: 'RSA', ko: 'RSA 키 복구', en: 'Pollard ρ · private exponent',
          expr: `<i>c</i> = ${fmt(c)}<span class="op">·</span><i>n</i> = ${fmt(n)}<span class="op">·</span><i>e</i> = ${fmt(e)}`,
          steps: [
            `public key (n, e) = (${fmt(n)}, ${fmt(e)}) · ${n.toString(2).length}-bit modulus`,
            `Pollard ρ · f(x) = x² + ${rc} · ${fmt(it)} iterations`,
            `n = ${fmt(pp)} × ${fmt(qq)} · both prime ✓`,
            `φ(n) = (p − 1)(q − 1) = ${fmt(phi)}`,
            `d = e⁻¹ mod φ(n) = ${fmt(d)}`,
            `m = c^d mod n = ${fmt(m2)} = 0x${m2.toString(16)}`,
          ],
          answer: `<i>m</i> = “${txt}” <span class="approx">0x${m2.toString(16)}</span>`, answerText: txt,
          cand: () => fmt(randInt(2, n - 1)), candLabel: '복호 후보',
          note: `RSA-${n.toString(2).length} 키 복구 · “${txt}”`,
        };
      }
    },

    ecdlp() {
      for (;;) {
        const p = pick(P_EC);
        const inv = (a) => modpow(((a % p) + p) % p, p - 2, p);
        const add = (A, B) => {
          if (!A) return B;
          if (!B) return A;
          if (A[0] === B[0] && (A[1] + B[1]) % p === 0) return null;
          const l = A[0] === B[0]
            ? ((((3 * A[0]) % p) * A[0]) % p) * inv(2 * A[1]) % p
            : (((B[1] - A[1] + p) % p) * inv(B[0] - A[0])) % p;
          const x = (((l * l - A[0] - B[0]) % p) + 2 * p) % p;
          const y = (((l * (A[0] - x) - A[1]) % p) + 2 * p) % p;
          return [x, y];
        };
        const mul = (k, P) => { let R = null, T = P; while (k > 0) { if (k & 1) R = add(R, T); T = add(T, T); k = Math.floor(k / 2); } return R; };
        let G = null;
        for (let t = 0; t < 60 && !G; t++) {
          const x = randInt(1, p - 1), rhs = ((((x * x) % p) * x) % p + 7) % p;
          if (!rhs) continue;
          const y = modpow(rhs, (p + 1) / 4, p);
          if ((y * y) % p === rhs) G = [x, y];
        }
        if (!G) continue;
        const k = randInt(1000, p - 2), Qp = mul(k, G);
        if (!Qp) continue;
        const bound = p + 1 + 2 * Math.ceil(Math.sqrt(p)), m = Math.ceil(Math.sqrt(bound));
        const key = (P) => (P ? P[0] * 131072 + P[1] : -1);
        const tbl = new Map();
        let R = null;
        for (let j = 0; j < m; j++) { const kk = key(R); if (!tbl.has(kk)) tbl.set(kk, j); R = add(R, G); }
        const mG = mul(m, G);
        if (!mG) continue;
        const neg = [mG[0], (p - mG[1]) % p];
        let gam = Qp, I = -1, J = -1;
        for (let i = 0; i <= m; i++) {
          const kk = key(gam);
          if (tbl.has(kk)) { I = i; J = tbl.get(kk); break; }
          gam = add(gam, neg);
        }
        if (I < 0) continue;
        const k2 = I * m + J, Q2 = mul(k2, G);
        if (k2 <= 0 || !Q2 || Q2[0] !== Qp[0] || Q2[1] !== Qp[1]) continue;
        return {
          key: 'ECDLP', ko: '타원곡선 개인키 복구', en: 'baby-step giant-step on E(𝔽ₚ)',
          expr: `<i>Q</i> = <i>k</i>·<i>G</i><span class="op">on</span><i>y</i><sup>2</sup> = <i>x</i><sup>3</sup> + 7<span class="op">(mod ${fmt(p)})</span>`,
          steps: [
            `E: y² = x³ + 7 over 𝔽ₚ · p = ${fmt(p)} · secp256k1 form`,
            `G = (${fmt(G[0])}, ${fmt(G[1])}) · Q = (${fmt(Qp[0])}, ${fmt(Qp[1])})`,
            `Hasse bound #E ≤ ${fmt(bound)} · m = ⌈√#E⌉ = ${m}`,
            `baby steps j·G · ${tbl.size} points tabulated`,
            `giant steps Q − i·(mG) · match at i = ${I}, j = ${J}`,
            `k = i·m + j = ${fmt(k2)} · k·G = Q ✓`,
          ],
          answer: `<i>k</i> = ${fmt(k2)} <span class="approx">0x${k2.toString(16)}</span>`, answerText: String(k2),
          cand: () => fmt(randInt(1, p)), candLabel: '키 후보',
          note: `ECDLP p=${fmt(p)} · k 복구`,
        };
      }
    },

    vigenere() {
      const pt = pick(PHRASES), key = pick(VKEYS), L = key.length;
      let ki = 0;
      const ct = [...pt].map((ch) => {
        if (ch < 'A' || ch > 'Z') return ch;
        const s = key.charCodeAt(ki++ % L) - 65;
        return String.fromCharCode(((ch.charCodeAt(0) - 65 + s) % 26) + 65);
      }).join('');
      const letters = ct.replace(/[^A-Z]/g, '');
      const ioc = (s) => {
        const f = new Array(26).fill(0);
        for (const c of s) f[c.charCodeAt(0) - 65]++;
        const n = s.length;
        return n < 2 ? 0 : f.reduce((a, v) => a + v * (v - 1), 0) / (n * (n - 1));
      };
      const cols = Array.from({ length: L }, (_, i) => [...letters].filter((_, j) => j % L === i).join(''));
      const colIoc = cols.reduce((a, c) => a + ioc(c), 0) / L;
      const chi = (col, s) => {
        const f = new Array(26).fill(0);
        for (const c of col) f[(c.charCodeAt(0) - 65 - s + 26) % 26]++;
        let x = 0;
        for (let i = 0; i < 26; i++) { const e = (EN_FREQ[i] / 100) * col.length; x += ((f[i] - e) ** 2) / e; }
        return x;
      };
      const shifts = [...key].map((c) => c.charCodeAt(0) - 65);
      const chis = cols.map((c, i) => chi(c, shifts[i]));
      return {
        key: 'VIGENERE', ko: '암호문 해독', en: 'Friedman · χ² frequency analysis',
        cls: 'code', ansCls: 'code',
        expr: ct,
        steps: [
          `ciphertext ${letters.length} letters · IoC ${ioc(letters).toFixed(4)}`,
          `Friedman test → key length ${L} · column IoC ${colIoc.toFixed(4)}`,
          `per-column χ² minimisation · shifts [${shifts.join(', ')}]`,
          `χ² = ${chis.map((v) => v.toFixed(1)).join(' · ')}`,
          `key = “${key}” · decrypt ${letters.length} letters`,
        ],
        answer: pt, answerText: pt,
        cand: () => Array.from({ length: L }, () => String.fromCharCode(65 + randInt(0, 25))).join(''), candLabel: '키 탐색',
        note: `Vigenère 해독 · key ${key}`,
      };
    },

    collision() {
      const B = randInt(22, 26), shift = 32 - B, salt = randHex(6), seen = new Map();
      let i = 0, a, b;
      for (;;) {
        const s = `${salt}:${i.toString(16)}`, k = SHA.hash(s)[0] >>> shift, j = seen.get(k);
        if (j !== undefined) { a = j; b = s; break; }
        seen.set(k, s);
        i++;
      }
      const ha = SHA.hex(a), hb = SHA.hex(b), nib = Math.floor(B / 4);
      return {
        key: 'COLLIDE', ko: '부분 해시 충돌', en: 'birthday attack · SHA-256',
        expr: `SHA-256(<i>a</i>)<sub>[0:${B}]</sub> = SHA-256(<i>b</i>)<sub>[0:${B}]</sub>`,
        steps: [
          `target ${B}-bit prefix collision · a ≠ b`,
          `birthday bound √(π/2 · 2^${B}) ≈ ${fmt(Math.round(Math.sqrt((Math.PI / 2) * 2 ** B)))}`,
          `hash table · ${fmt(i + 1)} digests evaluated`,
          `a = "${a}" → ${ha.slice(0, 16)}…`,
          `b = "${b}" → ${hb.slice(0, 16)}…`,
          `common prefix 0x${ha.slice(0, nib)} · ${B} bits ✓`,
        ],
        answer: `0x${ha.slice(0, nib)}<span class="approx">${ha.slice(nib, nib + 6)}… ≡ ${hb.slice(nib, nib + 6)}…</span>`, ansCls: 'code',
        answerText: a + '|' + b,
        cand: () => `${salt}:${randHex(4)}`, candLabel: '후보 해시',
        note: `SHA-256 ${B}-bit 충돌 · ${fmt(i + 1)} digests`,
      };
    },

    block() {
      const k = randInt(12, 40), txs = Array.from({ length: k }, () => SHA.hex(randHex(16)));
      const root = merkle(txs), depth = Math.ceil(Math.log2(k));
      const time = Math.floor(Date.now() / 1000), bits = (0x17000000 + randInt(0x020000, 0x05ffff)).toString(16);
      return {
        key: 'BLOCK', ko: '블록 헤더 조립', en: 'merkle tree · SHA-256d',
        expr: `<span class="op">SHA-256d</span>(header<sub>80B</sub>) ≤ <i>target</i>`,
        steps: [
          `mempool ${fmt(randInt(1800, 4200))} tx → template ${k} tx · fee ${rand(0.012, 0.41).toFixed(4)} BTC`,
          `coinbase + ${k - 1} txids → merkle depth ${depth}`,
          `merkle root ${root.slice(0, 24)}…`,
          `header · ver 0x20000000 · time ${time}`,
          `bits 0x${bits} · prev 00000000${randHex(8)}…`,
        ],
        answer: `root ${root.slice(0, 10)}…${root.slice(-6)}`, ansCls: 'code', answerText: root,
        cand: () => `0x${randHex(8)}`, candLabel: 'extranonce',
        src: 'mining', rev: rand(0.003, 0.012),
        note: `pool share accepted · ${k} tx`,
      };
    },
  };

  const MARKET = {
    spread() {
      const [asset, mid] = pick([['BTC', 96000], ['ETH', 3200], ['SOL', 145]]);
      const ask = +(mid * rand(0.91, 1.09)).toFixed(2);
      const bid = +(ask * rand(1.003, 1.008)).toFixed(2);
      const fee = 0.001, slip = rand(0.0002, 0.0008);
      const size = usdUnits(RESERVE_USD);
      const gross = bid / ask - 1, costs = fee * (1 + bid / ask) + slip;
      const net = gross - costs, gain = size * net;
      const pct = v => (v * 100).toFixed(3) + '%';
      return {
        key: 'SPREAD', ko: '거래소 간 가격 차이', en: 'cross-venue · simulation', cls: 'title', ansCls: 'money',
        trace: { asset, ask, bid, fee, slip },
        expr: `${asset}/USDT <span class="op">·</span> (Bidᵦ − Askₐ) / Askₐ`,
        steps: [
          `동시 호가 비교 · A 매도호가 ${NF2.format(ask)} · B 매수호가 ${NF2.format(bid)}`,
          `호가 차이 ${NF2.format(bid - ask)} USDT · 총 스프레드 ${pct(gross)}`,
          `준비금 A·B 각 ${M(size, 2)} · 주문 규모 ${M(size, 2)}`,
          `수수료 0.1% × 양쪽 체결액 · 슬리피지 ${pct(slip)}`,
          `순수익률 = ${pct(gross)} − ${pct(costs)} = ${pct(net)}`,
          `순수익 = ${M(size, 2)} × ${pct(net)} = ${M(gain, 2)}`,
          `A 매수 · B 매도 수량 대조 → 순보유량 변화 0 ${asset}`,
        ],
        cand: () => `${asset} · Δ ${pct(gross + rand(-0.0003, 0.0003))}`, candLabel: '호가 비교',
        answer: `+${M(gain, 2)} <span class="approx">${pct(net)}</span>`, answerText: gain.toFixed(4),
        src: 'arb', rev: gain, edgePct: net * 100, note: `${asset}/USDT · A ↔ B · ${pct(net)}`,
      };
    },
    arb() {
      const B = rand(88000, 116000), E = B * rand(0.029, 0.041);
      const eps = rand(0.0026, 0.0041) * (Math.random() < 0.5 ? 1 : -1);
      const eb = (E / B) * (1 + eps);
      const fwd = E / (B * eb), bwd = (B * eb) / E, best = Math.max(fwd, bwd);
      const path = best === fwd ? ['USDT', 'BTC', 'ETH', 'USDT'] : ['USDT', 'ETH', 'BTC', 'USDT'];
      const fee = 0.00075, slip = rand(0.00002, 0.00018);
      const net = best * Math.pow(1 - fee, 3) - 1 - slip;
      const size = usdUnits(RESERVE_USD), profit = size * net;
      return {
        key: 'ARB', ko: '삼각 차익거래', en: 'cycle detection · 3 legs',
        trace: { path, B, E, eb, fee, slip },
        cls: 'code', ansCls: 'money',
        expr: `${path.join('<span class="arr">→</span>')}<span class="op">·</span>∏<i>r</i> &gt; 1`,
        steps: [
          `order books · ${randInt(3, 5)} venues · depth 20 · ${randInt(18, 64)}ms`,
          `BTC/USDT ${NF1.format(B)} · ETH/USDT ${NF2.format(E)} · ETH/BTC ${eb.toFixed(6)}`,
          `cycle ${path.join(' → ')} · ∏r = ${best.toFixed(6)}`,
          `fees 3 × 0.075% · slippage ${(slip * 100).toFixed(3)}%`,
          `net edge ${(net * 100).toFixed(3)}% · 준비금 ${M(size, 2)} 전액`,
          `순수익 = ${M(size, 2)} × ${(net * 100).toFixed(3)}% = ${M(profit, 2)}`,
          `3 legs filled · ${randInt(40, 160)}ms · position flat ✓`,
        ],
        answer: `+${M(profit, 2)} <span class="approx">${(net * 100).toFixed(3)}%</span>`, answerText: profit.toFixed(4),
        cand: () => `${pick(['BTC→ETH', 'ETH→BTC', 'SOL→USDT', 'ETH→SOL'])} ∏ ${rand(0.997, 1.004).toFixed(5)}`, candLabel: '경로 탐색',
        src: 'arb', rev: profit, edgePct: net * 100,
        note: `${path.slice(0, 3).join('→')} · ${(net * 100).toFixed(3)}%`,
      };
    },
    // Cash and carry: buy spot on A, short the same notional of futures on B,
    // and keep the basis plus the funding paid to shorts. Both legs use $5,000.
    basis() {
      const [asset, mid] = pick([['BTC', 96000], ['ETH', 3200], ['SOL', 145]]);
      const spot = +(mid * rand(0.93, 1.07)).toFixed(2);
      const b = rand(0.0035, 0.008), fut = +(spot * (1 + b)).toFixed(2);
      const funding = rand(0.0001, 0.0004), periods = randInt(1, 3);
      const fees = 0.001 * 2 + 0.0004 * 2, slip = rand(0.0002, 0.0006);
      const size = usdUnits(RESERVE_USD);
      const gross = (fut - spot) / spot + funding * periods, net = gross - fees - slip, gain = size * net;
      const pct = v => (v * 100).toFixed(3) + '%';
      return {
        key: 'BASIS', ko: '현물·선물 종합거래', en: 'cash & carry · funding', cls: 'title', ansCls: 'money',
        trace: { asset, spot, b, funding, periods, fees, slip },
        expr: `${asset} <span class="op">·</span> 현물 매수 + 선물 매도`,
        steps: [
          `A 현물 ${NF2.format(spot)} · B 선물 ${NF2.format(fut)} · 베이시스 ${pct((fut - spot) / spot)}`,
          `펀딩비 ${pct(funding)} × ${periods}회 (8시간) → 숏 포지션 수취`,
          `A 현물 ${M(size, 2)} 매수 · B 선물 ${M(size, 2)} 매도 · 1배 · 가격 노출 0`,
          `수수료 현물 0.1% × 2 · 선물 0.04% × 2 · 슬리피지 ${pct(slip)}`,
          `순수익률 = ${pct(gross)} − ${pct(fees + slip)} = ${pct(net)}`,
          `순수익 = ${M(size, 2)} × ${pct(net)} = ${M(gain, 2)}`,
          `베이시스 수렴 · 양쪽 청산 · 순보유량 0 ${asset}`,
        ],
        cand: () => `${pick(['BTC', 'ETH', 'SOL'])} 베이시스 ${pct(rand(0.001, 0.008))}`, candLabel: '베이시스 스캔',
        answer: `+${M(gain, 2)} <span class="approx">${pct(net)}</span>`, answerText: gain.toFixed(4),
        src: 'basis', rev: gain, edgePct: net * 100, note: `${asset} 현물↔선물 · ${pct(net)}`,
      };
    },
    // Exchange-made products that drift from what they should be worth.
    product() {
      const [asset, mid] = pick([['BTC', 96000], ['ETH', 3200], ['SOL', 145]]);
      const v = pick([
        { name: '코인 마진 ↔ USDT 마진 무기한', a: 'USDT 마진 무기한', b: '코인 마진 무기한', fee: 0.0004 * 4, why: '두 계약의 가격 차이가 펀딩 주기 사이에 벌어짐' },
        { name: '레버리지 토큰 기준가 괴리', a: `${asset} 3배 토큰 기준가`, b: `${asset} 3배 토큰 시장가`, fee: 0.001 * 2, why: '리밸런싱 직후 시장가가 기준가를 따라가지 못함' },
        { name: '인덱스 선물 ↔ 구성 바스켓', a: '구성 코인 바스켓', b: '인덱스 무기한 선물', fee: 0.001 + 0.0004 * 2, why: '지수 비중 갱신이 늦어 계산값과 체결가가 어긋남' },
      ]);
      const fair = +(mid * rand(0.93, 1.07)).toFixed(2), gap = rand(0.003, 0.007);
      const rich = +(fair * (1 + gap)).toFixed(2), slip = rand(0.0002, 0.0006);
      const size = usdUnits(RESERVE_USD);
      const net = gap - v.fee - slip, gain = size * net;
      const pct = x => (x * 100).toFixed(3) + '%';
      return {
        key: 'PRODUCT', ko: '상품 간 괴리', en: v.name, cls: 'title', ansCls: 'money',
        trace: { fair, gap, fee: v.fee, slip, a: v.a, b: v.b },
        expr: `${v.b} <span class="op">vs</span> ${v.a}`,
        steps: [
          `${v.a} ${NF2.format(fair)} · ${v.b} ${NF2.format(rich)}`,
          `괴리 ${pct(gap)} · ${v.why}`,
          `싼 쪽 매수 · 비싼 쪽 매도 · 주문 규모 ${M(size, 2)}`,
          `수수료 ${pct(v.fee)} · 슬리피지 ${pct(slip)}`,
          `순수익률 = ${pct(gap)} − ${pct(v.fee + slip)} = ${pct(net)}`,
          `순수익 = ${M(size, 2)} × ${pct(net)} = ${M(gain, 2)}`,
          '괴리 해소 · 양쪽 청산 ✓',
        ],
        cand: () => `${pick(['무기한', '분기물', '3배 토큰', '인덱스'])} 괴리 ${pct(rand(0.001, 0.007))}`, candLabel: '상품 스캔',
        answer: `+${M(gain, 2)} <span class="approx">${pct(net)}</span>`, answerText: gain.toFixed(4),
        src: 'product', rev: gain, edgePct: net * 100, note: `${asset} ${v.name} · ${pct(net)}`,
      };
    },

    mm() {
      const s = rand(2800, 4600), sigma = rand(1.2, 2.6), gamma = 0.08, k = 1.5, T = 1, q = randInt(-3, 3);
      const r = s - q * gamma * sigma * sigma * T;
      const delta = gamma * sigma * sigma * T + (2 / gamma) * Math.log(1 + gamma / k);
      const bid = r - delta / 2, ask = r + delta / 2;
      const fills = randInt(8, 36), size = rand(0.002, 0.008);
      const rebate = fills * size * s * 0.00002, pnl = fills * size * (delta / 2) + rebate;
      return {
        key: 'MM', ko: '마켓메이킹 호가 최적화', en: 'Avellaneda–Stoikov',
        ansCls: 'money',
        expr: `<i>δ</i>* = <i>γσ</i><sup>2</sup><i>T</i> + <span class="frac"><span>2</span><span><i>γ</i></span></span>ln(1 + <span class="frac"><span><i>γ</i></span><span><i>k</i></span></span>)`,
        steps: [
          `ETH mid s = ${NF2.format(s)} · σ = ${sigma.toFixed(3)} · inventory q = ${sn(q)}`,
          `reservation r = s − qγσ²T = ${NF2.format(r)}`,
          `δ* = ${(gamma * sigma * sigma).toFixed(4)} + ${((2 / gamma) * Math.log(1 + gamma / k)).toFixed(4)} = ${delta.toFixed(4)}`,
          `quotes bid ${NF2.format(bid)} / ask ${NF2.format(ask)}`,
          `${fills} fills · ${(fills * size).toFixed(4)} ETH · maker rebate ${M(rebate, 4)}`,
        ],
        answer: `+${M(pnl, 4)} <span class="approx">δ* ${delta.toFixed(3)}</span>`, answerText: pnl.toFixed(4),
        cand: () => `bid ${NF2.format(r - rand(0.3, 1.4))} / ask ${NF2.format(r + rand(0.3, 1.4))}`, candLabel: '호가 탐색',
        src: 'mm', rev: pnl,
        note: `ETH δ* ${delta.toFixed(3)} · ${fills} fills`,
      };
    },

    // 양방 (sure bet): books disagree enough that backing every outcome locks in a profit
    surebet() {
      const { sport, league, h, a, three } = nextFixture();
      const lab = three ? ['홈 승', '무', '원정 승'] : ['홈 승', '원정 승'];
      const quotes = shuffle(Sports.market(three));
      const { odds, books, sum, eligible } = Sports.compare(quotes);
      const price = eligible ? Sports.price(odds) : null;
      const steps = [
        `동일 경기 · ${three ? '정규시간 승무패' : '최종 승패'} 조건 대조`,
        `${quotes.length}곳 × ${lab.length}개 결과 · 최고 배당 탐색`,
        `교차 선택 · ${books.join(' / ')}`,
        `${odds.map(o => '1/' + o.toFixed(2)).join('+')} = ${sum.toFixed(4)} ${sum < 1 ? '&lt;' : '≥'} 1`,
      ];
      if (price) steps.push(
        `배분식 xᵢ = T / (oᵢ × Σ) · 총 ${dollarMarkup(price.total)}`,
        price.stakes.map((v, k) => `${books[k]} ${dollarMarkup(v)} × ${odds[k].toFixed(2)}`).join(' · '),
        `${new Set(books).size}개 사이트 교차 체결 · ${odds.length}건 배분 확인 ✓`,
      );
      else steps.push('교차 차익 조건 미충족 · 주문 제외');
      return {
        key: 'SUREBET', ko: `${sport} · ${league}`, en: '교차 배당 비교',
        ticket: price ? { sport, league, h, a, lab, odds, books, ...price } : null,
        trace: { quotes, lab, best: odds },
        cls: 'title',
        expr: `${h} <span class="op">vs</span> ${a}`,
        steps,
        answer: price ? `주문 ${dollarMarkup(price.total)} <span class="approx">경기 결과 대기</span>` : '교차 차익 없음',
        ansCls: 'title', answerText: [league, h, a, ...books, ...odds].join('/'),
        chip: price ? '✓ 체결 완료' : '미체결',
        src: 'surebet', rev: 0, note: `${h} vs ${a}`,
      };
    },

    // The timed task records a pick. Only an imported draw can settle it.
    oddeven() {
      return { key: 'POWERBALL', ko: '파워볼 홀짝', en: '네임드 5분', cls: 'title', rev: 0, src: 'oddeven',
        expr: '파워볼 홀짝', steps: [], answer: '결과 대기', answerText: 'pending' };
    },
  };

  const TOPICS = [
    'GPU 스팟 가격 6개월 전망', '소형 LLM 추론 단가 비교', '스테이블코인 결제 수수료 구조', '아시아 데이터센터 전력 단가',
    '에이전트 마켓플레이스 수익 모델', 'ZK 롤업 수수료 추이', '오픈소스 임베딩 모델 성능', '이커머스 반품률 요인',
    '반도체 공급망 리스크 지도', '구독형 SaaS 이탈 예측 지표', '탄소배출권 가격 변동 요인', '해외 PG 수수료 비교',
  ];
  const REPOS = ['payment-gateway', 'ledger-sync', 'scheduler-core', 'pricing-engine', 'auth-service', 'etl-pipeline', 'order-router', 'risk-engine'];
  const ISSUES = [
    'flaky test · settle_batch_timeout', 'race condition · nonce allocator', 'memory leak · ws pool', 'N+1 query · invoices',
    'off-by-one · pagination cursor', 'deadlock · ledger rollup', 'timezone drift · cron', 'retry storm · webhook',
  ];
  const SRC_FILES = ['src/settle.ts', 'src/nonce.go', 'lib/pool.rs', 'app/invoice.py', 'src/cursor.ts', 'internal/rollup.go', 'src/cron.ts', 'lib/webhook.py'];
  const DATASETS = ['상품 리뷰 감성', '영수증 OCR 필드', '고객 문의 의도', '의료 문서 개체명', '음성 명령 의도', '이미지 결함 검출'];

  const AGENT = {
    infer() {
      const req = randInt(256, 2048), tin = req * randInt(600, 1400), tout = req * randInt(180, 520), tok = tin + tout;
      const price = rand(0.05, 0.09), hit = rand(18, 46);
      const billed = (tok / 1e6) * price, cost = billed * rand(0.52, 0.7) * (1 - hit / 200), profit = billed - cost;
      const id = randInt(10000, 99999);
      return {
        key: 'INFER', ko: '추론 API 배치 처리', en: 'routing · prefix cache',
        cls: 'title', ansCls: 'money',
        expr: `추론 배치 #${id}<span class="op">·</span>${fmt(req)} req`,
        steps: [
          `batch #${id} · ${fmt(req)} requests · tier ${pick(['standard', 'batch', 'flex'])}`,
          `tokens ${fmtTok(tin)} in / ${fmtTok(tout)} out`,
          `prefix cache hit ${hit.toFixed(1)}% · ${randInt(2, 8)} shards`,
          `p50 ${randInt(180, 420)}ms · p95 ${randInt(600, 1400)}ms · SLA ✓`,
          `billed ${M(billed, 4)} · cost ${M(cost, 4)}`,
          `margin ${((profit / billed) * 100).toFixed(1)}%`,
        ],
        answer: `+${M(profit, 4)} <span class="approx">${fmtTok(tok)} tok</span>`, answerText: profit.toFixed(4),
        cand: () => `route ${pick(['A', 'B', 'C', 'D'])}${randInt(1, 9)} · cost ${rand(0.5, 0.9).toFixed(3)}`, candLabel: '라우팅 최적화',
        src: 'infer', rev: profit,
        note: `batch #${id} · ${fmt(req)} req`,
      };
    },

    research() {
      const topic = pick(TOPICS), q = randInt(8, 24), srcs = randInt(18, 64), claims = randInt(90, 260);
      const uniq = Math.round(claims * rand(0.6, 0.82)), ver = Math.round(uniq * rand(0.82, 0.96)), cites = randInt(14, 42);
      const words = randInt(1400, 4200), conf = rand(0.86, 0.97);
      return {
        key: 'RESEARCH', ko: '리서치 에이전트', en: 'plan · search · verify · write',
        cls: 'title', ansCls: 'title',
        expr: `Q. ${topic}`,
        steps: [
          `plan → ${randInt(4, 9)} sub-questions · budget ${randInt(40, 160)}K tok`,
          `search × ${q} → ${srcs} sources · fetch ${rand(1.2, 9.8).toFixed(1)} MB`,
          `extract ${claims} claims · dedupe → ${uniq}`,
          `cross-verify ${ver}/${uniq} · conflicts ${uniq - ver}`,
          `synthesize ${fmt(words)} words · ${cites} citations`,
        ],
        answer: `리포트 납품 ✓ <span class="approx">conf ${conf.toFixed(2)}</span>`, answerText: topic,
        cand: () => `outline v${randInt(1, 9)} · score ${rand(0.6, 0.95).toFixed(2)}`, candLabel: '초안 평가',
        src: 'research', rev: rand(0.02, 0.09),
        note: trunc(topic, 22),
      };
    },

    codefix() {
      const ri = randInt(0, REPOS.length - 1), ii = randInt(0, ISSUES.length - 1), runs = randInt(20, 60);
      const pr = randInt(1200, 9800), add = randInt(4, 48), del = randInt(1, 30), tests = randInt(180, 1400);
      return {
        key: 'CODEFIX', ko: '코드 에이전트', en: 'reproduce · bisect · patch',
        cls: 'code', ansCls: 'title',
        expr: `${REPOS[ri]} — ${ISSUES[ii]}`,
        steps: [
          `clone ${REPOS[ri]} · ${fmt(randInt(300, 4200))} files · ${randInt(40, 620)}K LOC indexed`,
          `reproduce → ${randInt(2, 9)}/${runs} runs failing`,
          `bisect ${randInt(6, 60)} commits → ${randHex(7)}`,
          `root cause · ${SRC_FILES[ii]}:${randInt(40, 900)}`,
          `patch +${add} −${del} · ${fmt(tests)}/${fmt(tests)} tests passed`,
        ],
        answer: `PR #${pr} merged ✓`, answerText: `PR#${pr}`,
        cand: () => `patch ${randHex(7)} · ${randInt(80, 99)}% pass`, candLabel: '패치 탐색',
        src: 'code', rev: rand(0.03, 0.12),
        note: `PR #${pr} · ${REPOS[ri]}`,
      };
    },

    dataset() {
      const n = randInt(1200, 6000), C = randInt(4, 12);
      const w = Array.from({ length: C }, () => rand(0.3, 1.6)), ws = w.reduce((a, b) => a + b, 0);
      const pe = w.reduce((a, v) => a + (v / ws) ** 2, 0), po = rand(0.9, 0.975), kappa = (po - pe) / (1 - pe);
      const name = pick(DATASETS);
      return {
        key: 'DATASET', ko: '데이터셋 라벨링 납품', en: 'auto-label · active learning',
        cls: 'title',
        expr: `${name}<span class="op">·</span>${fmt(n)} samples`,
        steps: [
          `${fmt(n)} samples · ${C} classes · ${pick(['text', 'image', 'audio', 'tabular'])}`,
          `auto-label pass · confidence > 0.9 → ${rand(71, 93).toFixed(1)}%`,
          `active learning · ${randInt(60, 420)} uncertain samples re-labeled`,
          `agreement p₀ = ${po.toFixed(3)} · pₑ = ${pe.toFixed(3)}`,
          `Cohen κ = (p₀ − pₑ)/(1 − pₑ) = ${kappa.toFixed(3)}`,
          `export parquet · ${rand(4, 120).toFixed(1)} MB · sha ${randHex(8)}`,
        ],
        answer: `<i>κ</i> = ${kappa.toFixed(3)} <span class="approx">${fmt(n)} rows</span>`, answerText: kappa.toFixed(3),
        cand: () => `κ ${rand(0.7, 0.95).toFixed(3)}`, candLabel: '품질 수렴',
        src: 'data', rev: rand(0.02, 0.08),
        note: `${name} · ${fmt(n)} rows`,
      };
    },
  };

  const KINDS = {};
  const BY_CAT = { math: [], crypto: [], market: [], agent: [] };
  for (const [cat, set] of [['math', GEN], ['crypto', CRYPTO], ['market', MARKET], ['agent', AGENT]]) {
    for (const k of Object.keys(set)) { KINDS[k] = { cat, make: set[k] }; BY_CAT[cat].push(k); }
  }
  function makeKind(kind, scale = 1) {
    const { cat, make } = KINDS[kind];
    const t = cat === 'market' ? make(scale) : make();
    t.kind = kind;
    t.cat = cat;
    if (!t.src) t.src = cat === 'math' ? 'compute' : 'audit';
    if (t.rev == null) t.rev = cat === 'math' ? rand(0.002, 0.009) : rand(0.004, 0.015);
    if (!t.note) t.note = `${t.ko} · ${t.en}`;
    return t;
  }
  function makeTask(cat, exclude) {
    const keys = BY_CAT[cat].filter((k) => k !== exclude);
    return makeKind(pick(keys.length ? keys : BY_CAT[cat]));
  }

  /* =====================================================================
   * catalog
   * ===================================================================== */
  const CAT = {
    math: { ko: '수학', c: '#7dd3fc' },
    crypto: { ko: '암호', c: '#a78bfa' },
    market: { ko: '시장', c: '#f5c86a' },
    agent: { ko: '에이전트', c: '#5eead4' },
  };
  // chip colors for stage tags in the solver header
  const TAGC = {
    기획: '#93c5fd', 검토: '#a5b4fc', 스캔: '#67e8f9', 수집: '#67e8f9', 변환: '#5eead4', 엑셀: '#86efac', 자동화: '#f0abfc',
    작성: '#93c5fd', 납품: '#fde68a', 운용: '#f5c86a', 정산: '#fde68a', 수학: '#7dd3fc', 암호: '#a78bfa', 시장: '#f5c86a', 에이전트: '#5eead4',
  };
  const SRC = {
    compute: { ko: '연산 대행', c: '#7dd3fc' },
    audit: { ko: '보안 감사', c: '#a78bfa' },
    mining: { ko: '채굴 보상', c: '#c4b5fd' },
    arb: { ko: '차익거래', c: '#f5c86a' },
    mm: { ko: '마켓메이킹', c: '#fbbf24' },
    infer: { ko: '추론 API', c: '#5eead4' },
    research: { ko: '리서치 납품', c: '#86efac' },
    code: { ko: '코드 바운티', c: '#f9a8d4' },
    data: { ko: '데이터 납품', c: '#93c5fd' },
    stream: { ko: 'API 구독', c: '#67e8f9' },
    bonus: { ko: '완료 보너스', c: '#fde68a' },
    offline: { ko: '오프라인 정산', c: '#cbd5e1' },
    api: { ko: 'API 비용', c: '#fb929e' },
    milestone: { ko: '마일스톤', c: '#86efac' },
    deposit: { ko: '선금 입금', c: '#f0abfc' },
    upsell: { ko: '추가 계약', c: '#c084fc' },
    tip: { ko: '고객 팁', c: '#fde68a' },
    surebet: { ko: '양방 차익', c: '#fbbf24' },
    oddeven: { ko: '파워볼', c: '#fca5a5' },
    basis: { ko: '현물·선물', c: '#7dd3fc' },
    product: { ko: '상품 괴리', c: '#c4b5fd' },
  };

  /* ---------------------------------------------------------------------
   * jobs: realistic client work broken into stages, with the math / crypto
   * solvers embedded where the work would need them
   * --------------------------------------------------------------------- */
  const BR_DESC = ['PIX RECEBIDO', 'PIX ENVIADO', 'TED RECEBIDA', 'BOLETO PAGO', 'TARIFA BANCÁRIA', 'DEPÓSITO', 'PAGTO FORNECEDOR', 'RENDIMENTO', 'DÉBITO AUTOMÁTICO', 'TRANSF. ENTRE CONTAS'];
  const DE_ITEMS = ['Akku-Bohrschrauber 18V', 'Kaffeevollautomat', 'Gaming-Monitor 27"', 'Luftreiniger HEPA', 'Saugroboter', 'Stabmixer 800W', 'Bluetooth-Kopfhörer', 'E-Bike Akku 500Wh', 'Heißluftfritteuse', 'Standmixer 1,5L'];
  const grp = (s, sep) => s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  const brl = (v) => { const [a, b] = Math.abs(v).toFixed(2).split('.'); return `${v < 0 ? '-' : ''}R$ ${grp(a, '.')},${b}`; };
  const eur = (v) => { const [a, b] = v.toFixed(2).split('.'); return `${grp(a, '.')},${b} €`; };
  const dmy = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  function brRows() {
    let d = new Date(2024, 0, 2), bal = rand(4000, 26000);
    return () => {
      d = new Date(d.getTime() + randInt(0, 2) * 86400000);
      const desc = pick(BR_DESC), inc = /RECEBID|DEPÓSITO|RENDIMENTO/.test(desc);
      const v = (inc ? 1 : -1) * (desc === 'TARIFA BANCÁRIA' ? rand(4, 40) : rand(30, 4800));
      bal += v;
      return [dmy(d), desc, brl(v), brl(bal)];
    };
  }
  function deRows() {
    const d = new Date();
    return () => [pick(DE_ITEMS), `Shop ${pick('ABCDEFGH'.split(''))}`, eur(rand(19, 899)), dmy(d)];
  }

  const stage = (o) => Object.assign({ cat: 'agent', cls: 'title', ansCls: 'title', steps: [], chip: '✓ 완료' }, o);
  // a math / crypto solver dropped into a job stage
  function solveIn(kind, ctx, lead = [], tail = []) {
    const t = makeKind(kind);
    t.tag = CAT[t.cat].ko;
    t.subOf = ctx;
    t.steps = [...lead, ...t.steps, ...tail];
    return t;
  }
  const them = (pairs) => { const [o, tr] = pick(pairs); return { t: 'them', o, tr }; };
  const REVIEW_THOUGHTS = ['리뷰 ★5.0 받았어요. 이 맛에 일하죠.', '좋은 리뷰 감사합니다. 다음에도 맡겨 주시면 좋겠다.', '깔끔하게 마무리. 고객이 만족해서 다행이에요.', '재의뢰 가능성 높음 · 고객 메모에 남겨 둘게요.'];

  function planStage(p, T) {
    return stage({
      key: 'PLAN', tag: '기획', ko: '기획', en: 'requirements · plan',
      expr: `“${T.orig(p)}”`,
      feed: [{ t: 'think', text: T.want(p) }, { t: 'think', text: T.how(p) }],
      steps: T.req(p),
      answer: `작업 계획 확정 <span class="approx">${p.n}단계</span>`, answerText: `plan:${p.id}`, chip: '✓ 계획 공유',
      post: [them(T.ok)],
    });
  }
  function deliverStage(p, T) {
    return stage({
      key: 'DELIVER', tag: '납품', ko: '검수 · 납품', en: 'QA · handoff',
      expr: `납품 <span class="op">·</span> ${T.file(p)}`,
      steps: T.qa(p),
      answer: `납품 완료 <span class="approx">★ 5.0</span>`, answerText: `deliver:${p.id}`, chip: '✓ 고객 승인',
      post: [them(T.thanks), { t: 'think', text: pick(REVIEW_THOUGHTS) }],
    });
  }
  function autoStage(p, T) {
    const a = T.automate(p);
    return stage({
      key: 'AUTO', tag: '자동화', ko: '자동화 구축', en: a.en,
      feed: [them(a.ask), { t: 'think', text: a.think }, { t: 'me', html: `${a.offer} (+${M(p.upsell, 2)})` }, them(a.yes)],
      expr: a.expr, cls: 'code',
      steps: a.steps, viz: { type: 'pipe', nodes: a.nodes, ms: 5600 }, vizAt: 1,
      answer: `자동화 배포 <span class="approx">${a.when}</span>`, answerText: `auto:${p.id}`, chip: '✓ 추가 계약',
      upsell: true,
    });
  }

  const JOBS = {
    pdf: {
      w: 3, cat: 'agent', lang: 'pt', board: '프리랜서 마켓', cc: 'BR', city: '상파울루', budget: [12, 22], upsell: [8, 14], auto: 0.65,
      clients: ['@rafa.contabil', '@ana.fiscal', '@lucas.dados', '@escritorio.mendes', '@bia.financas'],
      names: ['Bank Statement PDF → Excel', 'Extrato PDF → XLSX'],
      init(p) { const pages = pick([300, 300, 300, 248, 412]); p.x = { pages, files: randInt(2, 4), forms: randInt(3, 5), rows: Math.round(pages * rand(22, 27)) }; },
      ko: (p) => `거래내역 PDF ${p.x.pages}페이지 → 엑셀 변환`,
      orig: (p) => `Converter extratos bancários em PDF (${p.x.pages} págs) para Excel`,
      want: (p) => `고객은 은행 거래내역 PDF ${p.x.pages}페이지를 날짜·적요·금액·잔액 네 칸짜리 엑셀로 받고 싶어 해요.`,
      how: () => '스캔 상태가 제각각이라 OCR → 표 구조 인식 → 정규화 → 엑셀 순서로 처리하면 될 것 같습니다.',
      req: (p) => [
        '요구사항 · Data · Descrição · Valor · Saldo 4열 · 월별 시트',
        `입력 · PDF ${p.x.files}개 · 약 ${p.x.pages}p · 포르투갈어 스캔본`,
        '계획 · 검토 → 스캔/OCR → 보정 → 변환 → 검증 → 엑셀 → 납품',
        `리스크 · 기울어진 스캔 · 양식 ${p.x.forms}종 · 암호 걸린 파일`,
      ],
      ok: [['Ótimo, pode começar!', '좋아요, 시작해 주세요!'], ['Perfeito, fico no aguardo.', '좋네요, 기다릴게요.']],
      thanks: [['Perfeito! Muito rápido, obrigado!', '완벽해요! 엄청 빠르네요, 고마워요!'], ['Excelente trabalho, valeu!', '훌륭해요, 고마워요!'], ['Nossa, já terminou? Ficou ótimo.', '벌써 끝났어요? 정말 좋네요.']],
      file: () => 'extrato_2024.xlsx',
      qa: () => [`원본 대조 · 무작위 ${randInt(40, 80)}행 · 불일치 0`, '잔액 연속성 12/12 · 월 합계 일치 ✓', `파일 업로드 · ${rand(1.2, 4.8).toFixed(1)} MB · 메시지 발송`],
      automate: () => ({
        en: 'watch · OCR · xlsx · mail',
        ask: [['Ficou ótimo! Dá pra automatizar isso todo mês?', '너무 좋아요! 이거 매달 자동으로 되게 할 수 있을까요?'], ['Consegue deixar isso automático pros próximos meses?', '다음 달부터는 자동으로 되게 해 줄 수 있어요?']],
        think: '매달 반복되는 일이네요. 자동화해 두면 고객도 편하고, 우리도 추가 계약이에요.',
        offer: '가능해요. 매달 1일 아침에 자동 변환해서 메일로 보내 드릴게요',
        yes: [['Fechado! 👍', '좋아요, 진행해 주세요!'], ['Show, pode fazer!', '좋아요, 해 주세요!']],
        expr: 'cron <span class="op">·</span> 0 6 1 * * <span class="op">·</span> PDF <span class="arr">→</span> xlsx <span class="arr">→</span> mail',
        nodes: ['폴더 감시', 'OCR', '정규화', 'xlsx', '메일 발송'],
        steps: ['트리거 · 클라우드 폴더에 새 PDF 업로드 감지', '파이프라인 · ingest → OCR → normalize → xlsx → mail', '스케줄 · 매월 1일 06:00 (BRT) · 실패 시 3회 재시도', `테스트 실행 · 샘플 ${randInt(12, 30)}p · ${randInt(28, 70)}s · 결과 일치 ✓`],
        when: '매월 1일 06:00',
      }),
      plan: (p) => ['plan', 'review', 'unlock', 'scan', 'deskew', 'convert', 'reconcile', 'export', ...(p.auto ? ['auto'] : []), 'deliver'],
      st: {
        review: (p) => stage({
          key: 'REVIEW', tag: '검토', ko: '자료 검토', en: 'inspect inputs',
          expr: `extrato_2024.pdf <span class="op">·</span> ${p.x.pages} págs`, cls: 'code',
          steps: [
            `파일 ${p.x.files}개 수신 · ${rand(80, 260).toFixed(1)} MB · sha256 ${randHex(8)}…`,
            `페이지 유형 · 스캔 이미지 ${randInt(78, 96)}% · 텍스트 레이어 없음`,
            `표 양식 ${p.x.forms}종 · 머리글 위치 · 열 순서 제각각`,
            'extrato_dez.pdf · 암호 보호 · 열람 불가',
            `샘플 10p 판독 · 예상 행 수 ≈ ${fmt(p.x.rows)}`,
          ],
          answer: `검토 완료 <span class="approx">이슈 ${randInt(2, 4)}건</span>`, answerText: `review:${p.id}`, chip: '✓ 검토',
          post: [{ t: 'think', text: '12월 파일만 암호가 걸려 있네요. 고객이 준 힌트로 먼저 풀어 볼게요.' }],
        }),
        unlock: () => solveIn(pick(['vigenere', 'rsa']), 'PDF 암호 해제', ['extrato_dez.pdf · 보호 문서 · 고객 힌트 “사무실 이름 + 연도”'], [`키 복원 → 문서 열림 · ${randInt(18, 31)}p 추가 확보`]),
        scan: (p) => stage({
          key: 'SCAN', tag: '스캔', ko: `${p.x.pages}페이지 스캔 · OCR`, en: 'binarize · OCR · layout',
          expr: `OCR <span class="op">·</span> ${p.x.pages} páginas <span class="op">·</span> por+eng`, cls: 'code',
          steps: [
            '전처리 · 이진화 · 노이즈 제거 · 300dpi 재샘플링',
            `레이아웃 분석 · 표 영역 ${fmt(p.x.pages * randInt(5, 7))}개 검출`,
            `저신뢰 페이지 ${randInt(5, 14)}개 재판독 · ${rand(91, 94).toFixed(1)}% → ${rand(98, 99.6).toFixed(1)}%`,
            `텍스트 ${fmt(p.x.pages * randInt(1800, 2600))}자 추출 · 언어 por`,
          ],
          viz: { type: 'pages', total: p.x.pages, label: (k, n) => `p.${k} / ${n}`, right: () => `OCR ${rand(97, 99.6).toFixed(1)}%`, done: '재판독 완료 ✓', ms: rand(7500, 9500) }, vizAt: 1,
          cand: () => `p.${randInt(1, p.x.pages)} · conf ${rand(0.82, 0.99).toFixed(3)}`, candLabel: '저신뢰 재판독',
          answer: `${p.x.pages} / ${p.x.pages} 페이지 <span class="approx">OCR ${rand(98.4, 99.6).toFixed(1)}%</span>`, answerText: `scan:${p.x.pages}`, chip: '✓ 스캔 완료',
        }),
        deskew: (p) => solveIn('eigen', '기울기 보정 · 표 축 정렬', [`p.${randInt(40, p.x.pages - 20)} 외 ${randInt(18, 46)}p · 기울기 ${rand(1.2, 3.8).toFixed(1)}° · 텍스트 라인 공분산 행렬`], ['주축 회전 · 표 격자 재정렬 ✓']),
        convert: (p) => stage({
          key: 'CONVERT', tag: '변환', ko: '자료 변환 · 정규화', en: 'parse · normalize · dedupe',
          expr: 'R$ 1.234,56 <span class="arr">→</span> 1234.56 <span class="op">·</span> 15/03 <span class="arr">→</span> 2024-03-15', cls: 'code',
          steps: [
            `표 → 행 ${fmt(p.x.rows)}개 파싱 · 병합 셀 ${randInt(40, 160)}개 분해`,
            '날짜 dd/mm/aaaa → ISO 8601',
            `금액 R$ 표기 → 숫자 · 소수점 쉼표 · 출금 ${fmt(Math.round(p.x.rows * rand(0.4, 0.6)))}건`,
            `적요 정규화 · ${randInt(180, 420)}개 표현 → ${randInt(24, 40)}개 분류`,
            `중복 거래 ${randInt(6, 30)}건 제거 · SHA-256 행 지문`,
          ],
          cand: () => `${pick(BR_DESC)} → ${pick(['receita', 'despesa', 'tarifa', 'transferência'])}`, candLabel: '분류 규칙 탐색',
          answer: `${fmt(p.x.rows)}행 정규화 <span class="approx">오류 0</span>`, answerText: `rows:${p.x.rows}`, chip: '✓ 변환',
        }),
        reconcile: () => solveIn('system', '합계 검증 · 누락 값 복원', [`월말 잔액 불일치 ${randInt(2, 3)}건 · 번진 숫자 3칸 → 연립방정식`], ['잔액 재계산 · 12개월 연속성 ✓']),
        export: (p) => stage({
          key: 'XLSX', tag: '엑셀', ko: '엑셀로 전환', en: 'workbook · format · pivot',
          expr: `extrato_2024.xlsx <span class="op">·</span> 13 sheets <span class="op">·</span> ${fmt(p.x.rows)} rows`, cls: 'code',
          steps: ['워크북 생성 · 월별 시트 12개 + 요약', '서식 · R$ 통화 · 날짜 · 틀 고정 · 자동 필터', '요약 피벗 · 월별 입금/출금/잔액 · 차트 2개', `수식 교차검산 · SUM ${randInt(40, 120)}개 ✓`],
          viz: { type: 'sheet', file: 'extrato_2024.xlsx · Janeiro', cols: ['Data', 'Descrição', 'Valor', 'Saldo'], fr: '0.9fr 1.7fr 1fr 1fr', row: brRows(), total: p.x.rows, ms: 7000 }, vizAt: 1,
          answer: `extrato_2024.xlsx <span class="approx">${fmt(p.x.rows)}행</span>`, ansCls: 'code', answerText: 'xlsx', chip: '✓ 생성',
        }),
      },
    },

    scrape: {
      w: 2, cat: 'agent', lang: 'de', board: '데이터 마켓', cc: 'DE', city: '베를린', budget: [10, 18], upsell: [7, 12], auto: 0.5,
      clients: ['@preis.jonas', '@shop.mueller', '@lena.analytics', '@handel.k'],
      names: ['Price Intelligence Scraper', 'Competitor Price Feed'],
      init(p) { p.x = { urls: pick([3200, 4000, 4800]), shops: randInt(5, 9) }; },
      ko: (p) => `경쟁 상품 ${fmt(p.x.urls)}개 가격 수집 → 엑셀`,
      orig: (p) => `Preise von ${grp(String(p.x.urls), '.')} Produktseiten sammeln (Excel)`,
      want: (p) => `고객은 경쟁 쇼핑몰 ${p.x.shops}곳의 상품 ${fmt(p.x.urls)}개 가격을 한눈에 비교할 수 있는 엑셀을 원해요.`,
      how: () => '사이트 구조부터 파악하고, 속도 제한을 지켜서 수집한 뒤 같은 상품끼리 묶으면 될 것 같아요.',
      req: (p) => ['요구사항 · 상품명 · 판매처 · 가격(€) · 수집일 · 최저가 표시', `대상 · 쇼핑몰 ${p.x.shops}곳 · 상품 ${fmt(p.x.urls)}개`, '계획 · 구조 분석 → 수집 → 매칭 → 가격 분석 → 엑셀 → 납품', '원칙 · robots.txt 준수 · 호스트당 초당 2요청 · 공개 페이지만'],
      ok: [['Klingt gut, legen Sie los!', '좋아요, 시작해 주세요!'], ['Super, danke!', '좋아요, 고마워요!']],
      thanks: [['Perfekt, genau so wollte ich das. Danke!', '완벽해요, 딱 원하던 거예요. 감사합니다!'], ['Wow, schon fertig? Top!', '벌써요? 최고예요!']],
      file: () => 'preisvergleich.xlsx',
      qa: () => [`표본 ${randInt(50, 120)}개 수동 대조 · 가격 일치 ${rand(99.2, 99.9).toFixed(1)}%`, '최저가 하이라이트 · 조건부 서식 ✓', `파일 업로드 · ${rand(0.8, 3.2).toFixed(1)} MB · 메시지 발송`],
      automate: () => ({
        en: 'schedule · crawl · diff · alert',
        ask: [['Können Sie das täglich automatisch laufen lassen?', '이거 매일 자동으로 돌아가게 할 수 있나요?']],
        think: '가격은 매일 바뀌니까 자동화가 맞네요. 바뀐 것만 알려 드리면 더 좋겠다.',
        offer: '가능해요. 매일 아침 수집해서 가격이 바뀐 상품만 따로 알려 드릴게요',
        yes: [['Perfekt, machen wir so!', '좋아요, 그렇게 하죠!']],
        expr: 'cron <span class="op">·</span> 0 7 * * * <span class="op">·</span> crawl <span class="arr">→</span> diff <span class="arr">→</span> alert',
        nodes: ['스케줄', '수집', '매칭', '변동 감지', '알림'],
        steps: ['스케줄 · 매일 07:00 (CET)', '변동 감지 · 전일 대비 ±1% 이상만 추출', '알림 · 요약 메일 + 엑셀 첨부', `테스트 실행 · ${randInt(200, 600)} URL · 변동 ${randInt(8, 40)}건 감지 ✓`],
        when: '매일 07:00',
      }),
      plan: (p) => ['plan', 'review', 'crawl', 'match', 'elastic', 'export', ...(p.auto ? ['auto'] : []), 'deliver'],
      st: {
        review: (p) => stage({
          key: 'SITEMAP', tag: '검토', ko: '사이트 구조 분석', en: 'sitemap · selectors',
          expr: `sitemap.xml <span class="op">·</span> ${p.x.shops} shops`, cls: 'code',
          steps: [`sitemap ${p.x.shops}개 · 상품 URL ${fmt(p.x.urls)}개 확인`, `가격 위치 · 구조화 데이터 ${randInt(2, p.x.shops - 1)}곳 · 나머지 HTML`, 'robots.txt 확인 · 허용 경로만 · crawl-delay 준수', `셀렉터 ${randInt(12, 30)}개 작성 · 샘플 50p 검증 ✓`],
          answer: '수집 설계 완료', answerText: `design:${p.id}`, chip: '✓ 검토',
        }),
        crawl: (p) => stage({
          key: 'CRAWL', tag: '수집', ko: `상품 페이지 ${fmt(p.x.urls)}개 수집`, en: 'polite crawl · retry',
          expr: `GET <span class="op">×</span> ${fmt(p.x.urls)} <span class="op">·</span> 2 req/s/host`, cls: 'code',
          steps: [`큐 생성 · 호스트 ${p.x.shops}개 · 호스트별 속도 제한`, `HTTP 200 ${rand(97.5, 99.4).toFixed(1)}% · 429 재시도 ${randInt(12, 60)}건`, `가격 · 재고 · 배송비 추출 · ${fmt(p.x.urls)}건`, `스냅샷 저장 · ${rand(40, 180).toFixed(1)} MB`],
          viz: { type: 'pages', total: 300, label: (k, n) => `${fmt(Math.round((k * p.x.urls) / n))} / ${fmt(p.x.urls)} URL`, right: () => `200 OK ${rand(97.5, 99.6).toFixed(1)}%`, done: '재시도 완료 ✓', ms: rand(7500, 9500) }, vizAt: 1,
          answer: `${fmt(p.x.urls)} / ${fmt(p.x.urls)} URL <span class="approx">수집 완료</span>`, answerText: `crawl:${p.x.urls}`, chip: '✓ 수집',
        }),
        match: (p) => solveIn('collision', '동일 상품 매칭 · 지문 충돌 검사', [`상품명 정규화 → SHA-256 지문 · ${fmt(p.x.urls)}개`], [`동일 상품 ${fmt(Math.round((p.x.urls / p.x.shops) * rand(0.8, 1.1)))}개 그룹 · 오매칭 0`]),
        elastic: () => solveIn('newton', '가격 탄력성 추정', [`가격-판매순위 곡선 · 상품 ${randInt(120, 400)}개`], ['탄력성 → 최저가 경보 기준 산출 ✓']),
        export: (p) => stage({
          key: 'XLSX', tag: '엑셀', ko: '엑셀로 전환', en: 'workbook · lowest price',
          expr: `preisvergleich.xlsx <span class="op">·</span> ${fmt(p.x.urls)} rows`, cls: 'code',
          steps: ['시트 · 전체 / 판매처별 / 최저가', '조건부 서식 · 최저가 초록 · 품절 회색', `요약 · 판매처별 평균가 · 가격 격차 상위 ${randInt(20, 50)}개`],
          viz: { type: 'sheet', file: 'preisvergleich.xlsx · Alle', cols: ['Produkt', 'Händler', 'Preis', 'Datum'], fr: '1.8fr 0.8fr 0.9fr 0.9fr', row: deRows(), total: p.x.urls, ms: 6500 }, vizAt: 1,
          answer: `preisvergleich.xlsx <span class="approx">${fmt(p.x.urls)}행</span>`, ansCls: 'code', answerText: 'xlsx', chip: '✓ 생성',
        }),
      },
    },

    bugfix: {
      w: 1.4, cat: 'agent', lang: 'en', board: '바운티 보드', cc: 'US', city: '오스틴', budget: [18, 32],
      clients: ['@devon.k', '@mia.codes', '@tom.backend', '@paylane.ops'],
      names: ['Payment Double-Charge Fix', 'Checkout Race Condition'],
      init(p) { p.x = { repo: pick(['payment-gateway', 'billing-core', 'checkout-api']), loc: randInt(60, 480) }; },
      ko: () => '결제 서버 간헐적 이중 결제 버그 수정',
      orig: () => 'Fix intermittent double-charge bug in our payment service',
      want: () => '결제가 가끔 두 번 되는 버그가 있대요. 재현이 안 돼서 다들 손을 놓은 건이에요.',
      how: () => '로그에서 재현 조건부터 찾고, 동시성 문제인지 확인한 다음 테스트로 못 박으면 될 것 같아요.',
      req: (p) => [`저장소 · ${p.x.repo} · ${p.x.loc}K LOC · TypeScript/Go`, `증상 · 주 ${randInt(3, 9)}회 이중 청구 · 재현 불가`, '계획 · 로그 분석 → 재현 → 수정 → 검증 → PR', '완료 조건 · 재현 테스트 통과 · 리뷰 승인'],
      ok: [['Sounds great, go ahead!', '좋아요, 진행해 주세요!'], ['Perfect, thanks!', '좋아요, 고마워요!']],
      thanks: [['Wow, that was fast. Merging now!', '와, 빠르네요. 바로 머지할게요!'], ['You nailed it. Thanks!', '정확하네요. 고마워요!']],
      file: () => `PR #${randInt(1200, 9800)}`,
      qa: () => [`CI · 테스트 ${fmt(randInt(800, 2400))}개 통과 · 커버리지 +${rand(0.4, 2.1).toFixed(1)}%`, `부하 테스트 · 동시 ${randInt(200, 800)}요청 · 이중 청구 0`, 'PR 설명 · 원인 / 수정 / 검증 정리 · 리뷰 요청'],
      plan: () => ['plan', 'logs', 'codefix', 'nonce', 'sig', 'deliver'],
      st: {
        logs: () => stage({
          key: 'REPRO', tag: '검토', ko: '로그 분석 · 재현', en: 'trace · reproduce',
          expr: 'grep "charge.created" <span class="op">·</span> 30d', cls: 'code',
          steps: [`로그 ${rand(2.1, 9.8).toFixed(1)} GB · 30일 · charge.created 이벤트`, `이중 청구 ${randInt(18, 64)}건 · 전부 웹훅 재시도 직후`, '가설 · 멱등성 키 없이 동시 처리 → 경쟁 상태', `재현 스크립트 · 동시 2요청 · ${randInt(3, 9)}/50 재현 ✓`],
          answer: '재현 성공 <span class="approx">race condition</span>', answerText: 'repro', chip: '✓ 재현',
          post: [{ t: 'think', text: '잡았다. 두 요청이 동시에 들어올 때만 생기는 문제였네요.' }],
        }),
        codefix: () => solveIn('codefix', '수정 패치 작성'),
        nonce: () => solveIn('inverse', '멱등성 키 · nonce 재계산', ['nonce 할당식 점검 · 모듈러 연산 오류 발견'], ['nonce 충돌 0 · 키 공간 검증 ✓']),
        sig: () => solveIn('modexp', '웹훅 서명 검증', ['재시도 웹훅 · 서명 검증 경로 점검'], ['서명 검증 통과 · 위조 재시도 차단 ✓']),
      },
    },

    research: {
      w: 1.4, cat: 'agent', lang: 'en', board: '리서치 마켓', cc: 'SG', city: '싱가포르', budget: [14, 24],
      clients: ['@wei.ventures', '@sg.strategy', '@nadia.insights'],
      names: ['SEA Agent Market Report', 'Agent Adoption Brief'],
      init(p) { p.x = { pages: pick([12, 16, 20]), srcs: randInt(40, 90) }; },
      ko: (p) => `동남아 AI 에이전트 시장 리서치 (${p.x.pages}p 리포트)`,
      orig: (p) => `Market research: AI agent adoption in Southeast Asia (${p.x.pages}-page report)`,
      want: () => '고객은 동남아 6개국 AI 에이전트 도입 현황과 3년 전망을 투자 검토용으로 받고 싶어 해요.',
      how: () => '공개 자료로 시장 규모를 추정하고, 성장률은 수식으로 역산해서 근거를 남기면 될 것 같아요.',
      req: (p) => [`범위 · 6개국 · 기업 ${randInt(120, 300)}곳 · 2021–2027`, `산출물 · ${p.x.pages}p 리포트 · 차트 · 출처 목록`, '계획 · 자료 조사 → 규모 추정 → 성장률 → 작성 → 납품', '원칙 · 공개 자료만 · 모든 수치에 출처'],
      ok: [['Great, looking forward to it.', '좋아요, 기대할게요.'], ['Sounds good, go ahead!', '좋아요, 진행해 주세요!']],
      thanks: [['This is excellent. Exactly what we needed.', '훌륭해요. 딱 필요했던 내용이에요.'], ['Super clear report, thank you!', '정말 명확한 리포트네요, 감사해요!']],
      file: () => 'sea_agents_report.pdf',
      qa: (p) => [`사실 확인 · 수치 ${randInt(60, 140)}개 · 출처 대조 ✓`, `차트 ${randInt(8, 14)}개 · 표기 통일`, `PDF ${p.x.pages}p · ${rand(1.8, 6.4).toFixed(1)} MB · 업로드`],
      plan: () => ['plan', 'desk', 'size', 'cagr', 'write', 'deliver'],
      st: {
        desk: () => solveIn('research', '자료 조사'),
        size: () => solveIn('integral', '시장 규모 추정', ['월별 도입 곡선 · 6개국 · 누적 규모 = 적분'], [`추정 시장 규모 US$${rand(1.2, 4.8).toFixed(1)}B · 오차 ±${randInt(8, 15)}%`]),
        cagr: () => solveIn('newton', 'CAGR 역산', ['2024 → 2027 · 목표 규모에서 성장률 r 역산'], [`CAGR ${rand(24, 48).toFixed(1)}% · 민감도 ±5% 시나리오`]),
        write: (p) => stage({
          key: 'WRITE', tag: '작성', ko: '리포트 작성', en: 'outline · draft · charts',
          expr: `${p.x.pages}p <span class="op">·</span> 차트 ${randInt(8, 14)} <span class="op">·</span> 출처 ${p.x.srcs}`,
          steps: ['목차 · 요약 → 국가별 현황 → 규모 → 전망 → 리스크', `초안 ${fmt(p.x.pages * randInt(380, 520))}단어 · 인용 ${p.x.srcs}개`, `차트 ${randInt(8, 14)}개 · 표 ${randInt(4, 9)}개`, `자기 검토 · 사실 확인 ${randInt(30, 60)}건 · 수정 ${randInt(4, 12)}건`],
          cand: () => `${pick(['요약', '전망', '리스크', '국가별'])} v${randInt(2, 6)} · 가독성 ${rand(0.7, 0.95).toFixed(2)}`, candLabel: '문단 다듬기',
          answer: `리포트 완성 <span class="approx">${p.x.pages}p</span>`, answerText: 'report', chip: '✓ 작성',
        }),
      },
    },

    audit: {
      w: 1.2, cat: 'crypto', lang: 'ko', board: '보안 마켓', cc: 'KR', city: '서울', budget: [18, 30],
      clients: ['@한강핀테크', '@작은상점', '@노드지기', '@블록장인'],
      names: ['Legacy Crypto Audit', 'Key Management Review'],
      init(p) { p.x = { mods: randInt(4, 9) }; },
      ko: () => '레거시 암호화 모듈 보안 감사',
      orig: () => '오래된 결제 모듈 암호화 보안 점검 부탁드립니다 (보고서 필요)',
      want: () => '고객은 10년 된 결제 모듈의 암호화가 아직 안전한지, 근거가 담긴 보고서로 받고 싶어 해요.',
      how: () => '키 길이랑 알고리즘부터 보고, 테스트 키로 실제로 깨지는 걸 시연해서 보여 드리면 설득력 있겠어요.',
      req: (p) => [`범위 · 암호화 모듈 ${p.x.mods}개 · 키 관리 · 해시`, '방식 · 정적 분석 + 테스트 키로 공격 시연', '계획 · RSA → 레거시 암호 → 서명 → 해시 → 보고서', '산출물 · 취약점 보고서 + 개선안'],
      ok: [['네, 진행 부탁드립니다!'], ['좋습니다. 잘 부탁드려요.']],
      thanks: [['보고서 깔끔하네요. 바로 개선 작업 들어갈게요!'], ['이렇게 빨리요? 감사합니다!']],
      file: () => 'audit_report.pdf',
      qa: () => [`취약점 ${randInt(3, 7)}건 · 심각 ${randInt(1, 2)} · 높음 ${randInt(1, 3)}`, '개선안 · RSA-3072 · AES-GCM · SHA-256 전체 길이', `보고서 ${randInt(14, 26)}p · 재현 스크립트 첨부`],
      plan: () => ['plan', 'rsa', 'vig', 'ecc', 'hash', 'deliver'],
      st: {
        rsa: () => solveIn('rsa', '짧은 RSA 키 시연', ['레거시 키 길이 점검 · 테스트 키로 공격 시연'], ['결론 · 키 길이 상향 필요']),
        vig: () => solveIn('vigenere', '레거시 문자열 암호 점검', ['설정 파일 암호화 · 반복 키 사용 발견'], ['결론 · 표준 AEAD로 교체 권고']),
        ecc: () => solveIn('ecdlp', '서명 키 안전성 점검', ['테스트 곡선 · 작은 위수 · 키 공간 축소 의심'], ['결론 · 표준 곡선 + 결정적 nonce 권고']),
        hash: () => solveIn('collision', '잘린 해시 충돌 점검', ['세션 토큰 · SHA-256 앞부분만 사용'], ['결론 · 전체 길이 해시 사용 권고']),
      },
    },

    // Powerball picks settle separately once the result has been published.
    treasury: {
      w: 0, cat: 'market', self: true,
      names: ['Odds & Spread Desk', 'Cross-Market Router', 'Sports × Crypto', 'Delta Neutral Desk', 'Arbitrage Monitor'],
      init(p) { p.x = { bank: usdUnits(RESERVE_USD * 2) }; },
      ko: () => '스포츠 양방 · 코인 차익 · 현물·선물 · 상품 괴리',
      // Coin trades come up often: cross-venue, triangle, spot+futures and product gaps.
      plan: () => ['risk', 'surebet', 'spread', ...shuffle(['surebet', 'arb', 'basis', 'spread', 'oddeven', 'product', 'surebet', 'basis', 'product']), 'surebet', 'pnl'],
      st: {
        risk: (p) => stage({
          key: 'RISK', tag: '운용', ko: '운용 점검', en: 'risk limits · allocation', cat: 'market',
          expr: `자체 자금 ${M(p.x.bank, 2)} <span class="op">·</span> 손실 한도 2%`,
          feed: [{ t: 'think', text: '경기별 배당과 거래소 양쪽 호가를 비교할게요.' }, { t: 'think', text: '체결 비용을 빼고도 차익이 남는지 먼저 확인합니다.' }],
          steps: [`자금 ${M(p.x.bank, 2)} · 일일 손실 한도 ${M(p.x.bank * 0.02, 2)}`, '전략 · 스포츠 양방 · 코인 차익 · 현물·선물 · 상품 괴리 · 파워볼 홀짝', `코인 준비금 · 거래소 A·B 각 $${NF.format(RESERVE_USD)} · 레버리지 없음`, `파워볼 · 오늘 수익 $${PB_STAKE_USD} 이상일 때만 1회 $${PB_STAKE_USD}`, `경기별 배당 5곳 비교 · 블록 피드 · 거래소 3곳 연결 ✓`],
          answer: '운용 시작', answerText: `risk:${p.id}`, chip: '✓ 한도 설정', rev: 0,
        }),
        pnl: (p) => stage({
          key: 'PNL', tag: '정산', ko: '운용 정산', en: 'P&L · rebalance', cat: 'market',
          expr: `P&amp;L <span class="op">·</span> ${p.rev >= 0 ? '+' : '−'}${M(Math.abs(p.rev), 2)}`, ansCls: p.rev >= 0 ? 'money' : 'loss',
          steps: [`실현 손익 ${p.rev >= 0 ? '+' : '−'}${M(Math.abs(p.rev), 2)} · 수익률 ${((p.rev / p.x.bank) * 100).toFixed(2)}%`, pbSummary(p), sportsSummary(p), '경기 종료 전 주문은 손익에서 제외합니다'],
          answer: `${p.rev >= 0 ? '+' : '−'}${M(Math.abs(p.rev), 2)} <span class="approx">운용 종료</span>`, answerText: `pnl:${p.id}`, chip: '✓ 정산', rev: 0,
        }),
      },
    },
  };

  // sourcing: what the scout sees on the boards (the rejections are where the human side shows)
  const BOARDS = ['프리랜서 마켓', '바운티 보드', '데이터 마켓', '리서치 마켓', '보안 마켓', 'API 마켓'];
  const GIGS_NO = [
    ['회사 발표 PPT 20장, 내일 아침까지요', 'PPT는 정중히 사양할게요. 이미 대기열이 꽉 찼어요.'],
    ['PPT 템플릿 예쁘게만 다듬어 주세요', '또 PPT네요… 이번 주는 PPT 사절이에요.'],
    ['제 계정으로 로그인해서 대신 해 주세요', '계정 공유는 안 받아요. 보안 원칙이라서요.'],
    ['리포트 대신 써 주세요 (A+ 보장)', '대필은 안 해요. 이건 정중히 거절.'],
    ['로고 시안 무한 수정 가능하신 분', '‘무한 수정’은 무한히 정중하게 거절할게요.'],
    ['예산 미정 · 일단 연락 주세요', '예산 미정은 보통 0원이더라고요. 패스.'],
    ['100배 갈 코인 찍어 주세요', '예측은 해도 약속은 못 해요.'],
    ['쇼핑몰 통째로 이번 주말까지', '마감이 좀 비현실적이에요. 다음 기회에.'],
    ['SNS 팔로워 1만 명 늘려 주세요', '그런 방식으로는 일하지 않아요.'],
    ['엑셀 시트 300개 수작업 정리', '단가가 너무 낮아요. 아쉽지만 패스.'],
  ];
  const NO_CLIENTS = ['@마감요정', '@주말코더', '@알파헌터', '@한밤의개발자', '@리서치냥', '@도시농부', '@새벽물류', '@퀀트곰'];
  const OPENERS = ['좋아, 하나 끝. 다음 일감 찾아볼게요.', '기지개 한 번 켜고… 게시판 둘러볼게요.', '방금 건 깔끔했어요. 이번엔 뭘 해 볼까.', '물 한 잔 마신 셈 치고, 다음 일감 보러 갑니다.', '정산 확인했어요. 쉬는 건 사람 몫이고, 다음 거 찾을게요.'];
  const ACCEPTS = ['딱 우리 일이네요.', '단가도 괜찮고 마감도 여유 있어요.', '리뷰 좋은 고객이네요. 이걸로 할게요.', '이건 자신 있어요. 지원합니다.'];
  const PITCH = (p) => [`제가 맡을게요. ${p.n}단계로 나눠서 바로 시작할게요.`, `비슷한 작업 많이 해 봤어요. ${p.n}단계로 진행하고 중간 결과도 공유할게요.`, '지금 바로 착수할 수 있어요. 오늘 안에 첫 결과 보여 드릴게요.'];
  const HELLO = {
    pt: [['Oi! Pode começar hoje?', '안녕하세요! 오늘 시작 가능해요?'], ['Opa, resposta rápida! Fechado.', '오, 답장 빠르네요! 계약할게요.']],
    de: [['Hallo! Wann können Sie anfangen?', '안녕하세요! 언제 시작할 수 있어요?'], ['Klingt gut. Deal!', '좋네요. 계약하죠!']],
    en: [['Hi! Can you start today?', '안녕하세요! 오늘 시작 가능해요?'], ["Fast reply, love it. Let's do it.", '답장 빠르네요. 진행하죠.']],
    ko: [['오 답장 빠르시네요. 바로 부탁드려요!'], ['리뷰 보고 연락드렸어요. 잘 부탁드립니다!']],
  };
  const NEGO = {
    pt: [['Consegue fazer um descontinho?', '조금만 깎아 줄 수 있어요?']],
    de: [['Geht preislich noch etwas?', '가격 조금 조정될까요?']],
    en: [['Any chance of a small discount?', '조금 할인될까요?']],
    ko: [['혹시 조금만 조정 가능할까요?']],
  };
  const DEAL = { pt: [['Fechado! 🤝', '좋아요, 계약!']], de: [['Abgemacht!', '좋아요, 계약!']], en: [['Deal!', '좋아요, 계약!']], ko: [['좋아요, 계약하죠!']] };
  const ENG = [
    { id: 'gpt', name: 'ChatGPT', short: 'GPT', c1: '#19c37d' },
    { id: 'claude', name: 'Claude', short: 'Claude', c1: '#e0805e' },
    { id: 'gemini', name: 'Gemini', short: 'Gemini', c1: '#6f9bff' },
  ];
  const GLYPH = {
    api: '<svg viewBox="0 0 24 24"><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    gpt: '<svg viewBox="0 0 24 24"><path d="M12 3.2l7.6 4.4v8.8L12 20.8l-7.6-4.4V7.6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.7" fill="currentColor"/></svg>',
    claude: '<svg viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18"/></g></svg>',
    gemini: '<svg viewBox="0 0 24 24"><path d="M12 2.5c.7 5 3.8 8.4 9.5 9.5-5.7 1.1-8.8 4.5-9.5 9.5-.7-5-3.8-8.4-9.5-9.5 5.7-1.1 8.8-4.5 9.5-9.5z" fill="currentColor"/></svg>',
  };

  /* =====================================================================
   * persistent state
   * ===================================================================== */
  const LS_KEY = 'awm.state.v2', LS_OLD = 'awm.state.v1';
  const AVG_PROJECT_MS = 930000;
  const simulationDay = () => usdUnits(Operations.target(dayKey()));
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const sinceMidnight = (t = Date.now()) => { const d = new Date(t); return t - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const fakeHist = () => Array.from({ length: 60 }, () => simulationDay() / 1440 * rand(0.35, 1.65));
  const rowId = () => 'L' + Date.now().toString(36) + randHex(4);
  const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const ledgerTime = t => dayKey(t) === dayKey() ? hm(t) : dayKey(t).slice(5) + ' ' + hm(t);
  function fakeLedger(now, seq) {
    const out = [];
    let t = now - randInt(4, 15) * 1000;
    for (let i = 0; i < 10; i++) {
      // Client deliveries are rare, so the recent history is all market trades.
      const p = makeKind(pick(['spread', 'arb', 'basis', 'basis', 'product', 'product']), 1.1);
      const row = { src: p.src, d: p.note, v: p.rev };
      out.push({ id: rowId() + i, ...row, t });
      t -= randInt(45, 180) * 60000;
    }
    return out;
  }

  // All three engines can pause at the same time. Only then does API usage begin.
  const HOUR = 3600000, WIN = 5 * HOUR;
  function newWindow(st, start) {
    st.ws = start;
    st.hit = start + WIN * rand(0.32, 0.78);
    st.waitUntil = 0;
  }
  function freshEngines(prev) {
    const now = Date.now(), tok = (id, a, b) => (prev && prev[id] && prev[id].tokens > 0 ? prev[id].tokens : randInt(a, b));
    // ChatGPT · Gemini already hit their 5-hour caps; Claude carries the load close to its own
    const gws = now - rand(1.3, 2.4) * HOUR, mws = now - rand(3.3, 4.4) * HOUR, cws = now - rand(2.0, 2.7) * HOUR, cu = rand(86, 93);
    return {
      gpt: { ws: gws, hit: gws + rand(0.7, 1.2) * HOUR, waitUntil: gws + WIN, capped: 0, queue: randInt(4, 8), tokens: tok('gpt', 1200000, 4800000) },
      claude: { ws: cws, hit: cws + ((now - cws) * 100) / cu, waitUntil: 0, capped: 0, queue: randInt(3, 6), tokens: tok('claude', 2400000, 6200000) },
      gemini: { ws: mws, hit: mws + rand(1.4, 2.6) * HOUR, waitUntil: mws + WIN, capped: 0, queue: randInt(3, 7), tokens: tok('gemini', 900000, 3600000) },
    };
  }
  const usageOf = (st, now = Date.now()) => {
    if (st.waitUntil > now) return 100;
    return clamp((100 * (now - st.ws)) / Math.max(60000, st.hit - st.ws), 0, 99.9);
  };
  // Advance every engine's window to now.
  function evolveEngines(now, emit = () => {}) {
    for (const e of ENG) {
      const st = S.engines[e.id];
      for (let guard = 0; guard < 16; guard++) {
        if (st.waitUntil) {
          if (now < st.waitUntil) break;
          const rel = st.waitUntil;
          newWindow(st, now - rel < WIN ? rel : now - rand(0.05, 0.6) * WIN);
          if (now - rel < 60000) emit(e, 'reset');
          continue;
        }
        const end = st.ws + WIN;
        if (now >= end) {
          newWindow(st, now - end < WIN ? end : now - rand(0.05, 0.6) * WIN);
          if (now - end < 60000) emit(e, 'roll');
          continue;
        }
        if (now >= st.hit) {
          st.waitUntil = end;
          st.queue = Math.min(14, st.queue + randInt(1, 3));
          emit(e, 'limit');
          continue;
        }
        break;
      }
    }
  }

  function freshState(old) {
    const now = Date.now();
    const keep = old && old.firstRun && old.engines && old.projectsDone >= 0;
    const firstRun = keep ? old.firstRun : now - (randInt(9, 24) * 86400000 + randInt(0, 86399999));
    const done = keep ? old.projectsDone : Math.floor(((now - firstRun) / AVG_PROJECT_MS) * rand(0.55, 0.7));
    const seq = keep ? old.seq : done + 1;
    return {
      v: 2, firstRun, savedAt: keep ? old.savedAt || now : now,
      seq, projectsDone: done, tasksDone: keep ? old.tasksDone : done * 12 + randInt(0, 99),
      engines: freshEngines(keep ? old.engines : null), queue: null, active: null,
      cur: 'KRW', fx: null,
      rev: {
        total: (now - firstRun) / 86400000 * simulationDay() * rand(0.96, 1.03),
        today: usdUnits(Operations.pace(sinceMidnight(now), Operations.target(dayKey(now)))) * rand(0.95, 1.02),
        day: dayKey(now), hist: fakeHist(), min: Math.floor(now / 60000),
      },
      ledger: fakeLedger(now, seq),
    };
  }
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let S = load(LS_KEY);
  if (!S || S.v !== 2 || !S.engines || !S.rev || !Array.isArray(S.ledger) || !S.firstRun) {
    S = freshState(load(LS_OLD));
    try { localStorage.removeItem(LS_OLD); } catch { /* ignore */ }
  }
  if (!ENG.every((e) => S.engines[e.id] && S.engines[e.id].ws > 0)) S.engines = freshEngines(S.engines);
  S.api ||= {};
  if (S.cur !== 'KRW') S.cur = 'USD';
  S.sports ||= { pending: [], history: [] };
  if (S.pbProvider !== 'named-5m') {
    if (Array.isArray(S.pb) && S.pb.length) S.pbDonghaeng = S.pb;
    S.pbProvider = 'named-5m';
    delete S.pbUrl;
    S.pb = [];
    delete S.oe;
    S.ledger = S.ledger.filter(row => row.src !== 'oddeven');
  }
  // Reprice only open orders. Preserve all posted amounts and prior balances.
  Sports.upgradePending(S.sports);
  if (Array.isArray(S.pb)) {
    for (const r of S.pb) if (r.ball == null) r.stake = PB_STAKE_USD;
  }
  FXR.cur = S.cur;
  if (S.fx && S.fx.rate > 500 && S.fx.rate < 5000) FXR.rate = S.fx.rate;
  {
    // the work "kept going" while the page was closed
    const now = Date.now(), gap = now - (S.savedAt || now);
    if (gap > 10 * 60000) {
      const k = Math.floor((gap / AVG_PROJECT_MS) * rand(0.9, 1.1));
      const sameDay = S.rev.day === dayKey(now);
      const missed = Operations.offline(gap, sinceMidnight(now), S.rev.today / usdUnits(1), Operations.pendingSports(S.sports.pending), dayKey(now), S.rev.day);
      const earned = usdUnits(missed.total);
      S.projectsDone += k;
      S.tasksDone += k * 12;
      S.seq += k;
      S.queue = null;
      S.active = null;
      S.rev.total += earned;
      S.rev.today = (sameDay ? S.rev.today : 0) + usdUnits(missed.today);
      S.rev.day = dayKey(now);
      S.rev.hist = fakeHist();
      S.rev.min = Math.floor(now / 60000);
      if (earned > 0) S.ledger.unshift({ id: rowId(), src: 'offline', d: `${fmtDur(gap)} · ${fmt(k)} projects`, v: earned, t: now });
      S.ledger = S.ledger.slice(0, 14);
      for (const id in S.engines) S.engines[id].tokens += Math.floor(k * rand(3000, 9000));
    }
  }
  evolveEngines(Date.now());
  const save = () => { S.savedAt = Date.now(); try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* storage unavailable */ } };
  save();

  /* =====================================================================
   * DOM refs
   * ===================================================================== */
  const el = {
    uptime: $('#uptime'), sProj: $('#statProjects'), sTask: $('#statTasks'), sRate: $('#statRate'), date: $('#date'), clock: $('#clock'),
    revToday: $('#revToday'), revTotal: $('#revTotal'), revDelta: $('#revDelta'), revBox: $('.rev'), revHour: $('#revHour'), revBars: $('#revBars'), ledger: $('#ledger'),
    active: $('#activeCard'), queue: $('#queueList'), qCount: $('#queueCount'),
    taskIdx: $('#taskIdx'), taskCat: $('#taskCat'), taskType: $('#taskType'), engine: $('#taskEngine'), timer: $('#taskTimer'),
    main: $('#solverMain'), problem: $('#problem'), steps: $('#steps'), answer: $('#answer'), seal: $('#seal'), settle: $('#settle'), bar: $('#taskBar'), summary: $('#summary'),
    net: $('#net'), netCount: $('#netCount'), netRoot: $('#netRoot'), netBar: $('#netBar'), netPct: $('#netPct'), netOverlay: $('#netOverlay'),
    log: $('#log'), usage: $('#usage'), spark: $('#spark'), sparkVal: $('#sparkVal'), fxTag: $('#fxTag'), toast: $('#toast'),
  };

  /* =====================================================================
   * text decode effect
   * ===================================================================== */
  const GLYPHS = '0123456789abcdef+−=×<>/#%∑∂λπΔ∫';
  const rg = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
  function decode(target, html, { duration = 600, mode = 'resolve' } = {}) {
    target.innerHTML = html;
    const nodes = [];
    const w = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) nodes.push({ n: w.currentNode, t: Array.from(w.currentNode.nodeValue) });
    const total = nodes.reduce((s, x) => s + x.t.length, 0) || 1;
    return new Promise((resolve) => {
      const t0 = performance.now();
      let last = 0;
      const frame = (now) => {
        const p = Math.min(1, (now - t0) / duration);
        if (p < 1 && now - last < 34) { requestAnimationFrame(frame); return; }
        last = now;
        const rev = p * total;
        let i = 0;
        for (const x of nodes) {
          let s = '';
          for (const ch of x.t) {
            if (ch === ' ' || i < rev) s += ch;
            else if (mode === 'type') { if (i < rev + 3) s += rg(); }
            else s += rg();
            i++;
          }
          x.n.nodeValue = s;
        }
        if (p < 1) requestAnimationFrame(frame);
        else { for (const x of nodes) x.n.nodeValue = x.t.join(''); resolve(); }
      };
      requestAnimationFrame(frame);
    });
  }

  /* =====================================================================
   * log
   * ===================================================================== */
  function log(tag, msg, cls = '') {
    const d = new Date();
    const line = document.createElement('div');
    line.className = 'll' + (cls ? ' ' + cls : '');
    line.innerHTML = `<span class="lt">${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}</span><span class="tag t-${tag}">${tag}</span><span class="lm">${msg}</span>`;
    el.log.appendChild(line);
    while (el.log.childElementCount > 60) el.log.firstElementChild.remove();
  }

  function flip(container, mutate) {
    const before = new Map([...container.children].map((c) => [c.dataset.key, c.getBoundingClientRect().top]));
    mutate();
    [...container.children].forEach((c) => {
      const t0 = before.get(c.dataset.key), t1 = c.getBoundingClientRect().top;
      if (t0 === undefined) {
        c.classList.add('fresh');
        c.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 120, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      } else if (Math.abs(t0 - t1) > 0.5) {
        c.animate([{ transform: `translateY(${t0 - t1}px)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    });
  }

  /* =====================================================================
   * revenue: live counter, ledger, per-minute bars, flying settlements
   * ===================================================================== */
  function rollRev() {
    const m = Math.floor(Date.now() / 60000);
    if (S.rev.min !== m) {
      const k = clamp(m - S.rev.min, 1, 60);
      for (let i = 0; i < k; i++) S.rev.hist.push(0);
      S.rev.hist = S.rev.hist.slice(-60);
      S.rev.min = m;
    }
    const dk = dayKey();
    if (S.rev.day !== dk) {
      log('rev', `일일 정산 마감 · ${S.rev.day} · ${M(S.rev.today, 2)}`, 'gold');
      S.rev.today = 0;
      S.rev.day = dk;
    }
  }
  function credit(v) {
    rollRev();
    S.rev.total += v;
    S.rev.today += v;
    S.rev.hist[S.rev.hist.length - 1] += v;
  }
  function paintRev() {
    el.revToday.textContent = money(S.rev.today, 4);
    el.revTotal.textContent = money(S.rev.total, 2);
    for (const amount of [el.revToday, el.revTotal]) amount.style.setProperty('--digits', amount.textContent.length);
    const hourly = S.rev.hist.reduce((a, b) => a + b, 0);
    el.revHour.textContent = `최근 1시간 ${hourly < 0 ? '' : '+'}${money(hourly, 2)}`;
  }
  const ledgerDialog = $('#ledgerDialog');
  function paintLedgerList() {
    if (!ledgerDialog.open) return;
    $('#ledgerList').innerHTML = S.ledger.map(r => {
      const src = SRC[r.src] || SRC.compute;
      return `<li><span class="lg-s" style="color:${src.c}">${src.ko} · ${ledgerTime(r.t)}</span>
        <span class="lg-v mono${r.v < 0 ? ' neg' : ''}">${r.v < 0 ? '' : '+'}${postedMoney(r.v, r.usdDelta)}</span>
        <span class="lg-d">${r.d}</span></li>`;
    }).join('');
  }
  $('#ledgerOpen').onclick = () => {
    ledgerDialog.showModal();
    paintLedgerList();
    $('#ledgerList').scrollTop = 0;
  };
  $('#ledgerClose').onclick = () => ledgerDialog.close();
  function renderLedger(animate) {
    paintLedgerList();
    const build = () => {
      el.ledger.innerHTML = S.ledger.map((r) => {
        const s = SRC[r.src] || SRC.compute;
        return `<li data-key="${r.id}"><i class="lg-dot" style="--c:${s.c}"></i><span class="lg-s">${s.ko}</span><span class="lg-d">${r.d}</span><span class="lg-v mono${r.v < 0 ? ' neg' : ''}">${r.v < 0 ? '' : '+'}${postedMoney(r.v, r.usdDelta)}</span></li>`;
      }).join('');
    };
    animate ? flip(el.ledger, build) : build();
  }
  function ledgerAdd(src, d, v, usdDelta) {
    S.ledger.unshift({ id: rowId(), src, d, v, usdDelta, t: Date.now() });
    S.ledger = S.ledger.slice(0, 14);
    renderLedger(true);
  }
  let deltaT;
  function showDelta(v) {
    el.revDelta.classList.toggle('loss', v < 0);
    el.revDelta.textContent = (v < 0 ? '' : '+') + money(v);
    el.revDelta.classList.add('show');
    el.revBox.classList.remove('bump');
    void el.revBox.offsetWidth;
    el.revBox.classList.add('bump');
    clearTimeout(deltaT);
    deltaT = setTimeout(() => el.revDelta.classList.remove('show'), 2600);
  }
  function fly(v, from) {
    const to = el.revToday.getBoundingClientRect(), fr = from && from.getBoundingClientRect();
    if (!fr || !to.width || !fr.width || document.hidden) return Promise.resolve();
    const chip = document.createElement('div');
    chip.className = 'fly mono';
    chip.textContent = '+' + money(v);
    document.body.appendChild(chip);
    const cw = chip.offsetWidth, ch = chip.offsetHeight;
    const x0 = fr.left + Math.min(fr.width, 160) / 2 - cw / 2, y0 = fr.top + fr.height / 2 - ch / 2;
    const x1 = to.left + to.width / 2 - cw / 2, y1 = to.top + to.height / 2 - ch / 2;
    const anim = chip.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(.6)`, opacity: 0 },
      { transform: `translate(${x0}px, ${y0 - 16}px) scale(1)`, opacity: 1, offset: 0.16 },
      { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 36}px) scale(.95)`, opacity: 1, offset: 0.58 },
      { transform: `translate(${x1}px, ${y1}px) scale(.55)`, opacity: 0.2 },
    ], { duration: 1250, easing: 'cubic-bezier(.45,.05,.35,1)' });
    return anim.finished.then(() => chip.remove(), () => chip.remove());
  }
  async function settle(v, src, d, from) {
    credit(v);
    ledgerAdd(src, d, v);
    showDelta(v);
    paintRev();
    await fly(v, from);
  }
  // a loss: no flying chip, just the honest ledger line
  function debit(v, src, d) {
    credit(-v);
    ledgerAdd(src, d, -v);
    showDelta(-v);
    paintRev();
  }

  /* ---------- display currency: USD ⇄ KRW with the live Naver USD/KRW rate ---------- */
  const FX_NAVER = 'https://m.search.naver.com/p/csearch/content/qapirender.nhn?key=calculator&pkid=141&q=%ED%99%98%EC%9C%A8&where=m&u1=keb&u6=standardUnit&u7=0&u3=USD&u4=KRW&u8=down&u2=1';
  const FX_BACKUP = 'https://open.er-api.com/v6/latest/USD';
  let fxDir = 0, fxFlashT;
  async function fetchRate() {
    try {
      const j = await (await fetch(`${FX_NAVER}&_=${Date.now()}`)).json();
      const v = parseFloat(String(j.country[1].value).replace(/,/g, ''));
      if (v > 500 && v < 5000) return { rate: v, src: 'naver' };
    } catch { /* fall back */ }
    try {
      const v = +(await (await fetch(FX_BACKUP)).json()).rates.KRW;
      if (v > 500 && v < 5000) return { rate: v, src: 'er' };
    } catch { /* offline */ }
    return null;
  }
  const fxLive = () => S.fx && S.fx.src === 'naver' && Date.now() - S.fx.at < 5 * 60000;
  const fxSrcText = () => (!S.fx ? '기준 환율' : S.fx.src === 'naver' ? (fxLive() ? '네이버 실시간 · 하나은행 고시' : `네이버 ${hm(S.fx.at)} 기준`) : `대체 환율 · ${hm(S.fx.at)}`);
  function paintFx() {
    const krw = FXR.cur === 'KRW';
    el.fxTag.className = 'fx-tag mono' + (krw ? ' krw' : '') + (krw && fxDir > 0 ? ' up' : krw && fxDir < 0 ? ' dn' : '');
    el.fxTag.innerHTML = krw ? `KRW<span class="fx-r">${NF1.format(FXR.rate)}${fxDir > 0 ? '▲' : fxDir < 0 ? '▼' : ''}</span>` : 'USD';
    el.revBox.title = `클릭: ${krw ? '달러' : '원화'}로 보기 · USD/KRW ${NF2.format(FXR.rate)} · ${fxSrcText()}`;
  }
  function repaintMoney() {
    paintSports();
    if (pbDialog.open) paintPB();
    document.querySelectorAll('.m[data-usd]').forEach(n => { n.textContent = money(usdUnits(+n.dataset.usd)); });
    document.querySelectorAll('.m[data-units]').forEach((n) => { const d = n.dataset.d; n.textContent = money(+n.dataset.units, d === 'a' ? undefined : +d); });
    paintRev();
    renderLedger(false);
    updateActive();
    paintFx();
  }
  async function refreshFx() {
    const r = await fetchRate();
    if (!r) return;
    const old = FXR.rate, changed = Math.abs(r.rate - old) >= 0.005;
    S.fx = { rate: r.rate, at: Date.now(), src: r.src };
    save();
    if (changed) {
      fxDir = r.rate > old ? 1 : -1;
      FXR.rate = r.rate;
      repaintMoney();
      if (FXR.cur === 'KRW') {
        log('fx', `USD/KRW ${NF2.format(old)} → ${NF2.format(r.rate)} ${fxDir > 0 ? '▲' : '▼'} · ${r.src === 'naver' ? '네이버' : '대체 소스'} · 원화 금액 갱신`);
        el.fxTag.classList.remove('flash');
        void el.fxTag.offsetWidth;
        el.fxTag.classList.add('flash');
        clearTimeout(fxFlashT);
        fxFlashT = setTimeout(() => el.fxTag.classList.remove('flash'), 1600);
      }
    }
    paintFx();
  }
  let toastT;
  function toast(html) {
    el.toast.innerHTML = html;
    el.toast.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.toast.classList.remove('show'), 2800);
  }
  function toggleCur() {
    FXR.cur = S.cur = FXR.cur === 'USD' ? 'KRW' : 'USD';
    repaintMoney();
    el.revBox.classList.remove('swap');
    void el.revBox.offsetWidth;
    el.revBox.classList.add('swap');
    toast(FXR.cur === 'KRW'
      ? `원화로 표시 <span class="dim">·</span> <b>1 USD = ${NF2.format(FXR.rate)}원</b> <span class="dim">· ${fxSrcText()}</span>`
      : `달러로 표시 <span class="dim">·</span> <b>USD</b> <span class="dim">· 다시 누르면 원화</span>`);
    save();
    if (FXR.cur === 'KRW' && !fxLive()) refreshFx();
  }

  const bars = {
    ctx: el.revBars.getContext('2d'),
    draw() {
      const c = el.revBars, dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = this.ctx;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const data = S.rev.hist.slice(-40), max = Math.max(0.01, ...data) * 1.08, bw = w / data.length;
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(253,230,138,.85)');
      grad.addColorStop(1, 'rgba(245,200,106,.18)');
      data.forEach((v, i) => {
        const bh = Math.max(1.5, (v / max) * (h - 1));
        g.fillStyle = i === data.length - 1 ? '#fde68a' : grad;
        g.globalAlpha = i === data.length - 1 ? 1 : 0.35 + (0.65 * i) / data.length;
        g.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh);
      });
      g.globalAlpha = 1;
    },
  };

  /* =====================================================================
   * engines / usage meters (one line, ring gauges)
   * ===================================================================== */
  let currentEngine = null;
  const apiEngine = { id: 'api', name: 'API', c1: '#7dd3fc' };
  const isWaiting = (id) => S.engines[id].waitUntil > Date.now();
  const running = () => ENG.filter((e) => !isWaiting(e.id));
  const pickEngine = () => { const r = running(); return r.length ? pick(r) : apiEngine; };

  el.usage.innerHTML = ENG.map((e) => `
    <div class="ue" data-id="${e.id}" role="group" aria-label="${e.name}" style="--c1:${e.c1}">
      <div class="ring">
        <svg class="rg" viewBox="0 0 36 36"><circle class="trk" cx="18" cy="18" r="15.9155"/><circle class="arc" cx="18" cy="18" r="15.9155" pathLength="100"/></svg>
        <span class="gl">${GLYPH[e.id]}</span>
      </div>
      <div class="ue-tx">
        <span class="ue-top"><span class="ue-name">${e.name}</span><span class="ue-u">사용량</span><b class="ue-pct mono">0%</b></span>
        <span class="ue-bot"><span class="ue-st"></span><span class="ue-r mono"></span></span>
      </div>
    </div>`).join('') +
    `<div class="usys mono"><span>window <b>5h</b></span><span>worker <b id="uWorkers">12/12</b></span><span>p50 <b id="uLat">42ms</b></span></div>`;
  const apiCard = document.createElement('div');
  apiCard.className = 'ue api-meter';
  apiCard.style.setProperty('--c1', apiEngine.c1);
  apiCard.hidden = true;
  apiCard.innerHTML = `<div class="ring"><span class="gl">${GLYPH.api}</span></div>
    <div class="ue-tx"><span class="ue-top"><span class="ue-name">API</span><b class="ue-pct mono"></b></span>
    <span class="ue-bot"><span class="ue-st">사용 중</span></span></div>`;
  $('.usys', el.usage).before(apiCard);
  const apiAmount = $('.ue-pct', apiCard);
  const narrow = matchMedia('(max-width: 1023px)');
  const ucards = Object.fromEntries(ENG.map((e) => {
    const c = el.usage.querySelector(`[data-id="${e.id}"]`);
    return [e.id, { c, pct: $('.ue-pct', c), arc: $('.arc', c), st: $('.ue-st', c), r: $('.ue-r', c), name: $('.ue-name', c) }];
  }));
  function renderUsage() {
    const now = Date.now(), small = narrow.matches && innerWidth <= 420, wide = !narrow.matches && innerWidth >= 1560;
    for (const e of ENG) {
      const st = S.engines[e.id], u = ucards[e.id], wait = st.waitUntil > now, use = usageOf(st, now);
      u.c.classList.toggle('waiting', wait);
      u.c.classList.toggle('active', currentEngine === e.id && !wait);
      u.name.textContent = small ? e.short : e.name;
      u.pct.textContent = Math.floor(use) + '%';
      u.arc.style.strokeDasharray = wait ? '100 0' : `${use.toFixed(2)} 100`;
      u.st.textContent = wait ? '대기' : currentEngine === e.id ? '연산 중' : '실행 중';
      u.r.textContent = wait
        ? (narrow.matches ? fmtShort(st.waitUntil - now) : wide ? `${hm(st.waitUntil)} 해제 · ${fmtClock(st.waitUntil - now)}` : `해제까지 ${fmtClock(st.waitUntil - now)}`)
        : `${fmtTok(st.tokens)} tok`;
      u.c.title = `${e.name} · 5시간 사용 윈도우 ${hm(st.ws)}–${hm(st.ws + WIN)}`
        + (wait ? ` · 한도 도달 ${hm(st.hit)} → ${hm(st.waitUntil)} 해제` : ` · 사용량 ${use.toFixed(1)}%`);
    }
  }
  function updateApi(now) {
    const { enabled, charge } = Operations.meter(S.api, dayKey(now), now,
      ENG.map(e => S.engines[e.id]), S.rev.today / usdUnits(1));
    if (el.usage.classList.contains('api-on') !== enabled) {
      apiCard.hidden = !enabled;
      el.usage.classList.toggle('api-on', enabled);
      log('agent', enabled ? '3개 모델 한도 도달 · API 사용 시작' : '사용 한도 갱신 · API 사용 종료', 'ok');
    }
    if (currentEngine && (currentEngine === 'api' ? !enabled : isWaiting(currentEngine))) {
      const next = pickEngine();
      currentEngine = next.id;
      el.engine.innerHTML = `<span class="e-dot" style="--c:${next.c1}"></span>${next.name}`;
    }
    if (!enabled) return;
    if (charge) {
      const cost = usdUnits(charge / 100);
      credit(-cost);
      // Merge adjacent charges so the ledger keeps the other transactions visible.
      const last = S.ledger[0];
      if (last?.src === 'api' && dayKey(last.t) === S.api.day) {
        last.v -= cost;
        last.usdDelta = (Math.round(last.usdDelta * 100) - charge) / 100;
        last.t = now;
        renderLedger(false);
      } else ledgerAdd('api', '사용 한도 초과 · 추가 연산', -cost, -charge / 100);
      paintRev();
      showDelta(-cost);
      save();
    }
    apiAmount.textContent = usd(S.api.cents / 100, 2);
    apiCard.title = '오늘 API 사용 비용 ' + apiAmount.textContent + ' · 15초 단위 집계';
  }
  // every task on an engine brings its 5-hour cap a little closer
  function consume(id) {
    if (id === 'api') return;
    const st = S.engines[id];
    st.tokens += randInt(1800, 9400);
    if (!st.waitUntil) st.hit = Math.max(Date.now() + 30000, st.hit - randInt(4, 16) * 1000);
  }
  function engineEvent(e, ev) {
    const st = S.engines[e.id], now = Date.now();
    if (ev === 'limit') log(e.id, `사용 한도 도달 · 5시간 윈도우 · ${hm(st.waitUntil)} 해제 (${fmtClock(st.waitUntil - now)} 후) · 대기열 ${st.queue}건 보류`, 'warn');
    else if (ev === 'reset') log(e.id, `5시간 윈도우 갱신 · 사용량 0% · 대기열 ${st.queue}건 처리 재개`, 'ok');
    else if (ev === 'roll') log(e.id, '5시간 윈도우 갱신 · 한도 여유 · 사용량 0%', 'ok');
    save();
  }

  /* =====================================================================
   * queue / active project
   * ===================================================================== */
  const Qp = [];
  let active = null;
  let taskEma = 64000;
  let hashes = [];

  let lastTpl = '';
  function pickTpl() {
    const keys = Object.keys(JOBS).filter((k) => JOBS[k].w > 0 && k !== lastTpl);
    let r = Math.random() * keys.reduce((a, k) => a + JOBS[k].w, 0);
    for (const k of keys) { r -= JOBS[k].w; if (r <= 0) return (lastTpl = k); }
    return (lastTpl = keys[0]);
  }
  const CHECKS = {
    pdf: ['첫 달 거래 20행', '날짜 · 적요 · 입출금 · 잔액', '페이지를 넘긴 거래의 적요가 두 줄로 분리됨', '거래일이 없는 다음 줄을 앞 행에 병합', '기초 잔액 + 순입금 = 기말 잔액'],
    scrape: ['판매처별 상품 10개', '상품 코드 · 옵션 · 통화 · 배송비', '묶음 상품을 낱개 가격으로 비교한 행 발견', '포장 수량으로 나눠 단가를 다시 계산', '동일 옵션의 단가와 원본 가격 대조'],
    bugfix: ['익명화한 오류 기록 5건', '요청 순서 · 응답 코드 · 발생 시각', '재시도 시 같은 오류가 두 번 집계됨', '요청 ID별 첫 발생과 재시도를 분리', '수정 전후의 오류 건수와 정상 응답 비교'],
    research: ['서로 다른 출처의 통계표 3개', '조사 연도 · 지역 · 통화 · 표본', '회계연도와 달력 연도가 혼재함', '기간을 맞추고 비교 불가 자료는 별도 표기', '요약표 수치를 출처별 원문과 대조'],
    audit: ['익명화한 자산 목록 10건', '자산 ID · 버전 · 관리 부서', '교체한 장비가 기존 목록에도 남아 있음', '관리 번호로 중복을 제거하고 이력 보존', '자산별 점검표와 요약 보고서 건수 일치'],
  };
  function reviewPhase(p, key) {
    const [sample, fields, issue, fix, test] = CHECKS[p.tpl] || [];
    const phases = {
      scope: ['범위 확인', p.ko, ['원본 보관 · 작업 사본 분리', fields, '필수 항목과 선택 항목 분류', '검수 기준과 인수 조건 기록'], '작업 범위 확정'],
      pilot: ['표본 검토', sample, ['대표 표본과 경계 사례 선택', fields, '표본 결과를 원본과 나란히 비교', '누락 항목을 검수 목록에 등록'], '표본 검토 완료'],
      exception: ['예외 분석', issue, ['자동 검수에서 불일치 감지', '영향받은 항목만 별도 분리', '원본과 중간 결과의 변경 이력 비교', fix], '수정 범위 확정'],
      revise: ['수정 · 재처리', fix, ['수정 전 결과에 버전 태그 부여', '예외 항목에 변경 사항 적용', '영향받은 구간 재처리', test], '수정본 생성'],
      signoff: ['독립 검수', p.ko, ['다른 에이전트에 검수 요청', test, '수정 대상 외 변경 사항 0건', '검수 기록과 납품 목록 대조'], '최종본 승인'],
      liquidity: ['유동성 점검', '주문 가능 금액 대조', ['가용 잔액 조회', '시장별 호가 깊이 비교', '수수료와 체결 지연 반영', '포지션별 상한 확인'], '한도 확인'],
      balance: ['체결 대조', '운용 원장 검토', ['미체결 주문 확인', '체결 내역과 수수료 분리', '잔액 변동 대조', '운용 기록 보관'], '원장 일치'],
    };
    const [ko, expr, steps, answer] = phases[key];
    return stage({ key: key.toUpperCase(), ko, tag: ko, en: key, expr, steps, answer, rev: 0 });
  }
  function extendPlan(p) {
    if (p.plan.includes('scope') || p.plan.includes('liquidity')) return;
    if (p.tpl === 'treasury') {
      p.plan.splice(1, 0, 'liquidity');
      p.plan.splice(-1, 0, 'balance');
    } else {
      p.plan.splice(1, 0, 'scope');
      p.plan.splice(3, 0, 'pilot');
      p.plan.splice(-1, 0, 'exception', 'revise', 'signoff');
    }
    p.n = p.plan.length;
  }
  // Client jobs are rare. Searching the boards takes most of the day, so take
  // at most one a day: each sourcing round finds one with a small chance.
  const CLIENT_CHANCE = 0.04;
  const wantClient = () => S.clientDay !== dayKey() && sinceMidnight() < 10 * HOUR &&
    S.rev.today / usdUnits(1) + Operations.pendingSports(S.sports.pending) < 40 &&
    !Qp.some(p => !JOBS[p.tpl].self) && Math.random() < CLIENT_CHANCE;
  // Costs come off the delivery balance: platform 10%, payment and FX 2%,
  // and tooling. API overage is billed separately at the time of use.
  const CLIENT_FEE = 0.12;
  const clientCost = () => ({ api: 0, work: krwUnits(rand(3000, 9000)) });
  // The smallest contract that still nets ₩50,000, given the share kept after fees.
  const clientFloor = (p, kept = 1 - CLIENT_FEE) => (krwUnits(CLIENT_MIN_NET_KRW) + p.cost.api + p.cost.work) / kept;
  function clientCosts(p) {
    const gross = p.est + (p.auto ? p.upsell : 0);
    return [['플랫폼 수수료', gross * 0.1], ['결제·환전 수수료', gross * 0.02], ['AI API', p.cost.api], ['작업 도구', p.cost.work]];
  }
  function newProject(tpl = wantClient() ? pickTpl() : 'treasury') {
    const T = JOBS[tpl];
    const p = { id: `PRJ-${pad(S.seq++, 4)}`, tpl, cat: T.cat, name: pick(T.names), pri: pick(['P1', 'P2', 'P2', 'P3']), done: 0, start: 0, rev: 0 };
    p.client = T.self ? '자체 운용' : pick(T.clients);
    p.cc = T.self ? 'SELF' : T.cc;
    p.city = T.city || '';
    T.init(p);
    p.auto = !!T.auto && Math.random() < T.auto;
    p.est = T.self ? simulationDay() * AVG_PROJECT_MS / 86400000 : 0;
    p.upsell = p.auto ? usdUnits(rand(3, 6)) : 0;
    p.ko = T.ko(p);
    p.plan = T.plan(p);
    extendPlan(p);
    if (!T.self) {
      p.cost = clientCost(p);
      // Leave room for the 5% negotiation discount.
      p.est = +(clientFloor(p) / 0.95 + usdUnits(rand(0, 4))).toFixed(2);
      S.clientDay = dayKey();
    }
    return p;
  }

  function renderQueue(animate) {
    const build = () => {
      el.queue.innerHTML = Qp.map((p, i) => `
        <li data-key="${p.id}">
          <span class="qi-idx mono">${pad(i + 1)}</span>
          <div class="qi-body"><div class="qi-name">${p.name}</div><div class="qi-meta mono"><i class="cdot" style="--c:${CAT[p.cat].c}"></i><b class="qi-cc">${p.cc}</b>${p.id} · ${p.n}단계 · ${p.pri}</div></div>
          <span class="qi-est mono">≈${M(p.est, 2)}</span>
        </li>`).join('');
      el.qCount.textContent = `${Qp.length}건`;
    };
    animate ? flip(el.queue, build) : build();
  }
  function buildActive(enter) {
    const p = active, self = p.cc === 'SELF';
    el.active.innerHTML = `
      <div class="ac">
        <div class="ac-top"><span class="ac-id mono">${p.id} · ${self ? '자체 운용' : `${p.cc} · ${p.client}`}</span><span class="chip run ac-chip"><span class="pdot"></span>진행 중</span></div>
        <div class="ac-name">${p.name}</div>
        <div class="ac-ko">${p.ko}</div>
        <div class="ac-bar"><div class="ac-fill"></div></div>
        <div class="ac-meta mono"><span><b class="ac-cnt"></b> 단계</span><span>경과 <b class="ac-el"></b></span><span>ETA <b class="ac-eta"></b></span></div>
        <div class="ac-rev"><span>${self ? '운용 손익' : '프로젝트 수익'}</span><b class="ac-r"></b></div>
      </div>`;
    if (enter) el.active.firstElementChild.animate([{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
    updateActive();
  }
  function updateActive() {
    const p = active;
    if (!p || !el.active.firstElementChild) return;
    const ac = el.active.firstElementChild;
    $('.ac-fill', ac).style.width = (p.done / p.n) * 100 + '%';
    $('.ac-cnt', ac).textContent = `${p.done} / ${p.n}`;
    $('.ac-el', ac).textContent = fmtMMSS(Date.now() - p.start);
    const elapsed = taskTiming ? clamp(performance.now() - taskStart, 0, taskEma - 1000) : 0;
    $('.ac-eta', ac).textContent = p.done >= p.n ? '—' : fmtMMSS((p.n - p.done) * taskEma - elapsed);
    $('.ac-r', ac).textContent = (p.rev < 0 ? '' : '+') + money(p.rev);
    $('.ac-r', ac).classList.toggle('loss', p.rev < 0);
  }
  function markActiveComplete() {
    const ac = el.active.firstElementChild;
    if (!ac) return;
    ac.classList.add('complete');
    const chip = $('.ac-chip', ac);
    chip.className = 'chip ok ac-chip';
    chip.innerHTML = '✓ 완료';
  }
  function renderStats() {
    for (const [node, count] of [[el.sProj, S.projectsDone], [el.sTask, S.tasksDone]]) {
      const value = fmt(count);
      if (node.textContent === value) continue;
      const changed = node.textContent !== '—';
      node.textContent = value;
      if (changed) node.animate([
        { opacity: 0.4, transform: 'translateY(4px)', color: 'var(--accent)' },
        { opacity: 1, transform: 'none', color: 'var(--accent)', offset: 0.2 },
        { color: 'var(--text)' },
      ], { duration: 1800, easing: 'ease-out' });
    }
  }
  // Keep the mobile counter in sync with the solver, including time between jobs.
  const workPhase = $('#workPhase'), workFill = $('#workFill'), workPct = $('#workPct');
  function showProgress(fraction, phase) {
    const pct = clamp(fraction, 0, 1) * 100;
    el.bar.style.width = workFill.style.width = pct + '%';
    if (phase) workPhase.textContent = phase;
    const text = Math.floor(pct) + '%';
    if (workPct.textContent !== text) workPct.textContent = text;
  }
  const paintRoot = () => {
    el.netRoot.innerHTML = hashes.length ? `<span class="dim">merkle</span> ${merkle(hashes).slice(0, 22)}…` : `<span class="dim">merkle · 대기 중</span>`;
  };

  /* =====================================================================
   * agent network — nodes link up until the panel is full = project done
   * ===================================================================== */
  const graph = (() => {
    const cv = el.net, g = cv.getContext('2d');
    const PAD = 16;
    let W = 0, H = 0, dpr = 1;
    let nodes = [], N = 1, shown = 1, target = 1, majors = [], infos = [], links = 0, maxDepth = 1;
    let curCat = 'math', projId = '', lastReveal = 0, mode = 'grow', modeT = 0, hubPulse = -1e9, lastDom = 0;
    const packets = [];
    let dots = [], blips = [], scanReq = 0;
    const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const RGB = { hub: [232, 237, 244], gold: [245, 200, 106], scout: [240, 171, 252], ok: [74, 222, 128], mute: [100, 116, 139] };
    for (const k in CAT) RGB[k] = hexRgb(CAT[k].c);
    const sprite = {};
    for (const k in RGB) {
      const [r, gg, b] = RGB[k], s = 64, c = document.createElement('canvas');
      c.width = c.height = s;
      const x = c.getContext('2d'), gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, `rgba(${r},${gg},${b},.95)`);
      gr.addColorStop(0.22, `rgba(${r},${gg},${b},.38)`);
      gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      x.fillStyle = gr;
      x.fillRect(0, 0, s, s);
      sprite[k] = c;
    }

    function measure() {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      if (W && H) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    }
    const X = (nd) => PAD + nd.x * (W - 2 * PAD), Y = (nd) => PAD + nd.y * (H - 2 * PAD);

    // Poisson-disk growth from a hub (Bridson), biased to the newest points so it grows in tendrils
    function build(nTasks) {
      measure();
      const w = Math.max(80, W - 2 * PAD), h = Math.max(80, H - 2 * PAD), area = w * h;
      const want = clamp(Math.round(area / 2300), 48, 240);
      const r = Math.max(14, Math.sqrt((0.67 * area) / want));
      const cell = r / Math.SQRT2, gw = Math.ceil(w / cell) + 1, gh = Math.ceil(h / cell) + 1;
      const grid = new Int32Array(gw * gh).fill(-1);
      const pts = [], par = [], act = [];
      const add = (x, y, p) => { const i = pts.length; pts.push([x, y]); par.push(p); grid[((y / cell) | 0) * gw + ((x / cell) | 0)] = i; act.push(i); };
      add(w * rand(0.38, 0.62), h * rand(0.38, 0.62), -1);
      while (act.length) {
        const ai = act.length - 1 - Math.floor(Math.pow(Math.random(), 2.2) * act.length);
        const i = act[ai];
        let ok = false;
        for (let k = 0; k < 26 && !ok; k++) {
          const a = Math.random() * Math.PI * 2, d = r * (1 + Math.random() * 0.75);
          const x = pts[i][0] + Math.cos(a) * d, y = pts[i][1] + Math.sin(a) * d;
          if (x < 0 || y < 0 || x > w || y > h) continue;
          const cx = (x / cell) | 0, cy = (y / cell) | 0;
          let free = true;
          for (let yy = Math.max(0, cy - 2); yy <= Math.min(gh - 1, cy + 2) && free; yy++) {
            for (let xx = Math.max(0, cx - 2); xx <= Math.min(gw - 1, cx + 2); xx++) {
              const j = grid[yy * gw + xx];
              if (j < 0) continue;
              const dx = pts[j][0] - x, dy = pts[j][1] - y;
              if (dx * dx + dy * dy < r * r) { free = false; break; }
            }
          }
          if (free) { add(x, y, i); ok = true; }
        }
        if (!ok) act.splice(ai, 1);
      }
      nodes = pts.map(([x, y], i) => ({ x: x / w, y: y / h, p: par[i], d: 0, born: 0, cat: 'math', major: -1, link: -1, kids: [] }));
      maxDepth = 1;
      for (let i = 1; i < nodes.length; i++) {
        const nd = nodes[i];
        nd.d = nodes[nd.p].d + 1;
        maxDepth = Math.max(maxDepth, nd.d);
        nodes[nd.p].kids.push(i);
        if (i > 2 && Math.random() < 0.45) {
          let best = -1, bd = Infinity;
          for (let j = 0; j < i; j++) {
            if (j === nd.p) continue;
            const dx = (nodes[j].x - nd.x) * w, dy = (nodes[j].y - nd.y) * h, dd = dx * dx + dy * dy;
            if (dd < bd) { bd = dd; best = j; }
          }
          if (best >= 0 && bd < (r * 1.9) ** 2) nd.link = best;
        }
      }
      N = nodes.length;
      majors = Array.from({ length: nTasks }, (_, i) => Math.max(1, Math.round(((i + 1) / nTasks) * (N - 1))));
      for (let i = 1; i < majors.length; i++) if (majors[i] <= majors[i - 1]) majors[i] = Math.min(N - 1, majors[i - 1] + 1);
      majors.forEach((m, i) => { nodes[m].major = i; });
      shown = 1; target = 1; links = 0;
      nodes[0].born = performance.now();
      nodes[0].cat = 'hub';
      packets.length = 0;
    }

    function reveal(now, instant) {
      if (shown >= N) return;
      const nd = nodes[shown];
      nd.born = instant ? now - 4000 : now;
      const info = nd.major >= 0 ? infos[nd.major] : null;
      nd.cat = info ? info.cat : curCat;
      if (nd.link >= 0) links++;
      shown++;
    }
    function revealTo(t) { const now = performance.now(); target = Math.max(target, t); while (shown < target) reveal(now, true); }

    function rebuild() {
      const nt = majors.length, saved = infos.slice(), doneTasks = saved.filter(Boolean).length, f = (shown - 1) / Math.max(1, N - 1);
      build(nt);
      infos = saved;
      let t = Math.max(doneTasks ? majors[doneTasks - 1] + 1 : 1, Math.round(f * (N - 1)) + 1);
      if (doneTasks < nt) t = Math.min(t, majors[doneTasks]);
      revealTo(Math.min(N, t));
    }
    new ResizeObserver(() => {
      const ow = W, oh = H;
      measure();
      if (!nodes.length || mode !== 'grow') return;
      if (!ow || !oh) { if (W && H) rebuild(); return; }
      if (Math.abs(Math.log((W / H) / (ow / oh))) > 0.25 || Math.abs(Math.log((W * H) / (ow * oh))) > 0.45) rebuild();
    }).observe(cv);

    function spawnAmbient() {
      if (shown < 3) return;
      const i = 1 + ((Math.random() * (shown - 1)) | 0), path = [i];
      let k = i;
      const len = randInt(1, 4);
      if (Math.random() < 0.62) {
        for (let s = 0; s < len && nodes[k].p >= 0; s++) { k = nodes[k].p; path.push(k); }
      } else {
        for (let s = 0; s < len; s++) { const kids = nodes[k].kids.filter((c) => c < shown); if (!kids.length) break; k = pick(kids); path.push(k); }
      }
      if (path.length > 1) packets.push({ path, seg: 0, t: 0, speed: rand(1.1, 2.4), col: nodes[i].cat === 'hub' ? 'math' : nodes[i].cat, pay: false });
    }

    function draw(now) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      let alpha = 1;
      if (mode === 'fade') alpha = Math.max(0, 1 - (now - modeT) / 650);
      else if (mode === 'blank') alpha = 0;
      if (alpha <= 0) return;
      g.globalAlpha = alpha;
      const hub = nodes[0], hx = X(hub), hy = Y(hub);
      const halo = g.createRadialGradient(hx, hy, 0, hx, hy, Math.max(W, H) * 0.55);
      halo.addColorStop(0, 'rgba(54,205,223,0.14)');
      halo.addColorStop(0.48, 'rgba(78,100,230,0.07)');
      halo.addColorStop(1, 'rgba(129,140,248,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, W, H);

      const sw = mode === 'sweep' || mode === 'hold' ? ((now - modeT) / 1000) * (maxDepth + 3) : -1;

      // Tilted orbits behind the mesh. Each travelling light follows its own ellipse.
      const tau = Math.PI * 2, radius = Math.min(W, H) * 0.43;
      g.save();
      g.translate(hx, hy);
      for (let j = 0; j < 3; j++) {
        const rx = radius * (0.65 + j * 0.22), ry = rx * 0.52;
        const phase = now / (3800 + j * 1700) + j * 2.2;
        g.rotate(1.05);
        g.lineWidth = 0.8;
        g.strokeStyle = 'rgba(115,183,250,.13)';
        g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, tau); g.stroke();
        g.strokeStyle = 'rgba(120,222,255,.46)';
        g.beginPath(); g.ellipse(0, 0, rx, ry, 0, phase - 0.24, phase); g.stroke();
        const x = rx * Math.cos(phase), y = ry * Math.sin(phase);
        g.drawImage(sprite.math, x - 9, y - 9, 18, 18);
        g.fillStyle = '#defaff';
        g.beginPath(); g.arc(x, y, 1.4, 0, tau); g.fill();
      }
      g.restore();

      // The most recent verified stages connect directly to the hub.
      g.save();
      g.globalCompositeOperation = 'lighter';
      let routes = 0;
      for (let j = majors.length - 1; j >= 0 && routes < 5; j--) {
        const idx = majors[j], nd = nodes[idx];
        if (!infos[j] || idx >= shown) continue;
        const dx = X(nd) - hx, dy = Y(nd) - hy, bend = j % 2 ? 0.23 : -0.23;
        const cx = hx + dx / 2 - dy * bend, cy = hy + dy / 2 + dx * bend;
        const tint = ['#48e6d2', '#70adff', '#b19aff'][j % 3];
        g.globalAlpha = alpha * (0.54 - routes++ * 0.08);
        g.strokeStyle = tint;
        g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(cx, cy, hx + dx, hy + dy); g.stroke();
        for (let k = 0; k < 9; k++) {
          const f = (now / (2600 + j * 95) + j * 0.37 + k * 0.013) % 1;
          const offset = 2 * f * (1 - f) * bend;
          g.globalAlpha = alpha * (1 - k / 9) * Math.sin(f * Math.PI);
          g.fillStyle = k ? tint : '#ffffff';
          g.beginPath(); g.arc(hx + dx * f - dy * offset, hy + dy * f + dx * offset, 1.9 - k * 0.15, 0, tau); g.fill();
        }
      }
      g.restore();

      // mesh cross-links (one dashed pass)
      g.setLineDash([2, 4]);
      g.lineWidth = 1;
      g.strokeStyle = sw >= 0 ? 'rgba(232,237,244,0.16)' : 'rgba(148,163,184,0.11)';
      g.beginPath();
      for (let i = 2; i < shown; i++) {
        const nd = nodes[i];
        if (nd.link < 0 || now - nd.born < 600) continue;
        const ln = nodes[nd.link];
        g.moveTo(X(nd), Y(nd));
        g.lineTo(X(ln), Y(ln));
      }
      g.stroke();
      g.setLineDash([]);

      // tree edges (grow from parent to child)
      for (let i = 1; i < shown; i++) {
        const nd = nodes[i], pa = nodes[nd.p], age = now - nd.born, gk = Math.min(1, age / 360);
        const [r, gg, b] = RGB[nd.cat] || RGB.math;
        let a = 0.34 + (age < 1400 ? 0.5 * (1 - age / 1400) : 0) + (nd.major >= 0 ? 0.1 : 0);
        if (sw >= 0 && nd.d <= sw) a = Math.max(a, 0.85 - Math.min(0.5, (sw - nd.d) * 0.07));
        const x1 = X(pa), y1 = Y(pa), x2 = X(nd), y2 = Y(nd);
        g.strokeStyle = `rgba(${r},${gg},${b},${a.toFixed(3)})`;
        g.lineWidth = nd.major >= 0 ? 1.3 : 1;
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x1 + (x2 - x1) * gk, y1 + (y2 - y1) * gk);
        g.stroke();
      }

      // packets
      for (const pk of packets) {
        if (pk.wait) continue;
        const A = nodes[pk.path[pk.seg]], B = nodes[pk.path[pk.seg + 1]];
        const e = pk.t < 0.5 ? 2 * pk.t * pk.t : 1 - Math.pow(-2 * pk.t + 2, 2) / 2;
        const x = X(A) + (X(B) - X(A)) * e, y = Y(A) + (Y(B) - Y(A)) * e;
        const s = pk.pay ? 20 : 11;
        const trail = Math.max(0, e - (pk.pay ? 0.52 : 0.26));
        g.strokeStyle = pk.pay ? 'rgba(255,204,94,.9)' : 'rgba(163,229,255,.6)';
        g.lineWidth = pk.pay ? 2.3 : 1.2;
        g.beginPath(); g.moveTo(X(A) + (X(B) - X(A)) * trail, Y(A) + (Y(B) - Y(A)) * trail);
        g.lineTo(x, y); g.stroke();
        g.drawImage(sprite[pk.col], x - s / 2, y - s / 2, s, s);
        g.fillStyle = pk.pay ? '#fff4c9' : 'rgba(255,255,255,.85)';
        g.beginPath();
        g.arc(x, y, pk.pay ? 2.2 : 1.15, 0, Math.PI * 2);
        g.fill();
      }

      // nodes
      for (let i = 1; i < shown; i++) {
        const nd = nodes[i], age = now - nd.born;
        const s = clamp((age - 260) / 320, 0, 1);
        if (s <= 0) continue;
        const k = s < 1 ? 1 + Math.sin(s * Math.PI) * 0.6 : 1;
        const x = X(nd), y = Y(nd), [r, gg, b] = RGB[nd.cat] || RGB.math;
        const lit = sw >= 0 && Math.abs(nd.d - sw) < 1.2;
        if (nd.major >= 0) {
          const z = (36 + 5 * Math.sin(now / 580 + i)) * k;
          g.drawImage(sprite[nd.cat] || sprite.math, x - z / 2, y - z / 2, z, z);
          g.fillStyle = lit ? '#ffffff' : `rgb(${r},${gg},${b})`;
          g.beginPath(); g.arc(x, y, 3.3 * k, 0, Math.PI * 2); g.fill();
          g.strokeStyle = `rgba(${r},${gg},${b},.5)`;
          g.lineWidth = 1;
          g.beginPath(); g.arc(x, y, 7 * k, 0, Math.PI * 2); g.stroke();
        } else {
          if (lit || nd.kids.length > 1) g.drawImage(sprite[nd.cat] || sprite.math, x - 9, y - 9, 18, 18);
          g.fillStyle = lit ? 'rgba(255,255,255,.95)' : `rgba(${r},${gg},${b},.9)`;
          g.beginPath(); g.arc(x, y, (lit ? 2.4 : 1.8) * k, 0, Math.PI * 2); g.fill();
        }
        if (age > 260 && age < 1100) {
          const q = (age - 260) / 840;
          g.strokeStyle = `rgba(${r},${gg},${b},${((1 - q) * 0.55).toFixed(3)})`;
          g.lineWidth = 1;
          g.beginPath(); g.arc(x, y, 2 + q * (nd.major >= 0 ? 22 : 12), 0, Math.PI * 2); g.stroke();
        }
      }

      // newest node: frontier marker
      if (shown > 1 && mode === 'grow') {
        const nd = nodes[shown - 1], x = X(nd), y = Y(nd);
        g.strokeStyle = 'rgba(232,237,244,.35)';
        g.lineWidth = 1;
        g.beginPath(); g.arc(x, y, 5.5 + Math.sin(now / 240) * 1.5, 0, Math.PI * 2); g.stroke();
      }

      // labels on the latest major nodes — skipped where they would collide
      g.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      const hubW = g.measureText(projId).width;
      const boxes = [[hx - 18, hy - 18, 36, 36], [hx - hubW / 2 - 4, hy - 30, hubW + 8, 16]];
      const hit = (b) => boxes.some((o) => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1]);
      const maxLabels = W * H > 160000 ? 4 : 3;
      let shownLabels = 0;
      for (let m = majors.length - 1; m >= 0 && shownLabels < maxLabels; m--) {
        const idx = majors[m], nd = nodes[idx], info = infos[m];
        if (idx >= shown || !info || now - nd.born < 500) continue;
        const x = X(nd), y = Y(nd), txt = `${info.key} ${info.hash.slice(0, 6)}`, tw = g.measureText(txt).width;
        let bx = x + 11;
        if (bx + tw > W - 4) bx = x - 11 - tw;
        const box = [bx - 3, y - 8, tw + 6, 16];
        if (bx < 4 || hit(box)) continue;
        boxes.push(box);
        g.fillStyle = 'rgba(7,14,25,.84)';
        g.fillRect(...box);
        g.fillStyle = `rgba(214,222,235,${(0.72 - shownLabels * 0.12).toFixed(2)})`;
        g.fillText(txt, bx, y);
        shownLabels++;
      }

      // hub
      g.drawImage(sprite.agent, hx - 38, hy - 38, 76, 76);
      g.strokeStyle = '#76f1e2';
      g.lineWidth = 1.6;
      for (let j = 0; j < 3; j++) {
        const angle = now / 1500 + j * tau / 3;
        g.beginPath(); g.arc(hx, hy, 16, angle, angle + 1.3); g.stroke();
      }
      g.lineWidth = 1;
      g.fillStyle = '#eef2f8';
      g.beginPath(); g.arc(hx, hy, 4.6, 0, Math.PI * 2); g.fill();
      g.setLineDash([3, 5]);
      g.lineDashOffset = -now / 70;
      g.strokeStyle = 'rgba(232,237,244,.4)';
      g.beginPath(); g.arc(hx, hy, 12, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      const pa = now - hubPulse;
      if (pa < 1000) {
        const q = pa / 1000;
        g.strokeStyle = `rgba(245,200,106,${((1 - q) * 0.75).toFixed(3)})`;
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(hx, hy, 8 + q * 30, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 1;
      }
      g.textAlign = 'center';
      g.fillStyle = 'rgba(214,222,235,.55)';
      g.fillText(projId, hx, hy - 26);
      g.globalAlpha = 1;
    }

    // sourcing radar: incoming requests flare as the sweep passes, gigs under review pulse
    function drawScan(now) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const TAU = Math.PI * 2, t = Math.max(0, now - modeT) / 1000, cx = W / 2, cy = H / 2, R = Math.max(1, Math.min(W, H) / 2 - 14);
      const fade = Math.min(1, t / 0.5);
      g.globalAlpha = fade;
      const halo = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25);
      halo.addColorStop(0, 'rgba(240,171,252,0.07)');
      halo.addColorStop(1, 'rgba(240,171,252,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, W, H);
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(148,163,184,.11)';
      for (let k = 1; k <= 4; k++) { g.beginPath(); g.arc(cx, cy, (R * k) / 4, 0, TAU); g.stroke(); }
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      const ang = (t * 1.5) % TAU, tail = 1.2;
      // Bearing scale and a moving highlight on the rim.
      g.save();
      g.translate(cx, cy);
      const divisions = R > 105 ? 72 : 36;
      g.strokeStyle = 'rgba(215,190,255,.38)';
      g.beginPath();
      for (let i = 0; i < divisions; i++) {
        g.moveTo(R + 3, 0);
        g.lineTo(R + (i % (divisions / 12) ? 5 : 9), 0);
        g.rotate(TAU / divisions);
      }
      g.stroke();
      g.strokeStyle = '#efb8ff';
      g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, R + 2, ang - 0.23, ang); g.stroke();
      g.restore();
      if (g.createConicGradient) {
        const cg = g.createConicGradient(ang - tail, cx, cy), f = tail / TAU;
        cg.addColorStop(0, 'rgba(240,171,252,0)');
        cg.addColorStop(f, 'rgba(240,171,252,.2)');
        cg.addColorStop(Math.min(1, f + 0.0005), 'rgba(240,171,252,0)');
        cg.addColorStop(1, 'rgba(240,171,252,0)');
        g.fillStyle = cg;
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, ang - tail, ang); g.closePath(); g.fill();
      }
      g.strokeStyle = 'rgba(240,171,252,.6)';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); g.stroke();
      for (const d of dots) {
        const since = (((ang - d.a) % TAU) + TAU) % TAU, a = 0.1 + 0.75 * Math.max(0, 1 - since / 1.8);
        g.fillStyle = `rgba(232,237,244,${a.toFixed(3)})`;
        g.beginPath(); g.arc(cx + Math.cos(d.a) * d.r * R, cy + Math.sin(d.a) * d.r * R, 1.5, 0, TAU); g.fill();
      }
      for (const b of blips) {
        const x = cx + Math.cos(b.a) * b.r * R, y = cy + Math.sin(b.a) * b.r * R, k = Math.max(0, Math.min(1, (now - b.born) / 350));
        const col = b.s === 'yes' ? 'ok' : b.s === 'no' ? 'mute' : 'scout', [r, gg, bb] = RGB[col];
        if (b.s === 'yes') {
          const q = Math.max(0, Math.min(1, (now - b.vt) / 600));
          g.strokeStyle = `rgba(74,222,128,${(0.65 * q).toFixed(3)})`;
          g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (x - cx) * q, cy + (y - cy) * q); g.stroke();
          g.lineWidth = 1;
        }
        g.globalAlpha = fade * (b.s === 'no' ? 0.55 : 1);
        const z = (b.s === 'no' ? 16 : 30) * k;
        g.drawImage(sprite[col], x - z / 2, y - z / 2, z, z);
        g.fillStyle = `rgb(${r},${gg},${bb})`;
        g.beginPath(); g.arc(x, y, (b.s === 'no' ? 2 : 3.3) * k, 0, TAU); g.fill();
        if (b.s === 'eval') {
          const ph = (now / 900) % 1;
          g.strokeStyle = `rgba(${r},${gg},${bb},${(0.6 * (1 - ph)).toFixed(3)})`;
          g.beginPath(); g.arc(x, y, 5 + ph * 16, 0, TAU); g.stroke();
        } else if (b.s === 'yes') {
          g.strokeStyle = `rgba(${r},${gg},${bb},.7)`;
          g.beginPath(); g.arc(x, y, 8 + Math.sin(now / 260) * 1.5, 0, TAU); g.stroke();
          const pulse = ((Math.max(0, now - b.vt) % 1400) / 1400);
          g.strokeStyle = `rgba(74,222,128,${0.65 * (1 - pulse)})`;
          g.beginPath(); g.arc(x, y, 10 + pulse * 18, 0, TAU); g.stroke();
        }
        g.globalAlpha = fade;
      }
      g.drawImage(sprite.scout, cx - 24, cy - 24, 48, 48);
      g.fillStyle = '#f7e6fb';
      g.beginPath(); g.arc(cx, cy, 4.2, 0, TAU); g.fill();
      g.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(214,222,235,.55)';
      g.fillText('SCOUT', cx, cy - 22);
      g.globalAlpha = 1;
    }

    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      if (document.hidden || !W || !H) return;
      if (mode === 'scan') { drawScan(now); return; }
      if (!nodes.length) return;
      if (shown < target) {
        const behind = target - shown, gap = behind > 12 ? 14 : behind > 4 ? 60 : 150;
        if (now - lastReveal > gap) { reveal(now); lastReveal = now; }
      }
      if (mode === 'grow' && packets.length < clamp(shown / 5, 6, 34) && Math.random() < 0.2) spawnAmbient();
      for (let i = packets.length - 1; i >= 0; i--) {
        const pk = packets[i];
        if (pk.wait) {
          const head = nodes[pk.path[0]];
          if (pk.path[0] < shown && now - head.born > 420) pk.wait = false;
          continue;
        }
        pk.t += dt * pk.speed;
        while (pk.t >= 1) { pk.t -= 1; pk.seg++; }
        if (pk.seg >= pk.path.length - 1) {
          if (pk.pay) hubPulse = now;
          packets.splice(i, 1);
        }
      }
      draw(now);
      if (now - lastDom > 250) {
        lastDom = now;
        const pct = Math.floor(((shown - 1) / Math.max(1, N - 1)) * 100);
        el.netCount.textContent = `${fmt(shown)} 노드 · ${fmt(shown - 1 + links)} 연결`;
        el.netPct.textContent = pct + '%';
        el.netBar.style.width = pct + '%';
      }
    }
    requestAnimationFrame(frame);

    return {
      start(proj, done) {
        projId = proj.id;
        mode = 'grow';
        infos = new Array(proj.n).fill(null);
        build(proj.n);
        for (let i = 0; i < done; i++) {
          const k = proj.plan[i];
          infos[i] = { key: KINDS[k] ? makeKindLabel(k) : k.toUpperCase(), hash: '0000' + randHex(8), cat: KINDS[k] ? KINDS[k].cat : proj.cat };
        }
        if (done) revealTo(majors[done - 1] + 1);
      },
      scan(boards) {
        mode = 'scan';
        modeT = performance.now();
        measure();
        dots = Array.from({ length: clamp(Math.round((W * H) / 6500), 24, 80) }, () => ({ a: rand(0, Math.PI * 2), r: Math.sqrt(rand(0.03, 1)) }));
        blips = [];
        scanReq = 0;
        el.netOverlay.classList.remove('show');
        el.netRoot.innerHTML = `<span class="dim">boards</span> ${boards.join(' · ')}`;
        el.netCount.textContent = '스카우트 · 후보 탐색 중';
        this.progress(0);
      },
      requests(n) { scanReq = n; el.netCount.textContent = `스카우트 · 새 요청 ${fmt(n)}건`; },
      progress(f) { const pct = Math.round(clamp(f, 0, 1) * 100); el.netPct.textContent = pct + '%'; el.netBar.style.width = pct + '%'; },
      blip() {
        let best = null;
        for (let k = 0; k < 24; k++) {
          const c = { a: rand(0, Math.PI * 2), r: rand(0.38, 0.86) };
          const d = Math.min(1, ...blips.map((b) => Math.hypot(Math.cos(b.a) * b.r - Math.cos(c.a) * c.r, Math.sin(b.a) * b.r - Math.sin(c.a) * c.r)));
          if (!best || d > best.d) best = { ...c, d };
          if (d > 0.45) break;
        }
        blips.push({ a: best.a, r: best.r, born: performance.now(), s: 'eval', vt: 0 });
        if (scanReq) el.netCount.textContent = `스카우트 · 요청 ${fmt(scanReq)}건 · 검토 ${blips.length}건`;
        return blips.length - 1;
      },
      verdict(i, ok) { const b = blips[i]; if (b) { b.s = ok ? 'yes' : 'no'; b.vt = performance.now(); } },
      setCat(c) { curCat = c; },
      size: () => N,
      count: () => ({ nodes: shown, links: shown - 1 + links }),
      step(i, f) {
        if (mode !== 'grow' || !majors.length) return;
        const lo = i ? majors[i - 1] + 1 : 1, hi = majors[i];
        target = Math.max(target, Math.min(hi, lo + Math.floor(f * (hi - lo))));
      },
      finish(i, info) {
        infos[i] = info;
        const nd = nodes[majors[i]];
        if (nd.born) nd.cat = info.cat;
        target = Math.max(target, majors[i] + 1);
      },
      payout(i) {
        const path = [];
        for (let k = majors[i]; k >= 0; k = nodes[k].p) path.push(k);
        if (path.length > 1) packets.push({ path, seg: 0, t: 0, speed: 5.5, col: 'gold', pay: true, wait: true });
      },
      async seal(proj, root, dur, amount) {
        target = N;
        for (let t = 0; shown < N && t < 120; t++) await sleep(30);
        revealTo(N);
        await sleep(450);
        mode = 'sweep'; modeT = performance.now();
        await sleep(1100);
        mode = 'hold';
        el.netOverlay.innerHTML = `
          <div class="seal-card">
            <div class="sc-k">NETWORK SEALED</div>
            <div class="sc-id mono">${proj.id}</div>
            <div class="sc-root mono">${root.slice(0, 10)}…${root.slice(-6)}</div>
            <div class="sc-meta mono">${fmt(N)} nodes · ${fmt(N - 1 + links)} links · ${fmtDur(dur)}</div>
            <div class="sc-rev mono">${amount >= 0 ? '+' : '−'}${M(Math.abs(amount))}</div>
          </div>`;
        el.netOverlay.classList.add('show');
        await sleep(2300);
        mode = 'fade'; modeT = performance.now();
        el.netOverlay.classList.remove('show');
        await sleep(700);
        mode = 'blank';
      },
    };
  })();
  function makeKindLabel(k) {
    const map = { modexp: 'MODEXP', factor: 'FACTOR', quadratic: 'QUAD', det: 'DET3', integral: 'INTEG', system: 'LINSYS', gcd: 'GCD', inverse: 'MODINV', dlog: 'DLOG', eigen: 'EIGEN', series: 'SERIES', fib: 'FIB', newton: 'NEWTON' };
    return map[k] || k.toUpperCase();
  }

  /* =====================================================================
   * proof-of-work miner (real SHA-256, time-sliced per frame)
   * ===================================================================== */
  let mining = false, rateNow = 0, lastRate = 0, rateEst = 0;
  function mine(prefix, bits, onFrame) {
    const shift = 32 - bits;
    return new Promise((resolve) => {
      let nonce = (Math.random() * 0xffffffff) >>> 0, attempts = 0;
      const t0 = performance.now();
      mining = true;
      const frame = () => {
        const deadline = performance.now() + 3.2;
        let h, cnt = 0;
        while (cnt < 6000) {
          for (let k = 0; k < 64; k++) {
            h = SHA.hash(prefix + nonce.toString(16));
            attempts++; cnt++;
            if (h[0] >>> shift === 0) {
              const ms = performance.now() - t0;
              lastRate = attempts / (ms / 1000);
              if (ms > 150) rateEst = rateEst ? rateEst * 0.6 + lastRate * 0.4 : lastRate;
              mining = false;
              resolve({ nonce, hash: SHA.toHex(h), attempts, ms });
              return;
            }
            nonce = (nonce + 1) >>> 0;
          }
          if (performance.now() > deadline) break;
        }
        rateNow = attempts / ((performance.now() - t0) / 1000);
        onFrame(nonce, SHA.toHex(h), rateNow);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }
  // pick a difficulty so one seal takes ~1–2 s on this device
  const difficulty = () => clamp(Math.round(Math.log2((rateEst || 180000) * rand(0.9, 2.1))), 14, 21);
  const hashHTML = (h, found) => {
    const show = h.slice(0, 28);
    if (!found) return show + '…';
    const z = show.match(/^0*/)[0];
    return `<span class="z">${z}</span>${show.slice(z.length)}…`;
  };

  /* =====================================================================
   * solver phases
   * ===================================================================== */
  let taskStart = 0, taskTiming = false, lastKind = '';

  // shrink a single-line element (via --k) until its content fits
  function fit(box, measure = box) {
    box.style.setProperty('--k', '1');
    const cw = measure.clientWidth, sw = measure.scrollWidth;
    if (cw && sw > cw) box.style.setProperty('--k', Math.max(0.42, (cw / sw) * 0.97).toFixed(3));
  }
  async function decodeFit(box, html, opts) {
    box.innerHTML = html;
    fit(box);
    await decode(box, html, opts);
  }
  addEventListener('resize', () => {
    fit(el.problem);
    const v = $('.val', el.answer);
    if (v) fit(el.answer, v);
    renderUsage();
  });

  function setCat(c, label) {
    if (!c) { el.taskCat.textContent = ''; return; }
    el.taskCat.textContent = label || c.ko;
    el.taskCat.style.setProperty('--c', c.c);
  }

  async function clearSolver() {
    el.main.classList.add('fade');
    await sleep(260);
    el.problem.innerHTML = '';
    el.problem.className = 'problem';
    el.main.querySelector('.calc-trace')?.remove();
    el.steps.innerHTML = '';
    el.answer.innerHTML = '';
    el.answer.className = 'answer';
    el.seal.innerHTML = '';
    el.seal.classList.remove('found');
    el.settle.innerHTML = '';
    showProgress(0, '준비');
    el.main.classList.remove('fade');
  }

  // keep whole rows visible: drop the oldest rows (never a live visual) once the box overflows
  function trimSteps() {
    if (!el.steps.clientHeight) return;
    while (el.steps.scrollHeight > el.steps.clientHeight + 1) {
      const kids = [...el.steps.children];
      const victim = kids.find((c, i) => i < kids.length - 1 && !c.classList.contains('viz'));
      if (!victim) break;
      victim.remove();
    }
  }
  new ResizeObserver(trimSteps).observe(el.steps);
  function clearCur() {
    const prev = el.steps.querySelector('.step.cur');
    if (prev) prev.classList.remove('cur');
  }
  async function addStep(html, idx) {
    clearCur();
    const row = document.createElement('div');
    row.className = 'step cur';
    row.innerHTML = `<span class="n">${pad(idx)}</span><span class="arrow">›</span><span class="tx"></span>`;
    el.steps.appendChild(row);
    trimSteps();
    await decode($('.tx', row), html, { mode: 'type', duration: clamp(textLen(html) * 15, 220, 760) });
  }

  async function candidatePhase(prob, ms) {
    clearCur();
    const row = document.createElement('div');
    row.className = 'step cand cur';
    row.innerHTML = `<span class="n">··</span><span class="arrow">◌</span><span class="tx">${prob.candLabel || '후보 탐색'} ▸ <b class="cv"></b></span>`;
    el.steps.appendChild(row);
    trimSteps();
    const cv = $('.cv', row), end = performance.now() + ms;
    let n = 0;
    while (performance.now() < end) { cv.textContent = prob.cand(); n++; await sleep(60); }
    row.classList.remove('cand');
    $('.arrow', row).textContent = '›';
    $('.tx', row).textContent = prob.candDone || `후보 ${fmt(n * randInt(800, 4000))}개 평가 · 수렴 ✓`;
  }

  async function showAnswer(prob) {
    el.answer.className = 'answer' + (prob.ansCls ? ' ' + prob.ansCls : '');
    el.answer.innerHTML = `<span class="val">${prob.answer}</span><span class="chip ok vchip${prob.chipCls ? ' ' + prob.chipCls : ''}">${prob.chip || '✓ 검증됨'}</span>`;
    const val = $('.val', el.answer);
    fit(el.answer, val);
    await decode(val, prob.answer, { duration: 520 });
    $('.vchip', el.answer).classList.add('show');
  }

  /* ---------- the human side: thoughts, chat with the client ---------- */
  const nextFrame = () => new Promise((r) => (document.hidden ? setTimeout(r, 100) : requestAnimationFrame(() => r())));
  function feedRow(cls, html) {
    clearCur();
    const row = document.createElement('div');
    row.className = 'fd ' + cls;
    row.innerHTML = html;
    el.steps.appendChild(row);
    trimSteps();
    return row;
  }
  async function typeText(node, text) {
    node.classList.add('caret');
    if (document.hidden) node.textContent = text;
    else {
      let s = '';
      for (const ch of text) {
        s += ch;
        node.textContent = s;
        await sleep(/[.,…!?]/.test(ch) ? rand(110, 220) : rand(22, 46));
      }
    }
    await sleep(rand(300, 500));
    node.classList.remove('caret');
  }
  const avatar = (eng) => `<span class="av" style="--c1:${eng.c1}">${GLYPH[eng.id]}</span>`;
  async function think(eng, text) {
    const row = feedRow('fd-think', `${avatar(eng)}<span class="tx"></span>`);
    await typeText($('.tx', row), text);
  }
  async function meSay(eng, html) {
    const row = feedRow('fd-msg me', `${avatar(eng)}<span class="bub"></span>`);
    row.style.setProperty('--c1', eng.c1);
    await decode($('.bub', row), html, { mode: 'type', duration: clamp(textLen(html) * 26, 420, 1400) });
    await sleep(rand(350, 650));
  }
  async function themSay(who, o, tr) {
    const row = feedRow('fd-msg them', `<span class="who">${who}</span><span class="bub"><span class="typing"><i></i><i></i><i></i></span></span>`);
    await sleep(rand(900, 1700));
    $('.bub', row).innerHTML = `<span class="o">${o}</span>${tr ? `<span class="tr">${tr}</span>` : ''}`;
    row.classList.add('said');
    await sleep(rand(600, 1000));
  }
  async function playFeed(items, eng, proj) {
    for (const it of items) {
      if (it.t === 'think') await think(eng, it.text);
      else if (it.t === 'me') await meSay(eng, it.html);
      else if (it.t === 'them') await themSay(proj.client, it.o, it.tr);
    }
  }

  /* ---------- work visuals: pages being scanned, a sheet filling up, an automation pipeline ---------- */
  function startViz(v) {
    const row = feedRow('viz viz-' + v.type, '');
    if (v.type === 'pages') return vizPages(row, v);
    if (v.type === 'sheet') return vizSheet(row, v);
    if (v.type === 'pipe') return vizPipe(row, v);
    return Promise.resolve();
  }
  async function vizPages(row, v) {
    const n = v.total;
    row.innerHTML = `<div class="vz-head mono"><span class="vz-l"></span><span class="vz-r"></span></div><div class="pg">${'<i></i>'.repeat(n)}</div>`;
    const cells = $('.pg', row).children, lab = $('.vz-l', row), rr = $('.vz-r', row), warn = [], t0 = performance.now();
    let k = 0, lastR = 0;
    while (k < n) {
      await nextFrame();
      const want = Math.min(n, Math.ceil(((performance.now() - t0) / v.ms) * n));
      for (; k < want; k++) {
        if (Math.random() < 0.035) { cells[k].className = 'w'; warn.push(cells[k]); } else cells[k].className = 'on';
      }
      if (warn.length && Math.random() < 0.06) warn.shift().className = 'on fx';
      lab.textContent = v.label(k, n);
      if (performance.now() - lastR > 400) { lastR = performance.now(); rr.textContent = v.right(); }
    }
    for (const c of warn) c.className = 'on fx';
    rr.textContent = v.done;
    rr.classList.add('ok');
  }
  async function vizSheet(row, v) {
    row.style.setProperty('--cols', `4.4em ${v.fr}`);
    row.innerHTML = `<div class="vz-head mono"><span class="vz-l">${v.file}</span><span class="vz-r">0행</span></div>
      <div class="sh mono"><div class="sr hd"><b></b>${v.cols.map((c, i) => `<b>${'ABCDEFGH'[i]}<span>${c}</span></b>`).join('')}</div></div>`;
    const sh = $('.sh', row), rr = $('.vz-r', row), t0 = performance.now(), max = el.steps.clientHeight < 240 ? 3 : 6;
    for (;;) {
      const f = Math.min(1, (performance.now() - t0) / v.ms), r = Math.max(1, Math.round(f * v.total)), cells = v.row();
      const line = document.createElement('div');
      line.className = 'sr';
      line.innerHTML = `<b>${fmt(r)}</b>` + cells.map((c) => `<span${/^-/.test(c) ? ' class="neg"' : ''}></span>`).join('');
      sh.appendChild(line);
      [...line.children].slice(1).forEach((sp, j) => decode(sp, cells[j], { duration: 320 }));
      while (sh.childElementCount > max + 1) sh.children[1].remove();
      rr.textContent = `${fmt(r)}행`;
      if (f >= 1) break;
      await sleep(rand(240, 420));
    }
    rr.textContent = `${fmt(v.total)}행 ✓`;
    rr.classList.add('ok');
  }
  async function vizPipe(row, v) {
    row.innerHTML = `<div class="pp">${v.nodes.map((n, i) => `${i ? '<i class="pa"></i>' : ''}<span class="pn">${n}</span>`).join('')}</div>`;
    const ns = row.querySelectorAll('.pn'), as = row.querySelectorAll('.pa'), loops = 2, per = v.ms / loops / ns.length;
    for (let L = 0; L < loops; L++) {
      for (let i = 0; i < ns.length; i++) {
        ns[i].classList.add('on');
        if (i) as[i - 1].classList.add('on');
        await sleep(per);
      }
      if (L < loops - 1) {
        ns.forEach((x) => x.classList.remove('on'));
        as.forEach((x) => x.classList.remove('on'));
        await sleep(220);
      }
    }
    ns.forEach((x) => x.classList.add('ok'));
  }

  async function sealPhase(proj, i, prob) {
    const prev = hashes.length ? hashes[hashes.length - 1] : '0'.repeat(64);
    const ah = SHA.hex(prob.answerText).slice(0, 8);
    const prefix = `${proj.id}:${i}:${ah}:${prev.slice(0, 16)}:`;
    el.seal.innerHTML = `<span class="lbl">SEAL</span><span class="dim">nonce</span><span class="nn"></span><span class="hh"></span><span class="rr dim"></span>`;
    const nn = $('.nn', el.seal), hh = $('.hh', el.seal), rr = $('.rr', el.seal);
    let lastLog = 0, lastUi = 0, lastStat = 0;
    const bits = difficulty();
    const res = await mine(prefix, bits, (nonce, hash, rate) => {
      const t = performance.now();
      if (t - lastUi > 45) {
        lastUi = t;
        nn.textContent = '0x' + hex8(nonce);
        hh.textContent = hashHTML(hash, false);
        rr.textContent = `${(rate / 1000).toFixed(1)} kH/s · ${bits}bit`;
      }
      if (t - lastStat > 500) { lastStat = t; el.sRate.textContent = `${(rate / 1000).toFixed(1)} kH/s`; }
      if (t - lastLog > 480) { lastLog = t; log('mine', `nonce 0x${hex8(nonce)} → ${hash.slice(0, 14)}… reject`, 'dim'); }
    });
    nn.textContent = '0x' + hex8(res.nonce);
    hh.innerHTML = hashHTML(res.hash, true);
    rr.textContent = `${fmt(res.attempts)} H · ${(res.ms / 1000).toFixed(2)}s`;
    el.seal.classList.add('found');
    el.sRate.textContent = `${(lastRate / 1000).toFixed(1)} kH/s`;
    return res;
  }

  /* ---------- one stage of a job ---------- */
  // Preserve the quote analysis and chart on a pass, but never show a fill
  // or create an unsettled ticket unless this opportunity was actually taken.
  function reviewMarket(s) {
    if (s.kind === 'surebet' && !s.ticket) return s;
    const sports = !!s.ticket;
    const expected = sports ? Operations.pendingSports([s.ticket]) : s.rev / usdUnits(1);
    const pending = Operations.pendingSports(S.sports.pending);
    if (expected > 0 && Operations.canEnter(sinceMidnight(), S.rev.today / usdUnits(1), pending, expected, Operations.target(dayKey()))) return s;
    const checks = sports ? ['사이트별 배당 변동 확인', '경기 시작 전 재검토', '배당 기록 보관'] :
      ['체결 가능 수량 재확인', '호가 변동 추적', '다음 호가 갱신 대기'];
    s.steps = [...s.steps.slice(0, sports ? 4 : 2), ...checks,
      `예상 차익 ${dollarMarkup(expected)} · 신규 주문 보류`];
    s.answer = '시장 관찰 중';
    s.answerText = 'watch:' + s.answerText;
    s.ansCls = 'title';
    s.chip = '미체결';
    s.rev = 0;
    delete s.ticket;
    return s;
  }
  function buildStage(p, i) {
    const T = JOBS[p.tpl], key = p.plan[i];
    let s;
    if (key === 'plan') s = planStage(p, T);
    else if (key === 'deliver') s = deliverStage(p, T);
    else if (key === 'auto') s = autoStage(p, T);
    else if (['scope', 'pilot', 'exception', 'revise', 'signoff', 'liquidity', 'balance'].includes(key)) s = reviewPhase(p, key);
    else if (T.st && T.st[key]) s = T.st[key](p);
    else {
      s = makeKind(key);
      if (T.self) reviewMarket(s);
    }
    s.tag = s.tag || CAT[s.cat].ko;
    s.answerText = s.answerText || `${key}:${p.id}`;
    if (!T.self) {
      // Old saves can already have paid milestones. Only release the remainder,
      // less platform and payment fees, AI API and tooling costs.
      const due = p.est * 0.9 + (p.auto ? p.upsell : 0);
      s.rev = s.upsell ? p.upsell : 0;
      s.src = s.upsell ? 'upsell' : 'milestone';
      s.note = s.upsell ? `${p.id} · 자동화 추가 계약 · ${p.client}` : `${p.id} · ${i + 1}/${p.n} ${s.tag}`;
      if (key === 'deliver') {
        p.cost ||= clientCost(p);
        const balance = Math.max(0, due - p.rev), costs = clientCosts(p);
        const spent = costs.reduce((a, c) => a + c[1], 0);
        s.rev = Math.max(0, balance - spent);
        s.note = `${p.id} · 납품 잔금 · 비용 차감 후`;
        s.steps = [...s.steps,
          `비용 · 수수료 ${M(costs[0][1] + costs[1][1], 2)} (플랫폼 10% · 결제·환전 2%) · 작업 도구 ${M(p.cost.work, 2)}` + (p.cost.api ? ` · 기존 API 비용 ${M(p.cost.api, 2)}` : ''),
          `잔금 ${M(balance, 2)} − 비용 ${M(spent, 2)} = 순 입금 ${M(s.rev, 2)}`];
      }
    }
    return s;
  }

  const sportsDialog = $('#sportsDialog');
  const sportsSummary = proj => '스포츠 결과 대기 ' + S.sports.pending.filter(r => r.project === proj.id).length + '건';
  const sportScore = r => `${r.h} ${r.score.join(' : ')} ${r.a}`;
  const sportLeg = (r, i = r.index) => {
    const site = r.books?.[i] || '';
    return `${r.lab[i]} · ${/^[A-E]$/.test(site) ? 'Book ' + site : site} @${r.odds[i].toFixed(2)}`;
  };
  function paintSports() {
    const { pending, history } = S.sports;
    const now = Date.now();
    $('#sportsCount').textContent = pending.length;
    $('#sportsOpen').classList.toggle('ready', pending[0]?.end <= now);
    if (!sportsDialog.open) return;
    const paid = $('#sportsPaid').getAttribute('aria-pressed') === 'true';
    $('#sportsWaiting').textContent = '결과 대기 ' + pending.length;
    $('#sportsPaid').textContent = '최근 정산 ' + history.length;
    const list = $('#sportsList'), entries = paid ? history : pending;
    const scroll = list.scrollTop;
    list.replaceChildren();
    if (!entries.length) list.textContent = paid ? '아직 정산된 경기가 없습니다.' : '결과를 기다리는 경기가 없습니다.';
    for (const r of entries) {
      const card = document.createElement('article');
      const line = (tag, value) => {
        const node = document.createElement(tag);
        node.textContent = value;
        card.append(node);
      };
      const status = paid ? '정산 완료' : now >= r.end ? '종료 · 정산 대기' : now >= r.start ? '경기 중' : '경기 전';
      line('small', `${r.project} · ${r.league}`);
      const show = v => {
        if (r.currency !== 'USD') return money(v);
        return postedMoney(v * (r.unitsPerDollar ?? usdUnits(1)), v);
      };
      line('b', paid ? '+' + show(r.net) : status);
      line('strong', paid ? sportScore(r) : r.h + ' vs ' + r.a);
      line('span', `${ledgerTime(r.booked)} 체결 · ${show(r.total)} · ${ledgerTime(paid ? r.settled : r.end)} ${paid ? '정산' : now >= r.end ? '종료' : '종료 예정'}`);
      if (paid) line('div', `${sportLeg(r)} · 환급 ${show(r.payout)}`);
      else r.lab.forEach((_, i) => line('div', `${sportLeg(r, i)} · ${show(r.stakes[i])}`));
      list.append(card);
    }
    list.scrollTop = scroll;
  }
  function sportsTab(paid) {
    $('#sportsWaiting').setAttribute('aria-pressed', String(!paid));
    $('#sportsPaid').setAttribute('aria-pressed', String(paid));
    $('#sportsList').scrollTop = 0;
    paintSports();
  }
  function openSports() {
    sportsDialog.showModal();
    sportsTab(!S.sports.pending.length && !!S.sports.history.length);
  }
  $('#sportsOpen').onclick = openSports;
  $('#sportsClose').onclick = () => sportsDialog.close();
  $('#sportsWaiting').onclick = () => sportsTab(false);
  $('#sportsPaid').onclick = () => sportsTab(true);

  async function settleSports() {
    // Freeze the batch at the project boundary. Each successive row is a
    // separate credit. Saving before yielding keeps reloads idempotent.
    const cutoff = Date.now(), { pending } = S.sports;
    const count = pending.filter(r => r.end <= cutoff).length;
    if (!count) return;
    await clearSolver();
    el.taskIdx.textContent = 'PAYOUT';
    setCat({ ko: '스포츠', c: SRC.surebet.c });
    el.taskType.textContent = '이전 체결분 · 경기 결과 대조';
    el.engine.textContent = '정산 원장';
    el.timer.textContent = '';
    el.problem.className = 'problem title';
    await decodeFit(el.problem, `종료 경기 ${count}건 <span class="op">·</span> 일괄 정산`, { duration: 560 });
    el.answer.className = 'answer money';
    el.answer.innerHTML = '<span class="val"></span><span class="chip ok">누적 순손익</span>';
    const total = $('.val', el.answer);
    total.textContent = money(0);
    await sleep(650);
    let net = 0;
    for (let i = 1; i <= count; i++) {
      const r = Sports.settleNext(S.sports, cutoff);
      if (!r) break;
      const title = sportScore(r);
      r.unitsPerDollar = usdUnits(1);
      const delta = usdUnits(r.net);
      net += r.net;
      credit(delta);
      ledgerAdd('surebet', r.project + ' · ' + title, delta, r.net);
      save();
      paintSports();
      const row = feedRow('sport-result', '<small></small><span></span><b></b>');
      $('small', row).textContent = r.league;
      $('span', row).textContent = title;
      const amount = $('b', row);
      amount.textContent = '+' + money(delta);
      el.seal.textContent = `${r.project} · ${sportLeg(r)} · ${ledgerTime(r.end)} 종료`;
      el.settle.innerHTML = `<span class="lbl">NET</span> ${dollarMarkup(r.stakes[r.index])} × ${r.odds[r.index].toFixed(2)} − ${dollarMarkup(r.total)} = <span class="sv">+${dollarMarkup(r.net)}</span>`;
      total.innerHTML = '+' + dollarMarkup(net);
      total.animate([{opacity: 0.45, transform: 'translateY(5px)'}, {opacity: 1, transform: 'none'}], { duration: 260 });
      showProgress(i / count, '정산');
      el.timer.textContent = pad(i) + ' / ' + pad(count);
      log('rev', `${r.project} · ${title} · ${sportLeg(r)} · +${money(delta)}`, 'gold');
      paintRev();
      showDelta(delta);
      fly(delta, amount);
      await sleep(clamp(5400 / count, 420, 1050));
    }
    el.taskType.textContent = `정산 완료 · 남은 경기 ${pending.length}건`;
    await sleep(1900);
  }

  const pb = Powerball, pbDialog = $('#pbDialog');
  const pbTime = r => `${r.date} · ${r.daily}회 · ${r.time}`;
  const pbLabel = r => pb.validBall(r.ball) ? `${r.ball} ${pb.parity(r.ball)} · ${r.hit ? '적중' : '미적중'}` : '결과 대기';
  const pbMinText = `오늘 수익 $${PB_STAKE_USD} 미만`;
  // Both manual and automatic picks use the same dollar threshold.
  const pbAllowed = () => { rollRev(); return S.rev.today >= usdUnits(PB_STAKE_USD); };
  let pbRecent = [], checkingPB = false, nextPBCheck = 0;
  function pbSummary(proj) {
    const ref = proj.x.pbPicks?.[proj.plan.indexOf('oddeven')];
    if (ref === 'skip') return '파워볼 베팅 보류 · ' + (proj.x.pbReason || pbMinText);
    const r = S.pb.find(r => pb.key(r) === ref);
    return r ? `N파워볼 ${r.daily}회 · ${pb.parity(r.side)} 예측 · ${pbLabel(r)}` : '파워볼 예측 없음';
  }
  function powerballStage(proj, i) {
    const ref = proj.x.pbPicks ||= {};
    let entry = S.pb.find(r => pb.key(r) === ref[i]);
    const last = S.pb.at(-1);
    const reason = ref[i] === 'skip' ? proj.x.pbReason || pbMinText :
      !pbAllowed() ? pbMinText : last && Date.now() - last.made < 4 * HOUR ? '자동 참여 간격 4시간' :
      S.rev.today >= simulationDay() ? '오늘 자동 참여 종료' : '';
    if (!entry && reason) {
      // Keep the decision across reloads so a later credit cannot flip it.
      ref[i] = 'skip';
      proj.x.pbReason = reason;
      save();
      return { ...makeKind('oddeven'), tag: 'N파워볼', trace: null, skip: reason,
        expr: `홀짝 베팅 보류 <span class="op">·</span> ${reason}`,
        steps: [
          `오늘 수익 ${M(S.rev.today)} · 기준 $${PB_STAKE_USD}`,
          `오늘 수익이 $${PB_STAKE_USD} 이상일 때만 1회 $${PB_STAKE_USD}를 베팅합니다`,
          '이번 회차는 예측을 저장하지 않습니다',
        ],
        answer: '베팅 보류', answerText: 'skip', chip: '보류', ansCls: 'title',
      };
    }
    if (!entry) {
      entry = pb.predict(S.pb, proj.id, Date.now(), PB_STAKE_USD, pbRecent);
      ref[i] = pb.key(entry);
      save();
      paintPB();
    }
    const side = pb.parity(entry.side);
    const seq = entry.seq, odd = seq.reduce((a, b) => a + b, 0);
    return { ...makeKind('oddeven'), tag: 'N파워볼', trace: seq.length >= 4 ? { seq } : null,
      expr: `${entry.time} <span class="op">·</span> 마지막 공 → ${side}`,
      steps: [
        `네임드 N파워볼 5분 · ${pbTime(entry)} (KST)`,
        '일반볼 5개 제외 · 여섯 번째 공 0~9만 판정',
        seq.length ? `확인된 ${seq.length}회 · 홀 ${odd} / 짝 ${seq.length - odd}` : '확인된 이력 없음 · 첫 예측은 무작위',
        `${side} 예측 저장 · 참여 금액 ${dollarMarkup(entry.stake)}`,
        '회차와 파워볼 번호가 확인되면 자동 정산합니다',
      ],
      get answer() { return `${side} 예측 · ${pbLabel(entry)}`; },
      answerText: pb.key(entry) + '/' + side, chip: '예측 저장', ansCls: 'title',
    };
  }
  function paintPB() {
    const now = Date.now();
    const done = S.pb.filter(r => pb.validBall(r.ball)), pending = S.pb.filter(r => !pb.validBall(r.ball));
    const ready = pending.filter(r => r.release <= now);
    const latest = pbRecent.at(-1);
    $('#pbOpen').classList.toggle('ready', ready.length > 0);
    $('#pbOpen').title = `네임드 N파워볼 5분 · 미정산 ${pending.length}건 (P)`;
    if (!pbDialog.open) return;
    $('#pbInfo').textContent = `적중 ${done.filter(r => r.hit).length} / ${done.length}건　·　결과 대기 ${pending.length}건`;
    $('#pbRecent').textContent = latest ? `${pbTime(latest)} · #${latest.round}` :
      checkingPB ? '최근 회차를 확인 중입니다.' : '확인된 회차가 없습니다.';
    $('#pbNumbers').replaceChildren();
    if (latest) {
      for (const n of [...latest.general, latest.ball]) {
        const ball = document.createElement('b');
        ball.textContent = n;
        $('#pbNumbers').append(ball);
      }
      $('#pbParity').textContent = pb.parity(latest.ball);
    }
    const next = pb.next(now), reserved = pending.some(r => r.draw === next.draw), allowed = pbAllowed();
    $('#pbPredict').disabled = reserved || !allowed;
    $('#pbPredict').textContent = reserved ? `${next.time} · 예측 저장됨` : allowed ? `${next.time} · 다음 회차 예측 저장` : `베팅 보류 · ${pbMinText}`;
    const last = pending.at(-1);
    $('#pbNext').textContent = last ? `${pbTime(last)} · ${pb.parity(last.side)} 예측` : '자동 참여는 최소 4시간 간격이며 일일 목표에 도달하면 중지합니다.';
    $('#pbRefresh').disabled = checkingPB;
    $('#pbRefresh').textContent = checkingPB ? '확인 중…' : '지금 조회';
    const history = $('#pbHistory');
    history.replaceChildren();
    for (const r of S.pb.slice(-80).reverse()) {
      const line = document.createElement('div');
      line.className = 'pb-row';
      const detail = document.createElement('span'), verdict = document.createElement('b');
      detail.textContent = `${r.date.slice(5)} · ${r.daily}회 · ${pb.parity(r.side)} 예측`;
      verdict.textContent = pbLabel(r);
      if (pb.validBall(r.ball)) {
        verdict.className = r.hit ? 'win' : 'miss';
        verdict.textContent += ' ' + (r.hit ? '+' : '') + postedMoney(r.delta, r.usdDelta);
        detail.textContent += ' · #' + r.round;
      }
      line.append(detail, verdict);
      history.append(line);
    }
  }
  function applyPB(text, source) {
    const now = Date.now(), found = pb.parse(text);
    const changes = pb.match(S.pb, found, now);
    const published = [...found.values()].filter(r => r.draw <= now && r.written <= now);
    const merged = new Map(pbRecent.map(r => [pb.key(r),r]));
    for (const r of published) merged.set(pb.key(r), r);
    pbRecent = [...merged.values()].sort((a, b) => a.draw - b.draw).slice(-288);
    if (!changes.length) {
      const late = S.pb.some(r => r.release <= now && !pb.validBall(r.ball));
      return late ? '일치하는 회차가 아직 없습니다. 확인 전까지 정산을 보류합니다.' : `${pb.clock(now)} · ${source} 확인`;
    }
    let net = 0;
    for (const {entry, ball, round, hit, delta: usdDelta} of changes) {
      const delta = usdUnits(usdDelta);
      Object.assign(entry, {ball, round, hit, delta, usdDelta, source, checked: now});
      const note = `${entry.date.slice(5)} ${entry.daily}회 · 예측 ${pb.parity(entry.side)} → ${pbLabel(entry)}`;
      credit(delta);
      net += delta;
      if (active?.id === entry.project) active.rev += delta;
      S.ledger.unshift({id: rowId(), src: 'oddeven', d: note, v: delta, usdDelta, t: now});
      log('rev', note + ' · ' + money(delta), hit ? 'gold' : 'warn');
    }
    S.ledger = S.ledger.slice(0, 14);
    save();
    renderLedger(false); paintRev(); updateActive(); showDelta(net);
    const msg = `${changes.length}건 대조 · 적중 ${changes.filter(c => c.hit).length}건 · 순손익 ${money(net)}`;
    if (!pbDialog.open) toast(msg);
    return msg;
  }
  function openPB() {
    if (pbDialog.open) return;
    pbDialog.showModal();
    paintPB();
    syncPB();
  }
  $('#pbOpen').onclick = openPB;
  $('#pbPredict').onclick = () => {
    if (!pbAllowed()) {
      paintPB();
      $('#pbStatus').textContent = `${pbMinText}이라 베팅하지 않았습니다.`;
      return;
    }
    pb.predict(S.pb, active?.tpl === 'treasury' ? active.id : null, Date.now(), PB_STAKE_USD, pbRecent);
    save(); paintPB();
    $('#pbStatus').textContent = '예측을 저장했습니다. 네임드 결과가 확인되면 자동 정산됩니다.';
  };
  $('#pbClose').onclick = () => pbDialog.close();
  $('#pbRefresh').onclick = () => syncPB(true);
  $('#pbApply').onclick = () => {
    try {
      $('#pbStatus').textContent = applyPB($('#pbInput').value, '네임드 자료 입력');
      $('#pbInput').value = '';
      paintPB();
    } catch { $('#pbStatus').textContent = '네임드 N파워볼 5분의 원본 결과 JSON을 확인해 주세요.'; }
  };
  async function syncPB(force = false) {
    const now = Date.now();
    if (checkingPB || (!force && (document.hidden || now < nextPBCheck))) return;
    checkingPB = true;
    paintPB();
    // Named does not send browser CORS headers. Only the public results URL and
    // a shared draw bucket go to Reader. No prediction or account data is sent.
    const bucket = Math.floor((now + 25000) / 300000);
    const url = 'https://r.jina.ai/' + pb.source + '?draw=' + bucket;
    try {
      const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw Error('조회 실패');
      const text = await response.text();
      if (text.length > 500000) throw Error('결과 크기 오류');
      $('#pbStatus').textContent = applyPB(text, '네임드');
      const stale = !pbRecent.length || pbRecent.at(-1).draw < bucket * 300000 - 25000;
      nextPBCheck = stale ? now + 60000 : (bucket + 1) * 300000 - 20000;
    } catch {
      $('#pbStatus').textContent = '네임드 결과 확인 지연 · 1분 뒤 재시도합니다. 미확인 건은 정산하지 않습니다.';
      nextPBCheck = now + 60000;
    } finally { checkingPB = false; paintPB(); }
  }

  // Reprice the same route on each simulated quote. The final quote has zero drift.
  function traceSample(prob, drift, progress) {
    const t = prob.trace;
    const pct = x => (100 * x).toFixed(3) + '%';
    if (prob.kind === 'arb') {
      const { B, E, eb, path, fee, slip } = t;
      const forward = path[1] === 'BTC';
      const quote = eb * (1 + drift * 0.003);
      const common = 1 + drift * 0.0012;
      const buy = (forward ? B : E) * common, sell = (forward ? E : B) * common;
      const first = RESERVE_USD / buy, second = forward ? first / quote : first * quote;
      const gross = second * sell, retained = (1 - fee) ** 3;
      const net = gross * retained / RESERVE_USD - 1 - slip;
      return { value: net * 100, rows: [
        [path[0] + ' → ' + path[1], RESERVE_USD + ' ÷ ' + buy.toFixed(2), first.toFixed(7)],
        [path[1] + ' → ' + path[2], first.toFixed(7) + (forward ? ' ÷ ' : ' × ') + quote.toFixed(7), second.toFixed(7)],
        [path[2] + ' → ' + path[3], second.toFixed(7) + ' × ' + sell.toFixed(2), gross.toFixed(4)],
        ['비용 차감', '수수료 3회 + 슬리피지', pct(gross / RESERVE_USD * (1 - retained) + slip)],
      ] };
    }
    if (prob.kind === 'spread') {
      const { ask, bid, fee, slip } = t;
      const b = bid * (1 + drift * 0.007), r = b / ask, cost = (1 + r) * fee + slip;
      return { value: (r - 1 - cost) * 100, rows: [
        ['A · ASK', '매수 호가', ask.toFixed(3)],
        ['B · BID', '매도 호가', b.toFixed(3)],
        ['가격 차이', b.toFixed(2) + ' − ' + ask.toFixed(2), (b - ask).toFixed(3)],
        ['순수익률', pct(r - 1) + ' − ' + pct(cost), pct(r - 1 - cost)],
      ] };
    }
    if (prob.kind === 'basis') {
      const { spot, b, funding, periods, fees, slip } = t;
      const live = b * (1 + drift * 0.25), gross = live + funding * periods;
      return { value: (gross - fees - slip) * 100, rows: [
        ['A · 현물', '매수', spot.toFixed(2)],
        ['B · 선물', '매도', (spot * (1 + live)).toFixed(2)],
        ['베이시스+펀딩', pct(live) + ' + ' + pct(funding * periods), pct(gross)],
        ['순수익률', pct(gross) + ' − ' + pct(fees + slip), pct(gross - fees - slip)],
      ] };
    }
    if (prob.kind === 'product') {
      const { fair, gap, fee, slip } = t;
      const live = gap * (1 + drift * 0.25), rich = fair * (1 + live);
      return { value: (live - fee - slip) * 100, rows: [
        ['기준가', t.a, fair.toFixed(2)],
        ['체결가', t.b, rich.toFixed(2)],
        ['괴리', rich.toFixed(2) + ' − ' + fair.toFixed(2), pct(live)],
        ['순수익률', pct(live) + ' − ' + pct(fee + slip), pct(live - fee - slip)],
      ] };
    }
    if (prob.kind === 'surebet') {
      // Lock the selected prices before the first step that quotes them.
      const lock = Math.min(1, progress * prob.steps.length / 2);
      const quotes = t.quotes.map(({ book, odds }, i) => ({
        book, odds: odds.map((o, j) => {
          const wave = 0.5 + 0.5 * Math.sin(5 * drift + i * 2 + j);
          const range = progress === 1 ? 0 : t.best[j] === o ? 0.035 * (1 - lock) : 0.018;
          return Math.round(o * (1 - range * wave) * 100) / 100;
        }),
      }));
      const best = Sports.compare(quotes);
      return { value: (1 / best.sum - 1) * 100, quotes, best };
    }
    const n = Math.min(t.seq.length, 1 + Math.floor(progress * (t.seq.length - 1)));
    const odd = t.seq.slice(0, n).reduce((s, x) => s + x, 0);
    const posterior = (odd + 20) / (n + 40);
    return { value: posterior * 100, rows: [
      ['표본', '홀 ' + odd + ' + 짝 ' + (n - odd), n + ' 블록'],
      ['홀 비율', odd + ' ÷ ' + n, pct(odd / n)],
      ['사후확률', (odd + 20) + ' ÷ ' + (n + 40), pct(posterior)],
    ] };
  }

  function oddsTable(panel, { quotes, lab }) {
    const table = document.createElement('table');
    table.className = 'odds';
    table.setAttribute('aria-label', '사이트별 배당 및 내재확률 합계');
    const head = table.createTHead().insertRow();
    for (const name of ['사이트', ...lab, '확률 합']) {
      const th = document.createElement('th');
      th.textContent = name;
      head.append(th);
    }
    const body = table.createTBody();
    const rows = quotes.map(() => body.insertRow());
    const foot = table.createTFoot().insertRow();
    [...rows, foot].forEach((row, i) => {
      row.insertCell().textContent = quotes[i]?.book || '교차 최고';
      for (let j = 0; j <= lab.length; j++) row.insertCell();
    });
    $('.calc-rows', panel).replaceWith(table);
    const write = (row, odds, sum) => {
      odds.forEach((o, j) => {
        const cell = row.cells[j + 1], text = o.toFixed(2);
        if (cell.textContent !== text) cell.textContent = text;
      });
      row.lastChild.textContent = (sum * 100).toFixed(2) + '%';
    };
    return ({ quotes, best }, tick) => {
      quotes.forEach(({ book, odds }, i) => {
        const row = rows[i];
        write(row, odds, Sports.implied(odds));
        row.classList.toggle('checking', i === tick % rows.length);
        row.classList.toggle('selected', best.books.includes(book));
        best.books.forEach((site, j) => row.cells[j + 1].classList.toggle('best', site === book));
      });
      write(foot, best.odds, best.sum);
      foot.classList.toggle('eligible', best.eligible);
    };
  }

  function startTrace(prob) {
    if (!prob.trace) return null;
    const sports = prob.kind === 'surebet', parity = prob.kind === 'oddeven';
    const panel = document.createElement('div');
    panel.className = 'calc-trace mono';
    panel.innerHTML = `<div class="calc-head"><i></i><span>${sports ? prob.trace.quotes.length + '곳 배당 비교' : '계산 과정'}</span><b></b></div>
      <div class="calc-rows"></div>
      <div class="calc-plot"><div><span>${parity ? '홀 사후확률' : sports ? '예상 수익률' : '순수익률'}</span><strong></strong></div><canvas></canvas></div>
      ${sports ? '<div class="calc-scan"><em>동시 탐색</em><span></span></div>' : ''}`;
    el.steps.before(panel);
    const cv = $('canvas', panel), g = cv.getContext('2d');
    const counter = $('.calc-head b', panel), label = $('strong', panel);
    const scan = $('.calc-scan span', panel), rows = $('.calc-rows', panel);
    const updateOdds = sports && oddsTable(panel, prob.trace);
    const history = [], baseline = parity ? 50 : 0;
    let prev = -1, drift = 0, fixtureAt = -1, lastBucket = -1;
    const nextDrift = () => drift = clamp(drift * 0.88 + rand(-0.37, 0.37), -1, 1);
    if (!parity) for (let i = 0; i < 40; i++) history.push(traceSample(prob, nextDrift(), 0).value);

    function draw(value) {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== w * 2 || cv.height !== h * 2) { cv.width = w * 2; cv.height = h * 2; }
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, w, h);
      const lo = Math.min(baseline, ...history), hi = Math.max(baseline, ...history);
      const y = v => h - 5 - (h - 10) * (v - lo) / (hi - lo || 1);
      const x = i => w - 5 - (history.length - 1 - i) * (w - 7) / 39;
      g.strokeStyle = '#435064'; g.lineWidth = 1; g.setLineDash([3, 4]);
      g.beginPath(); g.moveTo(0, y(baseline)); g.lineTo(w, y(baseline)); g.stroke(); g.setLineDash([]);
      const color = parity ? '#9faeff' : value >= 0 ? '#5eead4' : '#fb929e';
      label.style.color = color;
      g.beginPath();
      history.forEach((v, i) => g.lineTo(x(i), y(v)));
      g.lineWidth = 1.5; g.strokeStyle = color; g.stroke();
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, color + '40'); grad.addColorStop(1, color + '00');
      g.lineTo(w - 5, h); g.lineTo(x(0), h); g.fillStyle = grad; g.fill();
      g.fillStyle = color; g.beginPath(); g.arc(w - 5, y(value), 2.6, 0, Math.PI * 2); g.fill();
    }

    return f => {
      const tick = Math.floor((performance.now() - taskStart) / 380);
      if (tick === prev && f < 1) return;
      prev = tick;
      const sample = traceSample(prob, nextDrift() * Math.min(1, (1 - f) * 8), f);
      const { rows: data, value } = sample;
      counter.textContent = f === 1 ? '✓ 완료' : '#' + pad(tick, 4);
      if (updateOdds) updateOdds(sample, tick);
      else if (!rows.childElementCount) rows.innerHTML = '<div><span></span><span></span><b></b></div>'.repeat(data.length);
      data?.forEach((cells, i) => {
        const row = rows.children[i];
        row.classList.toggle('hot', i === (f === 1 ? data.length - 1 : tick % data.length));
        cells.forEach((text, j) => { if (row.children[j].textContent !== text) row.children[j].textContent = text; });
      });
      if (scan && tick >= fixtureAt && f < 1) {
        const { sport, league, h, a } = nextFixture();
        scan.textContent = sport + ' · ' + league + '　' + h + ' vs ' + a;
        scan.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240 });
        fixtureAt = tick + 7;
      }
      // Keep the whole market scan in view as the best prices lock in.
      const bucket = Math.floor(f * 39);
      if (sports && lastBucket === bucket) history[history.length - 1] = value;
      else history.push(value);
      lastBucket = bucket;
      if (history.length > 40) history.shift();
      label.textContent = (parity || value < 0 ? '' : '+') + value.toFixed(3) + '%';
      draw(value);
    };
  }

  async function runTask(proj, i) {
    const prob = proj.plan[i] === 'oddeven' ? powerballStage(proj, i) : buildStage(proj, i);
    lastKind = prob.kind || '';
    const eng = pickEngine();
    currentEngine = eng.id;
    renderUsage();
    graph.setCat(prob.cat);
    await clearSolver();
    const t0 = performance.now();
    taskStart = t0; taskTiming = true;
    el.taskIdx.textContent = `STEP ${pad(i + 1)}/${pad(proj.n)}`;
    showProgress(0, `${i + 1}/${proj.n}`);
    setCat({ ko: prob.tag, c: TAGC[prob.tag] || CAT[prob.cat].c });
    el.taskType.innerHTML = prob.subOf
      ? `<span class="subm">↳</span>${prob.subOf} <span class="dim">· ${prob.ko}</span>`
      : `${prob.ko} <span class="dim">· ${prob.en}</span>`;
    el.engine.innerHTML = `<span class="e-dot" style="--c:${eng.c1}"></span>${eng.name} <span class="dim">· agent-${pad(randInt(1, 12))}</span>`;
    log('sched', `${proj.id} · step ${pad(i + 1)}/${pad(proj.n)} → ${eng.name} · ${prob.subOf || prob.ko}`);

    el.problem.className = 'problem' + (prob.cls ? ' ' + prob.cls : '');
    await decodeFit(el.problem, prob.expr, { duration: 760 });
    if (prob.feed) await playFeed(prob.feed, eng, proj);
    const total = prob.steps.length + 3;
    // Client work takes far longer than a market check: about 4x per stage.
    const workMs = (prob.viz ? rand(68000, 92000) : rand(37000, 59000)) * (JOBS[proj.tpl].self ? 1 : 4);
    if (prob.viz) prob.viz.ms = workMs * 0.69;
    const workStart = performance.now();
    const plot = startTrace(prob);
    if (plot) plot(0);
    let vizP = null;
    for (let s = 0; s < prob.steps.length; s++) {
      if (prob.viz && !vizP && s === (prob.vizAt ?? 1)) vizP = startViz(prob.viz);
      await addStep(prob.steps[s], s + 1);
      if (Math.random() < 0.3) log(eng.id, `tokens in ${fmt(randInt(400, 3200))} · out ${fmt(randInt(120, 1400))} · ${randInt(180, 900)}ms`);
      const end = workStart + workMs * (s + 1) / prob.steps.length;
      while (performance.now() < end) {
        const progress = (performance.now() - workStart) / workMs;
        if (plot) plot(progress);
        showProgress(progress * (total - 2) / total);
        graph.step(i, progress);
        await sleep(180);
      }
    }
    if (plot) plot(1);
    if (prob.viz && !vizP) vizP = startViz(prob.viz);
    if (vizP) await vizP;
    if (prob.cand) await candidatePhase(prob, rand(1300, 2300));
    graph.step(i, 1);
    showProgress((total - 2) / total);
    await showAnswer(prob);
    log(prob.cat === 'crypto' ? 'crypto' : prob.cat === 'agent' ? 'agent' : 'verify', `step ${pad(i + 1)} · ${prob.key} = ${trunc(prob.answerText, 26)} · ${prob.kind === 'oddeven' ? (prob.skip ? '베팅 보류' : '예측 저장') : 'verified'}`, 'ok');
    if (prob.post) await playFeed(prob.post, eng, proj);
    await sleep(250);
    const res = await sealPhase(proj, i, prob);
    showProgress(1);
    hashes.push(res.hash);
    paintRoot();
    log('mine', `proof #${pad(i + 1)} sealed · nonce 0x${hex8(res.nonce)} · ${fmt(res.attempts)} H · ${Math.round(res.ms)}ms`);
    taskTiming = false;

    graph.finish(i, { key: prob.key, hash: res.hash, cat: prob.cat });
    if (prob.ticket) {
      const r = Sports.book(S.sports, proj.id, i, prob.ticket, Date.now());
      if (!r) throw new Error('교차 배당 검증 실패');
      el.settle.innerHTML = '<span class="lbl">OPEN</span><span></span>';
      el.settle.lastElementChild.textContent = `${ledgerTime(r.end)} 종료 예정 · 경기 후 정산`;
      log('market', `${r.project} · ${prob.note} 체결 · ${ledgerTime(r.end)} 종료 예정`, 'ok');
      paintSports();
    }
    if (prob.kind === 'oddeven') {
      el.settle.innerHTML = '<span class="lbl">POWERBALL</span><span class="sd"></span>';
      $('.sd', el.settle).textContent = prob.skip ? `베팅 보류 · ${prob.skip}` : prob.answer + ' · 상단 파워볼에서 확인';
      if (prob.skip) log('market', `${proj.id} · 파워볼 홀짝 보류 · ${prob.skip}`, 'warn');
    }
    if (prob.rev > 0) {
      graph.payout(i);
      const lbl = { milestone: 'MILESTONE', upsell: 'UPSELL' }[prob.src] || 'SETTLE';
      el.settle.innerHTML = `<span class="lbl">${lbl}</span><span class="sv">+${M(prob.rev)}</span><span class="sd">${SRC[prob.src].ko} · ${prob.note} → treasury</span>`;
      log('rev', `${SRC[prob.src].ko} · ${prob.note} · +${M(prob.rev)}`, 'gold');
      settle(prob.rev, prob.src, prob.note, $('.sv', el.settle));
    } else if (prob.rev < 0) {
      el.settle.innerHTML = `<span class="lbl loss">LOSS</span><span class="sv neg">−${M(-prob.rev)}</span><span class="sd">${SRC[prob.src].ko} · ${prob.note} · 한도 내 손실</span>`;
      log('rev', `${SRC[prob.src].ko} · ${prob.note} · −${M(-prob.rev)} · 한도 내`, 'warn');
      debit(-prob.rev, prob.src, prob.note);
    }

    proj.done = i + 1;
    proj.rev += prob.rev || 0;
    S.tasksDone++;
    consume(currentEngine || eng.id);
    taskEma = taskEma * 0.75 + (performance.now() - t0 + 1400) * 0.25;
    updateActive();
    renderUsage();
    renderStats();
    save();
    await sleep(rand(1600, 2300));
  }

  async function introProject(proj) {
    currentEngine = null;
    renderUsage();
    await clearSolver();
    const T = JOBS[proj.tpl];
    el.taskIdx.textContent = proj.id;
    setCat({ ko: T.self ? '자체 운용' : proj.cc, c: CAT[proj.cat].c });
    el.taskType.innerHTML = `프로젝트 시작 <span class="dim">· ${T.self ? 'self-run' : 'client job'}</span>`;
    el.engine.innerHTML = `<span class="dim">orchestrator</span>`;
    el.timer.textContent = '';
    el.problem.className = 'problem title';
    await decodeFit(el.problem, proj.name, { duration: 700 });
    const r = running();
    const spawn = `에이전트 스폰 · ${(r.length ? r : [apiEngine]).map((e) => `${e.name} ×${randInt(3, 7)}`).join(' · ')}`;
    const lines = T.self ? [
      `자체 운용 · ${proj.ko}`,
      `운용 자금 ${M(proj.x.bank, 2)} · 손실 한도 2% · 레버리지 없음`,
      spawn,
      `네트워크 시드 · hub ${proj.id} · 목표 노드 ${fmt(graph.size())}`,
    ] : [
      `고객 ${proj.client} · ${proj.cc} ${proj.city} · ${T.board}`,
      `“${proj.ko}” → ${proj.n}단계`,
      `계약 ${M(proj.est, 2)} · 예상 비용 ${M(clientCosts(proj).reduce((a, c) => a + c[1], 0), 2)} · 납품 후 잔금 정산`,
      spawn,
      `작업 공간 /jobs/${proj.id.toLowerCase()} · 네트워크 시드 ${fmt(graph.size())} 노드`,
    ];
    graph.setCat(proj.cat);
    for (let i = 0; i < lines.length; i++) {
      await addStep(lines[i], i + 1);
      showProgress((i + 1) / lines.length, '시작');
      graph.step(0, ((i + 1) / lines.length) * 0.4);
      await sleep(rand(260, 480));
    }
    log('sched', `${proj.id} 시작 · ${proj.name} · ${proj.client} · ${proj.n}단계`);
    await sleep(600);
  }

  function showSummary(proj, root, dur, bonus) {
    const T = JOBS[proj.tpl], nx = Qp[0], tot = proj.rev + bonus + (T.self ? 0 : proj.est * 0.1);
    const review = T.self
      ? `${sportsSummary(proj)} · ${pbSummary(proj)}`
      : `“${pick(T.thanks)[0]}” <span class="dim">— ${proj.client} ★ 5.0</span>`;
    el.summary.innerHTML = `
      <div class="sum-in">
        <svg class="check" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27 l7 7 l15 -16"/></svg>
        <div class="sum-id mono">${proj.id} · ${T.self ? 'SELF-RUN CLOSED' : 'DELIVERED'}</div>
        <div class="sum-name">${proj.name}</div>
        <div class="sum-ko">${proj.ko}</div>
        <div class="sum-grid">
          <div><span>단계</span><b class="mono">${proj.n} / ${proj.n}</b></div>
          <div><span>소요 시간</span><b class="mono">${fmtDur(dur)}</b></div>
          <div><span>네트워크</span><b class="mono">${fmt(graph.size())} nodes</b></div>
          <div class="g"><span>${T.self ? '실현 손익' : '순수익 · 비용 차감'}</span><b class="mono sum-rev">${tot >= 0 ? '+' : '−'}${M(Math.abs(tot))}</b></div>
        </div>
        <div class="sum-rv">${review}</div>
        ${nx ? `<div class="sum-next">다음 → 일감 탐색 · 대기 ${Qp.length}건</div>` : ''}
      </div>`;
    el.main.classList.add('hide');
    el.summary.classList.add('show');
  }
  function hideSummary() {
    el.summary.classList.remove('show');
    el.main.classList.remove('hide');
  }

  async function completeProject(proj) {
    currentEngine = null;
    renderUsage();
    const T = JOBS[proj.tpl];
    const root = merkle(hashes.length ? hashes : ['0']), dur = Date.now() - proj.start;
    const bonus = T.self ? 0 : +(proj.est * rand(0.03, 0.1)).toFixed(2);
    log('done', `${proj.id} 완료 · ${proj.n}/${proj.n} · merkle ${root.slice(0, 16)}… · ${fmtDur(dur)}`, 'ok');
    proj.closed = true;
    S.projectsDone++;
    renderStats();
    showProgress(1, '완료');
    save();
    markActiveComplete();
    el.taskIdx.textContent = proj.id;
    setCat(null);
    el.taskType.innerHTML = `프로젝트 완료 <span class="dim">· network sealed</span>`;
    el.engine.innerHTML = '';
    el.timer.textContent = '';
    showSummary(proj, root, dur, bonus);
    if (bonus > 0) {
      setTimeout(() => {
        log('rev', `${proj.client} 팁 · +${M(bonus)} · ★ 5.0 리뷰`, 'gold');
        settle(bonus, 'tip', `${proj.id} · ${proj.client} ★5.0`, $('.sum-rev', el.summary));
      }, 1300);
    }
    await graph.seal(proj, root, dur, proj.rev + bonus);
    await sleep(400);
    hideSummary();
    await sleep(350);
  }

  /* ---------- sourcing: the scout looks for the next job ---------- */
  const SCOUT = { ko: '탐색', c: '#f0abfc' };
  function gigCard(board, cc, title, budget, fit) {
    return feedRow('fd-card', `<span class="mk">${board}</span><span class="cc mono">${cc}</span><span class="ti">${title}</span><span class="bd mono">${M(budget, 2)}</span><span class="fit mono">적합 ${fit}%</span><span class="vd eval">검토</span>`);
  }
  function setVerdict(card, ok) {
    card.classList.add(ok ? 'yes' : 'no');
    const v = $('.vd', card);
    v.className = 'vd ' + (ok ? 'yes' : 'no');
    v.textContent = ok ? '지원 ✓' : 'PASS';
  }
  async function sourceProject() {
    const eng = pickEngine();
    currentEngine = eng.id;
    renderUsage();
    await clearSolver();
    el.taskIdx.textContent = 'SOURCING';
    setCat(SCOUT);
    el.taskType.innerHTML = `다음 일감 탐색 <span class="dim">· scout agent</span>`;
    el.engine.innerHTML = `<span class="e-dot" style="--c:${eng.c1}"></span>${eng.name} <span class="dim">· scout</span>`;
    taskStart = performance.now(); taskTiming = true;

    const self = !wantClient(), tpl = self ? 'treasury' : pickTpl(), T = JOBS[tpl];
    const boards = self ? ['스포츠 배당', '거래소 호가', '선물·상품 괴리'] : shuffle(BOARDS.slice()).slice(0, 3);
    if (!self && !boards.includes(T.board)) boards[randInt(0, 2)] = T.board;
    // A fitting client job turns up only after a long search through many requests.
    const seen = randInt(380, 1400), kept = randInt(2, 5), rejects = shuffle(GIGS_NO.slice()).slice(0, randInt(5, 7));
    const units = 5 + rejects.length;
    let k = 0;
    const bump = () => { k++; const f = Math.min(1, k / units); showProgress(f, '탐색'); graph.progress(f); };
    graph.scan(boards);

    el.problem.className = 'problem title';
    if (self) {
      el.taskType.textContent = '시장 탐색 · 시세 비교';
      await decodeFit(el.problem, '차익 기회 탐색 중', { duration: 600 });
      const clientLine = S.clientDay === dayKey()
        ? '고객 의뢰 · 오늘 1건 수주 완료 · 추가 수주 없음'
        : `고객 의뢰 게시판 · 새 요청 ${randInt(12, 60)}건 검토 · 조건 충족 0건 · 계속 탐색`;
      const reasons = [clientLine, '배당 역수 합 ≥ 1 · 제외', '수수료 차감 후 순차익 ≤ 0 · 제외', '양쪽 잔고와 체결 한도 확인 · 통과'];
      for (const [i, reason] of reasons.entries()) {
        const id = graph.blip();
        await addStep(reason, i + 1);
        await sleep(2100);
        graph.verdict(id, i === reasons.length - 1);
        graph.progress((i + 1) / (reasons.length + 1));
      }
    } else {
      await decodeFit(el.problem, '다음 일감 찾는 중<span class="ell"><i>.</i><i>.</i><i>.</i></span>', { duration: 600 });
      await think(eng, pick(OPENERS));
      bump();
      const hours = Math.max(1, Math.floor(sinceMidnight() / 3600000));
      await addStep(`${boards.join(' · ')} 순회 · 오늘 ${hours}시간 탐색 · 새 요청 ${fmt(seen)}건`, 1);
      graph.requests(seen);
      log('scout', `${boards.join(' · ')} 순회 · 오늘 새 요청 ${fmt(seen)}건`);
      await sleep(rand(4000, 6000));
      await addStep(`필터 · 예산 · 마감 ≥ 6h · 고객 평점 ≥ 4.5 · 순수익 ≥ ₩${NF.format(CLIENT_MIN_NET_KRW)} → ${kept}건`, 2);
      bump();
      await sleep(rand(3000, 5000));
      for (const [title, why] of rejects) {
        const bi = graph.blip();
        const card = gigCard(pick(BOARDS), 'KR', title, rand(2, 30) * krwUnits(CLIENT_KRW_PER_POINT), randInt(9, 46));
        await sleep(rand(6000, 10000));
        setVerdict(card, false);
        graph.verdict(bi, false);
        await think(eng, why);
        log('scout', `pass · ${trunc(title, 20)} · ${why}`, 'dim');
        bump();
        await sleep(rand(3000, 5000));
      }
    }
    const proj = newProject(tpl);
    if (self) {
      await addStep(`자체 운용 등록 · ${proj.name} · 자금 ${M(proj.x.bank, 2)}`, 4);
      el.seal.innerHTML = `<span class="lbl">SELF-RUN</span><span class="nn">${proj.id}</span><span class="hh">스포츠 양방 · 코인 차익 · 현물·선물 · 상품 괴리 · ${proj.n}단계</span>`;
      el.seal.classList.add('found');
      log('scout', `시장 탐색 완료 · ${proj.id} · ${proj.name}`, 'ok');
      k = units - 1;
    } else {
      const bi = graph.blip();
      const card = gigCard(T.board, T.cc, T.orig(proj), proj.est, randInt(88, 97));
      await sleep(rand(800, 1200));
      setVerdict(card, true);
      graph.verdict(bi, true);
      bump();
      await think(eng, `${T.city} 고객이에요. ‘${proj.ko}’ — ${pick(ACCEPTS)}`);
      await meSay(eng, pick(PITCH(proj)));
      const [o, tr] = pick(HELLO[T.lang]);
      await themSay(proj.client, o, tr);
      if (Math.random() < 0.3) {
        const [no, ntr] = pick(NEGO[T.lang]);
        await themSay(proj.client, no, ntr);
        await think(eng, '음… 재의뢰할 것 같은 고객이니까 이번엔 맞춰 드릴게요.');
        proj.est = Math.max(+(proj.est * 0.95).toFixed(2), clientFloor(proj));
        await meSay(eng, `좋아요, 5% 조정해서 ${M(proj.est, 2)}에 할게요. 대신 리뷰 부탁드려요 🙂`);
        const [d, dtr] = pick(DEAL[T.lang]);
        await themSay(proj.client, d, dtr);
      }
      bump();
      el.seal.innerHTML = `<span class="lbl">CONTRACT</span><span class="nn">${proj.id}</span><span class="hh">${proj.client} · ${T.cc} · ${proj.n}단계 · ${M(proj.est, 2)}</span><span class="rr dim">escrow ✓</span>`;
      el.seal.classList.add('found');
      log('scout', `계약 체결 · ${proj.id} · ${proj.name} · ${proj.client} (${T.cc}) · ${M(proj.est, 2)}`, 'ok');
    }
    await decodeFit(el.problem, self ? '자체 운용으로 전환' : '새 일감 확보', { duration: 500 });
    await showAnswer({ answer: proj.name, ansCls: 'title', chip: self ? '✓ 운용 등록' : '✓ 계약 완료' });
    Qp.push(proj);
    renderQueue(true);
    if (!self) {
      const dep = +(proj.est * 0.1).toFixed(2);
      el.settle.innerHTML = `<span class="lbl">ESCROW</span><span class="sv">+${M(dep, 2)}</span><span class="sd">선금 10% · ${proj.client} → treasury</span>`;
      log('rev', `선금 입금 · ${proj.id} · +${M(dep, 2)}`, 'gold');
      settle(dep, 'deposit', `${proj.id} 선금 · ${proj.client}`, $('.sv', el.settle));
    }
    bump();
    taskTiming = false;
    save();
    await sleep(2000);
  }

  function startNext() {
    const proj = Qp.shift();
    while (Qp.length < 6) Qp.push(newProject());
    proj.start = Date.now();
    proj.done = 0;
    proj.rev = 0;
    active = S.active = proj;
    hashes = [];
    renderQueue(true);
    buildActive(true);
    graph.start(proj, 0);
    paintRoot();
    save();
    return proj;
  }

  async function runProject(proj, from = 0) {
    for (let i = from; i < proj.n; i++) await runTask(proj, i);
    if (!proj.closed) await completeProject(proj);
  }

  async function boot() {
    // resume the saved queue, or open on a job that is already in flight
    const okProj = (p) => p && typeof p.id === 'string' && JOBS[p.tpl] && Array.isArray(p.plan) && p.plan.length === p.n && p.n > 0
      && p.done >= 0 && p.done <= p.n && p.ko && p.x && typeof p.rev === 'number' && typeof p.est === 'number';
    let proj, fresh = false;
    if (Array.isArray(S.queue) && S.queue.length >= 5 && S.queue.length <= 8 && S.queue.every(okProj) && okProj(S.active)) {
      // Saves from before the $5,000 reserves carry small funds and estimates.
      for (const p of [S.active, ...S.queue].filter(p => JOBS[p.tpl].self)) {
        if (!(p.x.bank >= usdUnits(RESERVE_USD))) p.x.bank = usdUnits(RESERVE_USD * 2);
        if (!p.done) p.est = simulationDay() * AVG_PROJECT_MS / 86400000;
      }
      // Old client prices used 7 units per budget point and had no costs. Their
      // deposits were paid at the old price, so only 90% less 12% fees remains.
      for (const p of [S.active, ...S.queue].filter(p => !JOBS[p.tpl].self)) {
        p.cost ||= clientCost(p);
        if (p.est < krwUnits(CLIENT_MIN_NET_KRW)) {
          const k = krwUnits(CLIENT_KRW_PER_POINT) / 7;
          p.est = +Math.max(p.est * k, clientFloor(p, 0.9 - CLIENT_FEE)).toFixed(2);
          p.upsell = +(p.upsell * k).toFixed(2);
        }
      }
      for (const p of S.queue) {
        const current = p.plan.includes('scope') || p.plan.includes('spread');
        Qp.push(current ? p : newProject('treasury'));
      }
      proj = S.active;
    } else {
      fresh = true;
      for (let i = 0; i < 6; i++) Qp.push(newProject());
      proj = newProject('treasury');
      proj.done = randInt(Math.floor(proj.n * 0.25), Math.floor(proj.n * 0.6));
      proj.start = Date.now() - proj.done * taskEma - randInt(5, 40) * 1000;
      // The initial and offline balances already cover stages before this one.
    }
    S.queue = Qp;
    active = S.active = proj;
    hashes = Array.from({ length: proj.done }, () => '0000' + randHex(60));
    save();
    renderQueue(false);
    renderStats();
    buildActive(false);
    graph.start(proj, proj.done);
    paintRoot();
    paintSports();
    await sleep(500);
    if (fresh && S.sports.pending[0]?.end <= Date.now()) await settleSports();
    for (;;) {
      try {
        await runProject(active, active.done);
        await settleSports();
        await sourceProject();
        await introProject(startNext());
      } catch (err) {
        console.error(err);
        await sleep(1500);
        try { await introProject(startNext()); } catch (e) { console.error(e); }
      }
    }
  }

  /* =====================================================================
   * clocks, ambient activity, sparkline
   * ===================================================================== */
  const DATE_FMT = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
  let lastSave = Date.now();
  function tick() {
    const now = new Date(), t = now.getTime();
    if (S.rev.min !== Math.floor(t / 60000) || S.rev.day !== dayKey(t)) {
      rollRev();
      paintRev();
      paintSports();
    }
    el.clock.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    el.date.textContent = DATE_FMT.format(now);
    const up = t - S.firstRun;
    el.uptime.textContent = `${Math.floor(up / 86400000)}일 ${fmtClock(up % 86400000)}`;
    evolveEngines(t, engineEvent);
    updateApi(t);
    for (const e of ENG) {
      const st = S.engines[e.id];
      if (Math.random() < 0.06) st.queue = clamp(st.queue + (isWaiting(e.id) ? pick([0, 1]) : pick([-1, 1])), 1, 14);
    }
    if (Math.random() < 0.3) { const l = $('#uLat'); if (l) l.textContent = randInt(31, 58) + 'ms'; }
    renderUsage();
    updateActive();
    bars.draw();
    if (t - lastSave > 15000) { lastSave = t; save(); }
  }

  setInterval(() => {
    if (taskTiming) el.timer.textContent = ((performance.now() - taskStart) / 1000).toFixed(1) + 's';
  }, 100);

  const waitLogAt = {};
  async function ambient() {
    for (;;) {
      await sleep(rand(450, 1400));
      if (document.hidden) continue;
      const r = Math.random();
      if (r < 0.14) log('sched', `heartbeat · agent-${pad(randInt(1, 12))} ok · load ${rand(0.61, 0.97).toFixed(2)}`);
      else if (r < 0.28) { const e = pickEngine(); log(e.id, `stream ${randInt(160, 960)} tok · ${randInt(220, 980)}ms · ctx ${randInt(38, 91)}%`); }
      else if (r < 0.4) log('agent', pick([
        `planner → ${randInt(2, 5)} sub-agents spawned · depth ${randInt(1, 3)}`,
        `tool call web.search · ${randInt(6, 30)} results · ${randInt(180, 700)}ms`,
        `memory compaction · ${randInt(8, 40)}K → ${randInt(2, 7)}K tok`,
        `self-review pass · ${randInt(2, 9)} fixes applied`,
        `tool call sandbox.exec · exit 0 · ${randInt(40, 900)}ms`,
      ]));
      else if (r < 0.5) log('crypto', pick([
        `mempool +${randInt(40, 260)} tx · fee p50 ${randInt(3, 40)} sat/vB`,
        `share accepted · diff 2^${randInt(16, 22)}`,
        `new block template · ${fmt(randInt(1800, 4200))} tx`,
        `key audit · ${randInt(20, 90)} keys rotated · 0 weak`,
      ]));
      else if (r < 0.58) log('rev', pick([
        `payout queue · ${randInt(2, 9)} settlements pending`,
        `treasury rebalance · drift ${rand(0.1, 1.4).toFixed(2)}% → 0.00%`,
        `invoice batch · ${randInt(4, 40)} clients · auto-paid`,
      ]), 'gold');
      else if (r < 0.68) log('io', `checkpoint flush · ${rand(8, 96).toFixed(1)} MB · ${randInt(3, 41)}ms`);
      else if (r < 0.76) log('cache', `hit ratio ${rand(0.86, 0.99).toFixed(3)} · ${fmt(randInt(1200, 98000))} keys`);
      else if (r < 0.84) log('net', `rpc ok · p50 ${randInt(30, 90)}ms · p95 ${randInt(110, 290)}ms`);
      else if (r < 0.91) { const q = pick(Qp); if (q) log('queue', `${q.id} 대기 · ${q.cc} · ${trunc(q.name, 24)} · 예상 ${M(q.est, 2)}`); }
      else if (r < 0.96) {
        const w = ENG.filter((e) => isWaiting(e.id) && Date.now() - (waitLogAt[e.id] || 0) > 25000);
        if (w.length) { const e = pick(w), st = S.engines[e.id]; waitLogAt[e.id] = Date.now(); log(e.id, `5시간 한도 대기 · ${hm(st.waitUntil)} 해제 · ${fmtClock(st.waitUntil - Date.now())} 남음 · 대기열 ${st.queue}건`, 'warn'); }
      } else if (r < 0.98) log('scout', pick([
        `단골 ${pick(JOBS.pdf.clients)} 재의뢰 문의 · 다음 달 일정 조율`,
        `입찰 ${randInt(2, 6)}건 진행 중 · 답장 대기`,
        `리뷰 ★5.0 · “${pick(JOBS.pdf.thanks)[0]}” — ${pick(JOBS.pdf.clients)}`,
        `PPT 요청 ${randInt(2, 9)}건 정중히 거절 · 대기열 우선`,
        `게시판 알림 · 키워드 “PDF to Excel” 새 요청 ${randInt(1, 6)}건`,
      ]));
      else log('gc', `heap ${rand(38, 92).toFixed(1)} MB · pause ${rand(0.4, 3.2).toFixed(1)}ms`);
    }
  }

  const spark = {
    data: new Array(90).fill(0),
    ctx: el.spark.getContext('2d'),
    push(v) { this.data.push(v); this.data.shift(); this.draw(); },
    draw() {
      const c = el.spark, dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = this.ctx;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const max = Math.max(10, ...this.data) * 1.15, n = this.data.length;
      const PX = (i) => (i / (n - 1)) * w, PY = (v) => h - 1.5 - (v / max) * (h - 3);
      g.beginPath();
      this.data.forEach((v, i) => (i ? g.lineTo(PX(i), PY(v)) : g.moveTo(PX(i), PY(v))));
      const stroke = g.createLinearGradient(0, 0, w, 0);
      stroke.addColorStop(0, 'rgba(94,234,212,.35)');
      stroke.addColorStop(1, 'rgba(129,140,248,1)');
      g.strokeStyle = stroke;
      g.lineWidth = 1.4;
      g.lineJoin = 'round';
      g.stroke();
      g.lineTo(w, h); g.lineTo(0, h); g.closePath();
      const fill = g.createLinearGradient(0, 0, 0, h);
      fill.addColorStop(0, 'rgba(129,140,248,.28)');
      fill.addColorStop(1, 'rgba(129,140,248,0)');
      g.fillStyle = fill;
      g.fill();
    },
  };
  let sparkEma = 0;
  setInterval(() => {
    if (document.hidden) return;
    // between seals the node keeps verifying, so idle sits at a fraction of the mining rate
    const v = mining ? rateNow / 1000 : ((rateEst || 200000) * rand(0.1, 0.2)) / 1000;
    sparkEma = sparkEma * 0.55 + v * 0.45;
    spark.push(sparkEma);
    el.sparkVal.textContent = `${sparkEma.toFixed(1)} kH/s`;
  }, 250);

  /* =====================================================================
   * controls: wake lock, fullscreen, install, idle cursor
   * ===================================================================== */
  const btnWake = $('#btnWake'), btnFull = $('#btnFull'), btnInstall = $('#btnInstall');
  let wakeLock = null, wantWake = true;
  const syncWake = () => { btnWake.classList.toggle('on', !!wakeLock); btnWake.title = wakeLock ? '화면 꺼짐 방지: 켜짐' : '화면 꺼짐 방지: 꺼짐'; };
  async function requestWake() {
    if (!wantWake || wakeLock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return syncWake();
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; syncWake(); });
    } catch { wakeLock = null; }
    syncWake();
  }
  btnWake.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (wakeLock) { wantWake = false; try { await wakeLock.release(); } catch { /* ignore */ } wakeLock = null; syncWake(); }
    else { wantWake = true; requestWake(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') requestWake(); });
  document.addEventListener('pointerdown', () => requestWake(), { passive: true });
  requestWake();

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  btnFull.addEventListener('click', toggleFull);
  const MONEY_SEL = '.rev, .s-total, .m, .lg-v, .qi-est, .ac-rev, #revHour';
  document.addEventListener('click', (e) => { if (e.target.closest(MONEY_SEL)) toggleCur(); });
  el.revBox.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCur(); } });
  document.addEventListener('dblclick', (e) => { if (!$('dialog[open]') && !e.target.closest(MONEY_SEL)) toggleFull(); });
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]')) return;
    if (e.key.toLowerCase() === 's') openSports();
    else if (e.key.toLowerCase() === "p") openPB();
    else if (e.key === 'f' || e.key === 'F') toggleFull();
    else if (e.key === 'c' || e.key === 'C') toggleCur();
  });
  if (!document.documentElement.requestFullscreen) btnFull.hidden = true;

  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; btnInstall.hidden = false; });
  btnInstall.addEventListener('click', async () => {
    if (!installEvt) return;
    installEvt.prompt();
    try { await installEvt.userChoice; } catch { /* ignore */ }
    installEvt = null;
    btnInstall.hidden = true;
  });
  window.addEventListener('appinstalled', () => { btnInstall.hidden = true; });

  let idleT;
  const wake = () => {
    document.body.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add('idle'), 3000);
  };
  ['mousemove', 'pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, wake, { passive: true }));
  wake();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }

  /* =====================================================================
   * go
   * ===================================================================== */
  {
    // quick benchmark so the throughput figure is real from the first second
    const t0 = performance.now();
    let n = 0;
    while (performance.now() - t0 < 25) for (let k = 0; k < 64; k++, n++) SHA.hash('bench:' + n.toString(16));
    const raw = n / ((performance.now() - t0) / 1000);
    rateEst = Math.min(raw * (3.2 / 16.7), 6000 * 60);
    el.sRate.textContent = `${(rateEst / 1000).toFixed(1)} kH/s`;
  }
  rollRev();
  paintRev();
  paintFx();
  renderLedger(false);
  refreshFx();
  setInterval(() => { if (!document.hidden) refreshFx(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.fx && Date.now() - S.fx.at > 60000) refreshFx(); });
  tick();
  setInterval(tick, 1000);
  for (let i = 0; i < 8; i++) log(pick(['sched', 'io', 'cache', 'net', 'agent']), pick([
    'agent pool online · 12/12',
    `checkpoint restore · ${rand(80, 400).toFixed(1)} MB`,
    `warm cache · ${fmt(randInt(20000, 90000))} keys`,
    'rpc mesh healthy · 3 regions',
    'orchestrator resumed · queue depth 6',
    'treasury wallet synced · 0 pending',
  ]));
  ambient();
  boot();
  syncPB();
  setInterval(() => {
    if (pbDialog.open && !document.hidden) paintPB();
    syncPB();
  }, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncPB(); });
})();
