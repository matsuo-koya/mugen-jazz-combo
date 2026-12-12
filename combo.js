// 無限ジャズコンボ: 曲(進行・テーマ)を作り、コーラスごとに 4 人の演奏を音の並びとして書き出す。
// 鳴らすのは walzer。ここは音を出さず、{小節, 位置, 長さ, 音高, 強さ, ずらし} の並びだけを作る。
// 位置の単位: 1 拍 = 12、1 小節 = 48。裏拍の 8 分は 8(三連の 3 つ目)に置き、テンポに応じて秒でずらす。

export function ransuu(seed) {                    // 種から決まる乱数(同じ種なら同じ演奏)
  let a = (Math.imul(seed ^ 0x9E3779B9, 0x85EBCA6B) ^ (seed >>> 13)) >>> 0;   // 近い種でも出だしが似ないように混ぜる
  const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (xs) => xs[Math.floor(r() * xs.length)];
  r.chance = (p) => r() < p;
  r.omomi = (pairs) => { let s = 0; for (const [, w] of pairs) s += w; let x = r() * s; for (const [v, w] of pairs) { if ((x -= w) < 0) return v; } return pairs[pairs.length - 1][0]; };
  return r;
}

// ---- 和音 ----
const DO = { "1": 0, "b2": 1, "2": 2, "b3": 3, "3": 4, "4": 5, "#4": 6, "5": 7, "b6": 8, "6": 9, "b7": 10, "7": 11 };
const SHITSU = {                                  // t = 和音の音、sc = 合う音階、a/b = ピアノの根音抜きの押さえ方 2 種
  maj7: { t: [0, 4, 7, 11], sc: [0, 2, 4, 7, 9, 11, 6], a: [4, 7, 11, 14], b: [11, 14, 16, 19], na: "maj7" },
  "6": { t: [0, 4, 7, 9], sc: [0, 2, 4, 7, 9, 11], a: [4, 7, 9, 14], b: [9, 14, 16, 19], na: "6" },
  "7": { t: [0, 4, 7, 10], sc: [0, 2, 4, 5, 7, 9, 10], a: [4, 9, 10, 14], b: [10, 14, 16, 21], na: "7" },
  "7b9": { t: [0, 4, 7, 10], sc: [0, 1, 3, 4, 6, 7, 9, 10], a: [4, 9, 10, 13], b: [10, 13, 16, 21], na: "7b9" },
  "7alt": { t: [0, 4, 8, 10], sc: [0, 1, 3, 4, 6, 8, 10], a: [4, 8, 10, 15], b: [10, 13, 16, 20], na: "7alt" },
  m7: { t: [0, 3, 7, 10], sc: [0, 2, 3, 5, 7, 9, 10], a: [3, 7, 10, 14], b: [10, 14, 15, 19], na: "m7" },
  m6: { t: [0, 3, 7, 9], sc: [0, 2, 3, 5, 7, 9, 11], a: [3, 7, 9, 14], b: [9, 14, 15, 19], na: "m6" },
  m7b5: { t: [0, 3, 6, 10], sc: [0, 1, 3, 5, 6, 8, 10], a: [3, 6, 10, 12], b: [10, 12, 15, 18], na: "m7b5" },
  dim7: { t: [0, 3, 6, 9], sc: [0, 2, 3, 5, 6, 8, 9, 11], a: [3, 6, 9, 12], b: [9, 12, 15, 18], na: "dim7" },
};
const ONMEI = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const mod = (n, m) => ((n % m) + m) % m;

// ---- 曲の型(度数で書く)。ありふれた進行だけを使う ----
const KATA = [
  { na: "ブルース", blues: true, omomi: 3, shu: "major", bu: [["A", "1:7 | 4:7 | 1:7 | 5:m7 1:7 | 4:7 | #4:dim7 | 1:7 | 3:m7b5 6:7b9 | 2:m7 | 5:7 | 1:7 6:7b9 | 2:m7 5:7"]], jun: "A", tempo: [112, 196] },
  { na: "マイナーブルース", blues: true, omomi: 2, shu: "minor", bu: [["A", "1:m7 | 4:m7 | 1:m7 | 1:7alt | 4:m7 | 4:m7 | 1:m7 | 1:m7 | b6:7 | 5:7alt | 1:m7 | 2:m7b5 5:7alt"]], jun: "A", tempo: [100, 176] },
  { na: "循環", omomi: 2, shu: "major", bu: [
      ["A", "1:maj7 6:m7 | 2:m7 5:7 | 3:m7 6:7b9 | 2:m7 5:7 | 1:maj7 1:7 | 4:maj7 #4:dim7 | 3:m7 6:7b9 | 2:m7 5:7"],
      ["B", "3:7 | 3:7 | 6:7 | 6:7 | 2:7 | 2:7 | 5:7 | 5:7"]], jun: "AABA", tempo: [150, 216] },
  { na: "枯れ葉型", omomi: 2, shu: "minor", bu: [
      ["A", "4:m7 | b7:7 | b3:maj7 | b6:maj7 | 2:m7b5 | 5:7alt | 1:m6 | 1:m6"],
      ["B", "2:m7b5 | 5:7alt | 1:m6 | 1:m6 | 4:m7 | b7:7 | b3:maj7 | b6:maj7"],
      ["C", "2:m7b5 | 5:7alt | 1:m7 b7:7 | b3:maj7 b6:7 | 2:m7b5 | 5:7alt | 1:m6 | 1:m6"]], jun: "AABC", tempo: [110, 180] },
  { na: "歌もの", omomi: 2, shu: "major", bu: [
      ["A", "1:maj7 | 1:maj7 | 2:7 | 2:7 | 2:m7 | 5:7 | 1:6 | 2:m7 5:7"],
      ["B", "4:maj7 | 4:maj7 | 4:maj7 | 4:maj7 | 2:7 | 2:7 | 2:m7 | 5:7"]], jun: "AABA", tempo: [120, 190] },
  { na: "モード", modal: true, omomi: 1, shu: "minor", bu: [["A", "1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7"], ["B", "b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7"]], jun: "AABA", tempo: [120, 168] },
  { na: "転調もの", omomi: 2, shu: "major", bu: [["A", "1:maj7 | 1:maj7 | 4:m7 | b7:7 | 1:maj7 | 1:maj7 | b7:m7 | b3:7 | b6:maj7 | b6:maj7 | 6:m7 | 2:7 | 2:m7 | 5:7 | 1:maj7 b3:7 | b6:maj7 b2:7"]], jun: "A", tempo: [126, 190] },
];
const NA_A = ["Blue", "Late", "Quiet", "Uptown", "Paper", "Second", "Slow", "Amber", "Crooked", "Midnight", "Seven", "Low", "Easy", "Narrow", "Velvet", "North", "Thin", "Borrowed", "Half", "Rainy"];
const NA_B = ["Ladder", "Window", "Detour", "Lantern", "Corner", "Signal", "Harbor", "Receipt", "Overcoat", "Platform", "Matinee", "Umbrella", "Staircase", "Postcard", "Avenue", "Kettle", "Ticket", "Alley", "Turnstile", "Weather"];

function yomu(bun, key) {                         // "1:m7 5:7 | ..." → 小節ごとの和音の並び
  return bun.split("|").map(s => s.trim().split(/\s+/).map(tok => {
    const [d, q] = tok.split(":"); const root = mod(key + DO[d], 12);
    return { root, q, na: ONMEI[root] + SHITSU[q].na };
  }));
}

export function tsukuruKyoku(r, mae) {            // 新しい曲: 型・調・速さ・題・テーマ
  let kata; do { kata = r.omomi(KATA.map(k => [k, k.omomi])); } while (mae && kata.na === mae.kata.na && r.chance(0.8));
  const key = r.pick(kata.shu === "major" ? [5, 10, 3, 0, 7, 8] : [0, 7, 2, 5, 9]);
  const tempo = Math.round(r.int(kata.tempo[0], kata.tempo[1]) / 2) * 2;
  const bu = Object.fromEntries(kata.bu.map(([n, b]) => [n, yomu(b, key)]));
  const shousetsu = []; const buNa = [];
  for (const ch of kata.jun) for (const b of bu[ch]) { shousetsu.push(b); buNa.push(ch); }
  const kyoku = { kata, key, tempo, shousetsu, buNa, nagasa: shousetsu.length,
    dai: `${r.pick(NA_A)} ${r.pick(NA_B)}`, chou: ONMEI[key] + (kata.shu === "minor" ? " minor" : " major"), swing: 0 };
  // 裏拍の位置。遅い曲は三連(2/3)、速い曲ほど真ん中(1/2)に寄る
  kyoku.swing = Math.max(0.58, Math.min(0.667, 0.667 - (tempo - 120) * 0.0008));
  kyoku.tema = tsukuruTema(kyoku, r);
  return kyoku;
}
const waon = (kyoku, bar, beat) => { const b = kyoku.shousetsu[mod(bar, kyoku.nagasa)]; return b[b.length === 2 && beat >= 2 ? 1 : 0]; };

// ---- 音高の道具 ----
const chikai = (pcs, root, p, muki = 0) => {      // 音の集まり(根音からの半音)のうち p に近い音。muki>0 なら p 以上、<0 なら p 以下
  let yoi = null, sa = 99;
  for (let m = p - 12; m <= p + 12; m++) {
    if (!pcs.includes(mod(m - root, 12))) continue;
    if (muki > 0 && m < p) continue; if (muki < 0 && m > p) continue;
    const d = Math.abs(m - p); if (d < sa) { sa = d; yoi = m; }
  }
  return yoi ?? p;
};
const tonari = (pcs, root, p, muki) => { for (let m = p + muki; Math.abs(m - p) < 13; m += muki) if (pcs.includes(mod(m - root, 12))) return m; return p + muki; };
const BLUES = [0, 3, 5, 6, 7, 10];

// ---- 旋律(ソロもテーマも同じ仕組み。密度と繰り返しが違う) ----
// 8 分の升(1 小節 8 つ)で進む。強拍(1・3 拍)には和音の音を置き、その間の 3 つで次の的へ向かう。
function senritsu(kyoku, r, o) {
  const { hajime = 0, nagasa, lo, hi, netsu, blues = false, yasumi = 1, yurui = 0 } = o;
  const oto = []; let p = o.p ?? Math.round((lo + hi) / 2), muki = r.chance(0.5) ? 1 : -1;
  const N = nagasa * 2;                           // 半小節の数
  let nokori = 0, kyuu = r.int(0, 2);             // 句の残り / 休みの残り(半小節)
  const mato = (c, kara) => {                     // 次の強拍の的: 3 度と 7 度を好む和音の音
    const s = SHITSU[c.q], kouho = [];
    for (let m = kara - 8; m <= kara + 8; m++) { const iv = mod(m - c.root, 12); const k = s.t.indexOf(iv); if (k < 0 && iv !== s.sc[1]) continue;
      if (m < lo || m > hi || m === kara) continue;
      let w = (k === 1 || k === 3) ? 3 : k === 2 ? 1.6 : k === 0 ? 0.8 : 1.2;
      if ((m - kara) * muki > 0) w *= 2.2; w *= 1 / (1 + Math.abs(m - kara) / 5); kouho.push([m, w]); }
    return kouho.length ? r.omomi(kouho) : chikai(s.t, c.root, Math.max(lo, Math.min(hi, kara)));
  };
  for (let h = 0; h < N; h++) {
    const bar = hajime + (h >> 1), beat = (h & 1) * 2, c = waon(kyoku, bar, beat), s = SHITSU[c.q];
    const c2 = waon(kyoku, hajime + ((h + 1) >> 1), ((h + 1) & 1) * 2), s2 = SHITSU[c2.q];
    if (p > hi - 4) muki = -1; else if (p < lo + 4) muki = 1; else if (r.chance(0.22)) muki = -muki;
    if (nokori <= 0) {                            // 休み
      if (kyuu > 0) { kyuu--; continue; }
      nokori = Math.max(1, Math.round(r.int(2, 5) * (0.6 + netsu)));
      p = chikai(s.t, c.root, p + r.int(-4, 4));
    }
    const sc = blues && r.chance(0.45) ? BLUES : s.sc, scRoot = sc === BLUES ? kyoku.key : c.root;
    const t0 = p, t2 = mato(c2, p);
    const ue = t2 >= t0;
    const n3 = ue ? (r.chance(0.6) ? t2 - 1 : tonari(s2.sc, c2.root, t2, -1)) : tonari(s2.sc, c2.root, t2, 1);
    let n2, n1;
    const te = r.omomi([["kakomi", 1.2], ["onkai", 2.2], ["bunsan", 1.4]]);
    if (te === "kakomi") { n2 = ue ? tonari(s2.sc, c2.root, t2, 1) : t2 - 1; n1 = chikai(sc, scRoot, Math.round((t0 + n2) / 2)); }
    else if (te === "onkai") { n2 = tonari(sc, scRoot, n3, ue ? -1 : 1); n1 = tonari(sc, scRoot, n2, ue ? -1 : 1); if (Math.abs(n1 - t0) > 7) n1 = chikai(sc, scRoot, Math.round((t0 + n2) / 2)); }
    else { n1 = tonari(s.t, c.root, t0, ue ? 1 : -1); n2 = tonari(s.t, c.root, n1, ue ? 1 : -1); if (Math.abs(n2 - n3) > 5) n2 = chikai(sc, scRoot, Math.round((n1 + n3) / 2)); }
    if (n1 === t0) n1 = tonari(sc, scRoot, t0, ue ? 1 : -1);
    const T = bar * 48 + beat * 12, saigo = nokori === 1;
    const utsu = (tick, pp, dur, v) => { if (pp >= lo - 2 && pp <= hi + 2) oto.push({ t: tick, d: dur, p: [pp], v: Math.max(0.15, Math.min(1, v)), yurui }); };
    const tsuyo = 0.5 + netsu * 0.35;
    if (saigo) {                                  // 句の終わり: 強拍の音か、その裏で止める
      if (r.chance(0.5)) utsu(T, t0, 14, tsuyo + 0.1);
      else { utsu(T, t0, 8, tsuyo); utsu(T + 8, n1, 10, tsuyo + 0.15); }
      kyuu = Math.max(0, Math.round(r.int(1, 3) * yasumi * (1.2 - netsu * 0.7))); nokori = 0; p = t0; continue;
    }
    const kata = r.omomi([["8888", 3 + netsu * 3], ["4.88", 1.6], ["88.4", 1.2 - netsu * 0.6], ["4.4", 1.1 - netsu * 0.8], ["8.3", 0.5 + netsu * 0.9]]);
    const yama = (pp) => (pp >= Math.max(t0, n1, n2, n3) ? 0.12 : 0);
    if (kata === "8888") { utsu(T, t0, 8, tsuyo); utsu(T + 8, n1, 4, tsuyo + 0.08 + yama(n1)); utsu(T + 12, n2, 8, tsuyo - 0.05 + yama(n2)); utsu(T + 20, n3, 4, tsuyo + 0.08); }
    else if (kata === "4.88") { utsu(T, t0, 11, tsuyo + 0.05); utsu(T + 12, n2, 8, tsuyo - 0.05); utsu(T + 20, n3, 4, tsuyo + 0.1); }
    else if (kata === "88.4") { utsu(T, t0, 8, tsuyo); utsu(T + 8, n1, 4, tsuyo + 0.1); utsu(T + 12, n3, 11, tsuyo); }
    else if (kata === "4.4") { utsu(T, t0, 11, tsuyo + 0.05); utsu(T + 12, n3, 11, tsuyo - 0.05); }
    else { utsu(T, t0, 11, tsuyo); const a = ue ? t2 - 3 : t2 + 3; utsu(T + 12, a, 4, tsuyo - 0.1); utsu(T + 16, ue ? a + 1 : a - 1, 4, tsuyo); utsu(T + 20, n3, 4, tsuyo + 0.1); }
    p = t2; nokori--;
  }
  return oto;
}

function tsukuruTema(kyoku, r) {                  // テーマ: 部ごとに 1 度だけ作り、同じ部では同じ旋律を使う
  const tema = {}; const lo = 60, hi = 84;
  let bar = 0;
  for (const [na, b] of Object.entries(Object.fromEntries(kyoku.kata.bu.map(([n]) => [n, 0])))) { void b;
    const i = kyoku.buNa.indexOf(na), len = kyoku.buNa.filter(x => x === na).length / [...kyoku.kata.jun].filter(x => x === na).length;
    let oto;
    if (kyoku.kata.blues) {                       // リフのブルース: 4 小節の句を 3 回、和音に合わせて直す
      const moto = senritsu(kyoku, r, { hajime: i, nagasa: 4, lo, hi, netsu: 0.25, blues: true, yasumi: 1.6 });
      oto = [];
      for (let k = 0; k < 3; k++) for (const n of moto) {
        const t = n.t + k * 4 * 48, c = waon(kyoku, Math.floor(t / 48), Math.floor((t % 48) / 12));
        const pp = n.p[0], iv = mod(pp - c.root, 12);
        const awanai = (SHITSU[c.q].t.includes(mod(iv + 1, 12)) && !SHITSU[c.q].sc.includes(iv)) && n.d > 8;
        oto.push({ ...n, t, p: [awanai ? chikai(SHITSU[c.q].t, c.root, pp) : pp] });
      }
    } else oto = senritsu(kyoku, r, { hajime: i, nagasa: len, lo, hi, netsu: kyoku.kata.modal ? 0.15 : 0.3, yasumi: 1.5 });
    tema[na] = oto.map(n => ({ ...n, t: n.t - i * 48 })); bar += len;
  }
  return tema;
}

// ---- ベース ----
function bass(kyoku, r, o) {
  const { hajime, nagasa, netsu, futatsu = false } = o; const oto = []; let p = o.p ?? 40; const lo = 29, hi = 55;
  for (let b = 0; b < nagasa; b++) {
    const bar = hajime + b;
    for (let beat = 0; beat < 4; beat++) {
      const c = waon(kyoku, bar, beat), s = SHITSU[c.q];
      const tsugi = beat === 3 ? waon(kyoku, bar + 1, 0) : waon(kyoku, bar, beat + 1);
      const kawaru = tsugi !== c || beat === 3, atama = beat === 0 || (beat === 2 && kyoku.shousetsu[mod(bar, kyoku.nagasa)].length === 2);
      const T = bar * 48 + beat * 12;
      if (futatsu) {                              // 2 拍子の感じ: 1 拍目に根音、3 拍目に 5 度か次への渡り
        if (beat === 1 || beat === 3) { if (beat === 3 && r.chance(0.3)) { const a = chikai([0], tsugi.root, p) + r.pick([-1, 1]); oto.push({ t: T + 8, d: 4, p: [a], v: 0.5 }); } continue; }
        p = atama ? chikai([0], c.root, Math.max(lo + 2, Math.min(hi - 8, p))) : chikai([7, 0], c.root, p + r.pick([-3, 3]));
        if (p < lo) p += 12; if (p > hi) p -= 12;
        oto.push({ t: T, d: 22, p: [p], v: 0.8 }); continue;
      }
      let q;
      if (atama) q = chikai(r.chance(0.82) ? [0] : [0, s.t[1], 7], c.root, p);
      else if (kawaru) {                          // 次の根音へ半音か全音で寄る
        const mato = chikai([0], tsugi.root, p);
        q = mato + r.omomi([[-1, 3], [1, 3], [-2, 1], [2, 1], [7, 0.6], [-5, 0.6]]);
        if (q === p) q = mato + (q > mato ? -1 : 1) * -1;
      } else {
        const muki = p > 47 ? -1 : p < 34 ? 1 : (r.chance(0.5) ? 1 : -1);
        q = r.chance(0.55) ? tonari(s.t, c.root, p, muki) : tonari(s.sc, c.root, p, muki);
      }
      while (q < lo) q += 12; while (q > hi) q -= 12;
      if (q === p && !atama) q = tonari(s.sc, c.root, p, p > 42 ? -1 : 1);
      p = q; oto.push({ t: T, d: 11, p: [p], v: (beat % 2 ? 0.86 : 0.74) + netsu * 0.1 });
      if (r.chance(0.07 + netsu * 0.08)) oto.push({ t: T + 8, d: 4, p: [p > 40 ? p - 12 : p], v: 0.35 });   // 弾みの空ピック
    }
  }
  return oto;
}

// ---- ピアノの伴奏(根音抜き) ----
function osae(c, mae, kazu = 4) {
  const s = SHITSU[c.q]; let yoi = null, sa = 99;
  for (const kata of [s.a, s.b]) for (const okt of [36, 48]) {
    const ns = kata.map(iv => c.root + okt + iv); const soko = ns[0];
    if (soko < 50 || soko > 62) continue;
    const d = Math.abs(soko - (mae ?? 56)) + (kata === s.a ? 0 : 0.3); if (d < sa) { sa = d; yoi = ns; }
  }
  yoi ??= s.a.map(iv => c.root + 48 + iv);
  return kazu >= 4 ? yoi : [yoi[0], yoi[2]].concat(kazu === 3 ? [yoi[3]] : []);
}
const KIZAMI = [                                  // 伴奏の刻み(位置, 長さ)。36 以降の音は次の小節の和音を先取りする
  [[0, 8], [20, 10]], [[8, 6], [32, 8]], [[20, 8], [44, 4]], [[0, 20]], [[12, 8], [44, 4]], [[8, 12]], [[0, 8], [20, 6], [36, 8]], [[32, 10]], [], [[44, 4]],
];
function bansou(kyoku, r, o) {
  const { hajime, nagasa, netsu, kazu = 4, usui = 0 } = o; const oto = []; let mae = o.mae ?? 56, kz = r.pick(KIZAMI);
  for (let b = 0; b < nagasa; b++) {
    const bar = hajime + b;
    if (b % 2 === 0 || r.chance(0.5)) kz = r.chance(usui) ? [] : r.pick(KIZAMI);
    for (const [t, d] of kz) {
      const saki = t >= 44, c = saki ? waon(kyoku, bar + 1, 0) : waon(kyoku, bar, Math.floor(t / 12));
      const ns = osae(c, mae, kazu); mae = ns[0];
      oto.push({ t: bar * 48 + t, d, p: ns, v: 0.42 + netsu * 0.25 + (r() - 0.5) * 0.1 });
    }
  }
  return { oto, mae };
}

// ---- ドラム ----
function drums(kyoku, r, o) {
  const { hajime, nagasa, netsu, fill = [], crash = false, yasumi = [] } = o;
  const d = { ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
  for (let b = 0; b < nagasa; b++) {
    const bar = hajime + b, T = bar * 48;
    if (yasumi.includes(b)) continue;
    if (fill.includes(b)) { for (const [k, v] of Object.entries(ume(r, T, 48, netsu))) d[k].push(...v); continue; }
    const kata = r.omomi([[[0, 12, 20, 24, 36, 44], 5], [[0, 12, 20, 24, 36], 1.5], [[0, 8, 12, 20, 24, 36, 44], 1 + netsu], [[0, 12, 24, 36, 44], 1.5], [[0, 12, 24, 36], 0.7]]);
    for (const t of kata) d.ride.push({ t: T + t, d: 4, p: "rd", v: (t % 12 ? 0.5 : (t % 24 ? 0.95 : 0.8)) * (0.75 + netsu * 0.25) });
    d.hat.push({ t: T + 12, d: 4, p: "hh", v: 0.7 }, { t: T + 36, d: 4, p: "hh", v: 0.7 });
    if (kyoku.tempo < 190) for (let k = 0; k < 4; k++) d.kick.push({ t: T + k * 12, d: 4, p: "kickSoft", v: 0.22 });   // そっと 4 つ踏む
    const n = r.omomi([[0, 2], [1, 3], [2, 2 + netsu * 3], [3, netsu * 3]]);          // スネアの合いの手
    for (let k = 0; k < n; k++) { const t = r.pick([8, 20, 32, 44, 44, 16, 28, 40]); if (!d.snare.some(e => e.t === T + t)) d.snare.push({ t: T + t, d: 4, p: "snareSoft", v: 0.3 + r() * 0.3 + netsu * 0.2 }); }
    if (r.chance(0.08 + netsu * 0.15)) d.kick.push({ t: T + r.pick([8, 32, 44]), d: 4, p: "kickSoft", v: 0.75 });               // 落とす一発
    if (b === 0 && crash) d.crash.push({ t: T, d: 12, p: "cr", v: 0.5 + netsu * 0.3 });
  }
  return d;
}
function ume(r, T, nagasa, netsu) {               // フィルやドラムソロ: 三連と 8 分を太鼓に散らす
  const d = { ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
  for (let h = 0; h < nagasa / 12; h++) {
    const t0 = T + h * 12, kata = r.omomi([[[0, 4, 8], 3], [[0, 8], 3], [[0], 1], [[0, 3, 6, 9], 0.6 + netsu], [[8], 0.8], [[4, 8], 1]]);
    for (const k of kata) {
      const doko = r.omomi([["snare", 6], ["tom", 1.5], ["kick", 1.2]]);
      const p = doko === "snare" ? "snareSoft" : doko === "kick" ? "kickSoft" : r.pick(["ht", "mt", "lt"]);
      d[doko].push({ t: t0 + k, d: 3, p, v: Math.min(1, (k === 0 ? 0.8 : 0.5) + r() * 0.25 + netsu * 0.1) });
    }
    if (h % 2 === 1) d.hat.push({ t: t0, d: 4, p: "hh", v: 0.6 });
  }
  return d;
}

// ---- 曲の進行表: どのコーラスで誰が何をするか ----
export function shinkou(kyoku, r) {
  const n = kyoku.nagasa, mijikai = n <= 16, yaku = [];
  const kai = (x) => mijikai ? x : Math.max(1, Math.round(x / 2));
  for (let k = 0; k < (n === 12 ? 2 : 1); k++) yaku.push({ shu: "tema", netsu: 0.35 + k * 0.1, kai: k });
  const junban = r.chance(0.5) ? ["vib", "pno"] : ["pno", "vib"];
  for (const dare of junban) { const m = kai(r.int(2, 4)); for (let k = 0; k < m; k++) yaku.push({ shu: "solo", dare, netsu: 0.4 + 0.55 * (k + 0.5) / m, kai: k, zen: m }); }
  if (r.chance(0.7)) for (let k = 0; k < (n === 12 ? 2 : 1); k++) yaku.push({ shu: "yon", netsu: 0.85, kai: k });
  yaku.push({ shu: "ato", netsu: 0.6, kai: 0 });
  return yaku;
}
const YAKU_NA = { tema: "テーマ", solo: "ソロ", yon: "4 小節交換", ato: "後テーマ", owari: "終わり", hajime: "入り" };
export const yakuNa = (y) => y.shu === "solo" ? `${y.dare === "vib" ? "ビブラフォン" : "ピアノ"}のソロ ${y.kai + 1}/${y.zen}` : YAKU_NA[y.shu];

// 1 コーラスぶんの演奏。返すのは楽器ごとの音の並び(位置は 0 小節目から)
export function ensou(kyoku, yaku, r, jou) {
  const n = kyoku.nagasa, netsu = yaku.netsu; const tr = { pnoL: [], vib: [], pno: [], pnoR: [], bass: [], ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
  const tasu = (na, oto, zure = 0) => { for (const e of oto) tr[na].push({ ...e, t: e.t + zure }); };
  const dr = (d) => { for (const k in d) tasu(k, d[k]); };
  const tema = (netsuV) => { let bar = 0; const kazu = {}; for (const na of kyoku.buNa) kazu[na] = (kazu[na] || 0);
    const junban = []; for (let i = 0; i < n;) { const na = kyoku.buNa[i]; const len = kyoku.buNa.filter(x => x === na).length / [...kyoku.kata.jun].filter(x => x === na).length; junban.push([na, i, len]); i += len; }
    for (const [na, i] of junban) tasu("vib", kyoku.tema[na].map(e => ({ ...e, v: e.v * (0.9 + netsuV * 0.2), yurui: 0.012 })), i * 48); void bar; };
  const owariFill = [n - 1];
  if (yaku.shu === "tema" || yaku.shu === "ato") {
    tema(netsu);
    const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu, mae: jou.mae, usui: 0.15 }); jou.mae = b.mae; tasu("pno", b.oto);
    const futatsu = yaku.shu === "tema" && yaku.kai === 0 && !kyoku.kata.modal;
    tasu("bass", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, futatsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: owariFill, crash: true }));
  } else if (yaku.shu === "solo") {
    if (yaku.dare === "vib") {
      tasu("vib", senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 58, hi: 86, netsu, blues: !!kyoku.kata.blues, p: jou.vib, yurui: 0.014 }));
      const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu, mae: jou.mae, usui: 0.1 }); jou.mae = b.mae; tasu("pno", b.oto);
    } else {                                      // ピアノ: 右手が旋律、左手は 2 音の薄い押さえ
      tasu("pno", senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 62, hi: 91, netsu, blues: !!kyoku.kata.blues, p: jou.pno, yurui: 0.01 }));
      const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu: netsu * 0.6, mae: jou.mae, kazu: 2, usui: 0.35 }); jou.mae = b.mae; tasu("pnoL", b.oto);
    }
    tasu("bass", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: yaku.kai === yaku.zen - 1 ? owariFill : (r.chance(0.5) ? owariFill : []), crash: yaku.kai === 0 }));
  } else if (yaku.shu === "yon") {                 // 4 小節ずつ、奏者とドラムが交代
    for (let i = 0, k = 0; i < n; i += 4, k++) {
      const haba = Math.min(4, n - i);
      if ((k + yaku.kai * (n / 4)) % 2 === 0) {
        const dare = (k >> 1) % 2 === 0 ? "vib" : "pno";
        tasu(dare, senritsu(kyoku, r, { hajime: i, nagasa: haba, lo: dare === "vib" ? 60 : 64, hi: dare === "vib" ? 86 : 91, netsu: 0.9, blues: !!kyoku.kata.blues, yasumi: 0.5, yurui: 0.012 }));
        const b = bansou(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.7, mae: jou.mae, kazu: dare === "vib" ? 4 : 2, usui: 0.3 }); jou.mae = b.mae; tasu(dare === "vib" ? "pno" : "pnoL", b.oto);
        tasu("bass", bass(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, p: jou.bass }));
        const d = drums(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, crash: true }); dr(d);
      } else dr(ume(r, i * 48, haba * 48, 0.9));
    }
  }
  if (tr.pnoL) { tr.pno.push(...tr.pnoL); delete tr.pnoL; }
  jou.bass = tr.bass.length ? tr.bass[tr.bass.length - 1].p[0] : jou.bass;
  jou.vib = tr.vib.length ? tr.vib[tr.vib.length - 1].p[0] : jou.vib; jou.pno = 76;
  return tr;
}

// 曲の終わり(2 小節): 最後の和音を全員で鳴らして響かせる
export function owari(kyoku, r) {
  const tr = { vib: [], pno: [], pnoR: [], bass: [], ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
  const root = kyoku.key, q = kyoku.kata.blues && kyoku.kata.shu === "major" ? "7" : kyoku.kata.shu === "minor" ? "m6" : "6";
  const c = { root, q }, ns = osae(c, 56, 4);
  tr.pnoR.push({ t: 0, d: 90, p: [chikai([0], root, 43), ...ns, ns[1] + 12], v: 0.75 });
  tr.vib.push({ t: 0, d: 90, p: [chikai(SHITSU[q].t, root, 77)], v: 0.7, ring: true });
  tr.bass.push({ t: 0, d: 80, p: [chikai([0], root, 36)], v: 0.9 });
  tr.crash.push({ t: 0, d: 48, p: "cr", v: 0.8 }); tr.kick.push({ t: 0, d: 4, p: "kickSoft", v: 0.8 });
  for (let k = 0; k < 9; k++) tr.ride.push({ t: 4 + k * 4, d: 4, p: "rd", v: 0.5 - k * 0.04 });
  return tr;
}
// 次の曲への入り(1 小節): ドラムだけの呼び込み
export function hairi(kyoku, r) {
  const tr = { vib: [], pno: [], pnoR: [], bass: [], ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
  const d = ume(r, 0, 48, 0.6); for (const k in d) tr[k].push(...d[k]);
  tr.hat.push({ t: 12, d: 4, p: "hh", v: 0.8 }, { t: 36, d: 4, p: "hh", v: 0.8 });
  return tr;
}

// ---- walzer の曲に書き出す ----
export const GAKKI = ["vib", "pno", "pnoR", "bass", "ride", "hat", "kick", "snare", "tom", "crash"];
const OTO_NA = (m) => ["c", "db", "d", "eb", "e", "f", "gb", "g", "ab", "a", "bb", "b"][mod(m, 12)] + (Math.floor(m / 12) - 1);
const suu = (x) => { const s = (Math.round(x * 1000) / 1000).toString(); return s.startsWith("0.") ? s.slice(1) : s.startsWith("-0.") ? "-" + s.slice(2) : s; };

// 1 小節ぶんの音を、長さの重みつきの並びにする。返すのは {oto, tsuyosa, zure}。同じ形の 3 本の文字列になる
export function shousetsuMoji(es, haku, swing) {
  es = es.filter(e => e.t >= 0 && e.t < 48).sort((a, b) => a.t - b.t);
  const o = [], v = [], z = []; let ima = 0, vm = ".5";
  const oku = (a, b, c, w) => { if (w <= 0) return; const k = w === 1 ? "" : "@" + w; o.push(a + k); v.push(b + k); z.push(c + k); };
  for (let i = 0; i < es.length; i++) {
    const e = es[i]; if (e.t < ima) continue;
    oku("~", vm, "0", e.t - ima);
    const tsugi = es.slice(i + 1).find(x => x.t > e.t)?.t ?? 48, w = Math.max(1, Math.min(e.d, tsugi - e.t, 48 - e.t));
    const na = typeof e.p === "string" ? e.p : e.p.length > 1 ? "[" + e.p.map(OTO_NA).join(",") + "]" : OTO_NA(e.p[0]);
    let zr = (e.yurui || 0) + (e.n || 0);
    if (e.t % 12 === 8) zr += (swing - 2 / 3) * haku;                // 裏拍をテンポに合った位置へ寄せる
    vm = suu(e.v); oku(na, vm, suu(zr), w); ima = e.t + w;
  }
  oku("~", vm, "0", 48 - ima);
  return { oto: o.join(" "), tsuyosa: v.join(" "), zure: z.join(" ") };
}

const NEIRO = {                                   // 楽器ごとの鳴らし方
  vib: (s) => `note(${s.oto}).sound("vibraphone").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.5).gain(.62).pan(.62).room(.2)`,
  pno: (s) => `note(${s.oto}).sound("grand").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.18).gain(.5).pan(.38).room(.16)`,
  pnoR: (s) => `note(${s.oto}).sound("grand").velocity(${s.tsuyosa}).gain(.55).pan(.4).room(.25)`,
  bass: (s) => `note(${s.oto}).sound("gm_acoustic_bass").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.09).gain(.95).lpf(1800).room(.05)`,
  ride: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.3).hpf(500).pan(.56).room(.12)`,
  hat: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(.3).hpf(2000).pan(.44).room(.08)`,
  kick: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(.5).lpf(2500).room(.06)`,
  snare: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.42).lpf(7000).pan(.47).room(.14)`,
  tom: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(.24).hpf(150).lpf(3200).pan(.55).room(.14)`,   // タムは軽く小さく(持ち主の耳で重すぎた)
  crash: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(.28).pan(.6).room(.2)`,
};

// 輪(小節の並び)を walzer の曲の文字列にする。wa[楽器][小節番号] = その小節の音の並び(位置は小節の頭から)
export function kaku(wa, bars, tempo, swing, dai = "Combo") {
  const haku = 60 / tempo, gyou = [];
  for (const g of GAKKI) {
    const m = { oto: [], tsuyosa: [], zure: [] }; let aru = false;
    for (let b = 0; b < bars; b++) { const es = wa[g]?.[b] || []; if (es.length) aru = true; const s = shousetsuMoji(es, haku, swing); for (const k in m) m[k].push("[" + s[k] + "]"); }
    if (!aru) continue;
    const s = Object.fromEntries(Object.entries(m).map(([k, a]) => [k, '"<' + a.join(" ") + '>"']));
    gyou.push(`const ${g} = ${NEIRO[g](s)};`);
  }
  const na = gyou.map(l => l.split(" ")[1]);
  return `// ${dai}\n${gyou.join("\n")}\nexport default song({ title: ${JSON.stringify(dai)}, bpm: ${tempo}, bars: ${bars}, each: (t) => t.roomsize(1.5), master: { gain: 1.1, ceiling: -1 } }, { ${na.join(", ")} });\n`;
}

// コーラスの音の並びを、小節ごとに分けて輪へ入れる
export function ireru(wa, tr, hajimeBar, nagasa, WA) {
  for (const g of GAKKI) { wa[g] ??= []; for (let b = 0; b < nagasa; b++) wa[g][mod(hajimeBar + b, WA)] = []; }
  for (const g of GAKKI) for (const e of tr[g] || []) {
    const b = Math.floor(e.t / 48); if (b < 0 || b >= nagasa) continue;
    wa[g][mod(hajimeBar + b, WA)].push({ ...e, t: e.t - b * 48 });
  }
}
