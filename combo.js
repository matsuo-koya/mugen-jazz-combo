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
  { na: "ブルース", blues: true, jo: 0.3, omomi: 3, shu: "major", bu: [["A", "1:7 | 4:7 | 1:7 | 5:m7 1:7 | 4:7 | #4:dim7 | 1:7 | 3:m7b5 6:7b9 | 2:m7 | 5:7 | 1:7 6:7b9 | 2:m7 5:7"]], jun: "A", tempo: [112, 196] },
  { na: "マイナーブルース", blues: true, jo: 0.4, omomi: 2, shu: "minor", bu: [["A", "1:m7 | 4:m7 | 1:m7 | 1:7alt | 4:m7 | 4:m7 | 1:m7 | 1:m7 | b6:7 | 5:7alt | 1:m7 | 2:m7b5 5:7alt"]], jun: "A", tempo: [100, 176] },
  { na: "循環", jo: 0.5, omomi: 2, shu: "major", bu: [
      ["A", "1:maj7 6:m7 | 2:m7 5:7 | 3:m7 6:7b9 | 2:m7 5:7 | 1:maj7 1:7 | 4:maj7 #4:dim7 | 3:m7 6:7b9 | 2:m7 5:7"],
      ["B", "3:7 | 3:7 | 6:7 | 6:7 | 2:7 | 2:7 | 5:7 | 5:7"]], jun: "AABA", tempo: [150, 216] },
  { na: "枯れ葉型", jo: 2, omomi: 2, shu: "minor", bu: [
      ["A", "4:m7 | b7:7 | b3:maj7 | b6:maj7 | 2:m7b5 | 5:7alt | 1:m6 | 1:m6"],
      ["B", "2:m7b5 | 5:7alt | 1:m6 | 1:m6 | 4:m7 | b7:7 | b3:maj7 | b6:maj7"],
      ["C", "2:m7b5 | 5:7alt | 1:m7 b7:7 | b3:maj7 b6:7 | 2:m7b5 | 5:7alt | 1:m6 | 1:m6"]], jun: "AABC", tempo: [110, 180] },
  { na: "歌もの", jo: 2, omomi: 2, shu: "major", bu: [
      ["A", "1:maj7 | 1:maj7 | 2:7 | 2:7 | 2:m7 | 5:7 | 1:6 | 2:m7 5:7"],
      ["B", "4:maj7 | 4:maj7 | 4:maj7 | 4:maj7 | 2:7 | 2:7 | 2:m7 | 5:7"]], jun: "AABA", tempo: [120, 190] },
  { na: "モード", modal: true, jo: 2.5, omomi: 1, shu: "minor", bu: [["A", "1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7 | 1:m7"], ["B", "b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7 | b2:m7"]], jun: "AABA", tempo: [120, 168] },
  { na: "バラード", dake: "jojou", omomi: 3, shu: "major", bu: [
      ["A", "1:maj7 | 4:7 | 3:m7 | 6:7b9 | 2:m7 | 5:7 | 1:maj7 6:m7 | 2:m7 5:7"],
      ["B", "5:m7 1:7 | 4:maj7 | 4:m7 b7:7 | 1:maj7 | 3:m7b5 6:7b9 | 2:m7 | 2:7 | 2:m7 5:7"]], jun: "ABAB", tempo: [60, 96] },
  // 2026-12-23 に足したスタンダードの型。どれも多くの曲が共有している進行で、特定の曲の旋律は使わない(テーマは毎回こちらで作る)
  { na: "下降転調型", jo: 1.5, omomi: 2, shu: "major", bu: [                 // 主調から全音ずつ下の調へ降りていく 32 小節(ABAC)
      ["A", "1:maj7 | 1:maj7 | 1:m7 | 4:7 | b7:maj7 | b7:maj7 | b7:m7 | b3:7"],
      ["B", "b6:maj7 | 2:m7b5 5:7b9 | 1:m7 | 2:m7b5 5:7b9 | 1:maj7 | 2:m7 5:7 | 3:m7 6:7b9 | 2:m7 5:7"],
      ["C", "b6:maj7 | 2:m7b5 5:7b9 | 1:maj7 | 1:maj7 | 3:m7 b3:7 | 2:m7 5:7 | 1:6 | 2:m7 5:7"]], jun: "ABAC", tempo: [140, 216] },
  { na: "ABAC 型", jo: 2, omomi: 2, shu: "major", bu: [                      // 平行短調へ寄ってから下属調へ向かう 32 小節
      ["A", "1:maj7 | 1:maj7 | 7:m7b5 | 3:7b9 | 6:m7 | 2:7 | 5:m7 | 1:7"],
      ["B", "4:maj7 | 4:m7 b7:7 | 1:maj7 | 6:m7 | 2:7 | 2:7 | 2:m7 | 5:7"],
      ["C", "4:maj7 | 4:m7 b7:7 | 1:maj7 | #4:m7b5 7:7b9 | 3:m7 6:7b9 | 2:m7 5:7 | 1:6 | 2:m7 5:7"]], jun: "ABAC", tempo: [120, 200] },
  { na: "四度進行型", jo: 2, omomi: 2, shu: "major", bu: [                   // 四度ずつ進みながら転調を重ねる 36 小節(終わりの部が 12 小節)
      ["A", "6:m7 | 2:m7 | 5:7 | 1:maj7 | 4:maj7 | 7:7 | 3:maj7 | 3:maj7"],
      ["B", "3:m7 | 6:m7 | 2:7 | 5:maj7 | 1:maj7 | #4:7 | 7:maj7 | 7:maj7"],
      ["C", "b2:m7 | #4:7 | 7:maj7 | 7:maj7 | b7:m7b5 | b3:7 | b6:maj7 | 3:7alt"],
      ["D", "6:m7 | 2:m7 | 5:7 | 1:maj7 | 4:maj7 | 4:m7 b7:7 | 3:m7 | b3:dim7 | 2:m7 | 5:7 | 1:6 | 7:m7b5 3:7b9"]], jun: "ABCD", tempo: [120, 190] },
  { na: "マイナー歌もの", jo: 2, omomi: 2, shu: "minor", bu: [               // 短調の AABA。サビで平行長調へ明るく抜ける
      ["A", "1:m7 | 2:m7b5 5:7alt | 1:m7 | 2:m7b5 5:7alt | 1:m7 | 2:m7b5 5:7alt | 1:m6 | 1:m6"],
      ["B", "b3:maj7 | b3:maj7 | 5:7b9 | 1:m7 | 4:m7 | #4:dim7 | 2:m7b5 | 5:7alt"]], jun: "AABA", tempo: [120, 200] },
  { na: "16 小節マイナー", jo: 1.5, omomi: 2, shu: "minor", bu: [["A",       // 短調の 16 小節。途中で半音上の長調へ寄る
      "1:m7 | 1:m7 | 4:m7 | 4:m7 | 2:m7b5 | 5:7alt | 1:m7 | 1:m7 | b3:m7 | b6:7 | b2:maj7 | b2:maj7 | 2:m7b5 | 5:7alt | 1:m7 | 2:m7b5 5:7alt"]], jun: "A", tempo: [120, 184] },
  { na: "バップブルース", jo: 0.6, omomi: 2, shu: "major", bu: [["A",        // ビバップ流に和音を細かく替えた 12 小節のブルース
      "1:maj7 | 7:m7b5 3:7b9 | 6:m7 2:7 | 5:m7 1:7 | 4:7 | 4:m7 b7:7 | 3:m7 6:7 | b3:m7 b6:7 | 2:m7 | 5:7 | 1:maj7 6:7b9 | 2:m7 5:7"]], jun: "A", tempo: [132, 200] },
  { na: "ツーファイブ連鎖型", jo: 1, omomi: 2, shu: "major", bu: [           // ツーファイブを数珠つなぎにした AABA
      ["A", "2:m7 5:7 | 2:m7 5:7 | 3:m7 6:7 | 3:m7 6:7 | 6:m7 2:7 | b6:m7 b2:7 | 1:maj7 | 2:m7 5:7"],
      ["B", "5:m7 1:7 | 5:m7 1:7 | 4:maj7 | 4:maj7 | 6:m7 2:7 | 6:m7 2:7 | 2:m7 | 5:7"]], jun: "AABA", tempo: [112, 168] },
  { na: "転調もの", jo: 2, omomi: 2, shu: "major", bu: [["A", "1:maj7 | 1:maj7 | 4:m7 | b7:7 | 1:maj7 | 1:maj7 | b7:m7 | b3:7 | b6:maj7 | b6:maj7 | 6:m7 | 2:7 | 2:m7 | 5:7 | 1:maj7 b3:7 | b6:maj7 b2:7"]], jun: "A", tempo: [126, 190] },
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
// jojou = 叙情派のピアノトリオ(ビル・エバンスのトリオを手本に): 舞台と楽器はピアノトリオと同じ(kyoku.hensei は "trio")で、弾き方だけ違う(kyoku.fuu = "jojou")
export const HENSEI = { quartet: { na: "カルテット", shu: "vib" }, trio: { na: "ピアノトリオ", shu: "pno" }, organ: { na: "オルガントリオ", shu: "org" }, jojou: { na: "ピアノトリオ(叙情派)", shu: "pno", moto: "trio" }, sax: { na: "カルテット(テナーサックス)", shu: "sax" } };
// 管(sax のパート)の音と音域。oto = 音源、lo/hi = ソロの音域、tema = テーマを移す半音数。テナーサックスが既定で、差し替えればアルトやトランペットにもなる
export const KAN = { oto: "gm_tenor_sax", lo: 48, hi: 75, tema: -12, room: 0.5, roomsize: 3.4, roomlp: 3400 };   // 残響は深め(前は room .22 だけ)
export const setKan = (o) => Object.assign(KAN, o);
// 進行に色を足す: 5 度下へ解決する属七を、ツーファイブに割るか、後半を裏コードに替える。部ごとに 1 度だけ決めるので、繰り返しでも同じ進行になる
const irokae = (bars, r) => bars.map((b, i) => { const tsugi = bars[(i + 1) % bars.length][0], dom = (c) => ["7", "7b9", "7alt"].includes(c.q), mk = (root, q) => ({ root: mod(root, 12), q, na: ONMEI[mod(root, 12)] + SHITSU[q].na });
  if (b.length === 1 && dom(b[0]) && mod(b[0].root - tsugi.root, 12) === 7) { const x = r(), tan = ["m7", "m6", "m7b5"].includes(tsugi.q);
    if (x < 0.3) return [mk(b[0].root + 7, tan ? "m7b5" : "m7"), b[0]]; if (x < 0.5) return [b[0], mk(b[0].root + 6, "7")]; }
  if (b.length === 2 && dom(b[1]) && mod(b[1].root - tsugi.root, 12) === 7 && r.chance(0.2)) return [b[0], mk(b[1].root + 6, "7")];
  return b; });
// ---- 貼られた進行を読む ----
// 「Cm7 | Fm7 | Dm7b5 G7 | Cm7」のような文字を、KATA と同じ形(度数で書いた型)に直す。借りるのは進行だけで、テーマは毎回こちらで作る。
// 書き方: 1 行に「題: …」「調: Cm」「速さ: 140」「形式: AABA」「ブルース: はい / いいえ」。部は「[A] 和音 | 和音 …」(名前の無い行は前の部の続き)。
// 小節は | で区切る。% は前の小節と同じ。1 小節に置ける和音は 2 つまで(3 つ以上は 1 拍目と 3 拍目の和音だけを残す)。4 拍子だけ。
// 返す値: { kata, key, tempo, dai, chui: [気づいた点], bun: 読んだ結果の和音 } 。読めなければ { ayamari: "理由" }
const DO_GYAKU = ["1", "b2", "2", "b3", "3", "4", "#4", "5", "b6", "6", "b7", "7"], NE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const yomuWaon = (tok) => {                       // 和音の名前 1 つ → { root, q, tan(素の短三和音か) }。読めなければ null
  const m = /^([A-G])([#b♯♭]?)([^/]*)(?:\/[A-G][#b♯♭]?)?$/.exec(tok.replace(/[()]/g, "").replace("6/9", "69")); if (!m) return null;
  const root = mod(NE[m[1]] + (m[2] === "#" || m[2] === "♯" ? 1 : m[2] === "b" || m[2] === "♭" ? -1 : 0), 12);
  let x = m[3].replace(/Δ|△|\^/g, "maj").replace(/^(MA|Maj|M)(?=\d|$)/, "maj").replace(/^(min|mi|-)(?!j)/i, "m").replace(/ø|Ø/g, "m7b5").replace(/°|^o(?=\d|$)/g, "dim").replace(/^\+/, "aug").replace(/♭/g, "b").replace(/♯/g, "#");
  if (/^m(?!aj)/.test(x) || /^dim/.test(x)) x = x[0] + x.slice(1).toLowerCase(); else x = x.toLowerCase();
  let q = null, tan = false;
  if (/^m7?[b-]5|^m7b5|^m9b5|^m11b5/.test(x) || /^dim.*(m7|ø)/.test(x)) q = "m7b5";
  else if (/^dim/.test(x)) q = "dim7";
  else if (/^m(?!aj)/.test(x)) { if (x === "m") { q = "m7"; tan = true; } else q = /^m(6|69|maj|\(maj)/.test(x) ? "m6" : "m7"; }
  else if (/^maj/.test(x)) q = "maj7";
  else if (x === "" || /^(6|69|6\/9|add9|2|5)$/.test(x)) q = "6";
  else if (/^aug|alt|#5|b13|#9|\+/.test(x) || (/^(7|9|13)/.test(x) && /b5/.test(x))) q = "7alt";
  else if (/b9/.test(x)) q = "7b9";
  else if (/^(7|9|11|13|sus)/.test(x)) q = "7";
  return q ? { root, q, tan } : null;
};
export function yomuShinkou(moji) {
  const chui = [], bu = [], jun = []; let ima = null, dai = "", chou = "", tempo = 0, keishiki = "", blues = null, mae = null, ooi = 0;
  const buOf = (na) => { let b = bu.find(x => x.na === na); if (!b) { b = { na, bars: [] }; bu.push(b); } return b; };
  for (let gyou of String(moji || "").split(/\r?\n/)) {
    gyou = gyou.replace(/[｜‖¦]/g, "|").replace(/\u3000/g, " ").trim(); if (!gyou || gyou.startsWith("//")) continue;
    let m;
    if ((m = /^(題|題名|曲名|title)\s*[:：]\s*(.*)$/i.exec(gyou))) { dai = m[2].trim().slice(0, 60); continue; }
    if ((m = /^(調|キー|key)\s*[:：]\s*(.*)$/i.exec(gyou))) { chou = m[2].trim(); continue; }
    if ((m = /^(速さ|テンポ|tempo|bpm)\s*[:：=]\s*(\d+)/i.exec(gyou))) { tempo = +m[2]; continue; }
    if ((m = /^(形式|form)\s*[:：]\s*(.*)$/i.exec(gyou))) { keishiki = m[2].trim(); continue; }
    if ((m = /^(ブルース|blues)\s*[:：]\s*(.*)$/i.exec(gyou))) { blues = /^(はい|する|yes|y|true|1|○)/i.test(m[2].trim()); continue; }
    if ((m = /^\[\s*([^\]]{1,8})\s*\]\s*(.*)$/.exec(gyou)) || (m = /^([A-Za-z][0-9']?)\s*[:：]\s*(.*)$/.exec(gyou))) { ima = buOf(m[1].trim()); jun.push(ima.na); gyou = m[2]; if (!gyou.trim()) continue; if (ima.sumi) { chui.push(`部 ${ima.na} が 2 度書かれています。2 度目の中身は使いません`); continue; } }
    if (!ima) { ima = buOf("A"); jun.push("A"); }
    if (ima.sumi && jun.filter(x => x === ima.na).length > 1) continue;
    for (const masu of gyou.split("|")) { const toks = masu.trim().split(/\s+/).filter(t => t && !/^[.\/:‖]+$/.test(t)); if (!toks.length) continue;
      let ws;
      if (toks.length === 1 && /^(%|〃|N\.?C\.?|-)$/i.test(toks[0])) { if (!mae) return { ayamari: "最初の小節に和音がありません" }; ws = [mae[mae.length - 1]]; }
      else { ws = []; for (const t of toks) { if (/^(%|〃|N\.?C\.?)$/i.test(t)) continue; const w = yomuWaon(t); if (!w) return { ayamari: `和音「${t}」が読めません` }; ws.push(w); }
        if (!ws.length) continue;
        if (ws.length > 2) { ooi++; ws = [ws[0], ws[ws.length === 3 ? 1 : 2]]; } }
      ima.bars.push(ws); mae = ws; }
  }
  for (const b of bu) b.sumi = true;
  const aru = bu.filter(b => b.bars.length); if (!aru.length) return { ayamari: "和音が 1 つもありません" };
  let narabi = jun.filter(n => buOf(n).bars.length);
  if (keishiki) { const ks = keishiki.includes(" ") || keishiki.includes(",") ? keishiki.split(/[\s,、]+/).filter(Boolean) : [...keishiki]; const nai = ks.find(k => !aru.some(b => b.na === k)); if (nai) return { ayamari: `形式にある部「${nai}」が書かれていません` }; narabi = ks; }
  if (aru.length > 8) return { ayamari: "部は 8 つまでです" };
  const moji1 = Object.fromEntries(aru.map((b, i) => [b.na, /^[A-Z]$/.test(b.na) && !aru.slice(0, i).some(x => x.na === b.na) ? b.na : null]));   // 部の名前は 1 文字に(KATA.jun が 1 文字ずつ読むため)
  for (const b of aru) if (!moji1[b.na]) moji1[b.na] = [..."ABCDEFGHJKLMNP"].find(c => !Object.values(moji1).includes(c));
  const zen = narabi.flatMap(n => buOf(n).bars), nagasa = zen.length;
  if (nagasa < 4) return { ayamari: `1 コーラスが ${nagasa} 小節です。4 小節以上にしてください` };
  if (nagasa > 64) return { ayamari: `1 コーラスが ${nagasa} 小節です。64 小節までにしてください` };
  // 調: 書いてあればそれ。無ければ、主和音らしい和音(長い・属七から 5 度下へ落ち着く・終わりにある)を数えて決める
  let key, shu;
  if (chou) { const w = yomuWaon(chou.replace(/\s*(minor|マイナー|短調)$/i, "m").replace(/\s*(major|メジャー|長調)$/i, "")); if (!w) return { ayamari: `調「${chou}」が読めません` }; key = w.root; shu = ["m7", "m6", "m7b5"].includes(w.q) ? "minor" : "major"; }
  else if (nagasa === 12 && aru.length === 1 && ["7", "7b9", "7alt"].includes(zen[0][0].q) && zen[4][0].q === "7" && mod(zen[4][0].root - zen[0][0].root, 12) === 5) { key = zen[0][0].root; shu = "major"; chui.push(`調は ${ONMEI[key]} のブルースと読みました(違うときは「調: 」の行で指定できます)`); }
  else {                                            // 24 の調それぞれに「その調の和音がどれだけあるか」を数え、主和音があれば足す
    const CHOU = { major: { 0: ["maj7", "6"], 2: ["m7"], 4: ["m7"], 5: ["maj7", "6"], 7: ["7", "7b9", "7alt"], 9: ["m7"], 11: ["m7b5"] }, minor: { 0: ["m7", "m6"], 2: ["m7b5"], 3: ["maj7", "6"], 5: ["m7"], 7: ["7", "7b9", "7alt"], 8: ["maj7"], 10: ["7"] } };
    let yoi = -1; const saigo = zen[nagasa - 1].at(-1), hajime = zen[0][0];
    for (const sh of ["major", "minor"]) for (let k = 0; k < 12; k++) { let t = 0;
      zen.forEach((bar) => bar.forEach((c) => { const w = bar.length === 1 ? 2 : 1, d = mod(c.root - k, 12), q = c.tan ? "m7" : c.q; if ((CHOU[sh][d] || []).includes(q)) t += w * (d === 0 ? 2.5 : 1); }));
      const shuwa = (c) => c.root === k && (sh === "major" ? ["maj7", "6"] : ["m7", "m6"]).includes(c.tan ? "m7" : c.q);
      zen.forEach((bar, i) => bar.forEach((c, j) => { if (!shuwa(c)) return; const m = j ? bar[0] : zen[mod(i - 1, nagasa)].at(-1); if (["7", "7b9", "7alt"].includes(m.q) && mod(m.root - k, 12) === 7) t += 3; }));   // 属七から主和音へ落ち着く所
      if (shuwa(hajime)) t += 1.5; if (["7", "7b9", "7alt"].includes(saigo.q) && mod(saigo.root - k, 12) === 7) t += 1.5; if (shuwa(saigo)) t += 3;
      if (t > yoi) { yoi = t; key = k; shu = sh; } }
    chui.push(`調は ${ONMEI[key]}${shu === "minor" ? " minor" : " major"} と読みました(違うときは「調: 」の行で指定できます)`); }
  for (const c of zen.flat()) if (c.tan) c.q = c.root === key && shu === "minor" ? "m6" : "m7";
  if (blues === null) blues = nagasa === 12 && aru.length === 1 && (["7", "7b9", "7alt"].includes(zen[0][0].q) ? zen[4][0].q === "7" && mod(zen[4][0].root - zen[0][0].root, 12) === 5 : zen[0][0].q[0] === "m" && zen[4][0].q[0] === "m" && mod(zen[4][0].root - zen[0][0].root, 12) === 5);
  if (blues && nagasa !== 12) { blues = false; chui.push("ブルースの弾き方は 12 小節のときだけ使います"); }
  if (ooi) chui.push(`和音が 3 つ以上ある小節が ${ooi} つあり、1 拍目と 3 拍目の和音だけを残しました`);
  if (nagasa % 4) chui.push(`1 コーラスが ${nagasa} 小節(4 の倍数ではない)なので、4 小節交換は入れません`);
  if (!(tempo >= 50 && tempo <= 260)) { if (tempo) chui.push("速さは 50〜260 の間で指定してください。140 にしました"); tempo = 140; }
  const kaku1 = (bars) => bars.map(b => b.map(c => DO_GYAKU[mod(c.root - key, 12)] + ":" + c.q).join(" ")).join(" | ");
  const kata = { na: blues ? "指定の進行(ブルース)" : "指定の進行", shitei: true, ...(blues ? { blues: true } : {}), shu, omomi: 0, tempo: [tempo, tempo],
    bu: aru.filter(b => narabi.includes(b.na)).map(b => [moji1[b.na], kaku1(b.bars)]), jun: narabi.map(n => moji1[n]).join("") };
  return { kata, key, tempo, dai, chui, nagasa, bun: zen.map(b => b.map(c => ONMEI[c.root] + SHITSU[c.q].na).join(" ")).join(" | ") };
}
export function tsukuruKyoku(r, mae, hensei = null, shitei = null) {   // shitei = yomuShinkou の結果。渡すと、その進行・調・速さで曲を作る(テーマは作る)
  if (shitei && shitei.kata) return tsukuruKyokuMoto(r, mae, hensei, shitei);
  return tsukuruKyokuMoto(r, mae, hensei, null);
}
function tsukuruKyokuMoto(r, mae, hensei, shitei) {   // 新しい曲: 型・調・速さ・題・テーマ。hensei を渡さなければ曲ごとに選ぶ
  const hs = HENSEI[hensei] ? hensei : r.omomi([["quartet", 4], ["trio", 3], ["organ", 3], ["jojou", 2], ["sax", 3]]), jojou = hs === "jojou";
  let kata; if (shitei) kata = shitei.kata; else do { kata = r.omomi(KATA.map(k => [k, k.dake ? (k.dake === hs ? k.omomi : 0) : k.omomi * (jojou ? k.jo ?? 1 : 1)])); } while (mae && kata.na === mae.kata.na && r.chance(0.8));
  const key = shitei ? shitei.key : r.pick(kata.shu === "major" ? [5, 10, 3, 0, 7, 8] : [0, 7, 2, 5, 9]);
  const tempo = shitei ? shitei.tempo : Math.round((jojou ? kata.tempo[0] + (kata.tempo[1] - kata.tempo[0]) * r() * 0.55 : r.int(kata.tempo[0], kata.tempo[1])) / 2) * 2;   // 叙情派は遅めに
  const bu = Object.fromEntries(kata.bu.map(([n, b]) => [n, jojou && !shitei ? irokae(yomu(b, key), r) : yomu(b, key)]));   // 指定の進行は書かれたとおりに弾く
  const shousetsu = []; const buNa = [];
  for (const ch of kata.jun) for (const b of bu[ch]) { shousetsu.push(b); buNa.push(ch); }
  const kyoku = { kata, key, tempo, shousetsu, buNa, nagasa: shousetsu.length,
    dai: shitei && shitei.dai ? shitei.dai : `${r.pick(NA_A)} ${r.pick(NA_B)}`, chou: ONMEI[key] + (kata.shu === "minor" ? " minor" : " major"), swing: 0 };
  // 裏拍の位置。遅い曲は三連(2/3)、速い曲ほど真ん中(1/2)に寄る
  kyoku.swing = Math.max(0.58, Math.min(0.667, 0.667 - (tempo - 120) * 0.0008));
  kyoku.tema = tsukuruTema(kyoku, r);
  kyoku.hensei = HENSEI[hs].moto || hs; kyoku.fuu = jojou ? "jojou" : ""; kyoku.henseiNa = HENSEI[hs].na;
  kyoku.brush = r.chance(tempo < 150 ? 0.7 : 0.4);   // この曲でブラシを使うか。使う曲では、2 拍子のテーマとソロの静かな出だしをブラシで叩く(ベースのソロはいつもブラシ)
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
// 句の入り方: 拍の頭から / 拍の裏から / 手前の小節から弱起で。ときどき次の強拍の音を半拍早く取る(先取り)。
// 前の句を動機として覚えておき、和音に合わせて直しながら繰り返す(同じ高さ、またはずらして)。最後の繰り返しは終わりの音を変える。
const naruka = (aite) => (t) => aite.some(e => e.t - 3 <= t && t < e.t + Math.max(e.d, 4) + 2);          // その位置で相手(ソロやテーマ)が鳴っているか
const kuOwari = (aite) => { const es = [...aite].sort((x, y) => x.t - y.t), ks = [];                     // 句の切れ目: {切れる位置, 次の音までの間}
  es.forEach((e, i) => { const g = e.t + e.d, ma = (es[i + 1]?.t ?? 1e9) - g; if (ma >= 14) ks.push({ t: g, ma }); }); return ks; };
const ms = (x) => Math.round(x * 1000) / 1000;
function senritsu(kyoku, r, o) {
  const { hajime = 0, nagasa, lo, hi, netsu, blues = false, yasumi = 1, yurui = 0, douki = 0.3, sugu = false, bop = false, kaeshiMax = 2, nagai = 0 } = o;   // nagai = 句を 4〜7 小節の途切れない線にする割合(手本: ACE Music のテナーの曲で持ち主が指した長い句)   // bop = ビバップの長い線(ジョー・パス流のギター): 句を長く、8 分を続け、半音の挟み込み、9 度や 13 度までの分散、倍の速さの駆け込み、減七の走句
  const oto = []; let p = o.p ?? Math.round((lo + hi) / 2), muki = r.chance(0.5) ? 1 : -1;
  const N = nagasa * 2, T0 = hajime * 48, hayai = kyoku.tempo >= 200;   // N = 半小節の数
  let nokori = 0, kyuu = sugu ? 0 : r.int(0, 2);  // 句の残り / 休みの残り(半小節)
  let ku = [], kuH = 0, mae = null, kaeshi = 0, nuki = false, yasunda = true, hashiri = false, nagaiNaka = false;   // 今の句の音 / 句の始まり / 覚えた動機 / 繰り返した回数 / 拍の頭を抜く / 直前が休みだった
  const mato = (c, kara) => {                     // 次の強拍の的: 3 度と 7 度を好む和音の音
    const s = SHITSU[c.q], kouho = [];
    for (let m = kara - 8; m <= kara + 8; m++) { const iv = mod(m - c.root, 12); const k = s.t.indexOf(iv); if (k < 0 && iv !== s.sc[1]) continue;
      if (m < lo || m > hi || m === kara) continue;
      let w = (k === 1 || k === 3) ? 3 : k === 2 ? 1.6 : k === 0 ? 0.8 : 1.2;
      if ((m - kara) * muki > 0) w *= 2.2; w *= 1 / (1 + Math.abs(m - kara) / 5); kouho.push([m, w]); }
    return kouho.length ? r.omomi(kouho) : chikai(s.t, c.root, Math.max(lo, Math.min(hi, kara)));
  };
  const utsu = (tick, pp, dur, v, san = false) => { if (pp < lo - 2 || pp > hi + 2 || tick < T0) return;
    const e = { t: tick, d: dur, p: [pp], v: Math.max(0.15, Math.min(1, v)), yurui }; if (san) e.san = true; oto.push(e); ku.push(e); };
  for (let h = 0; h < N; h++) {
    const bar = hajime + (h >> 1), beat = (h & 1) * 2, c = waon(kyoku, bar, beat), s = SHITSU[c.q];
    const c2 = waon(kyoku, hajime + ((h + 1) >> 1), ((h + 1) & 1) * 2), s2 = SHITSU[c2.q];
    const T = bar * 48 + beat * 12, tsuyo = 0.5 + netsu * 0.35;
    if (p > hi - 4) muki = -1; else if (p < lo + 4) muki = 1; else if (r.chance(0.22)) muki = -muki;
    const sc = blues && r.chance(0.45) ? BLUES : s.sc, scRoot = sc === BLUES ? kyoku.key : c.root;
    if (nokori <= 0) {                            // 休み
      if (kyuu > 0) { kyuu--; yasunda = true; continue; }
      if (mae && kaeshi < kaeshiMax && h + mae.haba <= N && r.chance(kaeshi ? 0.5 : douki)) {       // 動機の繰り返し
        let zure = chikai(s.t, c.root, mae.p0 + r.pick([0, 0, 0, 2, 3, -2, -3, 5, -5])) - mae.p0;
        const ps = mae.oto.map(n => n.p + zure); if (Math.max(...ps) > hi) zure -= 12; else if (Math.min(...ps) < lo) zure += 12;
        ku = []; let saigoP = p;
        mae.oto.forEach((n, i) => {
          if (n.dt < 0 && !yasunda) return;
          const t = T + n.dt, cc = waon(kyoku, Math.floor(t / 48), Math.floor(mod(t, 48) / 12)), ss = SHITSU[cc.q]; let pp = n.p + zure, d = n.d;
          const iv = mod(pp - cc.root, 12), au = ss.sc.includes(iv) || (blues && BLUES.includes(mod(pp - kyoku.key, 12)));
          if (!au) pp = chikai(ss.sc, cc.root, pp);
          else if (n.d >= 10 && !ss.t.includes(iv) && ss.t.includes(mod(iv + 11, 12))) pp = chikai(ss.t, cc.root, pp);   // 長い音が和音の音の半音上でぶつかる
          if (kaeshi === 1 && i === mae.oto.length - 1 && r.chance(0.6)) { pp = chikai(ss.t, cc.root, pp + r.pick([-4, -3, 3, 4])); d = Math.max(d, 10); }
          utsu(t, pp, d, n.v + kaeshi * 0.04, n.san); saigoP = pp;
        });
        if (kaeshiMax > 2) ku.forEach(e => { e.kae = kaeshi + 1; });   // 何度目の繰り返しか(展開の試し版が使う)
        p = saigoP; kaeshi++; h += mae.haba - 1; yasunda = false;
        kyuu = Math.max(0, Math.round(r.int(0, 2) * yasumi * (1.2 - netsu * 0.7))); continue;
      }
      kaeshi = 0; nokori = Math.max(1, Math.round(r.int(2, 5) * (0.6 + netsu) * (bop ? 1.5 : 1)));
      nagaiNaka = false; if (nagai && r.chance(nagai)) { nokori = Math.min(N - h, r.int(8, 14)); nagaiNaka = nokori >= 6; }
      p = chikai(s.t, c.root, p + r.int(-4, 4)); ku = []; kuH = h;
      const hairi = r.omomi([["atama", 2.2], ["ura", nokori > 1 ? 1.8 : 0], ["jakki", yasunda && T - 16 >= T0 ? 2 : 0]]);
      if (hairi === "ura") nuki = true;
      else if (hairi === "jakki") { const shita = r.chance(0.65), k = r.omomi([[1, 2], [2, 1.5], [3, 1]]), mk = shita ? -1 : 1;
        const a1 = shita && r.chance(0.5) ? p - 1 : tonari(sc, scRoot, p, mk), a2 = tonari(sc, scRoot, a1, mk), a3 = tonari(sc, scRoot, a2, mk);
        if (k === 3) utsu(T - 16, a3, 4, tsuyo - 0.05); if (k >= 2) utsu(T - 12, a2, 8, tsuyo - 0.1); utsu(T - 4, a1, 4, tsuyo); }
    }
    yasunda = false;
    const t0 = p, t2 = mato(c2, p);
    const ue = t2 >= t0;
    const n3 = ue ? (r.chance(0.6) ? t2 - 1 : tonari(s2.sc, c2.root, t2, -1)) : bop && r.chance(0.4) ? t2 + 1 : tonari(s2.sc, c2.root, t2, 1);
    let n2, n1;
    const te = r.omomi([["kakomi", bop ? 2 : 1.2], ["onkai", 2.2], ["bunsan", bop ? 1.9 : 1.4]]), bt = bop ? [...new Set([...s.t, ...s.a.map(x => x % 12)])] : s.t;   // bop の分散は 9 度や 13 度も通る
    if (te === "kakomi") { n2 = ue ? tonari(s2.sc, c2.root, t2, 1) : t2 - 1; n1 = chikai(sc, scRoot, Math.round((t0 + n2) / 2)); }
    else if (te === "onkai") { n2 = tonari(sc, scRoot, n3, ue ? -1 : 1); n1 = tonari(sc, scRoot, n2, ue ? -1 : 1); if (Math.abs(n1 - t0) > 7) n1 = chikai(sc, scRoot, Math.round((t0 + n2) / 2)); }
    else { n1 = tonari(bt, c.root, t0, ue ? 1 : -1); n2 = tonari(bt, c.root, n1, ue ? 1 : -1); if (Math.abs(n2 - n3) > 5) n2 = chikai(sc, scRoot, Math.round((n1 + n3) / 2)); }
    if (n1 === t0) n1 = tonari(sc, scRoot, t0, ue ? 1 : -1);
    const saigo = nokori === 1, atama = (dur, v, san = false) => { if (!nuki) utsu(T, t0, dur, v, san); };
    if (saigo) {                                  // 句の終わり: 強拍の音か、その裏で止める。先取りしてあれば何も足さないこともある
      if (nuki) { if (r.chance(0.5)) utsu(T + 8, n1, 10, tsuyo + 0.15); }
      else if (r.chance(0.5)) utsu(T, t0, 14, tsuyo + 0.1);
      else { utsu(T, t0, 8, tsuyo); utsu(T + 8, n1, 10, tsuyo + 0.15); }
      const haba = h - kuH + 1, TT = T0 + kuH * 24;
      if (haba <= 4 && ku.length >= 3) { const f = ku.find(e => e.t >= TT) || ku[0]; mae = { haba, p0: f.p[0], oto: ku.map(e => ({ dt: e.t - TT, d: e.d, p: e.p[0], v: e.v, san: !!e.san })) }; }
      kyuu = Math.max(0, Math.round(r.int(1, 3) * yasumi * (1.2 - netsu * 0.7))); nokori = 0; nuki = false; p = t0; continue;
    }
    const kaiketsu = bop && c2 !== c && ["7", "7b9", "7alt"].includes(c.q) && mod(c.root - c2.root, 12) === 7;   // 5 度下へ解決する直前の属七
    const kata = r.omomi([["8888", (3 + netsu * 3) * (bop ? 1.7 : 1) * (nagaiNaka ? 2.5 : 1)], ["4.88", nagaiNaka ? 0.6 : 1.6], ["88.4", (1.2 - netsu * 0.6) * (nagaiNaka ? 0.3 : 1)], ["4.4", (1.1 - netsu * 0.8) * (bop ? 0.3 : 1) * (nagaiNaka ? 0.1 : 1)], ["8.3", 0.5 + netsu * 0.9], ["3.88", hayai ? 0 : 0.5 + netsu * 0.5], ["q3", (hayai ? 0.5 : 0.45 - netsu * 0.2) * (bop ? 0.4 : 1)],
      ["16", bop && kyoku.tempo <= 152 ? (hashiri ? 2.5 : 0.5) + netsu * 1.2 : 0], ["dim", kaiketsu ? 1.8 : 0]]);
    // 先取り: 半小節の最後の裏拍で、次の強拍の音を先に弾いてしまう。次の半小節は拍の頭を抜く
    hashiri = false;
    if (kata === "16") {                           // 倍の速さ: 一度離れた所から、音階を 16 分で駆けて次の的へ入る
      const mk = ue ? 1 : -1, run = []; let q = t2; for (let k = 0; k < 7; k++) { q = tonari(sc, scRoot, q, -mk); run.unshift(q); }
      if (Math.min(...run) >= lo && Math.max(...run) <= hi) { atama(3, tsuyo); run.forEach((x, k) => utsu(T + 3 + k * 3, x, 3, tsuyo - 0.06 + (k === 6 ? 0.1 : 0)));
        hashiri = r.chance(0.55); nuki = false; p = t2; nokori--; continue; }
    }
    if (kata === "dim") {                          // 減七の走句: b9・3・5・b7 を短 3 度ずつ。次の的に近づく向きを選ぶ
      const DIM = [1, 4, 7, 10], kazu = kyoku.tempo < 170 ? 6 : 4, tk = kazu === 6 ? [0, 4, 8, 12, 16, 20] : [0, 8, 12, 20], q0 = chikai(DIM, c.root, t0);
      const narabi = (mk) => { const a = [q0]; for (let k = 1; k < kazu; k++) a.push(tonari(DIM, c.root, a[k - 1], mk)); return a; };
      const ue2 = narabi(1), sh = narabi(-1), ns = Math.abs(ue2[kazu - 1] - t2) <= Math.abs(sh[kazu - 1] - t2) ? ue2 : sh;
      if (Math.min(...ns) >= lo && Math.max(...ns) <= hi) { ns.forEach((x, k) => { if (k === 0 && nuki) return; utsu(T + tk[k], x, kazu === 6 ? 4 : tk[k] % 12 ? 4 : 8, tsuyo + (k === kazu - 1 ? 0.08 : 0), kazu === 6); });
        nuki = false; p = t2; nokori--; continue; }
    }
    const saki = nokori >= 2 && !["88.4", "4.4", "q3", "16", "dim"].includes(kata) && r.chance(0.16 + netsu * 0.1), e3 = saki ? t2 : n3, d3 = saki ? 12 : 4, v3 = saki ? 0.14 : 0;
    const yama = (pp) => (pp >= Math.max(t0, n1, n2, n3) ? 0.12 : 0);
    if (kata === "8888") { atama(8, tsuyo); utsu(T + 8, n1, 4, tsuyo + 0.08 + yama(n1)); utsu(T + 12, n2, 8, tsuyo - 0.05 + yama(n2)); utsu(T + 20, e3, d3, tsuyo + 0.08 + v3); }
    else if (kata === "4.88") { atama(11, tsuyo + 0.05); utsu(T + 12, n2, 8, tsuyo - 0.05); utsu(T + 20, e3, d3, tsuyo + 0.1 + v3); }
    else if (kata === "88.4") { atama(8, tsuyo); utsu(T + 8, n1, 4, tsuyo + 0.1); utsu(T + 12, n3, 11, tsuyo); }
    else if (kata === "4.4") { atama(11, tsuyo + 0.05); utsu(T + 12, n3, 11, tsuyo - 0.05); }
    else if (kata === "3.88") { const mk = ue ? 1 : -1, b1 = tonari(s.t, c.root, t0, mk), b2 = tonari(s.t, c.root, b1, mk); let b3 = chikai(sc, scRoot, Math.round((b2 + e3) / 2)); if (b3 === b2) b3 = tonari(sc, scRoot, b2, -mk);   // 拍の頭を三連で駆け上がる(下りる)
      atama(4, tsuyo); utsu(T + 4, b1, 4, tsuyo - 0.08, true); utsu(T + 8, b2, 4, tsuyo, true); utsu(T + 12, b3, 8, tsuyo - 0.05); utsu(T + 20, e3, d3, tsuyo + 0.08 + v3); }
    else if (kata === "q3") { atama(8, tsuyo + 0.05); utsu(T + 8, n1, 8, tsuyo, true); utsu(T + 16, n3, 8, tsuyo + 0.05, true); }   // 2 拍を 3 つに割る
    else { atama(11, tsuyo); const a = ue ? t2 - 3 : t2 + 3; utsu(T + 12, a, 4, tsuyo - 0.1); utsu(T + 16, ue ? a + 1 : a - 1, 4, tsuyo); utsu(T + 20, e3, d3, tsuyo + 0.1 + v3, !saki); }
    nuki = saki; p = t2; nokori--;
  }
  return keika(iki(oto, kyoku, r), kyoku);
}
// 経過音は小さめに(2026-12-27 持ち主の指示): 旋律の音のうち、その場の和音の音でなく、短い(8 分以下)か裏拍にある音を弱める。長く伸ばす音は弱めない
export const KEIKA = { v: 0.68 };
const keika = (oto, kyoku) => oto.map((e) => { if (!Array.isArray(e.p) || e.p.length !== 1) return e;
  const c = waon(kyoku, Math.floor(e.t / 48), Math.floor((e.t % 48) / 12)), soto = !SHITSU[c.q].t.includes(mod(e.p[0] - c.root, 12));
  return soto && (e.d <= 8 || e.t % 12 !== 0) && e.d < 16 ? { ...e, v: e.v * KEIKA.v } : e; });
// 息づかい: 8 分の流れでは裏を強く表を軽く、谷の音は飲み込み、句の山を少し押す。裏で終わる句は短く切る。
// 拍の頭は後ろへ寄り、裏拍はライドとそろう(ソロの 8 分は伴奏より平らに聞こえる)。寄り具合は句ごと・音ごとに少しずつ違う
function iki(oto, kyoku, r) {
  const ku = []; let ima = null, owari = -99; oto.sort((a, b) => a.t - b.t);
  for (const e of oto) { if (!ima || e.t - owari >= 6) { ima = []; ku.push(ima); } ima.push(e); owari = e.t + e.d; }
  for (const k of ku) {
    const yama = Math.max(...k.map(e => e.p[0])), yori = (r() * 7 - 2) / 1000;
    k.forEach((e, i) => {
      const ura = e.t % 12 === 8 && !e.san, mae = k[i - 1], tsugi = k[i + 1], nagare = (mae && e.t - mae.t <= 8) || (tsugi && tsugi.t - e.t <= 8); let v = e.v;
      if (nagare) v *= ura ? 1.1 : i > 0 ? 0.9 : 1;
      if (nagare && !ura && mae && tsugi && e.p[0] < mae.p[0] && e.p[0] < tsugi.p[0] && r.chance(0.4)) v *= 0.5;
      if (e.p[0] === yama && k.length > 2) v += 0.08;
      if (!tsugi && ura && k.length > 1) { v += 0.08; if (r.chance(0.5)) e.d = Math.min(e.d, 5); }
      e.v = Math.max(0.15, Math.min(1, Math.round((v + (r() - 0.5) * 0.06) * 100) / 100));
      e.n = ms((ura ? -0.008 : 0) + yori + (r() - 0.5) * 0.004);
    });
  }
  return oto;
}

// ピアノとテナーのソロの強弱と展開。手本は ACE Music の生成曲で持ち主が指した所: 動機を変えながら繰り返す、単音が重音に変わる、強弱が付く。
// 加えて、句をときどき長い 8 分の線にする(ピアノとテナー)。hatten = 0 なら入れる前の演奏(乱数の使い方も同じ)。1 が標準の効き
export const PNO_SOLO = { hatten: 1 };   // 2026-12-23 持ち主が聴き比べて採用
export const setPnoSolo = (o) => Object.assign(PNO_SOLO, o);
// 句ごとに大きさの段を変え、句の中は山の音へ向かって膨らみ、高い音ほど強く、繰り返すたびに押す。コーラスの後ろへ行くほど全体が上がる
function kyoujaku(oto, r, H, pos0, haba, n) {
  const es = [...oto].sort((a, b) => a.t - b.t), ku = []; let ima = null, owari = -99, mae = 0;
  for (const e of es) { if (!ima || e.t - owari >= 6) { ima = []; ku.push(ima); } ima.push(e); owari = e.t + e.d; }
  for (const k of ku) {
    const pos = pos0 + haba * Math.min(1, k[0].t / (n * 48)), ps = k.map(e => e.p[0]), hei = ps.reduce((a, b) => a + b, 0) / ps.length, iy = ps.indexOf(Math.max(...ps));
    let dan = r.pick([-0.16, -0.08, 0, 0.06, 0.12]); if (Math.abs(dan - mae) < 0.07) dan += dan > mae ? 0.08 : -0.08; mae = dan;   // 隣の句と同じ大きさにしない
    dan += (pos - 0.5) * 0.14 + (k[0].kae || 0) * 0.05 - 0.07;   // 全体を少し下げて、上へ膨らむ余地を作る
    const muki = r.omomi([["yama", 2], ["agaru", 1.4], ["sagaru", 0.8]]);
    k.forEach((e, i) => { const x = k.length > 1 ? i / (k.length - 1) : 0.5;
      const katachi = muki === "yama" ? 0.1 - 0.16 * Math.abs(i - iy) / Math.max(1, k.length - 1) : muki === "agaru" ? -0.08 + 0.18 * x : 0.08 - 0.16 * x;
      e.v = Math.max(0.15, Math.min(1, Math.round((e.v + H * (dan + katachi + 0.012 * (e.p[0] - hei))) * 100) / 100)); });
  }
  return es;
}
function tsukuruTema(kyoku, r) {                  // テーマ: 部ごとに作る。同じ部が 2 度目以降に出るときは終わりの 2 小節だけ別の形にする(na + "'")
  const tema = {}; const lo = 60, hi = 84;
  // 終わりの nagasa 小節を作り直す。元と同じになったり空になったりしたらやり直す
  const kaeru = (oto, kara, nagasa, o) => {
    const mae = oto.filter(n => n.t < kara * 48), moto = oto.filter(n => n.t >= kara * 48).map(n => n.t + ":" + n.p[0]).join(",");
    const p = mae.length ? mae[mae.length - 1].p[0] : undefined; let ato = [];
    for (let k = 0; k < 6; k++) { ato = senritsu(kyoku, r, { ...o, hajime: kara, nagasa, lo, hi, p }); if (ato.length >= 2 && ato.map(n => n.t + ":" + n.p[0]).join(",") !== moto) break; }
    return [...mae, ...ato];
  };
  for (const [na] of kyoku.kata.bu) {
    const i = kyoku.buNa.indexOf(na), kai = [...kyoku.kata.jun].filter(x => x === na).length, len = kyoku.buNa.filter(x => x === na).length / kai;
    let oto;
    if (kyoku.kata.blues) {                       // リフのブルース: 呼びかけ・呼びかけ(終わりを変える)・答え。和音に合わせて直す
      const o = { netsu: 0.25, blues: true, yasumi: 1.6 };
      const moto = senritsu(kyoku, r, { ...o, hajime: i, nagasa: 4, lo, hi, douki: 0.2 });
      const awaseru = (n, t) => { const c = waon(kyoku, Math.floor(t / 48), Math.floor((t % 48) / 12)), pp = n.p[0], iv = mod(pp - c.root, 12);
        const awanai = (SHITSU[c.q].t.includes(mod(iv + 1, 12)) && !SHITSU[c.q].sc.includes(iv)) && n.d > 8;
        return { ...n, t, p: [awanai ? chikai(SHITSU[c.q].t, c.root, pp) : pp] }; };
      const ni = kaeru(moto.map(n => awaseru(n, n.t + 4 * 48)), i + 6, 2, o);
      const kotae = senritsu(kyoku, r, { ...o, hajime: i + 8, nagasa: 4, lo, hi, p: moto.length ? moto[0].p[0] : undefined });
      oto = [...moto, ...ni, ...kotae];
    } else {
      const o = { netsu: kyoku.kata.modal ? 0.15 : 0.3, yasumi: 1.5, douki: 0.4 };   // テーマは動機をよく繰り返す
      oto = senritsu(kyoku, r, { ...o, hajime: i, nagasa: len, lo, hi });
      if (kai > 1) tema[na + "'"] = kaeru(oto, i + len - 2, 2, o).map(n => ({ ...n, t: n.t - i * 48 }));
    }
    tema[na] = oto.map(n => ({ ...n, t: n.t - i * 48 }));
  }
  return tema;
}
// テーマを弾く順。[部の名前(2 度目以降で別の終わりがあればそれ), 始まりの小節]
const temaJun = (kyoku) => { const junban = [], deta = {};
  for (let i = 0; i < kyoku.nagasa;) { const na = kyoku.buNa[i], len = kyoku.buNa.filter(x => x === na).length / [...kyoku.kata.jun].filter(x => x === na).length;
    junban.push([deta[na] && kyoku.tema[na + "'"] ? na + "'" : na, i]); deta[na] = true; i += len; }
  return junban; };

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
        oto.push({ t: T, d: 22, p: [p], v: 0.76 + r() * 0.08, n: ms(-0.004 + (r() - 0.5) * 0.004) }); continue;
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
      p = q; oto.push({ t: T, d: r.chance(0.2) ? 9 : 11, p: [p], v: (beat % 2 ? 0.86 : 0.74) + netsu * 0.1 + (r() - 0.5) * 0.08, n: ms(-0.005 + (r() - 0.5) * 0.005) });   // 歩くベースは拍の少し前に置く
      if (r.chance(0.07 + netsu * 0.08)) oto.push({ t: T + 8, d: 4, p: [p > 40 ? p - 12 : p], v: 0.35 });   // 弾みの空ピック
    }
  }
  return oto;
}

// 会話するベース(叙情派): 拍を刻まず、長い音と先取りで支える。ピアノの句が切れると高い所で短く歌って答える。熱くなった所だけ歩く
const KUZUSHI = [[[0, 30], [32, 4], [36, 11]], [[0, 19], [20, 26]], [[0, 16], [20, 14], [36, 11]], [[0, 44]], [[0, 10], [20, 12], [32, 4], [36, 11]], [[0, 22], [24, 12], [44, 4]], [[8, 14], [24, 20]]];
function bassKaiwa(kyoku, r, o) {
  const { hajime, nagasa, netsu, aite = null } = o; const lo = 31, hi = 55, oto = []; let p = o.p ?? 40, arukuNokori = 0;
  const aruku = bass(kyoku, r, { hajime, nagasa, netsu, p }), pAruku = Math.max(0, Math.min(0.85, (netsu - 0.5) * 2.2));
  const kire = aite && aite.length ? kuOwari(aite) : [];
  for (let b = 0; b < nagasa; b++) {
    const bar = hajime + b, T = bar * 48, futatsu = kyoku.shousetsu[mod(bar, kyoku.nagasa)].length === 2;
    if (arukuNokori <= 0 && b % 2 === 0 && r.chance(pAruku)) arukuNokori = r.int(1, 2) * 2;
    if (arukuNokori > 0) { arukuNokori--; const ns = aruku.filter(e => e.t >= T && e.t < T + 48); oto.push(...ns); if (ns.length) p = ns[ns.length - 1].p[0]; continue; }
    let ns = [];
    r.pick(KUZUSHI).forEach(([t, d], i) => {
      const beat = Math.min(3, Math.floor(t / 12) + (t % 12 === 8 ? 1 : 0)), c = t >= 44 ? waon(kyoku, bar + 1, 0) : waon(kyoku, bar, beat), s = SHITSU[c.q];
      const atama = i === 0 || t >= 44 || (futatsu && t >= 20 && t <= 24); let q;
      if (d <= 4 && t < 44) q = chikai([0, 7], waon(kyoku, bar, Math.min(3, beat + 1)).root, p) + r.pick([-1, 1, -2]);            // 短い渡りの音
      else q = atama ? chikai(r.chance(0.8) ? [0] : [0, 7], c.root, p) : chikai([7, s.t[1], s.t[3]], c.root, p + r.pick([-5, -3, 3, 5, 7]));
      while (q < lo) q += 12; while (q > hi) q -= 12; p = q;
      ns.push({ t: T + t, d, p: [q], v: (i === 0 ? 0.8 : 0.7) + (r() - 0.5) * 0.08, n: ms(-0.003 + (r() - 0.5) * 0.005) });
    });
    const g = kire.find(k => k.t >= T && k.t < T + 30 && k.ma >= 20);
    if (g && r.chance(0.55)) { const a = Math.ceil((g.t - T - 6) / 12) * 12 + 8, made = Math.min(48, g.t - T + g.ma - 2);
      if (made - a >= 12) { ns = ns.filter(e => e.t < T + a - 2); let mk = r.chance(0.5) ? 1 : -1, q = 0;
        for (let t = a, k = 0; t < made - 3; k++) { const haba = t % 12 === 8 ? 4 : 8, saigo = t + haba >= made - 3, c = waon(kyoku, bar, Math.min(3, Math.floor(t / 12))), s = SHITSU[c.q];
          q = k === 0 ? chikai(s.t, c.root, 52 + r.int(0, 10)) : saigo ? chikai(s.t, c.root, q + mk * 2) : tonari(s.sc, c.root, q, mk);
          if (r.chance(0.25)) mk = -mk; if (q > 66) mk = -1; else if (q < 46) mk = 1;
          ns.push({ t: T + t, d: saigo ? 10 : haba, p: [q], v: 0.84 + (r() - 0.5) * 0.1, n: 0.004 }); t += haba; } } }
    oto.push(...ns);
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
// aite(ソロやテーマの音)を渡すと、相手が鳴っていない所に当たる刻みを選び、句の切れ目のすぐ後の裏拍で答える。相手が詰めて弾く小節は手を休めやすい
function bansou(kyoku, r, o) {
  const { hajime, nagasa, netsu, kazu = 4, usui = 0, aite = null } = o; const oto = [], jou = {}; let mae = o.mae ?? 56, kz = r.pick(KIZAMI);
  const naru = aite && aite.length ? naruka(aite) : null, kire = naru ? kuOwari(aite) : [];
  for (let b = 0; b < nagasa; b++) {
    const bar = hajime + b, T = bar * 48;
    if (naru) {
      const isogashii = [0, 12, 24, 36].every(t => naru(T + t) || naru(T + t + 8));
      kz = r.chance(usui) ? [] : r.omomi(KIZAMI.map(k => [k, k.length ? k.reduce((w, [t]) => w * (naru(T + t) ? 0.55 : 1.9), 1) : isogashii ? 2.5 : 0.4]));
      for (const g of kire) if (g.t >= T && g.t < T + 48 && r.chance(0.5)) { const a = Math.ceil((g.t - T - 6) / 12) * 12 + 8;
        if (a < 48 && !kz.some(([t]) => Math.abs(t - a) < 10)) kz = [...kz, [a, a >= 44 ? 4 : 7]].sort((x, y) => x[0] - y[0]); }
    } else if (b % 2 === 0 || r.chance(0.5)) kz = r.chance(usui) ? [] : r.pick(KIZAMI);
    for (const [t, d] of kz) {
      const saki = t >= 44, c = saki ? waon(kyoku, bar + 1, 0) : waon(kyoku, bar, Math.floor(t / 12));
      const ns = osae(c, mae, kazu, r, jou); mae = jou.ns[0];
      oto.push({ t: T + t, d, p: ns, v: 0.42 + netsu * 0.25 + (r() - 0.5) * 0.1, n: ms((r() - 0.5) * 0.006) });
    }
  }
  return { oto, mae };
}

// ---- ドラム ----
// ライドの裏拍は他の楽器より後ろ(跳ねが大きい)。shu = "hat" なら刻みを閉じたハイハットで(2 拍子のテーマやベースのソロ)。
// aite を渡すとスネアの合いの手は相手の隙間を好み、句の切れ目に答える。comp(伴奏)を渡すと、その裏拍の突きにスネアかキックを合わせる
function drums(kyoku, r, o) {
  const { hajime, nagasa, netsu, fill = [], crash = false, yasumi = [], aite = null, comp = null, shu = "ride", shizuka = false } = o;
  const d = { ride: [], hat: [], kick: [], snare: [], tom: [], crash: [], brush: [] }, brush = shu === "brush", yowai = brush ? 0.65 : 1;   // brush = ブラシでスネアをこすり続け、跳ねる所を軽く叩く
  const haku = 60 / kyoku.tempo, hiroi = haku * Math.max(0.008, Math.min(0.03, 0.03 - (kyoku.tempo - 140) * 0.00035));
  const naru = aite && aite.length ? naruka(aite) : null, kire = naru ? kuOwari(aite) : [], yure = () => ms((r() - 0.5) * 0.005);
  for (let b = 0; b < nagasa; b++) {
    const bar = hajime + b, T = bar * 48;
    if (yasumi.includes(b)) continue;
    if (fill.includes(b)) { for (const [k, v] of Object.entries(ume(r, T, 48, netsu))) d[k].push(...v.map(e => ({ ...e, v: e.v * yowai }))); continue; }
    const kata = r.omomi([[[0, 12, 20, 24, 36, 44], 5], [[0, 12, 20, 24, 36], 1.5], [[0, 8, 12, 20, 24, 36, 44], 1 + netsu], [[0, 12, 24, 36, 44], 1.5], [[0, 12, 24, 36], 0.7]]);
    for (const t of kata) { const ura = t % 12 !== 0, n = ms((ura ? hiroi : 0) + (r() - 0.5) * 0.004);
      if (brush) { if (ura || t % 24) d.snare.push({ t: T + t, d: 3, p: "snareSoft", v: (ura ? 0.14 : 0.2) + r() * 0.06, n }); }
      else if (shu === "hat") d.hat.push({ t: T + t, d: 4, p: "hh", v: (ura ? 0.3 : t % 24 ? 0.72 : 0.42) + r() * 0.08, n });
      else d.ride.push({ t: T + t, d: 4, p: "rd", v: (ura ? 0.5 : (t % 24 ? 0.95 : 0.8)) * (0.75 + netsu * 0.25) * (0.94 + r() * 0.12) * (shizuka ? 0.85 : 1), n }); }
    if (brush) { for (let k = 0; k < 4; k++) d.brush.push({ t: T + k * 12, d: 11, p: "pink", v: (k % 2 ? 0.8 : 0.55) + r() * 0.1 });
      if (r.chance(0.2)) d.ride.push({ t: T + r.pick([0, 24, 44]), d: 4, p: "rd", v: 0.3 + r() * 0.15, n: 0 });                  // ときどきシンバルで色を付ける
      if (netsu > 0.45) d.hat.push({ t: T + 12, d: 4, p: "hh", v: 0.3 + r() * 0.08 }, { t: T + 36, d: 4, p: "hh", v: 0.3 + r() * 0.08 }); }
    else if (shu !== "hat") d.hat.push({ t: T + 12, d: 4, p: "hh", v: (0.62 + r() * 0.14) * (shizuka ? 0.8 : 1) }, { t: T + 36, d: 4, p: "hh", v: (0.62 + r() * 0.14) * (shizuka ? 0.8 : 1) });
    if (kyoku.tempo < 190 && !brush && !shizuka) for (let k = 0; k < 4; k++) d.kick.push({ t: T + k * 12, d: 4, p: "kickSoft", v: 0.22 });   // そっと 4 つ踏む
    const tataku = (t, v, doko = "snare") => { if (!d[doko].some(e => e.t === T + t) || doko === "kick") d[doko].push({ t: T + t, d: 4, p: doko === "kick" ? "kickSoft" : "snareSoft", v: Math.min(1, v * yowai), n: yure() }); };
    const n = r.omomi([[0, 2], [1, 3], [2, 2 + netsu * 3], [3, netsu * 3]]), basho = [8, 20, 32, 44, 44, 16, 28, 40];          // スネアの合いの手
    for (let k = 0; k < n; k++) tataku(naru ? r.omomi(basho.map(x => [x, naru(T + x) ? 0.6 : 2.5])) : r.pick(basho), 0.3 + r() * 0.3 + netsu * 0.2);
    for (const g of kire) if (g.t >= T && g.t < T + 48) { const a = Math.ceil((g.t - T - 6) / 12) * 12 + 8;                    // 句が切れたすぐ後の裏拍で答える
      if (a < 48) { const te = r.omomi([["snare", 3], ["kick", 0.6 + netsu], ["nashi", 3 - netsu * 1.5]]); if (te === "snare") tataku(a, 0.42 + r() * 0.2 + netsu * 0.2); else if (te === "kick") tataku(a, 0.7, "kick"); } }
    if (comp) for (const e of comp) if (e.t >= T && e.t < T + 48 && e.t % 12 === 8 && r.chance(0.25 + netsu * 0.25)) tataku(e.t - T, r.chance(0.75) ? 0.4 + r() * 0.2 + netsu * 0.15 : 0.7, r.chance(0.75) ? "snare" : "kick");   // 伴奏と同じ裏拍を突く
    if (r.chance((0.08 + netsu * 0.15) * (brush ? 0.4 : 1))) d.kick.push({ t: T + r.pick([8, 32, 44]), d: 4, p: "kickSoft", v: 0.75 * yowai });               // 落とす一発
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
  const trio = kyoku.hensei === "trio", organ = kyoku.hensei === "organ", junban = trio ? ["pno"] : (r.chance(0.5) ? [0, 1] : [1, 0]).map(i => (organ ? ["org", "gtr"] : kyoku.hensei === "sax" ? ["sax", "pno"] : ["vib", "pno"])[i]);
  // 場面の変化。brk = テーマの終わり 2 小節で全員が止まり、最初のソロ奏者がひとりで弾き込む。stop = ソロの頭で伴奏が小節の頭だけを突く。pedal = ソロの最後の 4 小節でベースが属音に居座る
  // 叙情派: ストップタイムは使わず、ブレイクは控えめ。遅い曲はソロを 1 コーラスにする。4 小節交換はドラムとではなくピアノとベースで
  const jojou = kyoku.fuu === "jojou", osoi = jojou && kyoku.tempo < 100;
  const modal = !!kyoku.kata.modal, brk = !modal && r.chance(jojou ? 0.15 : 0.35); if (brk) yaku[yaku.length - 1].brk = junban[0];
  junban.forEach((dare, ban) => { const m = osoi ? 1 : kai(trio ? r.int(3, 5) : r.int(2, 4)), stop = !jojou && !(brk && ban === 0) && r.chance(kyoku.kata.blues ? 0.3 : 0.15) ? (n >= 32 ? 8 : 4) : 0, pedal = !modal && m > 1 && r.chance(jojou ? 0.4 : 0.3), hitori = dare === "gtr" && !stop && !(brk && ban === 0) && r.chance(0.3);
    for (let k = 0; k < m; k++) yaku.push({ shu: "solo", dare, netsu: 0.4 + 0.55 * (k + 0.5) / m, kai: k, zen: m, stop: k === 0 ? stop : 0, pedal: pedal && k === m - 1, hitori: k === 0 && hitori ? 4 : 0 }); });
  // ベースのソロ: トリオではほぼ毎回、カルテットではときどき。音量を落として聴かせる所なので熱は低い
  if (!organ && r.chance(osoi ? 0.3 : trio ? 0.85 : 0.4)) { const m = mijikai ? r.int(1, 2) : 1; for (let k = 0; k < m; k++) yaku.push({ shu: "solo", dare: "bass", netsu: 0.3 + 0.15 * k, kai: k, zen: m }); }
  if (r.chance(osoi ? 0 : jojou ? 0.5 : 0.7) && n % 4 === 0) for (let k = 0; k < (n === 12 ? 2 : 1); k++) yaku.push({ shu: "yon", netsu: jojou ? 0.65 : 0.85, kai: k });
  yaku.push({ shu: "ato", netsu: 0.6, kai: 0 });
  return yaku;
}
const YAKU_NA = { tema: "テーマ", solo: "ソロ", yon: "4 小節交換", ato: "後テーマ", owari: "終わり", hajime: "入り" };
export const yakuNa = (y) => y.shu === "solo" ? `${{ vib: "ビブラフォン", sax: "テナーサックス", pno: "ピアノ", bass: "ベース", org: "オルガン", gtr: "ギター" }[y.dare]}のソロ ${y.kai + 1}/${y.zen}` : YAKU_NA[y.shu];
// 4 小節交換で、b 小節目を弾いているのは誰か(vib / pno / drums)
export const yonDare = (kyoku, yaku, b) => { const k = Math.floor(b / 4); if ((k + yaku.kai * (kyoku.nagasa / 4)) % 2 !== 0) return kyoku.fuu === "jojou" ? "bass" : "drums"; const ato = (k >> 1) % 2 !== 0;
  return kyoku.hensei === "organ" ? (ato ? "gtr" : "org") : kyoku.hensei === "trio" || ato ? "pno" : kyoku.hensei === "sax" ? "sax" : "vib"; };

// ---- オルガントリオ(オルガン・ギター・ドラム)。ベース奏者はいない。オルガンの左手がベースを歩く ----
// 同時に鳴る声部は必ず別のパートにする: org = 右手の旋律、orgL = 右手の和音、orgP = 打鍵の瞬間だけ鳴る 3 倍音、orgC = 接点の音、orgB = 左手のベース
// ソロの線に 2 音・3 音を織り交ぜる。句(休みで区切られたまとまり)ごとに弾き方を決めるので、気まぐれではなく意図した変化に聞こえる。
//   tan = 単音のまま / futatsu = 長めの音と拍の頭に 3 度か 6 度下を重ねる / mitsu = 長めの音と句の終わりを和音の音 3 つで突く / oct = 句まるごとオクターブ(ギターだけ)
// 重ねる音は旋律の下に置く(旋律がいちばん上で聞こえる)。音階の外の経過音には重ねない
function kasaneru(oto, kyoku, r, { soko, oct = false, netsu = 0.5, tsuyosa = 1, tan = 0, osoi = false, block = 0, yondo = false, hatten = 0, pos0 = 0, posHaba = 1, n = 1 }) {   // block = 旋律を和音で包む句の重み(下に和音の音 3 つと、1 オクターブ下の旋律)   // tan = 単音の句を増やす重み、osoi = 重ねるのはゆっくりした音だけ(ピアノ)
  const es = oto.map(e => ({ ...e, v: e.v * tsuyosa })).sort((a, b) => a.t - b.t), ku = []; let ima = null, owari = -99;
  for (const e of es) { if (!ima || e.t - owari >= 6) { ima = []; ku.push(ima); } ima.push(e); owari = e.t + e.d; }
  let octNokori = 0;                              // オクターブ奏法は 1 句だけでなく、始めたら 2〜3 句続ける(ひとまとまりの場面になる)
  for (const k of ku) {
    const pos = hatten ? pos0 + posHaba * Math.min(1, k[0].t / (n * 48)) : 0, kae = hatten ? k[0].kae || (k[1] && k[1].kae) || 0 : 0;   // 展開: 出だしは単音、後ろへ行くほど重音。動機の繰り返しは重音にする
    let te = octNokori > 0 ? "oct" : kae && r.chance(0.8) ? (kae >= 2 ? "mitsu" : "futatsu")
      : r.omomi([["tan", Math.max(0.6, 4.2 - netsu + tan + hatten * (3 - 7 * pos))], ["futatsu", 2.4 + netsu + hatten * 5 * pos], ["mitsu", 1.2 + netsu + hatten * 2 * Math.max(0, pos - 0.5)], ["oct", oct ? (0.3 + netsu * 0.35) * (hatten ? 0.4 + 1.6 * pos : 1) : 0], ["block", block]]);
    if (te === "oct") octNokori = octNokori > 0 ? octNokori - 1 : osoi ? 0 : r.int(1, 2);
    const haba = yondo ? r.pick([2, 2, 3]) : r.chance(0.6) ? 2 : 5;   // 3 度(2 つ下)か 6 度(5 つ下)。ギター(yondo)は 3 度か 4 度で、指板の上で隣り合う弦に収まる幅
    k.forEach((e, i) => {
      const p = e.p[0], c = waon(kyoku, Math.floor(e.t / 48), Math.floor((e.t % 48) / 12)), s = SHITSU[c.q], saigo = i === k.length - 1, nagai = e.d >= 8;
      const hayai = e.d < 8 || (i + 1 < k.length && k[i + 1].t - e.t < 8) || (i > 0 && e.t - k[i - 1].t < 8);   // 8 分音符が続く速い動きの中の音
      if (te === "block") { if ((hayai && e.d < 8) || !s.sc.includes(mod(p - c.root, 12))) return;
        const a = tonari(s.t, c.root, p, -1), b = tonari(s.t, c.root, a, -1), cc = tonari(s.t, c.root, b, -1), ps = [...new Set([p - 12, cc, b, a, p])].filter(x => x >= soko).sort((x, y) => x - y);
        if (ps.length >= 3) { e.p = ps; e.kasane = true; e.v *= 0.66; } return; }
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
// ジョー・パス流のギターソロ: 単音の線が主。長い音や句の終わりは、旋律をいちばん上にして下に和音の音を付ける(コードメロディ)。
// 3 度の重音はたまに、オクターブはごく稀に(オクターブ奏法はウェス・モンゴメリーの持ち味なので控える)
function gtrPass(sen, kyoku, r) {
  const es = sen.map(e => ({ ...e })).sort((a, b) => a.t - b.t), ku = []; let ima = null, owari = -99;
  for (const e of es) { if (!ima || e.t - owari >= 6) { ima = []; ku.push(ima); } ima.push(e); owari = e.t + e.d; }
  for (const k of ku) { const te = r.omomi([["sen", 5], ["juu", 0.8], ["oct", 0.2]]);
    k.forEach((e, i) => { const p = e.p[0], c = waon(kyoku, Math.floor(e.t / 48), Math.floor((e.t % 48) / 12)), s = SHITSU[c.q], saigo = i === k.length - 1;
      if (!s.sc.includes(mod(p - c.root, 12))) return;
      if ((e.d >= 10 || (saigo && e.d >= 8)) && r.chance(0.5)) { const pcs = [...new Set([...s.a.map(x => x % 12), ...s.t])], ns = [];
        for (let m = p - 3; m >= Math.max(48, p - 14) && ns.length < 3; m--) if (pcs.includes(mod(m - c.root, 12)) && (!ns.length || ns[ns.length - 1] - m >= 3)) ns.push(m);
        if (ns.length >= 2) { e.p = [...ns.reverse(), p]; e.kasane = true; e.cm = true; e.v *= 0.8; } return; }
      if (te === "juu" && (e.d >= 8 || e.t % 12 === 0)) { const q = tonari(s.sc, c.root, tonari(s.sc, c.root, p, -1), -1); if (p - q >= 3 && q >= 48) { e.p = [q, p]; e.kasane = true; e.v *= 0.84; } }
      else if (te === "oct" && p - 12 >= 48) { e.p = [p - 12, p]; e.kasane = true; e.oct = true; e.v *= 0.84; } }); }
  return es;
}
const orgKazari = (tr) => {                       // ハモンドのパーカッションは、前の音を離してから弾いた音にだけ付く
  const es = [...tr.org].sort((a, b) => a.t - b.t); let owari = -99;
  for (const e of es) { if (e.t - owari >= 1) tr.orgP.push({ t: e.t, d: 6, p: e.p, v: Math.min(1, e.v * 0.9), yurui: e.yurui, n: e.n }); tr.orgC.push({ t: e.t, d: 1, p: "white", v: 0.5, yurui: e.yurui, n: e.n }); owari = e.t + e.d; }
};
// ギターの和音は弦ごとに別のパートへばらし、弦から弦へ 10〜18 ミリ秒ずつ遅らせて鳴らす(同時に鳴らすと鍵盤で弾いたように聞こえる)。
// 表拍は低い弦から(ダウン)、裏拍は高い弦から(アップ)が基本。アップではいちばん低い弦を抜くことがある。強さは先に当たる弦ほど強く、全体の幅は狭める
// 単音の弾き方は slowhand-infinity から: フレーズの頭(休みのあと)は半音か全音下から滑り込む、長い音は揺らす(低い巻き弦ほど浅い)、音の頭にピックの音。
// 和音もときどき 1 フレット下から滑り込む
const GTR = ["gtr", "gtr2", "gtr3", "gtr4"];
const GTR_SOLO_V = 0.8;
// ソロ(単音と重音)の音作り。伴奏の和音とは別にする: 歪みへの押し込みは弱く(oshi)、フィルターの山はなだらかに(yama)、
// はじいた瞬間だけ明るく、すぐ丸くなる(akarusa = 開く幅のオクターブ。強く弾くほど大きく開く)。tsuyosa = 大きさの合わせ
export const GTR_SOLO = { oshi: 1.4, yama: 0.8, akarusa: 0.7, tsuyosa: 1.5 };   // 持ち主が聴き比べで選んだ案(D: 軽い歪み、ピックの当たりを明るく)
export const setGtrSolo = (o) => Object.assign(GTR_SOLO, o);
// ギター全体の音作り。lpf = 上を切る位置、q と oshi = 伴奏の和音の山の鋭さと歪みへの押し込み、room / roomsize / roomlp = ギターだけの残響、pikku = ピックの当たる音の大きさ
// いまの値はジョー・パス寄り(持ち主の指定): ほぼ歪ませず、上を早めに丸め、山は付けず、ピックの当たりは控えめ、残響は多め。
// それまでの値は lpf 1800 / q 3 / oshi 2 / room .24 / roomsize 1.6 / roomlp 3400 / pikku 1、ソロは oshi 2.2 / yama .9 / akarusa 1.5 / tsuyosa 1.3、GTR_GAIN .2
export const GTR_TONE = { lpf: 1500, q: 1, oshi: 1.3, room: 0.6, roomsize: 3.4, roomlp: 3200, pikku: 0.5 };   // 残響は持ち主が聴き比べで選んだ深さ(案 3)
export const setGtrTone = (o) => Object.assign(GTR_TONE, o);
export let GTR_GAIN = ".22";
export const setGtrGain = (g) => { GTR_GAIN = String(g); };
function gtrBarasu(tr, r, kyoku = null) {
  const moto = [...tr.gtr].sort((a, b) => a.t - b.t); for (const g of GTR) tr[g] = []; tr.gtrP = []; tr.gtrQ = []; let owari = -99, mae = null, maeSoko = null, maeWaon = null, maeOto = null, nade = 0;
  const pikku = (e, v) => tr.gtrP.push({ t: e.t, d: 1, p: "white", v: v * GTR_TONE.pikku, yurui: e.yurui, n: e.n });
  const kyu = (e) => { if (e.t >= 1) tr.gtrQ.push({ t: e.t - 1, d: 2, p: "pink", v: 0.4 + r() * 0.3, yurui: e.yurui }); };   // 左手が巻き弦を滑る音。位置を大きく移る直前に
  const blues = !!(kyoku && kyoku.kata.blues), aku = (v) => Math.round(GTR_SOLO.akarusa * (0.45 + 0.75 * Math.min(1, v)) * 10) / 10;
  for (const e of moto) {
    if (e.bs) { pikku(e, 0.3); tr.gtr.push({ ...e, os: GTR_SOLO.oshi, lq: GTR_SOLO.yama, le: 0.3, at: 0.002, rl: 0.12, v: Math.min(1, e.v * GTR_SOLO.tsuyosa) }); continue; }   // ひとりで弾く場面の、低い弦のベース
    if (e.p.length === 1) {
      const p = e.p[0], atama = !mae || e.t - owari >= 6, iv = mae ? p - mae.p[0] : 0, tsunagi = mae && Math.abs(e.t - (mae.t + mae.d)) <= 1;
      const hammer = tsunagi && Math.abs(iv) >= 1 && Math.abs(iv) <= 2 && r.chance(0.4);        // 隣の音へはピックを使わず、左手だけで叩く/引っかける
      const kazari = !hammer && !atama && e.t % 12 === 0 && r.chance(0.12);                        // 拍の頭の音に、下の音から素早く叩き上げる飾り
      const magari = !hammer && !kazari && !atama && e.d >= 8 && r.chance(blues ? 0.06 : 0.03);     // 長めの音を半音下からゆっくり押し上げる(チョーキング)
      const suberikomi = !hammer && atama && r.chance(0.25), sl = hammer ? -iv : suberikomi ? r.pick([-1, -1, -2]) : kazari ? r.pick([-1, -2]) : magari ? -1 : 0;
      if (!hammer) pikku(e, 0.35 + 0.4 * Math.min(1, e.v)); if (mae && !atama && Math.abs(iv) >= 5 && r.chance(0.35)) kyu(e);
      // 句の頭の高い音の前に、下の弦を一気になで上げる(和音の音を 1 目盛りずつ)
      if (kyoku && atama && nade < 1 && p >= 62 && e.t - owari >= 8 && e.t >= 3 && r.chance(0.02)) { nade++;   /* 持ち主の耳: 多いとうるさい。1 コーラスに多くて 1 回 */ const c = waon(kyoku, Math.floor(e.t / 48), Math.floor((e.t % 48) / 12)), s = SHITSU[c.q]; let q = p;
        const ns = [0, 1, 2].map(() => (q = tonari(s.t, c.root, q, -1))).reverse(); ns.forEach((x, i) => { if (x >= 45) tr.gtr.push({ t: e.t - 3 + i, d: 1, p: [x], v: 0.3 + i * 0.05, os: GTR_SOLO.oshi, lq: GTR_SOLO.yama, le: 0.3, at: 0.002, rl: 0.03, yurui: e.yurui, n: e.n }); }); }
      // はじく音は次の音の手前でわずかに切れる。左手だけでつなぐ音(ハンマリング)の前は切らずに伸ばす
      if (hammer && maeOto) maeOto.d = maeOto.nagasa;
      const vv = (0.5 + 0.38 * Math.min(1, e.v)) * (hammer ? 0.8 : 1) * GTR_SOLO_V * GTR_SOLO.tsuyosa, oto = { ...e, nagasa: e.d, d: e.d >= 8 ? e.d - 2 : e.d >= 4 ? e.d - 1 : e.d, os: GTR_SOLO.oshi, lq: GTR_SOLO.yama, le: hammer ? 0.2 : aku(e.v), at: hammer ? 0.006 : 0.002,
        v: Math.min(1, vv), sl, sd: hammer || kazari ? 0.02 : magari ? 0.1 : 0.045, rl: e.d <= 6 ? 0.08 : 0.22, vb: 0 };
      // フュージョン版で持ち主の耳から分かったこと(2026-12-13)を移した:
      //   滑り込みは音程が拍より後に届くと遅れて聞こえる。速くして、拍の 40 ms 前から始める(小節の頭は前へ出せない)。ハンマリングの立ち上がりも 30 ms では遅い
      //   ビブラートは鳴り始めから掛けない。長い音を 2 つに分け、後半を同じ録音の途中から鳴らして(弾き直しに聞こえない)そこだけ揺らす
      if (suberikomi && e.t % 48 !== 0) oto.n = (oto.n || 0) - 0.04;
      tr.gtr.push(oto); maeOto = oto; owari = e.t + e.d;
      if (kyoku && e.d >= 14) { const okure = Math.max(8, Math.round(oto.d * 0.45)), nokori = 48 - (e.t % 48);
        if (okure + 4 <= nokori && oto.d - okure >= 4) { const yure = (0.1 + r() * 0.1) * (p < 52 ? 0.5 : p < 59 ? 0.75 : 1);
          const ato = { ...oto, t: e.t + okure, d: oto.d - okure, nagasa: e.d - okure, sl: 0, sd: 0.09, pa: 1 /* アームを使わないギターの揺れは上にしか振れない。中心を揺れ幅ぶん上げる */, n: 0, at: 0.02, le: 0, vb: yure, bg: Math.round(okure * 5 / kyoku.tempo / 4.26 * 1000) / 1000, tsuzuki: true };
          tr.gtr.push(ato); oto.miseD = oto.d; oto.d = okure; oto.nagasa = okure; oto.rl = 0.02; maeOto = ato; } }
      mae = e; continue; }
    // 和音。細かく刻むときは弦の間をほぼ詰めて短く切り、歯切れよく。長く伸ばすときはゆっくり鳴らし下ろして響かせる。間の幅は毎回変える
    const ps = [...e.p].sort((a, b) => a - b).slice(0, e.ue ? 3 : 4), n = ps.length, solo = !!e.kasane, kizami = !solo && e.d <= 8, nagai = !solo && e.d >= 14;
    // 短い間に続くカッティングは、右手が振り子のように往復するのでダウンとアップが交互になる
    const tsuzuki = !solo && maeWaon !== null && e.t - maeWaon.t <= 8, down = solo ? true : tsuzuki ? !maeWaon.down : e.t % 12 !== 8 ? !r.chance(0.12) : r.chance(0.3); maeWaon = { t: e.t, down };
    const ma = e.cm ? 0.0008 + r() * 0.0012 : e.oct ? 0.007 + r() * 0.004 :   /* コードメロディは指でつまんでほぼ同時に */ kizami ? 0.0012 + r() * 0.002 : nagai ? 0.005 + r() * 0.007 : 0.0025 + r() * 0.003;   // オクターブは親指で下から上へなでる
    const nuku = !down && n === 4 && r.chance(0.35), kazu = nuku ? n - 1 : n, tsuyosa = solo ? (0.5 + 0.38 * Math.min(1, e.v)) * GTR_SOLO_V * 0.9 * GTR_SOLO.tsuyosa : (0.46 + 0.3 * Math.min(1, e.v) + (kizami ? 0.08 : 0)) * 0.72;   // 伴奏はオルガンの上鍵盤を隠さない強さに
    const d = kizami ? Math.max(2, Math.round(e.d * 0.5)) : nagai ? e.d + 4 : e.d, rl = solo ? (e.d <= 6 ? 0.08 : 0.2) : kizami ? 0.04 : nagai ? 0.35 : 0.16, suberu = !kizami && r.chance(solo ? 0.25 : 0.15) ? -1 : 0;
    pikku(e, e.oct ? 0.2 : (kizami ? 0.6 : 0.4) + 0.3 * Math.min(1, e.v)); if (maeSoko !== null && Math.abs(ps[0] - maeSoko) >= 3 && r.chance(0.25)) kyu(e); maeSoko = ps[0];
    ps.forEach((p, i) => { if (nuku && i === 0) return;
      const jun = down ? i - (nuku ? 1 : 0) : n - 1 - i;                                   // 何番目に当たる弦か
      tr[GTR[i + (e.ue ? 1 : 0)]].push({ ...e, d, p: [p], os: solo ? GTR_SOLO.oshi * 0.85 : GTR_TONE.oshi, lq: solo ? GTR_SOLO.yama : GTR_TONE.q, le: solo ? aku(e.v) : 0, sl: suberu, sd: 0.08, rl, v: Math.min(1, tsuyosa * (e.oct ? (i === n - 1 ? 1.05 : 0.72) : 1 - 0.07 * jun) * (0.96 + r() * 0.08)), yurui: (e.yurui || 0) + (jun - (kazu - 1) / 2) * ma + (r() - 0.5) * 0.0015 }); });
    mae = null; maeOto = null;
  }
  for (const e of tr.gtr) delete e.nagasa;
}
const SOLO_HANI = { get sax() { return [KAN.lo, KAN.hi]; }, vib: [58, 86], pno: [62, 91], org: [55, 88], gtr: [55, 79] }, TAIKO = ["ride", "hat", "kick", "snare", "tom", "crash", "brush"];
const nuku = (tr, na, kara, made) => { for (const g of new Set(na)) if (tr[g]) tr[g] = tr[g].filter(e => e.t < kara * 48 || e.t >= made * 48); };
// 場面の変化を 1 コーラスぶんの演奏に当てる。bassNa / compNa / temaNa = ベース・伴奏・テーマのパート名、kazu = 伴奏の音の数
function bamen(tr, kyoku, yaku, r, { bassNa, compNa, temaNa, kazu }) {
  const n = kyoku.nagasa, ippatsu = (bar, v) => { const c = waon(kyoku, bar, 0), T = bar * 48;                // 全員で小節の頭を突く
    tr[bassNa].push({ t: T, d: 9, p: [chikai([0], c.root, 38)], v: 0.85 * v }); tr[compNa].push({ t: T, d: 5, p: osae(c, 56, kazu), v: 0.62 * v });
    tr.kick.push({ t: T, d: 4, p: "kickSoft", v: 0.75 * v }); tr.snare.push({ t: T, d: 4, p: "snareSoft", v: 0.5 * v }); };
  if (yaku.brk) { const B = n - 2, [lo, hi] = SOLO_HANI[yaku.brk];
    nuku(tr, [bassNa, compNa, temaNa, yaku.brk, ...TAIKO], B, n); ippatsu(B, 1); tr.crash.push({ t: B * 48, d: 12, p: "cr", v: 0.5 });
    tr[yaku.brk].push(...senritsu(kyoku, r, { hajime: B, nagasa: 2, lo, hi, netsu: 0.8, blues: !!kyoku.kata.blues, yasumi: 0, sugu: true, douki: 0, yurui: 0.012 }).filter(e => e.t >= B * 48 + 12)); }
  if (yaku.stop) { nuku(tr, [bassNa, compNa, "ride", "kick", "snare", "tom", "crash", "brush"], 0, yaku.stop); for (let b = 0; b < yaku.stop; b++) ippatsu(b, b === 0 ? 1 : 0.85); }
  if (yaku.pedal) { const K = n - 4, D = chikai([7], kyoku.key, 36); nuku(tr, [bassNa], K, n);
    for (let b = K; b < n; b++) for (let beat = 0; beat < 4; beat++) { const saigo = b === n - 1 && beat === 3;
      tr[bassNa].push({ t: b * 48 + beat * 12, d: 11, p: [saigo ? chikai([0], waon(kyoku, 0, 0).root, D) + r.pick([-1, 1]) : D + (beat === 2 && r.chance(0.3) ? 12 : 0)], v: (beat % 2 ? 0.88 : 0.76) + (r() - 0.5) * 0.06, n: ms(-0.005 + (r() - 0.5) * 0.004) }); } }
  for (const g of [bassNa, compNa, yaku.brk].filter(Boolean)) tr[g].sort((a, b) => a.t - b.t);
}
function ensouOrgan(kyoku, yaku, r, jou) {
  const n = kyoku.nagasa, netsu = yaku.netsu, tr = Object.fromEntries(GAKKI.map(g => [g, []]));
  const tasu = (na, oto, zure = 0) => { for (const e of oto) tr[na].push({ ...e, t: e.t + zure }); }, dr = (d) => { for (const k in d) tasu(k, d[k]); };
  let comp = null;                                // いま伴奏している和音の並び(ドラムが合わせる)
  const gtrBansou = (o) => { const b = bansou(kyoku, r, { kazu: 4, mae: jou.mae, ...o }); jou.mae = b.mae; comp = b.oto; return b.oto; };          // ギターは 4 音で短く刻む
  const orgBansou = (o) => { const b = bansou(kyoku, r, { kazu: 4, mae: jou.mae, ...o }); jou.mae = b.mae; comp = b.oto; return b.oto.map(e => ({ ...e, d: Math.round(e.d * 1.8), v: e.v * 0.85 })); };   // オルガンは伸ばす
  const owariFill = [n - 1], blues = !!kyoku.kata.blues;
  if (yaku.shu === "tema" || yaku.shu === "ato") {
    for (const [na, i] of temaJun(kyoku)) tasu("org", kyoku.tema[na].map(e => ({ ...e, v: e.v * (0.9 + netsu * 0.2), yurui: 0.01 })), i * 48);
    const futatsu = yaku.shu === "tema" && yaku.kai === 0 && !kyoku.kata.modal;
    tasu("gtr", gtrBansou({ hajime: 0, nagasa: n, netsu, usui: 0.15, aite: tr.org }));
    tasu("orgB", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, futatsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: owariFill, crash: true, aite: tr.org, comp, shu: futatsu ? (kyoku.brush ? "brush" : "hat") : "ride" }));
    bamen(tr, kyoku, yaku, r, { bassNa: "orgB", compNa: "gtr", temaNa: "org", kazu: 4 });
  } else if (yaku.shu === "solo") {
    const shizuka = kyoku.brush && yaku.kai === 0 && netsu <= 0.56 && kyoku.tempo < 170;   // ソロの静かな出だしはブラシで
    if (yaku.dare === "org") { tasu("org", kasaneru(senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 55, hi: 88, netsu, blues, p: jou.org, yurui: 0.01 }), kyoku, r, { soko: 58, netsu, tsuyosa: 0.75 /* オルガンのソロはテーマより大きくなりすぎるので抑える */ })); tasu("gtr", gtrBansou({ hajime: 0, nagasa: n, netsu, usui: 0.12, aite: tr.org })); }
    else { const sen = gtrPass(senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 55, hi: 79, netsu, blues, p: jou.gtr, yurui: 0.012, douki: 0.35, bop: true, yasumi: 0.8 }), kyoku, r); tasu("gtr", sen);
      // 線と和音の行き来: 句が切れたら、自分で和音を突いてから次の線へ。半音隣の和音から滑り込むこともある
      for (const g of kuOwari(sen)) if (g.ma >= 18 && g.ma < 1e8 && r.chance(0.6)) { const a = Math.ceil((g.t % 48 - 2) / 12) * 12 + 8 + Math.floor(g.t / 48) * 48, made = g.t + g.ma; if (a + 8 >= made || a >= n * 48) continue;
        const wa = (t) => osae(waon(kyoku, Math.floor(t / 48), Math.min(3, Math.floor((t % 48) / 12) + 1)), 56, 4).slice(1), ns = wa(a);
        if (a + 12 < made && r.chance(0.35)) { const mk = r.pick([-1, 1]); tr.gtr.push({ t: a, d: 3, p: ns.map(x => x + mk), v: 0.45, yurui: 0.006 }, { t: a + 4, d: 6, p: ns, v: 0.55, yurui: 0.006 }); }
        else tr.gtr.push({ t: a, d: 4, p: ns, v: 0.5, yurui: 0.006 });
        if (a + 24 + 8 < made && a + 24 < n * 48 && r.chance(0.5)) tr.gtr.push({ t: a + 24, d: 4, p: wa(a + 24), v: 0.5, yurui: 0.006 }); }
      tasu("orgL", orgBansou({ hajime: 0, nagasa: n, netsu: netsu * 0.5, usui: 0.5, aite: tr.gtr })); }   // ギターが自分で和音を入れるので、オルガンの伴奏は薄く
    tasu("orgB", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: yaku.kai === yaku.zen - 1 ? owariFill : (r.chance(0.5) ? owariFill : []), crash: yaku.kai === 0 && !shizuka, aite: tr[yaku.dare], comp, shu: shizuka ? "brush" : "ride" }));
    bamen(tr, kyoku, yaku, r, { bassNa: "orgB", compNa: yaku.dare === "org" ? "gtr" : "orgL", temaNa: "org", kazu: 4 });
    if (yaku.hitori && yaku.dare === "gtr") { const H = yaku.hitori;   // ギターひとり: 低い弦でベースを歩かせ、裏拍に和音を挟む。ほかはハイハットだけ残して止まる
      nuku(tr, ["gtr", "orgL", "orgB", "ride", "kick", "snare", "tom", "crash", "brush"], 0, H);
      for (const e of bass(kyoku, r, { hajime: 0, nagasa: H, netsu: 0.4, p: 43 })) { if (e.d < 8) continue; let q = e.p[0] + 12; while (q > 57) q -= 12; while (q < 40) q += 12; tr.gtr.push({ t: e.t, d: 10, p: [q], v: 1, bs: true, yurui: 0 }); }
      for (let b = 0; b < H; b++) for (const t of r.pick([[20], [20, 44], [8, 32], [44], [20, 32]])) { const c = t >= 44 ? waon(kyoku, b + 1, 0) : waon(kyoku, b, Math.min(3, Math.floor(t / 12) + 1));
        tr.gtr.push({ t: b * 48 + t, d: 3, p: osae(c, 60, 4).slice(1), v: 0.85, ue: true, yurui: 0 }); } }
  } else if (yaku.shu === "yon") {
    for (let i = 0; i < n; i += 4) { const haba = Math.min(4, n - i), dare = yonDare(kyoku, yaku, i);
      if (dare === "drums") { dr(ume(r, i * 48, haba * 48, 0.9)); continue; }
      { const sen = senritsu(kyoku, r, { hajime: i, nagasa: haba, lo: dare === "org" ? 58 : 55, hi: dare === "org" ? 88 : 79, netsu: 0.9, blues, yasumi: 0.5, yurui: 0.012, bop: dare === "gtr" });
        tasu(dare, dare === "gtr" ? gtrPass(sen, kyoku, r) : kasaneru(sen, kyoku, r, { soko: 58, netsu: 0.9, tsuyosa: 0.75 })); }
      if (dare === "org") tasu("gtr", gtrBansou({ hajime: i, nagasa: haba, netsu: 0.7, usui: 0.3, aite: tr.org })); else tasu("orgL", orgBansou({ hajime: i, nagasa: haba, netsu: 0.5, usui: 0.3, aite: tr.gtr }));
      tasu("orgB", bass(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, p: jou.bass })); dr(drums(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, crash: true, aite: tr[dare], comp })); }
  }
  // ギターは 1 本の列なので、単音の旋律と和音が同じコーラスで重ならないようにしてある(ソロなら旋律だけ、伴奏なら和音だけ)
  orgKazari(tr); gtrBarasu(tr, r, kyoku);
  jou.bass = tr.orgB.length ? tr.orgB[tr.orgB.length - 1].p[0] : jou.bass; jou.org = 72; jou.gtr = 67;
  return tr;
}

// ---- 叙情派のピアノトリオ ----
// ピアノ: 小さめの音で、句の山へ向けてふくらませて引く。ペダルを踏んだように余韻を長く(rl)。左手は 3〜4 音を長めに置く。盛り上がると旋律を和音で包む
// ベース: 会話する(bassKaiwa)。ドラム: ブラシ。熱くなった所だけスティックでライド
const yawaraka = (oto, zentai = 1.05) => { const es = [...oto].sort((a, b) => a.t - b.t), ku = []; let ima = null, owari = -99;
  for (const e of es) { if (!ima || e.t - owari >= 6) { ima = []; ku.push(ima); } ima.push(e); owari = e.t + e.d; }
  for (const k of ku) { const yama = k.reduce((m, e, i) => e.p[e.p.length - 1] > k[m].p[k[m].p.length - 1] ? i : m, 0);
    k.forEach((e, i) => { e.v = Math.max(0.15, Math.min(1, e.v * zentai * (0.92 + 0.26 * (1 - Math.abs(i - yama) / Math.max(1, k.length - 1))))); e.rl = e.d >= 8 ? 0.5 : 0.3; }); }
  return es; };
function ensouJojou(kyoku, yaku, r, jou) {
  const n = kyoku.nagasa, netsu = yaku.netsu, blues = !!kyoku.kata.blues, tr = Object.fromEntries(GAKKI.map(g => [g, []])), owariFill = [n - 1];
  const tasu = (na, oto, zure = 0) => { for (const e of oto) tr[na].push({ ...e, t: e.t + zure }); }, dr = (d) => { for (const k in d) tasu(k, d[k]); };
  const hidari = (o) => { const b = bansou(kyoku, r, { mae: jou.mae, ...o }); jou.mae = b.mae; tasu("pnoL", b.oto.map(e => ({ ...e, d: Math.min(40, Math.round(e.d * 1.6) + 2), v: e.v * 0.82, rl: 0.5 }))); return b.oto; };
  const taiko = (o) => drums(kyoku, r, o.netsu >= 0.62 ? { ...o, shizuka: true } : { ...o, shu: "brush" });
  const migi = (o) => senritsu(kyoku, r, { lo: 60, hi: 89, blues, yurui: 0.014, yasumi: 1.25, douki: 0.4, ...o });
  const tsutsumu = (sen, nt) => yawaraka(kasaneru(sen, kyoku, r, { soko: 52, netsu: nt, tsuyosa: 0.95, tan: 3, osoi: true, block: Math.max(0, (nt - 0.55) * 5) }));
  const utau = (o) => senritsu(kyoku, r, { lo: 40, hi: 64, blues, p: 50, yasumi: 0.8, yurui: 0.01, ...o }).map(e => ({ ...e, v: Math.min(1, e.v * 1.2 + 0.1) }));   // ベースが旋律を弾く
  if (yaku.shu === "tema" || yaku.shu === "ato") {
    for (const [na, i] of temaJun(kyoku)) tasu("pno", yawaraka(kyoku.tema[na].map(e => ({ ...e, yurui: 0.014 })), 1.1), i * 48);
    const comp = hidari({ hajime: 0, nagasa: n, netsu: netsu * 0.7, usui: 0.15, kazu: 4, aite: tr.pno });
    tasu("bass", bassKaiwa(kyoku, r, { hajime: 0, nagasa: n, netsu: 0.2, aite: tr.pno, p: jou.bass }));
    dr(taiko({ hajime: 0, nagasa: n, netsu: netsu * 0.7, fill: [], crash: false, aite: tr.pno, comp }));
    if (yaku.shu === "tema" && yaku.kai === 0 && n >= 16) nuku(tr, ["bass", ...TAIKO], 0, n >= 32 ? 8 : 4);   // 出だしはピアノひとりで
    bamen(tr, kyoku, yaku, r, { bassNa: "bass", compNa: "pnoL", temaNa: "pno", kazu: 3 });
  } else if (yaku.shu === "solo" && yaku.dare === "bass") {
    tasu("bass", utau({ hajime: 0, nagasa: n, netsu: 0.35 + netsu * 0.5 }));
    hidari({ hajime: 0, nagasa: n, netsu: 0.15, kazu: 3, usui: 0.45, aite: tr.bass });
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu: 0.12, crash: false, aite: tr.bass, shu: "brush" }));
  } else if (yaku.shu === "solo") {
    const sen = migi({ hajime: 0, nagasa: n, netsu: netsu * 0.85, p: jou.pno }); tasu("pno", tsutsumu(sen, netsu));
    const comp = hidari({ hajime: 0, nagasa: n, netsu: netsu * 0.6, kazu: 3, usui: 0.3, aite: sen });
    tasu("bass", bassKaiwa(kyoku, r, { hajime: 0, nagasa: n, netsu, aite: sen, p: jou.bass }));
    dr(taiko({ hajime: 0, nagasa: n, netsu: netsu * 0.85, fill: yaku.kai === yaku.zen - 1 ? owariFill : [], crash: false, aite: sen, comp }));
    bamen(tr, kyoku, yaku, r, { bassNa: "bass", compNa: "pnoL", temaNa: "pno", kazu: 3 });
  } else if (yaku.shu === "yon") {                 // ピアノとベースが 4 小節ずつ交代で歌う
    for (let i = 0; i < n; i += 4) { const haba = Math.min(4, n - i), dare = yonDare(kyoku, yaku, i); let sen;
      if (dare === "bass") { sen = utau({ hajime: i, nagasa: haba, netsu: 0.6, yasumi: 0.5 }); tasu("bass", sen); hidari({ hajime: i, nagasa: haba, netsu: 0.2, kazu: 3, usui: 0.4, aite: sen }); }
      else { sen = migi({ hajime: i, nagasa: haba, netsu: 0.65, yasumi: 0.6 }); tasu("pno", tsutsumu(sen, 0.6)); hidari({ hajime: i, nagasa: haba, netsu: 0.4, kazu: 3, usui: 0.3, aite: sen });
        tasu("bass", bassKaiwa(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.4, aite: sen, p: jou.bass })); }
      dr(drums(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.4, crash: false, aite: sen, shu: "brush" })); }
  }
  jou.bass = 40; jou.pno = 74;
  return tr;
}

// 管の吹き方: 句の頭は柔らかく吹き始める。8 分の流れでは裏を舌で突き、表へは息でつなぐ(立ち上がりを遅くして吹き直しに聞こえないように)。
// 句の頭や長い音はときどき下からしゃくる。長い音は揺らす。強く吹くほど明るい。舌で突いた音には息の音をうっすら重ねる(saxI)
// 息継ぎ(2026-12-13 持ち主「サックスにも息継ぎの休符が必要」)。吹きつづけられるのは 4.5 秒ほど(2〜4 小節の間)。それを超える前に、近くの長い音を早めに切るか、裏の 8 分を 1 つ抜いて吸う。乱数は使わない
function ikitsugi(es, tempo) {
  es.sort((a, b) => a.t - b.t); const kagiri = Math.max(96, Math.min(192, Math.round(0.9 * tempo))); let h = 0;
  for (let i = 0; i < es.length - 1; i++) { const e = es[i], n = es[i + 1];
    if (n.t - (e.t + e.d) >= 4) { h = i + 1; continue; }
    if (n.t + n.d - es[h].t <= kagiri) continue;
    let k = -1; for (let j = h; j <= i; j++) if (es[j].d >= 12 && es[j + 1].t - es[h].t >= 48 && (k < 0 || es[j].d >= es[k].d)) k = j;
    if (k >= 0) { es[k].d = es[k + 1].t - 6 - es[k].t; h = k + 1; i = k; continue; }
    let nuku = -1; for (let j = i; j > h + 2; j--) if (es[j].t % 12 === 8 || es[j].t % 12 === 6) { nuku = j; break; }
    if (nuku < 0 && i > h) nuku = i;
    if (nuku >= 0) { es.splice(nuku, 1); h = nuku; i = nuku - 1; } }
  return es;
}
function saxFuku(tr, r, tempo = 140, nagasa = 0) {
  const es = ikitsugi(tr.sax, tempo); tr.sax = es; tr.saxI = [];
  { const m = es[es.length - 1]; if (m && nagasa && m.t + m.d > nagasa * 48 - 4 && m.d >= 8) m.d = Math.max(2, nagasa * 48 - (m.d >= 12 ? 6 : 4) - m.t); }   // コーラスの終わりでも吸う
  let owari = -99, mae = null;
  for (const e of es) { const atama = !mae || e.t - owari >= 6, tsunagi = mae && e.t - owari <= 1, ura = e.t % 12 === 8, slur = tsunagi && !ura && e.d <= 8 && r.chance(0.75);
    e.at = atama ? 0.022 : slur ? 0.05 : 0.012; e.sl = (atama && r.chance(0.3)) || (!atama && e.d >= 10 && r.chance(0.2)) ? -1 : 0; e.sd = 0.09;
    e.vb = e.d >= 12 ? Math.round((0.12 + r() * 0.1) * 100) / 100 : 0; e.rl = e.d >= 8 ? 0.12 : 0.06; e.le = Math.round((0.15 + 1.1 * Math.min(1, e.v)) * 10) / 10;
    if (!slur) tr.saxI.push({ t: e.t, d: Math.min(e.d, 5), p: "pink", v: 0.25 + 0.4 * Math.min(1, e.v), yurui: e.yurui, n: e.n });
    owari = e.t + e.d; mae = e; }
}

// 1 コーラスぶんの演奏。返すのは楽器ごとの音の並び(位置は 0 小節目から)
export function ensou(kyoku, yaku, r, jou) {
  if (kyoku.hensei === "organ") return ensouOrgan(kyoku, yaku, r, jou);
  if (kyoku.fuu === "jojou") return ensouJojou(kyoku, yaku, r, jou);
  const n = kyoku.nagasa, netsu = yaku.netsu, trio = kyoku.hensei === "trio", sax = kyoku.hensei === "sax", kan = sax ? "sax" : "vib"; const tr = { sax: [], saxI: [], pnoL: [], vib: [], pno: [], pnoR: [], bass: [], ride: [], hat: [], kick: [], snare: [], tom: [], crash: [], brush: [] };
  const tasu = (na, oto, zure = 0) => { for (const e of oto) tr[na].push({ ...e, t: e.t + zure }); };
  const dr = (d) => { for (const k in d) tasu(k, d[k]); };
  const tema = (netsuV) => { for (const [na, i] of temaJun(kyoku)) tasu(trio ? "pno" : kan, kyoku.tema[na].map(e => ({ ...e, p: sax ? e.p.map(x => x + KAN.tema) : e.p, v: e.v * (0.9 + netsuV * 0.2), yurui: 0.012 })), i * 48); };
  const owariFill = [n - 1];
  if (yaku.shu === "tema" || yaku.shu === "ato") {
    tema(netsu);                                  // トリオではピアノの右手がテーマ、左手は 3 音の押さえ
    const sen = tr[trio ? "pno" : kan];
    const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu: trio ? netsu * 0.8 : netsu, mae: jou.mae, usui: trio ? 0.2 : 0.15, kazu: trio ? 3 : 4, aite: sen }); jou.mae = b.mae; tasu(trio ? "pnoL" : "pno", b.oto);
    const futatsu = yaku.shu === "tema" && yaku.kai === 0 && !kyoku.kata.modal;
    tasu("bass", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, futatsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: owariFill, crash: true, aite: sen, comp: b.oto, shu: futatsu ? (kyoku.brush ? "brush" : "hat") : "ride" }));
    bamen(tr, kyoku, yaku, r, { bassNa: "bass", compNa: trio ? "pnoL" : "pno", temaNa: trio ? "pno" : kan, kazu: trio ? 3 : 4 });
  } else if (yaku.shu === "solo" && yaku.dare === "bass") {   // ベースのソロ: 歩くのをやめて旋律を弾く。ピアノは薄く、ドラムは静かに。ビブラフォンは休む
    tasu("bass", senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 38, hi: 60, netsu: 0.35 + netsu * 0.5, blues: !!kyoku.kata.blues, p: 48, yasumi: 0.8, yurui: 0.01 }).map(e => ({ ...e, v: Math.min(1, e.v * 1.2 + 0.1) })));
    const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu: 0.15, mae: jou.mae, kazu: 3, usui: 0.5, aite: tr.bass }); jou.mae = b.mae; tasu("pno", b.oto);
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu: 0.12, fill: yaku.kai === yaku.zen - 1 ? owariFill : [], crash: false, aite: tr.bass, shu: "brush" }));
  } else if (yaku.shu === "solo") {
    const shizuka = kyoku.brush && yaku.kai === 0 && netsu <= 0.56 && kyoku.tempo < 170;   // ソロの静かな出だしはブラシで
    let comp;
    if (yaku.dare === kan) {                       // 管は息継ぎがあるので休みをやや多く、線はビバップの長い 8 分
      const kyo = (o) => sax && PNO_SOLO.hatten ? kyoujaku(o, r, PNO_SOLO.hatten, yaku.kai / yaku.zen, 1 / yaku.zen, n) : o;
      tasu(kan, kyo(senritsu(kyoku, r, sax ? { hajime: 0, nagasa: n, lo: KAN.lo, hi: KAN.hi, netsu, blues: !!kyoku.kata.blues, p: jou.vib, yurui: 0.014, bop: true, yasumi: 1.1, ...(PNO_SOLO.hatten ? { nagai: 0.2 + 0.3 * yaku.kai / yaku.zen } : {}) } : { hajime: 0, nagasa: n, lo: 58, hi: 86, netsu, blues: !!kyoku.kata.blues, p: jou.vib, yurui: 0.014 })));
      const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu, mae: jou.mae, usui: 0.1, aite: tr[kan] }); jou.mae = b.mae; tasu("pno", b.oto); comp = b.oto;
    } else {                                      // ピアノ: 右手が旋律、左手は 2 音の薄い押さえ
      const H = PNO_SOLO.hatten, pos0 = yaku.kai / yaku.zen, haba = 1 / yaku.zen;
      const sen = senritsu(kyoku, r, { hajime: 0, nagasa: n, lo: 62, hi: 91, netsu, blues: !!kyoku.kata.blues, p: jou.pno, yurui: 0.01, ...(H ? { douki: 0.5, kaeshiMax: 3, nagai: 0.18 + 0.3 * pos0 } : {}) });
      tasu("pno", kasaneru(H ? kyoujaku(sen, r, H, pos0, haba, n) : sen, kyoku, r, { soko: 52, oct: true, netsu, tsuyosa: 0.92, tan: 4, osoi: true, hatten: H, pos0, posHaba: haba, n }));   // ピアノの右手も 3 度・6 度、3 音、オクターブを織り交ぜる
      const b = bansou(kyoku, r, { hajime: 0, nagasa: n, netsu: netsu * 0.6, mae: jou.mae, kazu: 2, usui: 0.35, aite: tr.pno }); jou.mae = b.mae; tasu("pnoL", b.oto); comp = b.oto;
    }
    tasu("bass", bass(kyoku, r, { hajime: 0, nagasa: n, netsu, p: jou.bass }));
    dr(drums(kyoku, r, { hajime: 0, nagasa: n, netsu, fill: yaku.kai === yaku.zen - 1 ? owariFill : (r.chance(0.5) ? owariFill : []), crash: yaku.kai === 0 && !shizuka, aite: tr[yaku.dare], comp, shu: shizuka ? "brush" : "ride" }));
    bamen(tr, kyoku, yaku, r, { bassNa: "bass", compNa: yaku.dare === kan ? "pno" : "pnoL", temaNa: kan, kazu: 3 });
  } else if (yaku.shu === "yon") {                 // 4 小節ずつ、奏者とドラムが交代
    for (let i = 0, k = 0; i < n; i += 4, k++) {
      const haba = Math.min(4, n - i);
      if ((k + yaku.kai * (n / 4)) % 2 === 0) {
        const dare = yonDare(kyoku, yaku, i);
        const sen = senritsu(kyoku, r, { hajime: i, nagasa: haba, lo: dare === "sax" ? KAN.lo + 2 : dare === "vib" ? 60 : 64, hi: dare === "sax" ? KAN.hi : dare === "vib" ? 86 : 91, netsu: 0.9, blues: !!kyoku.kata.blues, yasumi: 0.5, yurui: 0.012, bop: dare === "sax" }); tasu(dare, dare === "pno" ? kasaneru(sen, kyoku, r, { soko: 52, oct: true, netsu: 0.9, tsuyosa: 0.92, tan: 4, osoi: true }) : sen);
        const b = bansou(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.7, mae: jou.mae, kazu: dare === kan ? 4 : 2, usui: 0.3, aite: sen }); jou.mae = b.mae; tasu(dare === kan ? "pno" : "pnoL", b.oto);
        tasu("bass", bass(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, p: jou.bass }));
        const d = drums(kyoku, r, { hajime: i, nagasa: haba, netsu: 0.8, crash: true, aite: sen, comp: b.oto }); dr(d);
      } else dr(ume(r, i * 48, haba * 48, 0.9));
    }
  }
  // 左手は pnoL のまま別のパートで鳴らす。1 つのパートは 1 本の列なので、旋律と混ぜると旋律が鳴っている間の和音が全部落ちる
  jou.bass = yaku.dare === "bass" ? 40 : tr.bass.length ? tr.bass[tr.bass.length - 1].p[0] : jou.bass;
  jou.vib = tr[kan].length ? tr[kan][tr[kan].length - 1].p[0] : jou.vib; jou.pno = 76;
  if (sax) saxFuku(tr, r, kyoku.tempo, n);
  return tr;
}

// 曲の終わり(2 小節): 最後の和音を全員で鳴らして響かせる
export function owari(kyoku, r) {
  const tr = { sax: [], vib: [], pno: [], pnoR: [], bass: [], ride: [], hat: [], kick: [], snare: [], tom: [], crash: [] };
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
  if (kyoku.hensei === "trio") tr.pno.push({ t: 0, d: 90, p: [chikai(SHITSU[q].t, root, 79)], v: 0.7 }); else if (kyoku.hensei === "sax") tr.sax.push({ t: 0, d: 90, p: [chikai(SHITSU[q].t, root, Math.round((KAN.lo + KAN.hi) / 2) + 4)], v: 0.7, at: 0.03, vb: 0.18, le: 0.9, rl: 0.3 });
  else tr.vib.push({ t: 0, d: 90, p: [chikai(SHITSU[q].t, root, 77)], v: 0.7, ring: true });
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
export const GAKKI = ["sax", "saxI", "vib", "pno", "pnoL", "pnoR", "bass", "org", "orgL", "orgP", "orgC", "orgB", "gtr", "gtr2", "gtr3", "gtr4", "gtrP", "gtrQ", "ride", "hat", "kick", "snare", "tom", "crash", "brush"];
const OTO_NA = (m) => ["c", "db", "d", "eb", "e", "f", "gb", "g", "ab", "a", "bb", "b"][mod(m, 12)] + (Math.floor(m / 12) - 1);
const suu = (x) => { const s = (Math.round(x * 1000) / 1000).toString(); return s.startsWith("0.") ? s.slice(1) : s.startsWith("-0.") ? "-" + s.slice(2) : s; };

// 1 小節ぶんの音を、長さの重みつきの並びにする。返すのは {oto, tsuyosa, zure}。同じ形の 3 本の文字列になる
export function shousetsuMoji(es, haku, swing) {
  es = es.filter(e => e.t >= 0 && e.t < 48).sort((a, b) => a.t - b.t);
  // 音の列はそのまま並べる。値の列は、同じ値が続く所と休みをまとめて文字数を減らす(値は音の頭でしか読まれないので、休みはどちらの値でもよい)
  const o = [], retsu = Array.from({ length: 12 }, () => []), HAJIME = [".5", "0", "0", "0", ".2", ".08", "2", "3", "0", ".002", "0", "0"]; let ima = 0;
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
    if (e.t % 12 === 8 && !e.san) zr += (swing - 2 / 3) * haku;                // 裏拍をテンポに合った位置へ寄せる
    oku(na, w, suu(Math.round(e.v * 100) / 100), suu(zr), suu(e.pa ? -(e.vb || 0) : e.sl || 0), suu(e.vb || 0), suu(e.rl ?? 0.2), suu(e.sd ?? 0.08), suu(e.os ?? 2), suu(e.lq ?? 3), suu(e.le ?? 0), suu(e.at ?? 0.002), suu(e.bg ?? 0), suu(e.pa || 0)); ima = e.t + w;
  }
  oku("~", 48 - ima);
  const [tsuyosa, zure, suberi, yure, hanashi, haya, oshi, yama, akarusa, tachi, hajime, ikari] = retsu.map(tsunagu);
  return { oto: o.join(" "), tsuyosa, zure, suberi, yure, hanashi, haya, oshi, yama, akarusa, tachi, hajime, ikari };
}

const NEIRO = {                                   // 楽器ごとの鳴らし方
  sax: (s) => `note(${s.oto}).sound("${KAN.oto}").velocity(${s.tsuyosa}).nudge(${s.zure}).penv(${s.suberi}).pdecay(.09).vib(5.4).vibmod(${s.yure}).gate(1).attack(${s.tachi}).release(${s.hanashi}).lpf(1500).lpq(.5).lpenv(${s.akarusa}).lpattack(.03).lpdecay(.5).lpsustain(.85).gain(1).pan(.31).room(${KAN.room}).roomsize(${KAN.roomsize}).roomlp(${KAN.roomlp})`,
  saxI: (s) => `sound(${s.oto}).bpf(2600, 1.2).adsr(.015, .08, .15, .04).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.5).pan(.31).room(${KAN.room}).roomsize(${KAN.roomsize}).roomlp(${KAN.roomlp})`,   // 息の音
  vib: (s) => `note(${s.oto}).sound("vibraphone").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.5).gain(.62).pan(.30).room(.2)`,
  pno: (s) => `note(${s.oto}).sound("grand").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(${s.hanashi}).gain(.5).pan(.68).room(.16)`,
  // ハモンドは無限 Emerson 機関の作り方: 倍音を足し、2 声を少しずらして左右に置き、3200Hz で丸め、レスリーは音量と音程の揺れ。
  // ジャズの引き方(16' 5⅓' 8' を全開)にするため 1 オクターブ下を基音にして、その 1・2・3 倍音を主に出す
  org: (s) => `note(${s.oto}).transpose(-12).sound("user").partials([.9, 1, .8, .36, 0, .2, 0, .12]).unison(2).detune(.1).spread(.7).adsr(.004, .03, 1, .05).velocity(${s.tsuyosa}).nudge(${s.zure}).lpf(4200).tremolo(6.6, .3).vib(6.6, .1).gain(.46).pan(.68).room(.16)`,
  orgL: (s) => `note(${s.oto}).transpose(-12).sound("user").partials([.5, 1, .45, .6, 0, .3, 0, .2]).unison(2).detune(.08).spread(.8).adsr(.006, .03, 1, .07).velocity(${s.tsuyosa}).nudge(${s.zure}).lpf(2800).tremolo(.8, .3).vib(.8, .06).gain(.16).pan(.68).room(.2)`,
  orgP: (s) => `note(${s.oto}).add(19).sound("sine").adsr(.001, .18, 0, .01).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.2).pan(.68).room(.16)`,
  orgC: (s) => `sound(${s.oto}).hpf(2500).adsr(.001, .006, 0, .005).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.07).pan(.68)`,
  orgB: (s) => `note(${s.oto}).sound("user").partials([1, .4, .5, .12]).adsr(.006, .08, .8, .06).velocity(${s.tsuyosa}).nudge(${s.zure}).lpf(900).gain(.6).pan(.68).room(.05)`,
  // アンプは Fender Twin Reverb を手本に: 余裕のあるクリーンで歪みは縁だけ(少しざらつく程度)、低い中域を薄くして 1.8 kHz に山、
  // 12 インチ 2 発らしく上は早めに落とす。スプリングリバーブの代わりに、ギターだけ別の小さな部屋(bus 2)で高域を落とした残響。
  // 歪みは音量の後に掛かるので、gain で押し込み、コンプ(声ごと)で粒をそろえ、postgain で全体の大きさを決める
  // ギター: 弦 4 本ぶんの同じ音作り。slowhand-infinity のやり方をジャズ向けに: 実物の録音を鳴らし、キャビネットのように低域と高域を切り、
  // ごく軽く歪ませて粒をそろえる。音の頭にはピックが弦に当たる音を重ねる。フレーズの頭は下から滑り込み、長い音は揺らす(音ごとに指定)
  ...Object.fromEntries(["gtr", "gtr2", "gtr3", "gtr4"].map((g) => [g, (s) => `note(${s.oto}).sound("gtrE")${g === "gtr" ? `.begin(${s.hajime})` : ""}.velocity(${s.tsuyosa}).nudge(${s.zure}).penv(${s.suberi}).pdecay(${g === "gtr" ? s.haya : ".08"})${g === "gtr" ? `.panchor(${s.ikari})` : ""}.vib(5.2).vibmod(${g === "gtr" ? s.yure : 0}).gate(1).attack(${g === "gtr" ? s.tachi : ".002"}).release(${s.hanashi}).hpf(150).lpf(${GTR_TONE.lpf}).lpq(${g === "gtr4" ? GTR_TONE.q : s.yama}).lpenv(${g === "gtr4" ? 0 : s.akarusa}).lpattack(.001).lpdecay(.3).lpsustain(.5).gain(${g === "gtr4" ? GTR_TONE.oshi : s.oshi}).triode(.6).set({ compressor: -24, compressorRatio: 3, compressorKnee: 10, compressorAttack: .004, compressorRelease: .12 }).postgain(GTR_GAIN).pan(.24).room(${GTR_TONE.room}).roomsize(${GTR_TONE.roomsize}).roomlp(${GTR_TONE.roomlp}).bus(2)`.replace("GTR_GAIN", GTR_GAIN)])),
  gtrQ: (s) => `sound(${s.oto}).bpf(2800, 2.5).adsr(.02, .09, 0, .02).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.05).pan(.24)`,
  gtrP: (s) => `sound(${s.oto}).hpf(2500).adsr(.001, .02, 0, .01).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.05).pan(.24)`,
  pnoL: (s) => `note(${s.oto}).sound("grand").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(${s.hanashi}).gain(.42).pan(.66).room(.16)`,
  pnoR: (s) => `note(${s.oto}).sound("grand").velocity(${s.tsuyosa}).gain(.55).pan(.70).room(.25)`,
  bass: (s) => `note(${s.oto}).sound("gm_acoustic_bass").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.09).gain(.95).lpf(1800).room(.05)`,
  ride: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.3).hpf(500).pan(.33).room(.12)`,
  hat: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.3).hpf(2000).pan(.25).room(.08)`,
  kick: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(.5).lpf(2500).pan(.29).room(.06)`,
  snare: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.42).lpf(7000).pan(.28).room(.14)`,
  tom: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(.24).hpf(150).lpf(3200).pan(.31).room(.14)`,   // タムは軽く小さく(持ち主の耳で重すぎた)
  crash: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(.28).pan(.34).room(.2)`,
  brush: (s) => `sound(${s.oto}).hpf(3200).lpf(8000).adsr(.05, .12, .22, .06).velocity(${s.tsuyosa}).gain(.2).pan(.28).room(.14)`,   // ブラシでスネアをこする音
};

// リズム隊は 2 組いる。moto = 最初からのふたり(FluidR3 のベースと、あり物を合わせたドラム)、
// shin = 2026-12-23 に入ったふたり(1958 年製 Otto Rubner のウッドベースと Virtuosity Drums のジャズキット、どちらも CC0 の録音)。
// 弾く中身は同じで、音だけが違う。音量は楽器ごとに単独で書き出し、moto と同じ大きさ(LUFS)に合わせた値。
export const RHYTHM = { moto: "ふたり組 A", shin: "ふたり組 B" };
const JZ_BASS = [24, 27, 31, 34, 38, 41, 45, 48, 52, 55, 57], JZ_NA = (m) => ["c", "cs", "d", "ds", "e", "f", "fs", "g", "gs", "a", "as", "b"][m % 12] + (Math.floor(m / 12) - 1);
// 強さで録音の層を選ぶ(弱・中・強)。同じ層の 2 本は、小節の中の位置で交互に使う(書き直しても同じ録音になる)
const JZ_SOU = { rd: ["jzRide", [0.42, 0.7]], hh: ["jzPedal", []], kickSoft: ["jzKick", [0.65]], snareSoft: ["jzSnare", [0.4, 0.7]] };
const jzOto = (e, b) => { const s = JZ_SOU[e.p]; if (!s) return e; return { ...e, p: `${s[0]}:${s[1].filter(x => e.v > x).length * 2 + ((Math.floor(e.t / 4) + b) & 1)}` }; };
const NEIRO_SHIN = {
  bass: (s) => `note(${s.oto}).sound("jzBass").velocity(${s.tsuyosa}).nudge(${s.zure}).gate(1).release(.09).gain(1.98).lpf(1800).room(.05)`,
  ride: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.76).hpf(500).pan(.33).room(.12)`,
  hat: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.83).hpf(2000).pan(.25).room(.08)`,
  kick: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).gain(4.57).lpf(2500).pan(.29).room(.06)`,
  snare: (s) => `sound(${s.oto}).velocity(${s.tsuyosa}).nudge(${s.zure}).gain(.63).lpf(7000).pan(.28).room(.14)`,
};
// 始める前に読ませておく行(画面側が使う)
export const jzYomu = (jzBase) => `samples(${JSON.stringify({ jzBass: Object.fromEntries(JZ_BASS.map(m => [JZ_NA(m), m + ".flac"])) })}, ${JSON.stringify(jzBase + "rubner/")}); samples(${JSON.stringify(Object.fromEntries([["jzRide", "ride", 6], ["jzPedal", "pedal", 2], ["jzKick", "kick", 4], ["jzSnare", "snare", 6]].map(([n, f, k]) => [n, Array.from({ length: k }, (_, i) => `${f}-${i + 1}.flac`)])))}, ${JSON.stringify(jzBase + "drums/")});`;

// 輪(小節の並び)を walzer の曲の文字列にする。wa[楽器][小節番号] = その小節の音の並び(位置は小節の頭から)
// ギターの録音(slowhand-infinity と同じ tonejs-instruments の guitar-electric、CC BY 3.0)。置き場所は呼ぶ側が渡す
const GTR_OTO = { e2: "E2", a2: "A2", c3: "C3", fs3: "Fs3", a3: "A3", c4: "C4", fs4: "Fs4", a4: "A4", c5: "C5", ds5: "Ds5", a5: "A5", c6: "C6" };
export function kaku(wa, bars, tempo, swing, dai = "Combo", gtrBase = "audio/gtr/", rhythm = "moto", jzBase = "audio/jz/") {
  const haku = 60 / tempo, gyou = [], shin = rhythm === "shin";
  for (const g of GAKKI) {
    const m = { oto: [], tsuyosa: [], zure: [], suberi: [], yure: [], hanashi: [], haya: [], oshi: [], yama: [], akarusa: [], tachi: [], hajime: [], ikari: [] }; let aru = false;
    for (let b = 0; b < bars; b++) { let es = wa[g]?.[b] || []; if (es.length) aru = true; if (shin && NEIRO_SHIN[g] && g !== "bass") es = es.map(e => jzOto(e, b)); const s = shousetsuMoji(es, haku, swing); for (const k in m) m[k].push("[" + s[k] + "]"); }
    if (!aru) continue;
    const s = Object.fromEntries(Object.entries(m).map(([k, a]) => [k, '"<' + a.join(" ") + '>"']));
    gyou.push(`const ${g} = ${(shin && NEIRO_SHIN[g] || NEIRO[g])(s)};`);
  }
  const na = gyou.map(l => l.split(" ")[1]);
  if (shin && na.some(n => NEIRO_SHIN[n])) gyou.unshift(jzYomu(jzBase));
  if (na.includes("gtr")) gyou.unshift(`samples(${JSON.stringify({ gtrE: Object.fromEntries(Object.entries(GTR_OTO).map(([k, f]) => [k, f + ".flac"])) })}, ${JSON.stringify(gtrBase)});`);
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
