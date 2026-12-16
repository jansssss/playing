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
  const fmt = (n) => (n < 0 ? '−' : '') + NF.format(Math.abs(n));
  const sn = (n) => (n < 0 ? '−' + Math.abs(n) : String(n));
  const snf = (v, d) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const hex8 = (n) => (n >>> 0).toString(16).padStart(8, '0');
  const SUPS = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const SUBS = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
  const sup = (s) => String(s).replace(/\d/g, (c) => SUPS[c]);
  const sub = (s) => String(s).replace(/\d/g, (c) => SUBS[c]);
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; };
  const modpow = (b, e, m) => { let r = 1; b %= m; while (e > 0) { if (e % 2 === 1) r = (r * b) % m; b = (b * b) % m; e = Math.floor(e / 2); } return r; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const textLen = (html) => html.replace(/<[^>]*>/g, '').length;
  const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const randHex = (n) => { let s = ''; for (let i = 0; i < n; i++) s += ((Math.random() * 16) | 0).toString(16); return s; };
  const sumStr = (arr) => arr.map((v, i) => (i === 0 ? sn(v) : v < 0 ? ` − ${-v}` : ` + ${v}`)).join('');
  const fmtClock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
  const fmtMMSS = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600); return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
  const fmtDur = (ms) => { const s = Math.round(ms / 1000); const m = Math.floor(s / 60); const h = Math.floor(m / 60); return h ? `${h}h ${pad(m % 60)}m` : `${m}m ${pad(s % 60)}s`; };
  const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : (n / 1e3).toFixed(1) + 'K');
  const hhmm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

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
   * math problem generators — every answer is actually computed
   * ===================================================================== */
  const SIEVE_N = 1000000;
  const composite = new Uint8Array(SIEVE_N + 1);
  for (let i = 2; i * i <= SIEVE_N; i++) if (!composite[i]) for (let j = i * i; j <= SIEVE_N; j += i) composite[j] = 1;
  const primesIn = (lo, hi) => { const out = []; for (let i = Math.max(2, lo); i <= hi; i++) if (!composite[i]) out.push(i); return out; };
  const P_FACTOR = primesIn(1009, 8999);
  const P_MOD = primesIn(100003, 999983);
  const P_DLOG = primesIn(10007, 99991);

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
      const n = p * q;
      let c, d, it;
      for (;;) {
        c = randInt(1, 25); let x = 2, y = 2; d = 1; it = 0;
        const f = (v) => (v * v + c) % n;
        while (d === 1 && it < 200000) { x = f(x); y = f(f(y)); d = gcd(x - y, n); it++; }
        if (d !== 1 && d !== n) break;
      }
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
  const GEN_KEYS = Object.keys(GEN);

  /* =====================================================================
   * persistent state
   * ===================================================================== */
  const LS_KEY = 'awm.state.v1';
  const NAMES = [
    'LLM 응답 품질 자동 평가', '시계열 수요 예측 모델 튜닝', '분산 해시 무결성 검증', '추천 시스템 하이퍼파라미터 탐색',
    '다국어 임베딩 클러스터링', '몬테카를로 리스크 시뮬레이션', '물류 경로 최적화 (VRP)', '코드베이스 정적 분석 배치',
    '벤치마크 회귀 테스트 스위트', '이미지 분류 모델 지식 증류', '강화학습 보상 함수 탐색', '그래프 최단경로 사전 계산',
    '문서 OCR 후처리 파이프라인', '센서 데이터 이상 탐지', '암호 프리미티브 성능 검증', '대규모 행렬 분해 배치',
    '합성 데이터셋 생성 및 검수', '논문 인용 그래프 분석', '에너지 소비 예측 앙상블', '자연어 질의 → SQL 변환 평가',
    '음성 인식 오류율 분석', '포트폴리오 최적화 백테스트', '유전체 서열 정렬 배치', '검색 랭킹 모델 A/B 평가',
  ];
  const ENG = [
    { id: 'gpt', name: 'ChatGPT', c1: '#19c37d', c2: '#5eead4' },
    { id: 'claude', name: 'Claude', c1: '#e0805e', c2: '#f4b183' },
    { id: 'gemini', name: 'Gemini', c1: '#5b8cff', c2: '#b18cff' },
  ];
  const engById = Object.fromEntries(ENG.map((e) => [e.id, e]));

  const AVG_PROJECT_MS = 140000;
  function fakeDone(topSeq, count, endAt) {
    const names = shuffle(NAMES.slice()), out = [];
    let t = endAt;
    for (let i = 0; i < count; i++) {
      const n = randInt(10, 16), dur = n * rand(7500, 11000);
      out.push({ id: `PRJ-${pad(topSeq - i, 4)}`, name: names[i], n, dur, root: randHex(64), at: t });
      t -= dur + randInt(10, 40) * 1000;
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
  function freshState() {
    const now = Date.now();
    const firstRun = now - (randInt(19, 47) * 86400000 + randInt(0, 86399999));
    const done = Math.floor(((now - firstRun) / AVG_PROJECT_MS) * rand(0.55, 0.7));
    return {
      firstRun, savedAt: now, seq: done + 1, projectsDone: done, tasksDone: done * 13 + randInt(0, 999),
      engines: freshEngines(), done: fakeDone(done, 5, now - randInt(2, 5) * 60000), queue: null, active: null,
    };
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(LS_KEY)); } catch { S = null; }
  if (!S || !S.engines || !S.done || !S.firstRun) S = freshState();
  {
    // the work "kept going" while the page was closed
    const now = Date.now(), gap = now - (S.savedAt || now);
    if (gap > 10 * 60000) {
      const k = Math.floor((gap / AVG_PROJECT_MS) * rand(0.85, 1));
      S.projectsDone += k;
      S.tasksDone += k * 13 + randInt(0, 60);
      S.seq += k;
      S.queue = null;
      S.active = null;
      S.done = fakeDone(S.seq - 1, 5, now - randInt(1, 3) * 60000);
      for (const id in S.engines) S.engines[id].tokens += Math.floor(k * rand(3000, 9000));
      S.engines = freshEngines(S.engines);
    }
  }
  const save = () => { S.savedAt = Date.now(); try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* storage unavailable */ } };
  save();

  let nameBag = [];
  const nextName = () => {
    if (!nameBag.length) {
      const busy = new Set([...Qp.map((p) => p.name), active && active.name]);
      nameBag = shuffle(NAMES.filter((n) => !busy.has(n)));
    }
    return nameBag.pop();
  };
  const newProject = () => ({
    id: `PRJ-${pad(S.seq++, 4)}`, name: nextName(), n: randInt(10, 16),
    pri: pick(['P1', 'P2', 'P2', 'P3']), done: 0, start: 0,
  });
  const BLOCK_KEYS = ['MODEXP', 'FACTOR', 'QUAD', 'DET3', 'INTEG', 'LINSYS', 'GCD', 'MODINV', 'DLOG', 'EIGEN', 'SERIES', 'FIB', 'NEWTON'];

  /* =====================================================================
   * DOM refs
   * ===================================================================== */
  const el = {
    uptime: $('#uptime'), sProj: $('#statProjects'), sTask: $('#statTasks'), sRate: $('#statRate'), date: $('#date'), clock: $('#clock'),
    active: $('#activeCard'), queue: $('#queueList'), qCount: $('#queueCount'), done: $('#doneList'),
    taskIdx: $('#taskIdx'), taskType: $('#taskType'), engine: $('#taskEngine'), timer: $('#taskTimer'),
    main: $('#solverMain'), problem: $('#problem'), steps: $('#steps'), answer: $('#answer'), seal: $('#seal'), bar: $('#taskBar'), summary: $('#summary'),
    stack: $('#stackBody'), stackCount: $('#stackCount'), stackFoot: $('#stackFoot'), stackOverlay: $('#stackOverlay'),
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

  /* =====================================================================
   * engines / usage meters
   * ===================================================================== */
  let currentEngine = null;
  const isWaiting = (id) => S.engines[id].waitUntil > Date.now();
  const running = () => ENG.filter((e) => !isWaiting(e.id));
  const pickEngine = () => { const r = running(); return pick(r.length ? r : ENG); };

  el.usage.innerHTML = ENG.map((e) => `
    <div class="ucard" data-id="${e.id}" style="--c1:${e.c1};--c2:${e.c2}">
      <div class="u-row">
        <div class="u-name"><span class="u-dot"></span>${e.name}<span class="u-sub">사용량</span></div>
        <div class="u-status"><span class="s-dot"></span><span class="s-txt"></span></div>
      </div>
      <div class="u-row u-mid">
        <div class="u-pct mono"><span class="num">0</span><span class="pc">%</span></div>
        <div class="u-bar"><div class="u-fill"></div></div>
      </div>
      <div class="u-row u-foot mono"><span class="u-q"></span><span class="u-r"></span></div>
    </div>`).join('');
  const ucards = Object.fromEntries(ENG.map((e) => {
    const c = el.usage.querySelector(`[data-id="${e.id}"]`);
    return [e.id, { c, num: $('.num', c), fill: $('.u-fill', c), st: $('.s-txt', c), q: $('.u-q', c), r: $('.u-r', c) }];
  }));

  function renderUsage() {
    const now = Date.now();
    for (const e of ENG) {
      const st = S.engines[e.id], u = ucards[e.id], wait = st.waitUntil > now;
      u.c.classList.toggle('waiting', wait);
      u.c.classList.toggle('active', currentEngine === e.id && !wait);
      u.num.textContent = Math.floor(st.usage);
      u.fill.style.width = st.usage.toFixed(2) + '%';
      u.st.textContent = wait ? '대기 · 한도 도달' : st.usage < 80 ? '실행 중 · 대기열 처리' : currentEngine === e.id ? '실행 중 · 연산' : '실행 중';
      u.q.textContent = `대기열 ${st.queue}건`;
      u.r.textContent = wait ? `리셋까지 ${fmtClock(st.waitUntil - now)}` : `${fmtTok(st.tokens)} tok`;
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
   * queue / active / done panels
   * ===================================================================== */
  const Qp = [];
  let active = null;
  let taskEma = 8800;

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

  function renderQueue(animate) {
    const build = () => {
      el.queue.innerHTML = Qp.map((p, i) => `
        <li data-key="${p.id}">
          <span class="qi-idx mono">${pad(i + 1)}</span>
          <div class="qi-body"><div class="qi-name">${p.name}</div><div class="qi-meta mono">${p.id} · ${p.n} tasks · ${p.pri}</div></div>
          <span class="chip wait">대기</span>
        </li>`).join('');
      el.qCount.textContent = `${Qp.length}건`;
    };
    animate ? flip(el.queue, build) : build();
  }

  function renderDone(animate) {
    const build = () => {
      el.done.innerHTML = S.done.slice(0, 5).map((d) => `
        <li data-key="${d.id}">
          <span class="ok-ic">✓</span>
          <div class="qi-body"><div class="qi-name">${d.name}</div><div class="qi-meta mono">${d.id} · ${d.n}/${d.n} · ${fmtDur(d.dur)} · ${d.root.slice(0, 8)}</div></div>
          <span class="qi-time mono">${hhmm(d.at)}</span>
        </li>`).join('');
    };
    animate ? flip(el.done, build) : build();
  }

  function buildActive(enter) {
    const p = active;
    el.active.innerHTML = `
      <div class="ac">
        <div class="ac-top"><span class="ac-id mono">${p.id}</span><span class="chip run ac-chip"><span class="pdot"></span>진행 중</span></div>
        <div class="ac-name">${p.name}</div>
        <div class="ac-bar"><div class="ac-fill"></div></div>
        <div class="ac-meta mono"><span><b class="ac-cnt"></b> tasks</span><span>경과 <b class="ac-el"></b></span><span>ETA <b class="ac-eta"></b></span></div>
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

  /* =====================================================================
   * block stack
   * ===================================================================== */
  const stack = {
    n: 0,
    hashes: [],
    reset(n, animate = true) {
      this.n = n;
      this.hashes = [];
      el.stack.innerHTML = '';
      for (let i = 0; i < n; i++) {
        const s = document.createElement('div');
        s.className = 'slot';
        el.stack.appendChild(s);
        if (animate) s.animate([{ opacity: 0, transform: 'scaleX(.7)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 35, easing: 'ease-out', fill: 'backwards' });
      }
      this.update();
    },
    push(b, fast = false) {
      const slot = el.stack.children[this.hashes.length];
      if (!slot) return Promise.resolve();
      this.hashes.push(b.hash);
      const node = document.createElement('div');
      node.className = 'block';
      node.style.setProperty('--c', engById[b.engine].c1);
      node.innerHTML = `<span class="bi">${pad(b.i + 1)}</span><span class="bk">${b.key}</span><span class="bh">${b.hash.slice(0, 8)}</span>`;
      slot.appendChild(node);
      slot.classList.add('filled');
      const dist = slot.offsetTop + slot.offsetHeight + 16;
      const dur = fast ? 420 : clamp(300 + dist * 0.6, 420, 950);
      const anim = node.animate([
        { transform: `translateY(${-dist}px)`, opacity: 0.25, easing: 'cubic-bezier(.45,0,.85,.4)' },
        { transform: 'translateY(0) scaleY(.88)', opacity: 1, offset: 0.78, easing: 'ease-out' },
        { transform: 'translateY(-5px) scaleY(1)', offset: 0.89, easing: 'ease-in' },
        { transform: 'translateY(0)' },
      ], { duration: dur });
      this.update();
      return anim.finished.then(() => node.classList.add('landed')).catch(() => {});
    },
    update() {
      el.stackCount.textContent = `${this.hashes.length} / ${this.n}`;
      el.stackFoot.innerHTML = this.hashes.length
        ? `<span class="dim">merkle</span> ${merkle(this.hashes).slice(0, 24)}…`
        : `<span class="dim">merkle · 블록 대기 중</span>`;
    },
    async seal(proj, root, dur) {
      const blocks = [...el.stack.querySelectorAll('.block')];
      blocks.forEach((b, i) => { b.style.animationDelay = `${i * 55}ms`; b.classList.remove('landed'); b.classList.add('sweep'); });
      await sleep(blocks.length * 55 + 650);
      el.stackOverlay.innerHTML = `
        <div class="seal-card">
          <div class="sc-k">SEALED</div>
          <div class="sc-id mono">${proj.id}</div>
          <div class="sc-root mono">${root.slice(0, 10)}…${root.slice(-6)}</div>
          <div class="sc-meta mono">${proj.n} blocks · ${fmtDur(dur)}</div>
        </div>`;
      el.stackOverlay.classList.add('show');
      blocks.reverse().forEach((b, i) => b.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 500, delay: i * 32, fill: 'forwards', easing: 'ease-in' }));
      await sleep(2800);
      el.stackOverlay.classList.remove('show');
      await sleep(450);
    },
  };

  /* =====================================================================
   * proof-of-work miner (real SHA-256, time-sliced per frame)
   * ===================================================================== */
  let mining = false, rateNow = 0, lastRate = 0;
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
  let rateEst = 0;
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
  let taskStart = 0, taskTiming = false, lastKey = '';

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
  });

  async function clearSolver() {
    el.main.classList.add('fade');
    await sleep(260);
    el.problem.innerHTML = '';
    el.problem.classList.remove('title');
    el.steps.innerHTML = '';
    el.answer.innerHTML = '';
    el.seal.innerHTML = '';
    el.seal.classList.remove('found');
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
    row.innerHTML = `<span class="n">··</span><span class="arrow">◌</span><span class="tx">후보 탐색 ▸ <b class="cv"></b></span>`;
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
    el.answer.innerHTML = `<span class="val">${prob.answer}</span><span class="chip ok vchip">✓ 검증됨</span>`;
    const val = $('.val', el.answer);
    fit(el.answer, val);
    await decode(val, prob.answer, { duration: 520 });
    $('.vchip', el.answer).classList.add('show');
  }

  async function sealPhase(proj, i, prob) {
    const prev = stack.hashes.length ? stack.hashes[stack.hashes.length - 1] : '0'.repeat(64);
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
    let key;
    do key = pick(GEN_KEYS); while (key === lastKey);
    lastKey = key;
    const prob = GEN[key]();
    const eng = pickEngine();
    currentEngine = eng.id;
    renderUsage();
    await clearSolver();
    const t0 = performance.now();
    taskStart = t0; taskTiming = true;
    el.taskIdx.textContent = `TASK ${pad(i + 1)}/${pad(proj.n)}`;
    el.taskType.innerHTML = `${prob.ko} <span class="dim">· ${prob.en}</span>`;
    el.engine.innerHTML = `<span class="e-dot" style="--c:${eng.c1}"></span>${eng.name} <span class="dim">· worker-${pad(randInt(1, 12))}</span>`;
    log('sched', `${proj.id} · task ${pad(i + 1)}/${pad(proj.n)} → ${eng.name} · ${prob.en}`);

    await decodeFit(el.problem, prob.expr, { duration: 760 });
    const total = prob.steps.length + 3;
    for (let s = 0; s < prob.steps.length; s++) {
      await addStep(prob.steps[s], s + 1);
      el.bar.style.width = ((s + 1) / total) * 100 + '%';
      if (Math.random() < 0.35) log(eng.id, `tokens in ${fmt(randInt(400, 3200))} · out ${fmt(randInt(120, 1400))} · ${randInt(180, 900)}ms`);
      await sleep(rand(160, 520));
    }
    await candidatePhase(prob, rand(700, 1500));
    el.bar.style.width = ((total - 2) / total) * 100 + '%';
    await showAnswer(prob);
    log('verify', `task ${pad(i + 1)} · ${prob.key} = ${trunc(prob.answerText, 26)} · cross-check ok`, 'ok');
    await sleep(250);
    const res = await sealPhase(proj, i, prob);
    el.bar.style.width = '100%';
    log('mine', `block #${pad(i + 1)} sealed · nonce 0x${hex8(res.nonce)} · ${fmt(res.attempts)} H · ${Math.round(res.ms)}ms`);
    taskTiming = false;
    await stack.push({ i, key: prob.key, hash: res.hash, engine: eng.id });
    proj.done = i + 1;
    S.tasksDone++;
    consume(eng.id);
    taskEma = taskEma * 0.75 + (performance.now() - t0 + 600) * 0.25;
    updateActive();
    renderUsage();
    renderStats();
    save();
    await sleep(rand(350, 700));
  }

  async function introProject(proj) {
    currentEngine = null;
    renderUsage();
    await clearSolver();
    el.taskIdx.textContent = proj.id;
    el.taskType.innerHTML = `프로젝트 초기화 <span class="dim">· bootstrap</span>`;
    el.engine.innerHTML = `<span class="dim">scheduler</span>`;
    el.timer.textContent = '';
    el.problem.classList.add('title');
    await decodeFit(el.problem, proj.name, { duration: 700 });
    const r = running();
    const lines = [
      `의존성 그래프 해석 · ${proj.n} 노드 · ${randInt(proj.n + 2, proj.n * 2)} 엣지`,
      `작업 분할 완료 · ${proj.n} tasks · PoW 난이도 ${difficulty()} bit`,
      `엔진 할당 · ${r.map((e) => `${e.name} ×${randInt(3, 7)}`).join(' · ')}`,
      `체크포인트 복원 · ${rand(40, 900).toFixed(1)} MB · 무결성 ✓`,
    ];
    for (let i = 0; i < lines.length; i++) {
      await addStep(lines[i], i + 1);
      el.bar.style.width = ((i + 1) / lines.length) * 100 + '%';
      await sleep(rand(260, 480));
    }
    log('sched', `${proj.id} 시작 · ${proj.name} · ${proj.n} tasks`);
    await sleep(600);
  }

  function showSummary(proj, root, dur) {
    const nx = Qp[0];
    el.summary.innerHTML = `
      <div class="sum-in">
        <svg class="check" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27 l7 7 l15 -16"/></svg>
        <div class="sum-id mono">${proj.id} · COMPLETE</div>
        <div class="sum-name">${proj.name}</div>
        <div class="sum-grid">
          <div><span>작업</span><b class="mono">${proj.n} / ${proj.n}</b></div>
          <div><span>소요 시간</span><b class="mono">${fmtDur(dur)}</b></div>
          <div><span>검증</span><b class="mono">100%</b></div>
          <div><span>Merkle root</span><b class="mono">${root.slice(0, 8)}…${root.slice(-4)}</b></div>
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
    const root = merkle(stack.hashes), dur = Date.now() - proj.start;
    log('done', `${proj.id} 완료 · ${proj.n}/${proj.n} blocks · merkle ${root.slice(0, 16)}… · ${fmtDur(dur)}`, 'ok');
    S.projectsDone++;
    S.done.unshift({ id: proj.id, name: proj.name, n: proj.n, dur, root, at: Date.now() });
    S.done = S.done.slice(0, 6);
    save();
    markActiveComplete();
    el.taskIdx.textContent = proj.id;
    el.taskType.innerHTML = `프로젝트 완료 <span class="dim">· sealed</span>`;
    el.engine.innerHTML = '';
    el.timer.textContent = '';
    showSummary(proj, root, dur);
    await stack.seal(proj, root, dur);
    renderDone(true);
    renderStats();
    await sleep(900);
    hideSummary();
    await sleep(350);
  }

  function startNext() {
    const proj = Qp.shift();
    Qp.push(newProject());
    proj.start = Date.now();
    proj.done = 0;
    active = S.active = proj;
    renderQueue(true);
    buildActive(true);
    stack.reset(proj.n);
    save();
    return proj;
  }

  async function runProject(proj, from = 0) {
    for (let i = from; i < proj.n; i++) await runTask(proj, i);
    await completeProject(proj);
  }

  async function boot() {
    // resume the saved queue, or open on a project that is already in flight
    const okProj = (p) => p && typeof p.id === 'string' && p.n > 0 && p.done >= 0 && p.done <= p.n;
    let proj;
    if (Array.isArray(S.queue) && S.queue.length === 6 && S.queue.every(okProj) && okProj(S.active)) {
      Qp.push(...S.queue);
      proj = S.active;
    } else {
      for (let i = 0; i < 6; i++) Qp.push(newProject());
      proj = newProject();
      proj.done = randInt(Math.floor(proj.n * 0.25), Math.floor(proj.n * 0.6));
      proj.start = Date.now() - proj.done * taskEma - randInt(5, 40) * 1000;
    }
    const pre = proj.done;
    S.queue = Qp;
    active = S.active = proj;
    save();
    renderQueue(false);
    renderDone(false);
    renderStats();
    buildActive(false);
    stack.reset(proj.n, false);
    for (let i = 0; i < pre; i++) {
      stack.push({ i, key: pick(BLOCK_KEYS), hash: '0000' + randHex(60), engine: pick(ENG).id }, true);
      await sleep(85);
    }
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
   * clocks, ambient activity, sparkline
   * ===================================================================== */
  const DATE_FMT = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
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
    renderUsage();
    updateActive();
  }

  setInterval(() => {
    if (taskTiming) el.timer.textContent = ((performance.now() - taskStart) / 1000).toFixed(1) + 's';
  }, 100);

  async function ambient() {
    for (;;) {
      await sleep(rand(450, 1400));
      if (document.hidden) continue;
      const r = Math.random();
      if (r < 0.2) log('sched', `heartbeat · worker-${pad(randInt(1, 12))} ok · load ${rand(0.61, 0.97).toFixed(2)}`);
      else if (r < 0.38) { const e = pickEngine(); log(e.id, `stream ${randInt(160, 960)} tok · ${randInt(220, 980)}ms · ctx ${randInt(38, 91)}%`); }
      else if (r < 0.5) log('io', `checkpoint flush · ${rand(8, 96).toFixed(1)} MB · ${randInt(3, 41)}ms`);
      else if (r < 0.61) log('cache', `hit ratio ${rand(0.86, 0.99).toFixed(3)} · ${fmt(randInt(1200, 98000))} keys`);
      else if (r < 0.71) log('net', `rpc ok · p50 ${randInt(30, 90)}ms · p95 ${randInt(110, 290)}ms`);
      else if (r < 0.81) { const q = pick(Qp); if (q) log('queue', `${q.id} 대기 · ${q.pri} · 선행 작업 ${randInt(1, 4)}건 대기`); }
      else if (r < 0.9) {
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
      const X = (i) => (i / (n - 1)) * w, Y = (v) => h - 1.5 - (v / max) * (h - 3);
      g.beginPath();
      this.data.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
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
  tick();
  setInterval(tick, 1000);
  for (let i = 0; i < 8; i++) log(pick(['sched', 'io', 'cache', 'net']), pick([
    'worker pool online · 12/12',
    `checkpoint restore · ${rand(80, 400).toFixed(1)} MB`,
    `warm cache · ${fmt(randInt(20000, 90000))} keys`,
    'rpc mesh healthy · 3 regions',
    'scheduler resumed · queue depth 6',
  ]));
  ambient();
  boot();
})();
