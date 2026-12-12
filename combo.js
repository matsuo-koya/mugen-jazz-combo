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

// 編成。quartet = ビブラフォン・ピアノ・ベース・ドラム、trio = ピアノ・ベース・ドラム
export const HENSEI = { quartet: { na: "カルテット", shu: "vib" }, trio: { na: "ピアノトリオ", shu: "pno" }, organ: { na: "オルガントリオ", shu: "org" } };
export function tsukuruKyoku(r, mae, hensei = null) {   // 新しい曲: 型・調・速さ・題・テーマ。hensei を渡さなければ曲ごとに選ぶ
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
  kyoku.hensei = HENSEI[hensei] ? hensei : r.omomi([["quartet", 4], ["trio", 3], ["organ", 3]]); kyoku.henseiNa = HENSEI[kyoku.hensei].na;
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
// ピアノの押さえ方(根音抜き、下から。根音からの半音)。同じ和音が続いても形を替えられるよう、転回とテンションの違う形を並べる。
// 9 = 14、11 = 17、13 = 21。属七は 9 と 13、オルタードは b9 #9 b13、短七は 9 と 11、減七は半音下から寄せる全音上の音
const OSAE = {
  maj7: [[4, 7, 11, 14], [11, 14, 16, 19], [4, 9, 11, 14], [9, 14, 16, 19], [7, 11, 14, 16], [11, 14, 16, 21], [14, 16, 19, 23], [4, 9, 14, 19]],
  "6": [[4, 7, 9, 14], [9, 14, 16, 19], [7, 9, 14, 16], [4, 9, 14, 19], [14, 16, 19, 21], [9, 14, 16, 23]],
  "7": [[4, 9, 10, 14], [10, 14, 16, 21], [10, 14, 16, 19], [4, 10, 14, 19], [9, 10, 14, 16], [4, 10, 14, 21], [14, 16, 21, 22], [4, 9, 10, 15]],
  "7b9": [[4, 9, 10, 13], [10, 13, 16, 21], [4, 7, 10, 13], [10, 13, 16, 19], [13, 16, 19, 22], [9, 10, 13, 16]],
  "7alt": [[4, 8, 10, 15], [10, 13, 16, 20], [10, 15, 16, 20], [4, 10, 13, 20], [8, 10, 13, 16], [4, 8, 10, 13], [15, 16, 20, 22]],
  m7: [[3, 7, 10, 14], [10, 14, 15, 19], [3, 5, 10, 14], [7, 10, 14, 15], [5, 10, 15, 19], [10, 15, 17, 19], [14, 15, 19, 22], [3, 10, 14, 17]],
  m6: [[3, 7, 9, 14], [9, 14, 15, 19], [7, 9, 14, 15], [3, 9, 14, 19], [14, 15, 19, 21], [9, 14, 15, 23]],
  m7b5: [[3, 6, 10, 12], [10, 12, 15, 18], [6, 10, 12, 15], [6, 10, 15, 17], [3, 6, 10, 17], [10, 15, 17, 18], [3, 8, 10, 12]],
  dim7: [[3, 6, 9, 12], [9, 12, 15, 18], [6, 9, 12, 15], [3, 6, 9, 14], [6, 9, 14, 15], [9, 12, 15, 20], [3, 6, 11, 12]],
};
// いちばん近い形を選ぶだけだと、同じ和音が続く間ずっと同じ形になる。和音が同じなら前と違う形にし、いちばん上の音を
// 一方向へ少しずつ動かして(端で折り返す)、伴奏にも上の線ができるようにする。和音が変わるときは上の音を近くへつなぐ。
function osae(c, mae, kazu = 4, r = null, jou = null) {
  const kagi = c.root + ":" + c.q, onaji = jou && jou.kagi === kagi, kouho = [];
  OSAE[c.q].forEach((kata, ban) => { for (const okt of [36, 48, 60]) {
    const ns = kata.map(iv => c.root + okt + iv), soko = ns[0], ue = ns[3];
    if (soko < 48 || soko > 65 || ue > 82 || ue < 62) continue;
    if (onaji && ns.join() === jou.ns.join()) continue;
    let ten = Math.abs(soko - (mae ?? 56)) * 0.5 + (r ? r() * 3 : ban * 0.3) - kata.filter(iv => !SHITSU[c.q].t.includes(iv % 12)).length * 1.3;   // テンションの多い形を好む
    if (jou && jou.ns) { const d = ue - jou.ue;
      if (onaji) { ten += d === 0 ? 5 : 0; ten += d * jou.muki < 0 ? 2.5 : 0; ten += Math.abs(d) > 5 ? (Math.abs(d) - 5) * 1.2 : 0; ten += ban === jou.ban ? 3 : 0; }
      else ten += Math.abs(d) * 0.7 + (Math.abs(d) > 4 ? 2 : 0); }
    kouho.push({ ns, ten, ban });
  } });
  kouho.sort((a, b) => a.ten - b.ten);
  const e = kouho[0] || { ns: OSAE[c.q][0].map(iv => c.root + 48 + iv), ban: 0 }, yoi = e.ns;
  if (jou) { const ue = yoi[3]; let muki = jou.muki || (r && r.chance(0.5) ? -1 : 1); if (ue >= 78) muki = -1; else if (ue <= 66) muki = 1; else if (r && r.chance(0.15)) muki = -muki;
    Object.assign(jou, { kagi, ns: yoi, ue, ban: e.ban, muki }); }
  if (kazu >= 4) return yoi;
  // 薄い押さえ(ソロの左手など): 3 度と 7 度(6 度)を残す。たまに上のテンションを足す
  const s = SHITSU[c.q], michi = yoi.filter(p => { const iv = mod(p - c.root, 12); return iv === s.t[1] || iv === s.t[3]; }).slice(0, 2);
  const ni = michi.length === 2 ? michi : [yoi[0], yoi[2]], tn = yoi.filter(p => !s.t.includes(mod(p - c.root, 12))).pop() ?? yoi[3];
  return kazu === 3 || (r && r.chance(0.6)) ? [...new Set([...ni, tn])].sort((a, b) => a - b) : ni;
}
const KIZAMI = [                                  // 伴奏の刻み(位置, 長さ)。36 以降の音は次の小節の和音を先取りする
  [[0, 8], [20, 10]], [[8, 6], [32, 8]], [[20, 8], [44, 4]], [[0, 20]], [[12, 8], [44, 4]], [[8, 12]], [[0, 8], [20, 6], [36, 8]], [[32, 10]], [], [[44, 4]],
];
function bansou(kyoku, r, o) {
  const { hajime, nagasa, netsu, kazu = 4, usui = 0 } = o; const oto = [], jou = {}; let mae = o.mae ?? 56, kz = r.pick(KIZAMI);
  for (let b = 0; b < nagasa; b++) {
    const bar = hajime + b;
    if (b % 2 === 0 || r.chance(0.5)) kz = r.chance(usui) ? [] : r.pick(KIZAMI);
    for (const [t, d] of kz) {
      const saki = t >= 44, c = saki ? waon(kyoku, bar + 1, 0) : waon(kyoku, bar, Math.floor(t / 12));
      const ns = osae(c, mae, kazu, r, jou); mae = jou.ns[0];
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
  const trio = kyoku.hensei === "trio", organ = kyoku.hensei === "organ", junban = trio ? ["pno"] : (r.chance(0.5) ? [0, 1] : [1, 0]).map(i => (organ ? ["org", "gtr"] : ["vib", "pno"])[i]);
  for (const dare of junban) { const m = kai(trio ? r.int(3, 5) : r.int(2, 4)); for (let k = 0; k < m; k++) yaku.push({ shu: "solo", dare, netsu: 0.4 + 0.55 * (k + 0.5) / m, kai: k, zen: m }); }
  // ベースのソロ: トリオではほぼ毎回、カルテットではときどき。音量を落として聴かせる所なので熱は低い
  if (!organ && r.chance(trio ? 0.85 : 0.4)) { const m = mijikai ? r.int(1, 2) : 1; for (let k = 0; k < m; k++) yaku.push({ shu: "solo", dare: "bass", netsu: 0.3 + 0.15 * k, kai: k, zen: m }); }
  if (r.chance(0.7)) for (let k = 0; k < (n === 12 ? 2 : 1); k++) yaku.push({ shu: "yon", netsu: 0.85, kai: k });
  yaku.push({ shu: "ato", netsu: 0.6, kai: 0 });
  return yaku;
}
const YAKU_NA = { tema: "テーマ", solo: "ソロ", yon: "4 小節交換", ato: "後テーマ", owari: "終わり", hajime: "入り" };
export const yakuNa = (y) => y.shu === "solo" ? `${{ vib: "ビブラフォン", pno: "ピアノ", bass: "ベース", org: "オルガン", gtr: "ギター" }[y.dare]}のソロ ${y.kai + 1}/${y.zen}` : YAKU_NA[y.shu];
// 4 小節交換で、b 小節目を弾いているのは誰か(vib / pno / drums)
export const yonDare = (kyoku, yaku, b) => { const k = Math.floor(b / 4); if ((k + yaku.kai * (kyoku.nagasa / 4)) % 2 !== 0) return "drums"; const ato = (k >> 1) % 2 !== 0;
  return kyoku.hensei === "organ" ? (ato ? "gtr" : "org") : kyoku.hensei === "trio" || ato ? "pno" : "vib"; };

// ---- オルガントリオ(オルガン・ギター・ドラム)。ベース奏者はいない。オルガンの左手がベースを歩く ----
// 同時に鳴る声部は必ず別のパートにする: org = 右手の旋律、orgL = 右手の和音、orgP = 打鍵の瞬間だけ鳴る 3 倍音、orgC = 接点の音、orgB = 左手のベース
// ソロの線に 2 音・3 音を織り交ぜる。句(休みで区切られたまとまり)ごとに弾き方を決めるので、気まぐれではなく意図した変化に聞こえる。
//   tan = 単音のまま / futatsu = 長めの音と拍の頭に 3 度か 6 度下を重ねる / mitsu = 長めの音と句の終わりを和音の音 3 つで突く / oct = 句まるごとオクターブ(ギターだけ)
// 重ねる音は旋律の下に置く(旋律がいちばん上で聞こえる)。音階の外の経過音には重ねない
function kasaneru(oto, kyoku, r, { soko, oct = false, netsu = 0.5, tsuyosa = 1, tan = 0, osoi = false }) {   // tan = 単音の句を増やす重み、osoi = 重ねるのはゆっくりした音だけ(ピアノ)
  const es = oto.map(e => ({ ...e, v: e.v * tsuyosa })).sort((a, b) => a.t - b.t), ku = []; let ima = null, owari = -99;
  for (const e of es) { if (!ima || e.t - owari >= 6) { ima = []; ku.push(ima); } ima.push(e); owari = e.t + e.d; }
  let octNokori = 0;                              // オクターブ奏法は 1 句だけでなく、始めたら 2〜3 句続ける(ひとまとまりの場面になる)
  for (const k of ku) {
    let te = octNokori > 0 ? "oct" : r.omomi([["tan", 4.2 - netsu + tan], ["futatsu", 2.4 + netsu], ["mitsu", 1.2 + netsu], ["oct", oct ? 0.3 + netsu * 0.35 : 0]]);
    if (te === "oct") octNokori = octNokori > 0 ? octNokori - 1 : osoi ? 0 : r.int(1, 2);
    const haba = r.chance(0.6) ? 2 : 5;   // 3 度(2 つ下)か 6 度(5 つ下)
    k.forEach((e, i) => {
      const p = e.p[0], c = waon(kyoku, Math.floor(e.t / 48), Math.floor((e.t % 48) / 12)), s = SHITSU[c.q], saigo = i === k.length - 1, nagai = e.d >= 8;
      const hayai = e.d < 8 || (i + 1 < k.length && k[i + 1].t - e.t < 8) || (i > 0 && e.t - k[i - 1].t < 8);   // 8 分音符が続く速い動きの中の音
      if (osoi && hayai && (te === "oct" || (te === "futatsu" && e.d < 8))) return;                              // ピアノ: 速いパッセージにオクターブや重ねを続けない
      if (te === "oct") { if (p - 12 >= soko) { e.p = [p - 12, p]; e.kasane = true; e.oct = true; e.v *= 0.84; } return; }
      if (!s.sc.includes(mod(p - c.root, 12))) return;
      let shita = null;
      if (te === "futatsu" && (nagai || e.t % 12 === 0)) { let q = p; for (let j = 0; j < haba; j++) q = tonari(s.sc, c.root, q, -1); shita = [q]; }
      else if ((te === "mitsu" && (nagai || saigo)) || (te === "tan" && saigo && nagai && r.chance(0.3))) { const a = tonari(s.t, c.root, p, -1), b = tonari(s.t, c.root, a, -1); shita = te === "tan" && r.chance(0.5) ? [a] : [b, a]; }
      if (shita && shita[0] >= soko && p - shita[0] <= 12 && p - shita[shita.length - 1] >= (shita.length === 1 ? 3 : 2)) /* 2 度でぶつかる重ねは避ける */ { e.p = [...shita, p]; e.kasane = true; e.v *= shita.length === 2 ? 0.72 : 0.84; }   // 重ねたぶん大きくなるので 1 音ずつは弱く
    });
  }
  return es;
}
const orgKazari = (tr) => {                       // ハモンドのパーカッションは、前の音を離してから弾いた音にだけ付く
  const es = [...tr.org].sort((a, b) => a.t - b.t); let owari = -99;
  for (const e of es) { if (e.t - owari >= 1) tr.orgP.push({ t: e.t, d: 6, p: e.p, v: Math.min(1, e.v * 0.9), yurui: e.yurui }); tr.orgC.push({ t: e.t, d: 1, p: "white", v: 0.5, yurui: e.yurui }); owari = e.t + e.d; }
};
// ギターの和音は弦ごとに別のパートへばらし、弦から弦へ 10〜18 ミリ秒ずつ遅らせて鳴らす(同時に鳴らすと鍵盤で弾いたように聞こえる)。
// 表拍は低い弦から(ダウン)、裏拍は高い弦から(アップ)が基本。アップではいちばん低い弦を抜くことがある。強さは先に当たる弦ほど強く、全体の幅は狭める
// 単音の弾き方は slowhand-infinity から: フレーズの頭(休みのあと)は半音か全音下から滑り込む、長い音は揺らす(低い巻き弦ほど浅い)、音の頭にピックの音。
// 和音もときどき 1 フレット下から滑り込む
const GTR = ["gtr", "gtr2", "gtr3", "gtr4"];
const GTR_SOLO_V = 0.8;   // ソロは歪みへ強く押し込む(os)ぶん、強さを少し戻して大きさを保つ
export let GTR_GAIN = ".2";
export const setGtrGain = (g) => { GTR_GAIN = String(g); };
function gtrBarasu(tr, r) {
  const moto = [...tr.gtr].sort((a, b) => a.t - b.t); for (const g of GTR) tr[g] = []; tr.gtrP = []; tr.gtrQ = []; let owari = -99, mae = null, maeSoko = null, maeWaon = null;
  const pikku = (e, v) => tr.gtrP.push({ t: e.t, d: 1, p: "white", v, yurui: e.yurui });
  const kyu = (e) => { if (e.t >= 1) tr.gtrQ.push({ t: e.t - 1, d: 2, p: "pink", v: 0.4 + r() * 0.3, yurui: e.yurui }); };   // 左手が巻き弦を滑る音。位置を大きく移る直前に
  for (const e of moto) {
    if (e.p.length === 1) {
      const p = e.p[0], atama = !mae || e.t - owari >= 6, iv = mae ? p - mae.p[0] : 0, tsunagi = mae && Math.abs(e.t - (mae.t + mae.d)) <= 1;
      const hammer = tsunagi && Math.abs(iv) >= 1 && Math.abs(iv) <= 2 && r.chance(0.4);        // 隣の音へはピックを使わず、左手だけで叩く/引っかける
      const kazari = !hammer && !atama && e.t % 12 === 0 && r.chance(0.12);                        // 拍の頭の音に、下の音から素早く叩き上げる飾り
      const sl = hammer ? -iv : atama && r.chance(0.4) ? r.pick([-1, -1, -2]) : kazari ? r.pick([-1, -2]) : 0;
      if (!hammer) pikku(e, 0.35 + 0.4 * Math.min(1, e.v)); if (mae && !atama && Math.abs(iv) >= 5 && r.chance(0.35)) kyu(e);
      tr.gtr.push({ ...e, os: 4.5, v: (0.5 + 0.38 * Math.min(1, e.v)) * (hammer ? 0.8 : 1) * GTR_SOLO_V, sl, sd: hammer || kazari ? 0.02 : 0.08, rl: e.d <= 6 ? 0.08 : 0.22,
        vb: e.d >= 12 ? (0.1 + r() * 0.1) * (p < 52 ? 0.5 : p < 59 ? 0.75 : 1) : 0 });
      owari = e.t + e.d; mae = e; continue; }
    // 和音。細かく刻むときは弦の間をほぼ詰めて短く切り、歯切れよく。長く伸ばすときはゆっくり鳴らし下ろして響かせる。間の幅は毎回変える
    const ps = [...e.p].sort((a, b) => a - b).slice(0, 4), n = ps.length, solo = !!e.kasane, kizami = !solo && e.d <= 8, nagai = !solo && e.d >= 14;
    // 短い間に続くカッティングは、右手が振り子のように往復するのでダウンとアップが交互になる
    const tsuzuki = !solo && maeWaon !== null && e.t - maeWaon.t <= 8, down = solo ? true : tsuzuki ? !maeWaon.down : e.t % 12 !== 8 ? !r.chance(0.12) : r.chance(0.3); maeWaon = { t: e.t, down };
    const ma = kizami ? 0.0012 + r() * 0.002 : nagai ? 0.005 + r() * 0.007 : 0.0025 + r() * 0.003;
    const nuku = !down && n === 4 && r.chance(0.35), kazu = nuku ? n - 1 : n, tsuyosa = solo ? (0.5 + 0.38 * Math.min(1, e.v)) * GTR_SOLO_V * 0.9 : (0.46 + 0.3 * Math.min(1, e.v) + (kizami ? 0.08 : 0)) * 0.72;   // 伴奏はオルガンの上鍵盤を隠さない強さに
    const d = kizami ? Math.max(2, Math.round(e.d * 0.5)) : nagai ? e.d + 4 : e.d, rl = solo ? (e.d <= 6 ? 0.08 : 0.2) : kizami ? 0.04 : nagai ? 0.35 : 0.16, suberu = !kizami && r.chance(solo ? 0.25 : 0.15) ? -1 : 0;
    pikku(e, e.oct ? 0.2 : (kizami ? 0.6 : 0.4) + 0.3 * Math.min(1, e.v)); if (maeSoko !== null && Math.abs(ps[0] - maeSoko) >= 3 && r.chance(0.25)) kyu(e); maeSoko = ps[0];
    ps.forEach((p, i) => { if (nuku && i === 0) return;
      const jun = down ? i - (nuku ? 1 : 0) : n - 1 - i;                                   // 何番目に当たる弦か
      tr[GTR[i]].push({ ...e, d, p: [p], os: solo ? 3.2 : 2, sl: suberu, sd: 0.08, rl, v: Math.min(1, tsuyosa * (1 - 0.07 * jun) * (0.96 + r() * 0.08)), yurui: (e.yurui || 0) + (jun - (kazu - 1) / 2) * ma + (r() - 0.5) * 0.0015 }); });
    mae = null;
  }
}
function ensouOrgan(kyoku, yaku, r, jou) {
  const n = kyoku.nagasa, netsu = yaku.netsu, tr = Object.fromEntries(GAKKI.map(g => [g, []]));
  const tasu = (na, oto, zure = 0) => { for (const e of oto) tr[na].push({ ...e, t: e.t + zure }); }, dr = (d) => { for (const k in d) tasu(k, d[k]); };
  const gtrBansou = (o) => { const b = bansou(kyoku, r, { kazu: 4, mae: jou.mae, ...o }); jou.mae = b.mae; return b.oto; };          // ギターは 4 音で短く刻む
  const orgBansou = (o) => { const b = bansou(kyoku, r, { kazu: 4, mae: jou.mae, ...o }); jou.mae = b.mae; return b.oto.map(e => ({ ...e, d: Math.round(e.d * 1.8), v: e.v * 0.85 })); };   // オルガンは伸ばす
  const owariFill = [n - 1], blues = !!kyoku.kata.blues;
  if (yaku.shu === "tema" || yaku.shu === "ato") {
    const junban = []; for (let i = 0; i < n;) { const na = kyoku.buNa[i], len = kyoku.buNa.filter(x => x === na).length / [...kyoku.kata.jun].filter(x => x === na).length; junban.push([na, i]); i += len; }
    for (const [na, i] of junban) tasu("org", kyoku.tema[na].map(e => ({ ...e, v: e.v * (0.9 + netsu * 0.2), yurui: 0.01 })), i * 48);
    tasu("gtr", gtrBansou({ hajime: 0, nagasa: n, netsu, usui: 0.15 }));
    tasu("orgB", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, futatsu: yaku.shu === "tema" && yaku.kai === 0 && !kyoku.kata.modal, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: owariFill, crash: true }));
  } else if (yaku.shu === "solo") {
    if (yaku.dare === "org") { tasu("org", kasaneru(senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 55, hi: 88, netsu, blues, p: jou.org, yurui: 0.01 }), kyoku, r, { soko: 58, netsu, tsuyosa: 0.75 /* オルガンのソロはテーマより大きくなりすぎるので抑える */ })); tasu("gtr", gtrBansou({ hajime: 0, nagasa: n, netsu, usui: 0.12 })); }
    else { tasu("gtr", kasaneru(senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 52, hi: 81, netsu, blues, p: jou.gtr, yurui: 0.012 }), kyoku, r, { soko: 45, oct: true, netsu })); tasu("orgL", orgBansou({ hajime: 0, nagasa: n, netsu: netsu * 0.6, usui: 0.3 })); }
    tasu("orgB", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: yaku.kai === yaku.zen - 1 ? owariFill : (r.chance(0.5) ? owariFill : []), crash: yaku.kai === 0 }));
  } else if (yaku.shu === "yon") {
    for (let i = 0; i < n; i += 4) { const haba = Math.min(4, n - i), dare = yonDare(kyoku, yaku, i);
      if (dare === "drums") { dr(ume(r, i * 48, haba * 48, 0.9)); continue; }
      tasu(dare, kasaneru(senritsu(kyoku, r, { hajime: i, nagasa: haba, lo: dare === "org" ? 58 : 55, hi: dare === "org" ? 88 : 81, netsu: 0.9, blues, yasumi: 0.5, yurui: 0.012 }), kyoku, r, { soko: dare === "org" ? 58 : 45, oct: dare === "gtr", netsu: 0.9, tsuyosa: dare === "org" ? 0.75 : 1 }));
      if (dare === "org") tasu("gtr", gtrBansou({ hajime: i, nagasa: haba, netsu: 0.7, usui: 0.3 })); else tasu("orgL", orgBansou({ hajime: i, nagasa: haba, netsu: 0.5, usui: 0.3 }));
      tasu("orgB", bass(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, p: jou.bass })); dr(drums(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, crash: true })); }
  }
  // ギターは 1 本の列なので、単音の旋律と和音が同じコーラスで重ならないようにしてある(ソロなら旋律だけ、伴奏なら和音だけ)
  orgKazari(tr); gtrBarasu(tr, r);
  jou.bass = tr.orgB.length ? tr.orgB[tr.orgB.length - 1].p[0] : jou.bass; jou.org = 72; jou.gtr = 67;
  return tr;
}

// 1 コーラスぶんの演奏。返すのは楽器ごとの音の並び(位置は 0 小節目から)
export function ensou(kyoku, yaku, r, jou) {
  if (kyoku.hensei === "organ") return ensouOrgan(kyoku, yaku, r, jou);
  const n = kyoku.nagasa, netsu = yaku.netsu, trio = kyoku.hensei === "trio"; const tr = { pnoL: [], vib: [], pno: [], pnoR: [], bass: [], ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
  const tasu = (na, oto, zure = 0) => { for (const e of oto) tr[na].push({ ...e, t: e.t + zure }); };
  const dr = (d) => { for (const k in d) tasu(k, d[k]); };
  const tema = (netsuV) => { let bar = 0; const kazu = {}; for (const na of kyoku.buNa) kazu[na] = (kazu[na] || 0);
    const junban = []; for (let i = 0; i < n;) { const na = kyoku.buNa[i]; const len = kyoku.buNa.filter(x => x === na).length / [...kyoku.kata.jun].filter(x => x === na).length; junban.push([na, i, len]); i += len; }
    for (const [na, i] of junban) tasu(trio ? "pno" : "vib", kyoku.tema[na].map(e => ({ ...e, v: e.v * (0.9 + netsuV * 0.2), yurui: 0.012 })), i * 48); void bar; };
  const owariFill = [n - 1];
  if (yaku.shu === "tema" || yaku.shu === "ato") {
    tema(netsu);                                  // トリオではピアノの右手がテーマ、左手は 3 音の押さえ
    const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu: trio ? netsu * 0.8 : netsu, mae: jou.mae, usui: trio ? 0.2 : 0.15, kazu: trio ? 3 : 4 }); jou.mae = b.mae; tasu(trio ? "pnoL" : "pno", b.oto);
    const futatsu = yaku.shu === "tema" && yaku.kai === 0 && !kyoku.kata.modal;
    tasu("bass", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, futatsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: owariFill, crash: true }));
  } else if (yaku.shu === "solo" && yaku.dare === "bass") {   // ベースのソロ: 歩くのをやめて旋律を弾く。ピアノは薄く、ドラムは静かに。ビブラフォンは休む
    tasu("bass", senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 38, hi: 60, netsu: 0.35 + netsu * 0.5, blues: !!kyoku.kata.blues, p: 48, yasumi: 0.8, yurui: 0.01 }).map(e => ({ ...e, v: Math.min(1, e.v * 1.2 + 0.1) })));
    const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu: 0.15, mae: jou.mae, kazu: 3, usui: 0.5 }); jou.mae = b.mae; tasu("pno", b.oto);
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu: 0.12, fill: yaku.kai === yaku.zen - 1 ? owariFill : [], crash: false }));
  } else if (yaku.shu === "solo") {
    if (yaku.dare === "vib") {
      tasu("vib", senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 58, hi: 86, netsu, blues: !!kyoku.kata.blues, p: jou.vib, yurui: 0.014 }));
      const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu, mae: jou.mae, usui: 0.1 }); jou.mae = b.mae; tasu("pno", b.oto);
    } else {                                      // ピアノ: 右手が旋律、左手は 2 音の薄い押さえ
      tasu("pno", kasaneru(senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 62, hi: 91, netsu, blues: !!kyoku.kata.blues, p: jou.pno, yurui: 0.01 }), kyoku, r, { soko: 52, oct: true, netsu, tsuyosa: 0.92, tan: 4, osoi: true }));   // ピアノの右手も 3 度・6 度、3 音、オクターブを織り交ぜる
      const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu: netsu * 0.6, mae: jou.mae, kazu: 2, usui: 0.35 }); jou.mae = b.mae; tasu("pnoL", b.oto);
    }
    tasu("bass", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: yaku.kai === yaku.zen - 1 ? owariFill : (r.chance(0.5) ? owariFill : []), crash: yaku.kai === 0 }));
  } else if (yaku.shu === "yon") {                 // 4 小節ずつ、奏者とドラムが交代
    for (let i = 0, k = 0; i < n; i += 4, k++) {
      const haba = Math.min(4, n - i);
      if ((k + yaku.kai * (n / 4)) % 2 === 0) {
        const dare = yonDare(kyoku, yaku, i);
        { const sen = senritsu(kyoku, r, { hajime: i, nagasa: haba, lo: dare === "vib" ? 60 : 64, hi: dare === "vib" ? 86 : 91, netsu: 0.9, blues: !!kyoku.kata.blues, yasumi: 0.5, yurui: 0.012 }); tasu(dare, dare === "pno" ? kasaneru(sen, kyoku, r, { soko: 52, oct: true, netsu: 0.9, tsuyosa: 0.92, tan: 4, osoi: true }) : sen); }
        const b = bansou(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.7, mae: jou.mae, kazu: dare === "vib" ? 4 : 2, usui: 0.3 }); jou.mae = b.mae; tasu(dare === "vib" ? "pno" : "pnoL", b.oto);
        tasu("bass", bass(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, p: jou.bass }));
        const d = drums(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, crash: true }); dr(d);
      } else dr(ume(r, i * 48, haba * 48, 0.9));
    }
  }
  // 左手は pnoL のまま別のパートで鳴らす。1 つのパートは 1 本の列なので、旋律と混ぜると旋律が鳴っている間の和音が全部落ちる
  jou.bass = yaku.dare === "bass" ? 40 : tr.bass.length ? tr.bass[tr.bass.length - 1].p[0] : jou.bass;
  jou.vib = tr.vib.length ? tr.vib[tr.vib.length - 1].p[0] : jou.vib; jou.pno = 76;
  return tr;
}

// 曲の終わり(2 小節): 最後の和音を全員で鳴らして響かせる
export function owari(kyoku, r) {
  const tr = { vib: [], pno: [], pnoR: [], bass: [], ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
  const root = kyoku.key, q = kyoku.kata.blues && kyoku.kata.shu === "major" ? "7" : kyoku.kata.shu === "minor" ? "m6" : "6";
  const c = { root, q }, ns = osae(c, 56, 4);
  if (kyoku.hensei === "organ") {
    tr.orgL = [{ t: 0, d: 90, p: [...ns, ns[1] + 12], v: 0.7 }]; tr.orgB = [{ t: 0, d: 86, p: [chikai([0], root, 36)], v: 0.9 }]; tr.gtr = [{ t: 0, d: 90, p: ns.map(p => p - (ns[0] > 58 ? 12 : 0)), v: 0.7 }];
    tr.org = [{ t: 0, d: 90, p: [chikai(SHITSU[q].t, root, 79)], v: 0.7 }];
    tr.crash.push({ t: 0, d: 48, p: "cr", v: 0.8 }); tr.kick.push({ t: 0, d: 4, p: "kickSoft", v: 0.8 }); for (let k = 0; k < 9; k++) tr.ride.push({ t: 4 + k * 4, d: 4, p: "rd", v: 0.5 - k * 0.04 });
    gtrBarasu(tr, r); for (const g of GTR) for (const e of tr[g]) e.yurui = (e.yurui || 0) * 1.6;   // 終わりの和音はゆっくり鳴らし下ろす
    return tr;
  }
  tr.pnoR.push({ t: 0, d: 90, p: [chikai([0], root, 43), ...ns, ns[1] + 12], v: 0.75 });
  if (kyoku.hensei === "trio") tr.pno.push({ t: 0, d: 90, p: [chikai(SHITSU[q].t, root, 79)], v: 0.7 }); else tr.vib.push({ t: 0, d: 90, p: [chikai(SHITSU[q].t, root, 77)], v: 0.7, ring: true });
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
export const GAKKI = ["vib", "pno", "pnoL", "pnoR", "bass", "org", "orgL", "orgP", "orgC", "orgB", "gtr", "gtr2", "gtr3", "gtr4", "gtrP", "gtrQ", "ride", "hat", "kick", "snare", "tom", "crash"];
const OTO_NA = (m) => ["c", "db", "d", "eb", "e", "f", "gb", "g", "ab", "a", "bb", "b"][mod(m, 12)] + (Math.floor(m / 12) - 1);
const suu = (x) => { const s = (Math.round(x * 1000) / 1000).toString(); return s.startsWith("0.") ? s.slice(1) : s.startsWith("-0.") ? "-" + s.slice(2) : s; };

// 1 小節ぶんの音を、長さの重みつきの並びにする。返すのは {oto, tsuyosa, zure}。同じ形の 3 本の文字列になる
export function shousetsuMoji(es, haku, swing) {
  es = es.filter(e => e.t >= 0 && e.t < 48).sort((a, b) => a.t - b.t);
  // 音の列はそのまま並べる。値の列は、同じ値が続く所と休みをまとめて文字数を減らす(値は音の頭でしか読まれないので、休みはどちらの値でもよい)
  const o = [], retsu = Array.from({ length: 7 }, () => []), HAJIME = [".5", "0", "0", "0", ".2", ".08", "2"]; let ima = 0;
  const oku = (a, w, ...ne) => { if (w <= 0) return; o.push(a + (w === 1 ? "" : "@" + w));
    retsu.forEach((rs, i) => { const x = ne[i], mae = rs[rs.length - 1];
      if (x === undefined) { if (mae) mae[1] += w; else rs.push([null, w]); }                 // 休み: 前の値を延ばす。頭の休みは次の音の値に寄せる
      else if (mae && (mae[0] === x || mae[0] === null)) { mae[0] = x; mae[1] += w; } else rs.push([x, w]); }); };
  const tsunagu = (rs, i) => rs.map(([x, w]) => (x ?? HAJIME[i]) + (w === 1 ? "" : "@" + w)).join(" ");
  for (let i = 0; i < es.length; i++) {
    const e = es[i]; if (e.t < ima) continue;
    oku("~", e.t - ima);
    const tsugi = es.slice(i + 1).find(x => x.t > e.t)?.t ?? 48, w = Math.max(1, Math.min(e.d, tsugi - e.t, 48 - e.t));
    const na = typeof e.p === "string" ? e.p : e.p.length > 1 ? "[" + e.p.map(OTO_NA).join(",") + "]" : OTO_NA(e.p[0]);
    let zr = (e.yurui || 0) + (e.n || 0);
    if (e.t % 12 === 8) zr += (swing - 2 / 3) * haku;                // 裏拍をテンポに合った位置へ寄せる
    oku(na, w, suu(e.v), suu(zr), suu(e.sl || 0), suu(e.vb || 0), suu(e.rl ?? 0.2), suu(e.sd ?? 0.08), suu(e.os ?? 2)); ima = e.t + w;
  }
  oku("~", 48 - ima);
  const [tsuyosa, zure, suberi, yure, hanashi, haya, oshi] = retsu.map(tsunagu);
  return { oto: o.join(" "), tsuyosa, zure, suberi, yure, hanashi, haya, oshi };
}

const NEIRO = {                                   // 楽器ごとの鳴らし方
  vib: (s) => `note(${s.oto}).sound("vibraphone").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.5).gain(.62).pan(.62).room(.2)`,
  pno: (s) => `note(${s.oto}).sound("grand").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.18).gain(.5).pan(.38).room(.16)`,
  // ハモンドは無限 Emerson 機関の作り方: 倍音を足し、2 声を少しずらして左右に置き、3200Hz で丸め、レスリーは音量と音程の揺れ。
  // ジャズの引き方(16' 5⅓' 8' を全開)にするため 1 オクターブ下を基音にして、その 1・2・3 倍音を主に出す
  org: (s) => `note(${s.oto}).transpose(-12).sound("user").partials([.9, 1, .8, .36, 0, .2, 0, .12]).unison(2).detune(.1).spread(.7).adsr(.004, .03, 1, .05).velocity(${s.tsuyosa}).nudge(${s.zure}).lpf(4200).tremolo(6.6, .3).vib(6.6, .1).gain(.46).pan(.6).room(.16)`,
  orgL: (s) => `note(${s.oto}).transpose(-12).sound("user").partials([.5, 1, .45, .6, 0, .3, 0, .2]).unison(2).detune(.08).spread(.8).adsr(.006, .03, 1, .07).velocity(${s.tsuyosa}).nudge(${s.zure}).lpf(2800).tremolo(.8, .3).vib(.8, .06).gain(.16).pan(.6).room(.2)`,
  orgP: (s) => `note(${s.oto}).add(19).sound("sine").adsr(.001, .18, 0, .01).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.2).pan(.6).room(.16)`,
  orgC: (s) => `sound(${s.oto}).hpf(2500).adsr(.001, .006, 0, .005).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.07).pan(.6)`,
  orgB: (s) => `note(${s.oto}).sound("user").partials([1, .4, .5, .12]).adsr(.006, .08, .8, .06).velocity(${s.tsuyosa}).nudge(${s.zure}).lpf(900).gain(.6).room(.05)`,
  // アンプは Fender Twin Reverb を手本に: 余裕のあるクリーンで歪みは縁だけ(少しざらつく程度)、低い中域を薄くして 1.8 kHz に山、
  // 12 インチ 2 発らしく上は早めに落とす。スプリングリバーブの代わりに、ギターだけ別の小さな部屋(bus 2)で高域を落とした残響。
  // 歪みは音量の後に掛かるので、gain で押し込み、コンプ(声ごと)で粒をそろえ、postgain で全体の大きさを決める
  // ギター: 弦 4 本ぶんの同じ音作り。slowhand-infinity のやり方をジャズ向けに: 実物の録音を鳴らし、キャビネットのように低域と高域を切り、
  // ごく軽く歪ませて粒をそろえる。音の頭にはピックが弦に当たる音を重ねる。フレーズの頭は下から滑り込み、長い音は揺らす(音ごとに指定)
  ...Object.fromEntries(["gtr", "gtr2", "gtr3", "gtr4"].map((g) => [g, (s) => `note(${s.oto}).sound("gtrE").velocity(${s.tsuyosa}).nudge(${s.zure}).penv(${s.suberi}).pdecay(${g === "gtr" ? s.haya : ".08"}).vib(5.2).vibmod(${g === "gtr" ? s.yure : 0}).gate(1).release(${s.hanashi}).hpf(150).lpf(1800, 3).gain(${g === "gtr" || g === "gtr2" || g === "gtr3" ? s.oshi : 2}).triode(.6).set({ compressor: -24, compressorRatio: 3, compressorKnee: 10, compressorAttack: .004, compressorRelease: .12 }).postgain(GTR_GAIN).pan(.36).room(.24).roomsize(1.6).roomlp(3400).bus(2)`.replace("GTR_GAIN", GTR_GAIN)])),
  gtrQ: (s) => `sound(${s.oto}).bpf(2800, 2.5).adsr(.02, .09, 0, .02).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.05).pan(.36)`,
  gtrP: (s) => `sound(${s.oto}).hpf(2500).adsr(.001, .02, 0, .01).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.05).pan(.36)`,
  pnoL: (s) => `note(${s.oto}).sound("grand").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.18).gain(.42).pan(.34).room(.16)`,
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
// ギターの録音(slowhand-infinity と同じ tonejs-instruments の guitar-electric、CC BY 3.0)。置き場所は呼ぶ側が渡す
const GTR_OTO = { e2: "E2", a2: "A2", c3: "C3", fs3: "Fs3", a3: "A3", c4: "C4", fs4: "Fs4", a4: "A4", c5: "C5", ds5: "Ds5", a5: "A5", c6: "C6" };
export function kaku(wa, bars, tempo, swing, dai = "Combo", gtrBase = "audio/gtr/") {
  const haku = 60 / tempo, gyou = [];
  for (const g of GAKKI) {
    const m = { oto: [], tsuyosa: [], zure: [], suberi: [], yure: [], hanashi: [], haya: [], oshi: [] }; let aru = false;
    for (let b = 0; b < bars; b++) { const es = wa[g]?.[b] || []; if (es.length) aru = true; const s = shousetsuMoji(es, haku, swing); for (const k in m) m[k].push("[" + s[k] + "]"); }
    if (!aru) continue;
    const s = Object.fromEntries(Object.entries(m).map(([k, a]) => [k, '"<' + a.join(" ") + '>"']));
    gyou.push(`const ${g} = ${NEIRO[g](s)};`);
  }
  const na = gyou.map(l => l.split(" ")[1]);
  if (na.includes("gtr")) gyou.unshift(`samples(${JSON.stringify({ gtrE: Object.fromEntries(Object.entries(GTR_OTO).map(([k, f]) => [k, f + ".mp3"])) })}, ${JSON.stringify(gtrBase)});`);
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
