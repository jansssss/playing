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
    arb() {
      const B = rand(88000, 116000), E = B * rand(0.029, 0.041);
      const eps = rand(0.0026, 0.0041) * (Math.random() < 0.5 ? 1 : -1);
      const eb = (E / B) * (1 + eps);
      const fwd = E / (B * eb), bwd = (B * eb) / E, best = Math.max(fwd, bwd);
      const path = best === fwd ? ['USDT', 'BTC', 'ETH', 'USDT'] : ['USDT', 'ETH', 'BTC', 'USDT'];
      const fee = 0.00075, slip = rand(0.00002, 0.00018);
      const net = best * Math.pow(1 - fee, 3) - 1 - slip;
      const size = rand(30, 110), profit = size * net;
      return {
        key: 'ARB', ko: '삼각 차익거래', en: 'cycle detection · 3 legs',
        cls: 'code', ansCls: 'money',
        expr: `${path.join('<span class="arr">→</span>')}<span class="op">·</span>∏<i>r</i> &gt; 1`,
        steps: [
          `order books · ${randInt(3, 5)} venues · depth 20 · ${randInt(18, 64)}ms`,
          `BTC/USDT ${NF1.format(B)} · ETH/USDT ${NF2.format(E)} · ETH/BTC ${eb.toFixed(6)}`,
          `cycle ${path.join(' → ')} · ∏r = ${best.toFixed(6)}`,
          `fees 3 × 0.075% · slippage ${(slip * 100).toFixed(3)}%`,
          `net edge ${(net * 100).toFixed(3)}% · size $${size.toFixed(2)}`,
          `3 legs filled · ${randInt(40, 160)}ms · position flat ✓`,
        ],
        answer: `+$${profit.toFixed(4)} <span class="approx">${(net * 100).toFixed(3)}%</span>`, answerText: profit.toFixed(4),
        cand: () => `${pick(['BTC→ETH', 'ETH→BTC', 'SOL→USDT', 'ETH→SOL'])} ∏ ${rand(0.997, 1.004).toFixed(5)}`, candLabel: '경로 탐색',
        src: 'arb', rev: profit,
        note: `${path.slice(0, 3).join('→')} · ${(net * 100).toFixed(3)}%`,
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
          `${fills} fills · ${(fills * size).toFixed(4)} ETH · maker rebate $${rebate.toFixed(4)}`,
        ],
        answer: `+$${pnl.toFixed(4)} <span class="approx">δ* ${delta.toFixed(3)}</span>`, answerText: pnl.toFixed(4),
        cand: () => `bid ${NF2.format(r - rand(0.3, 1.4))} / ask ${NF2.format(r + rand(0.3, 1.4))}`, candLabel: '호가 탐색',
        src: 'mm', rev: pnl,
        note: `ETH δ* ${delta.toFixed(3)} · ${fills} fills`,
      };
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
          `billed $${billed.toFixed(4)} · cost $${cost.toFixed(4)}`,
          `margin ${((profit / billed) * 100).toFixed(1)}%`,
        ],
        answer: `+$${profit.toFixed(4)} <span class="approx">${fmtTok(tok)} tok</span>`, answerText: profit.toFixed(4),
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
  function makeKind(kind) {
    const { cat, make } = KINDS[kind];
    const t = make();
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
  const PCAT = {
    market: { ko: '시장', c: '#f5c86a', mix: { market: 4, crypto: 2.5, agent: 2, math: 1.5 }, est: 0.06 },
    crypto: { ko: '암호', c: '#a78bfa', mix: { crypto: 5, math: 2, market: 1.5, agent: 1.5 }, est: 0.018 },
    agent: { ko: '에이전트', c: '#5eead4', mix: { agent: 5, crypto: 1.5, math: 1.5, market: 1.5 }, est: 0.045 },
    compute: { ko: '연산', c: '#7dd3fc', mix: { math: 4, crypto: 2.5, agent: 2, market: 1 }, est: 0.02 },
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
  };
  const PROJECTS = [
    ['Agentic Arbitrage Mesh', '거래소 간 가격 차익 자율 탐지', 'market'],
    ['Autonomous Yield Router', '유동성 수익률 자동 재배치', 'market'],
    ['Order Book Microstructure', '호가창 미시구조 학습·호가 제시', 'market'],
    ['Latent Alpha Discovery', '잠재 알파 팩터 탐색', 'market'],
    ['GPU Spot Market Arbiter', 'GPU 스팟 자원 재판매', 'market'],
    ['Sovereign Agent Treasury', '에이전트 자금 리밸런싱', 'market'],
    ['Mempool Signal Harvester', '멤풀 트랜잭션 신호 수집', 'crypto'],
    ['Hash Frontier Expansion', '해시 탐색 영역 확장', 'crypto'],
    ['Elliptic Key Survey', '타원곡선 키 공간 탐색', 'crypto'],
    ['Cipher Lattice Audit', '레거시 암호 체계 감사', 'crypto'],
    ['Zero-Knowledge Settlement', '영지식 증명 정산 배치', 'crypto'],
    ['Quantum-Safe Key Rotation', '양자내성 키 교체 검증', 'crypto'],
    ['Cross-Chain Bridge Watcher', '크로스체인 브리지 감시', 'crypto'],
    ['Multi-Agent Research Swarm', '멀티에이전트 시장 리서치', 'agent'],
    ['Self-Healing Inference Grid', '추론 클러스터 무인 운영', 'agent'],
    ['Autonomous Data Brokerage', '데이터셋 가공·납품 자동화', 'agent'],
    ['Agentic Code Foundry', '코드 에이전트 버그 바운티', 'agent'],
    ['Recursive Self-Improvement Loop', '프롬프트 자기개선 루프', 'agent'],
    ['Knowledge Graph Weaver', '지식 그래프 자율 구축', 'agent'],
    ['Autonomous SaaS Operator', '구독 서비스 무인 운영', 'agent'],
    ['Synthetic Persona Lab', '합성 페르소나 시뮬레이션', 'agent'],
    ['Proof-of-Inference Ledger', '추론 증명 원장 기록', 'compute'],
    ['Stochastic Risk Engine', '몬테카를로 리스크 시뮬레이션', 'compute'],
    ['Symbolic Reasoning Forge', '기호 추론 문제 대량 풀이', 'compute'],
    ['Prime Sieve Cluster', '대규모 소수 판정 배치', 'compute'],
  ];
  const ENG = [
    { id: 'gpt', name: 'ChatGPT', short: 'GPT', c1: '#19c37d' },
    { id: 'claude', name: 'Claude', short: 'Claude', c1: '#e0805e' },
    { id: 'gemini', name: 'Gemini', short: 'Gemini', c1: '#6f9bff' },
  ];
  const GLYPH = {
    gpt: '<svg viewBox="0 0 24 24"><path d="M12 3.2l7.6 4.4v8.8L12 20.8l-7.6-4.4V7.6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.7" fill="currentColor"/></svg>',
    claude: '<svg viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18"/></g></svg>',
    gemini: '<svg viewBox="0 0 24 24"><path d="M12 2.5c.7 5 3.8 8.4 9.5 9.5-5.7 1.1-8.8 4.5-9.5 9.5-.7-5-3.8-8.4-9.5-9.5 5.7-1.1 8.8-4.5 9.5-9.5z" fill="currentColor"/></svg>',
  };

  /* =====================================================================
   * persistent state
   * ===================================================================== */
  const LS_KEY = 'awm.state.v2', LS_OLD = 'awm.state.v1';
  const AVG_PROJECT_MS = 140000;
  const REV_DAILY = 300;                       // ≈ USD/day — used for catch-up while closed
  const REV_MS = REV_DAILY / 86400000;
  const REV_STREAM = 0.0005;                   // USD/s — background API subscription stream
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const sinceMidnight = (t = Date.now()) => { const d = new Date(t); return t - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const fakeHist = () => Array.from({ length: 60 }, () => (REV_DAILY / 1440) * rand(0.35, 1.5) * (Math.random() < 0.12 ? rand(1.5, 2.6) : 1));
  const rowId = () => 'L' + Date.now().toString(36) + randHex(4);
  function fakeLedger(now) {
    const out = [];
    let t = now - randInt(4, 15) * 1000;
    const keys = Object.keys(KINDS).filter((k) => k !== 'collision');
    for (let i = 0; i < 10; i++) {
      const p = makeKind(pick(keys));
      out.push({ id: rowId() + i, src: p.src, d: p.note, v: p.rev, t });
      t -= randInt(6, 14) * 1000;
    }
    return out;
  }
  // ChatGPT · Gemini waiting on their limits, Claude carrying the load
  function freshEngines(prev) {
    const now = Date.now(), tok = (id, a, b) => (prev && prev[id] ? prev[id].tokens : randInt(a, b));
    return {
      gpt: { usage: 100, waitUntil: now + randInt(14, 42) * 60000, queue: randInt(4, 8), tokens: tok('gpt', 1200000, 4800000) },
      claude: { usage: rand(86, 93), waitUntil: 0, queue: randInt(3, 6), tokens: tok('claude', 2400000, 6200000) },
      gemini: { usage: 100, waitUntil: now + randInt(55, 115) * 60000, queue: randInt(3, 7), tokens: tok('gemini', 900000, 3600000) },
    };
  }
  function freshState(old) {
    const now = Date.now();
    const keep = old && old.firstRun && old.engines && old.projectsDone >= 0;
    const firstRun = keep ? old.firstRun : now - (randInt(19, 47) * 86400000 + randInt(0, 86399999));
    const done = keep ? old.projectsDone : Math.floor(((now - firstRun) / AVG_PROJECT_MS) * rand(0.55, 0.7));
    return {
      v: 2, firstRun, savedAt: keep ? old.savedAt || now : now,
      seq: keep ? old.seq : done + 1, projectsDone: done, tasksDone: keep ? old.tasksDone : done * 13 + randInt(0, 999),
      engines: keep ? old.engines : freshEngines(), queue: null, active: null,
      rev: {
        total: (now - firstRun) * REV_MS * rand(0.8, 0.9),
        today: sinceMidnight(now) * REV_MS * rand(0.92, 1.06),
        day: dayKey(now), hist: fakeHist(), min: Math.floor(now / 60000),
      },
      ledger: fakeLedger(now),
    };
  }
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let S = load(LS_KEY);
  if (!S || S.v !== 2 || !S.engines || !S.rev || !Array.isArray(S.ledger) || !S.firstRun) {
    S = freshState(load(LS_OLD));
    try { localStorage.removeItem(LS_OLD); } catch { /* ignore */ }
  }
  {
    // the work "kept going" while the page was closed
    const now = Date.now(), gap = now - (S.savedAt || now);
    if (gap > 10 * 60000) {
      const k = Math.floor((gap / AVG_PROJECT_MS) * rand(0.85, 1));
      const earned = gap * REV_MS * rand(0.85, 1);
      S.projectsDone += k;
      S.tasksDone += k * 13 + randInt(0, 60);
      S.seq += k;
      S.queue = null;
      S.active = null;
      S.rev.total += earned;
      if (S.rev.day === dayKey(now)) S.rev.today += earned;
      else { S.rev.today = Math.min(earned, sinceMidnight(now) * REV_MS * rand(0.92, 1.05)); S.rev.day = dayKey(now); }
      S.rev.hist = fakeHist();
      S.rev.min = Math.floor(now / 60000);
      S.ledger.unshift({ id: rowId(), src: 'offline', d: `${fmtDur(gap)} · ${fmt(k)} projects`, v: earned, t: now });
      S.ledger = S.ledger.slice(0, 14);
      for (const id in S.engines) S.engines[id].tokens += Math.floor(k * rand(3000, 9000));
      S.engines = freshEngines(S.engines);
    }
  }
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
    log: $('#log'), usage: $('#usage'), spark: $('#spark'), sparkVal: $('#sparkVal'),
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
      // minutes the timers slept through (background tab) still earned
      for (let i = 0; i < k; i++) S.rev.hist.push(i < k - 1 ? (REV_DAILY / 1440) * rand(0.5, 1.3) : 0);
      S.rev.hist = S.rev.hist.slice(-60);
      S.rev.min = m;
    }
    const dk = dayKey();
    if (S.rev.day !== dk) {
      log('rev', `일일 정산 마감 · ${S.rev.day} · ${usd(S.rev.today, 2)}`, 'gold');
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
    el.revToday.textContent = usd(S.rev.today);
    el.revTotal.textContent = usd(S.rev.total, 2);
    el.revHour.textContent = `최근 1시간 +${usd(S.rev.hist.reduce((a, b) => a + b, 0), 2)}`;
  }
  function renderLedger(animate) {
    const build = () => {
      el.ledger.innerHTML = S.ledger.map((r) => {
        const s = SRC[r.src] || SRC.compute;
        return `<li data-key="${r.id}"><i class="lg-dot" style="--c:${s.c}"></i><span class="lg-s">${s.ko}</span><span class="lg-d">${r.d}</span><span class="lg-v mono">+${usd(r.v)}</span></li>`;
      }).join('');
    };
    animate ? flip(el.ledger, build) : build();
  }
  function ledgerAdd(src, d, v) {
    S.ledger.unshift({ id: rowId(), src, d, v, t: Date.now() });
    S.ledger = S.ledger.slice(0, 14);
    renderLedger(true);
  }
  let deltaT;
  function showDelta(v) {
    el.revDelta.textContent = '+' + usd(v);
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
    chip.textContent = '+' + usd(v);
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
    await fly(v, from);
    credit(v);
    ledgerAdd(src, d, v);
    showDelta(v);
    paintRev();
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
  const isWaiting = (id) => S.engines[id].waitUntil > Date.now();
  const running = () => ENG.filter((e) => !isWaiting(e.id));
  const pickEngine = () => { const r = running(); return pick(r.length ? r : ENG); };

  el.usage.innerHTML = ENG.map((e) => `
    <div class="ue" data-id="${e.id}" style="--c1:${e.c1}">
      <div class="ring">
        <svg class="rg" viewBox="0 0 36 36"><circle class="trk" cx="18" cy="18" r="15.9155"/><circle class="arc" cx="18" cy="18" r="15.9155" pathLength="100"/></svg>
        <span class="gl">${GLYPH[e.id]}</span>
      </div>
      <div class="ue-tx">
        <span class="ue-top"><span class="ue-name">${e.name}</span><span class="ue-u">사용량</span><b class="ue-pct mono">0%</b></span>
        <span class="ue-bot"><span class="ue-st"></span><span class="ue-r mono"></span></span>
      </div>
    </div>`).join('') +
    `<div class="usys mono"><span>worker <b id="uWorkers">12/12</b></span><span>p50 <b id="uLat">42ms</b></span><span>regions <b>3</b></span></div>`;
  const narrow = matchMedia('(max-width: 1023px)');
  const ucards = Object.fromEntries(ENG.map((e) => {
    const c = el.usage.querySelector(`[data-id="${e.id}"]`);
    return [e.id, { c, pct: $('.ue-pct', c), arc: $('.arc', c), st: $('.ue-st', c), r: $('.ue-r', c), name: $('.ue-name', c) }];
  }));
  function renderUsage() {
    const now = Date.now(), small = narrow.matches && innerWidth <= 420;
    for (const e of ENG) {
      const st = S.engines[e.id], u = ucards[e.id], wait = st.waitUntil > now;
      u.c.classList.toggle('waiting', wait);
      u.c.classList.toggle('active', currentEngine === e.id && !wait);
      u.name.textContent = small ? e.short : e.name;
      u.pct.textContent = Math.floor(st.usage) + '%';
      u.arc.style.strokeDasharray = wait ? '100 0' : `${st.usage.toFixed(2)} 100`;
      u.st.textContent = wait ? '대기' : currentEngine === e.id ? '연산 중' : '실행 중';
      u.r.textContent = wait
        ? (narrow.matches ? fmtShort(st.waitUntil - now) : `리셋까지 ${fmtClock(st.waitUntil - now)}`)
        : `${fmtTok(st.tokens)} tok`;
    }
  }
  function consume(id) {
    const st = S.engines[id];
    st.tokens += randInt(1800, 9400);
    st.usage += st.usage < 80 ? rand(1.4, 2.4) : rand(0.25, 0.7);
    if (st.usage >= 100) {
      const othersWaiting = ENG.filter((e) => e.id !== id && isWaiting(e.id)).length;
      if (othersWaiting >= 2) st.usage = rand(99.1, 99.8);
      else {
        st.usage = 100;
        st.waitUntil = Date.now() + randInt(28, 96) * 60000;
        st.queue = Math.min(14, st.queue + randInt(1, 3));
        log(id, `rate limit 도달 · 대기열 ${st.queue}건 보류 · reset ${fmtClock(st.waitUntil - Date.now())}`, 'warn');
      }
    }
  }

  /* =====================================================================
   * queue / active project
   * ===================================================================== */
  const Qp = [];
  let active = null;
  let taskEma = 9800;
  let hashes = [];

  let nameBag = [];
  const nextProj = () => {
    if (!nameBag.length) {
      const busy = new Set([...Qp.map((p) => p.name), active && active.name]);
      nameBag = shuffle(PROJECTS.filter((p) => !busy.has(p[0])));
    }
    return nameBag.pop();
  };
  const newProject = () => {
    const [name, ko, cat] = nextProj(), n = randInt(10, 16);
    return { id: `PRJ-${pad(S.seq++, 4)}`, name, ko, cat, n, pri: pick(['P1', 'P2', 'P2', 'P3']), done: 0, start: 0, rev: 0, est: n * PCAT[cat].est * rand(0.8, 1.25) };
  };
  function pickCat(pcat) {
    const mix = (PCAT[pcat] || PCAT.compute).mix;
    let r = Math.random() * Object.values(mix).reduce((a, b) => a + b, 0);
    for (const [c, w] of Object.entries(mix)) { r -= w; if (r <= 0) return c; }
    return 'math';
  }

  function renderQueue(animate) {
    const build = () => {
      el.queue.innerHTML = Qp.map((p, i) => `
        <li data-key="${p.id}">
          <span class="qi-idx mono">${pad(i + 1)}</span>
          <div class="qi-body"><div class="qi-name">${p.name}</div><div class="qi-meta mono"><i class="cdot" style="--c:${PCAT[p.cat].c}"></i>${p.id} · ${p.n} tasks · ${p.pri}</div></div>
          <span class="qi-est mono">≈${usd(p.est, 2)}</span>
        </li>`).join('');
      el.qCount.textContent = `${Qp.length}건`;
    };
    animate ? flip(el.queue, build) : build();
  }
  function buildActive(enter) {
    const p = active;
    el.active.innerHTML = `
      <div class="ac">
        <div class="ac-top"><span class="ac-id mono">${p.id} · ${PCAT[p.cat].ko}</span><span class="chip run ac-chip"><span class="pdot"></span>진행 중</span></div>
        <div class="ac-name">${p.name}</div>
        <div class="ac-ko">${p.ko}</div>
        <div class="ac-bar"><div class="ac-fill"></div></div>
        <div class="ac-meta mono"><span><b class="ac-cnt"></b> tasks</span><span>경과 <b class="ac-el"></b></span><span>ETA <b class="ac-eta"></b></span></div>
        <div class="ac-rev"><span>프로젝트 수익</span><b class="ac-r"></b></div>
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
    $('.ac-eta', ac).textContent = p.done >= p.n ? '—' : fmtMMSS((p.n - p.done) * taskEma);
    $('.ac-r', ac).textContent = '+' + usd(p.rev);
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
    el.sProj.textContent = fmt(S.projectsDone);
    el.sTask.textContent = fmt(S.tasksDone);
  }
  const paintRoot = () => {
    el.netRoot.innerHTML = hashes.length ? `<span class="dim">merkle</span> ${merkle(hashes).slice(0, 22)}…` : `<span class="dim">merkle · 대기 중</span>`;
  };

  /* =====================================================================
   * agent network — nodes link up until the panel is full = project done
   * ===================================================================== */
  const graph = (() => {
    const cv = el.net, g = cv.getContext('2d');
    const M = 16;
    let W = 0, H = 0, dpr = 1;
    let nodes = [], N = 1, shown = 1, target = 1, majors = [], infos = [], links = 0, maxDepth = 1;
    let curCat = 'math', projId = '', lastReveal = 0, mode = 'grow', modeT = 0, hubPulse = -1e9, lastDom = 0;
    const packets = [];
    const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const RGB = { hub: [232, 237, 244], gold: [245, 200, 106] };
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
    const X = (nd) => M + nd.x * (W - 2 * M), Y = (nd) => M + nd.y * (H - 2 * M);

    // Poisson-disk growth from a hub (Bridson), biased to the newest points so it grows in tendrils
    function build(nTasks) {
      measure();
      const w = Math.max(80, W - 2 * M), h = Math.max(80, H - 2 * M), area = w * h;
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
      halo.addColorStop(0, 'rgba(129,140,248,0.075)');
      halo.addColorStop(1, 'rgba(129,140,248,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, W, H);

      const sw = mode === 'sweep' || mode === 'hold' ? ((now - modeT) / 1000) * (maxDepth + 3) : -1;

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
        let a = 0.22 + (age < 1400 ? 0.5 * (1 - age / 1400) : 0) + (nd.major >= 0 ? 0.1 : 0);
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
          const z = 30 * k;
          g.drawImage(sprite[nd.cat] || sprite.math, x - z / 2, y - z / 2, z, z);
          g.fillStyle = lit ? '#ffffff' : `rgb(${r},${gg},${b})`;
          g.beginPath(); g.arc(x, y, 3.3 * k, 0, Math.PI * 2); g.fill();
          g.strokeStyle = `rgba(${r},${gg},${b},.5)`;
          g.lineWidth = 1;
          g.beginPath(); g.arc(x, y, 7 * k, 0, Math.PI * 2); g.stroke();
        } else {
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
        g.fillStyle = `rgba(214,222,235,${(0.72 - shownLabels * 0.12).toFixed(2)})`;
        g.fillText(txt, bx, y);
        shownLabels++;
      }

      // hub
      g.drawImage(sprite.hub, hx - 26, hy - 26, 52, 52);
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
      g.fillText(projId, hx, hy - 22);
      g.globalAlpha = 1;
    }

    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      if (document.hidden || !W || !H || !nodes.length) return;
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
        const keys = Object.values(KINDS).length ? Object.keys(KINDS) : ['math'];
        for (let i = 0; i < done; i++) {
          const k = pick(keys);
          infos[i] = { key: makeKindLabel(k), hash: '0000' + randHex(8), cat: KINDS[k].cat };
        }
        if (done) revealTo(majors[done - 1] + 1);
      },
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
            <div class="sc-rev mono">+${usd(amount)}</div>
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
    el.steps.innerHTML = '';
    el.answer.innerHTML = '';
    el.answer.className = 'answer';
    el.seal.innerHTML = '';
    el.seal.classList.remove('found');
    el.settle.innerHTML = '';
    el.bar.style.width = '0%';
    el.main.classList.remove('fade');
  }

  // keep only whole lines visible: drop the oldest rows once the box overflows
  function trimSteps() {
    while (el.steps.childElementCount > 1 && el.steps.scrollHeight > el.steps.clientHeight + 1) el.steps.firstElementChild.remove();
  }
  async function addStep(html, idx) {
    const prev = el.steps.querySelector('.step.cur');
    if (prev) prev.classList.remove('cur');
    const row = document.createElement('div');
    row.className = 'step cur';
    row.innerHTML = `<span class="n">${pad(idx)}</span><span class="arrow">›</span><span class="tx"></span>`;
    el.steps.appendChild(row);
    trimSteps();
    await decode($('.tx', row), html, { mode: 'type', duration: clamp(textLen(html) * 15, 220, 760) });
  }

  async function candidatePhase(prob, ms) {
    const prev = el.steps.querySelector('.step.cur');
    if (prev) prev.classList.remove('cur');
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
    $('.tx', row).textContent = `후보 ${fmt(n * randInt(800, 4000))}개 평가 · 수렴 ✓`;
  }

  async function showAnswer(prob) {
    el.answer.className = 'answer' + (prob.ansCls ? ' ' + prob.ansCls : '');
    el.answer.innerHTML = `<span class="val">${prob.answer}</span><span class="chip ok vchip">✓ 검증됨</span>`;
    const val = $('.val', el.answer);
    fit(el.answer, val);
    await decode(val, prob.answer, { duration: 520 });
    $('.vchip', el.answer).classList.add('show');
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

  async function runTask(proj, i) {
    const prob = makeTask(pickCat(proj.cat), lastKind);
    lastKind = prob.kind;
    const eng = pickEngine();
    currentEngine = eng.id;
    renderUsage();
    graph.setCat(prob.cat);
    await clearSolver();
    const t0 = performance.now();
    taskStart = t0; taskTiming = true;
    el.taskIdx.textContent = `TASK ${pad(i + 1)}/${pad(proj.n)}`;
    setCat(CAT[prob.cat]);
    el.taskType.innerHTML = `${prob.ko} <span class="dim">· ${prob.en}</span>`;
    el.engine.innerHTML = `<span class="e-dot" style="--c:${eng.c1}"></span>${eng.name} <span class="dim">· agent-${pad(randInt(1, 12))}</span>`;
    log('sched', `${proj.id} · task ${pad(i + 1)}/${pad(proj.n)} → ${eng.name} · ${prob.ko}`);

    el.problem.className = 'problem' + (prob.cls ? ' ' + prob.cls : '');
    await decodeFit(el.problem, prob.expr, { duration: 760 });
    const total = prob.steps.length + 3;
    for (let s = 0; s < prob.steps.length; s++) {
      await addStep(prob.steps[s], s + 1);
      el.bar.style.width = ((s + 1) / total) * 100 + '%';
      graph.step(i, (s + 1) / (prob.steps.length + 1));
      if (Math.random() < 0.3) log(eng.id, `tokens in ${fmt(randInt(400, 3200))} · out ${fmt(randInt(120, 1400))} · ${randInt(180, 900)}ms`);
      await sleep(rand(160, 520));
    }
    await candidatePhase(prob, rand(700, 1500));
    graph.step(i, 1);
    el.bar.style.width = ((total - 2) / total) * 100 + '%';
    await showAnswer(prob);
    log(prob.cat === 'crypto' ? 'crypto' : prob.cat === 'agent' ? 'agent' : 'verify', `task ${pad(i + 1)} · ${prob.key} = ${trunc(prob.answerText, 26)} · verified`, 'ok');
    await sleep(250);
    const res = await sealPhase(proj, i, prob);
    el.bar.style.width = '100%';
    hashes.push(res.hash);
    paintRoot();
    log('mine', `proof #${pad(i + 1)} sealed · nonce 0x${hex8(res.nonce)} · ${fmt(res.attempts)} H · ${Math.round(res.ms)}ms`);
    taskTiming = false;

    graph.finish(i, { key: prob.key, hash: res.hash, cat: prob.cat });
    graph.payout(i);
    el.settle.innerHTML = `<span class="lbl">SETTLE</span><span class="sv">+${usd(prob.rev)}</span><span class="sd">${SRC[prob.src].ko} · ${prob.note} → treasury</span>`;
    log('rev', `${SRC[prob.src].ko} · ${prob.note} · +${usd(prob.rev)}`, 'gold');
    settle(prob.rev, prob.src, prob.note, $('.sv', el.settle));

    proj.done = i + 1;
    proj.rev += prob.rev;
    S.tasksDone++;
    consume(eng.id);
    taskEma = taskEma * 0.75 + (performance.now() - t0 + 1400) * 0.25;
    updateActive();
    renderUsage();
    renderStats();
    save();
    await sleep(rand(1000, 1400));
  }

  async function introProject(proj) {
    currentEngine = null;
    renderUsage();
    await clearSolver();
    el.taskIdx.textContent = proj.id;
    setCat(PCAT[proj.cat]);
    el.taskType.innerHTML = `프로젝트 초기화 <span class="dim">· agent bootstrap</span>`;
    el.engine.innerHTML = `<span class="dim">orchestrator</span>`;
    el.timer.textContent = '';
    el.problem.className = 'problem title';
    await decodeFit(el.problem, proj.name, { duration: 700 });
    const r = running();
    const lines = [
      `목표 분해 · “${proj.ko}” → ${proj.n} tasks`,
      `에이전트 스폰 · ${(r.length ? r : ENG).map((e) => `${e.name} ×${randInt(3, 7)}`).join(' · ')}`,
      `네트워크 시드 · hub ${proj.id} · 목표 노드 ${fmt(graph.size())}`,
      `예상 수익 ${usd(proj.est, 2)} · task 단위 자동 정산`,
      `체크포인트 복원 · ${rand(40, 900).toFixed(1)} MB · 무결성 ✓`,
    ];
    graph.setCat(pick(Object.keys(CAT)));
    for (let i = 0; i < lines.length; i++) {
      await addStep(lines[i], i + 1);
      el.bar.style.width = ((i + 1) / lines.length) * 100 + '%';
      graph.step(0, ((i + 1) / lines.length) * 0.4);
      await sleep(rand(260, 480));
    }
    log('sched', `${proj.id} 시작 · ${proj.name} · ${proj.n} tasks`);
    await sleep(600);
  }

  function showSummary(proj, root, dur, bonus) {
    const nx = Qp[0];
    el.summary.innerHTML = `
      <div class="sum-in">
        <svg class="check" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27 l7 7 l15 -16"/></svg>
        <div class="sum-id mono">${proj.id} · COMPLETE</div>
        <div class="sum-name">${proj.name}</div>
        <div class="sum-ko">${proj.ko}</div>
        <div class="sum-grid">
          <div><span>작업</span><b class="mono">${proj.n} / ${proj.n}</b></div>
          <div><span>소요 시간</span><b class="mono">${fmtDur(dur)}</b></div>
          <div><span>네트워크</span><b class="mono">${fmt(graph.size())} nodes</b></div>
          <div class="g"><span>프로젝트 수익</span><b class="mono sum-rev">+${usd(proj.rev + bonus)}</b></div>
        </div>
        ${nx ? `<div class="sum-next">다음 프로젝트 → <b>${nx.id} · ${nx.name}</b></div>` : ''}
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
    const root = merkle(hashes.length ? hashes : ['0']), dur = Date.now() - proj.start;
    const bonus = proj.rev * rand(0.08, 0.2) + rand(0.01, 0.05);
    log('done', `${proj.id} 완료 · ${proj.n}/${proj.n} · merkle ${root.slice(0, 16)}… · ${fmtDur(dur)}`, 'ok');
    S.projectsDone++;
    save();
    markActiveComplete();
    el.taskIdx.textContent = proj.id;
    setCat(null);
    el.taskType.innerHTML = `프로젝트 완료 <span class="dim">· network sealed</span>`;
    el.engine.innerHTML = '';
    el.timer.textContent = '';
    showSummary(proj, root, dur, bonus);
    setTimeout(() => {
      log('rev', `${proj.id} 완료 보너스 · +${usd(bonus)}`, 'gold');
      settle(bonus, 'bonus', `${proj.id} · ${trunc(proj.name, 18)}`, $('.sum-rev', el.summary));
    }, 1300);
    await graph.seal(proj, root, dur, proj.rev + bonus);
    renderStats();
    await sleep(400);
    hideSummary();
    await sleep(350);
  }

  function startNext() {
    const proj = Qp.shift();
    Qp.push(newProject());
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
    await completeProject(proj);
  }

  async function boot() {
    // resume the saved queue, or open on a project that is already in flight
    const okProj = (p) => p && typeof p.id === 'string' && p.n > 0 && p.done >= 0 && p.done <= p.n && PCAT[p.cat] && p.ko && p.rev >= 0;
    let proj;
    if (Array.isArray(S.queue) && S.queue.length === 6 && S.queue.every(okProj) && okProj(S.active)) {
      Qp.push(...S.queue);
      proj = S.active;
    } else {
      for (let i = 0; i < 6; i++) Qp.push(newProject());
      proj = newProject();
      proj.done = randInt(Math.floor(proj.n * 0.25), Math.floor(proj.n * 0.6));
      proj.start = Date.now() - proj.done * taskEma - randInt(5, 40) * 1000;
      proj.rev = proj.done * PCAT[proj.cat].est * rand(0.7, 1.15);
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
    await sleep(500);
    for (;;) {
      try {
        await runProject(active, active.done);
        await introProject(startNext());
      } catch (err) {
        console.error(err);
        await sleep(1500);
        try { await introProject(startNext()); } catch (e) { console.error(e); }
      }
    }
  }

  /* =====================================================================
   * clocks, revenue stream, ambient activity, sparkline
   * ===================================================================== */
  const DATE_FMT = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
  let lastSave = Date.now();
  function tick() {
    const now = new Date(), t = now.getTime();
    el.clock.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    el.date.textContent = DATE_FMT.format(now);
    const up = t - S.firstRun;
    el.uptime.textContent = `${Math.floor(up / 86400000)}일 ${fmtClock(up % 86400000)}`;
    for (const e of ENG) {
      const st = S.engines[e.id];
      if (st.waitUntil && st.waitUntil <= t) {
        st.waitUntil = 0;
        st.usage = rand(32, 46);
        log(e.id, `quota reset · 대기열 ${st.queue}건 처리 재개`, 'ok');
        save();
      }
      if (Math.random() < 0.06) st.queue = clamp(st.queue + (isWaiting(e.id) ? pick([0, 1]) : pick([-1, 1])), 1, 14);
    }
    if (Math.random() < 0.3) { const l = $('#uLat'); if (l) l.textContent = randInt(31, 58) + 'ms'; }
    renderUsage();
    updateActive();
    bars.draw();
    if (t - lastSave > 15000) { lastSave = t; save(); }
  }

  // background API-subscription income trickles in continuously
  let lastRevT = performance.now(), streamAcc = 0, streamFrom = Date.now(), nextStreamRow = Date.now() + randInt(25, 45) * 1000;
  setInterval(() => {
    const t = performance.now(), dt = Math.min(5, (t - lastRevT) / 1000);
    lastRevT = t;
    const v = REV_STREAM * dt * rand(0.5, 1.5);
    credit(v);
    streamAcc += v;
    if (Date.now() > nextStreamRow) {
      ledgerAdd('stream', `${Math.round((Date.now() - streamFrom) / 1000)}s 집계 · ${fmt(randInt(40, 400))} req`, streamAcc);
      streamAcc = 0;
      streamFrom = Date.now();
      nextStreamRow = Date.now() + randInt(30, 60) * 1000;
    }
    paintRev();
  }, 200);

  setInterval(() => {
    if (taskTiming) el.timer.textContent = ((performance.now() - taskStart) / 1000).toFixed(1) + 's';
  }, 100);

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
      else if (r < 0.91) { const q = pick(Qp); if (q) log('queue', `${q.id} 대기 · ${q.pri} · 예상 ${usd(q.est, 2)}`); }
      else if (r < 0.96) {
        const w = ENG.filter((e) => isWaiting(e.id));
        if (w.length) { const e = pick(w); log(e.id, `rate limited · reset ${fmtClock(S.engines[e.id].waitUntil - Date.now())} · 대기열 ${S.engines[e.id].queue}건`, 'warn'); }
      } else log('gc', `heap ${rand(38, 92).toFixed(1)} MB · pause ${rand(0.4, 3.2).toFixed(1)}ms`);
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
  document.addEventListener('dblclick', toggleFull);
  document.addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F') toggleFull(); });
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
  renderLedger(false);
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
})();
