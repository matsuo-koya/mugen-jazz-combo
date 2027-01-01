// 無限ジャズコンボの画面側。64 小節の輪を walzer に鳴らさせ、鳴っている所より先の小節だけを書き足し続ける。
import { Player } from "../walzer/src/index.ts";
import { tsukuruButai } from "./butai.js";
import { ransuu, tsukuruKyoku, shinkou, ensou, owari, hairi, kaku, ireru, yakuNa, yonDare, HENSEI, RHYTHM, jzYomu, yomuShinkou } from "../combo.js";

// walzer 0.2.0 は ±1 を少しでも超えた音源を無効として曲ごと止める。Chrome が MP3 を戻すと 1.00006 が 1 つ出る
// (FluidR3 のウッドベース)ので、戻した直後に ±1 へ収める。
{ const moto = OfflineAudioContext.prototype.decodeAudioData;
  OfflineAudioContext.prototype.decodeAudioData = async function (...a) { const b = await moto.apply(this, a);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) { const x = d[i]; if (!(x <= 1 && x >= -1)) d[i] = x !== x ? 0 : Math.max(-1, Math.min(1, x)); } }
    return b; }; }
const WA = 64;                                   // 輪の小節数
const $ = (q) => document.querySelector(q);
const q = new URLSearchParams(location.search);
const seed = +(q.get("seed") || Math.floor(Math.random() * 1e9));
const r = ransuu(seed);
const J = window.__combo = { seed, wa: {}, hyou: [], kakareta: 0, ima: -1, mawari: 0, maeWa: 0, kyokuTempo: 0, okuri: 0, kiroku: [], e: null };
let shitei = null;                               // 貼られた進行(yomuShinkou の結果)。あるあいだは、どの曲もこの進行で作る
let player = null, kyoku = null, yakuNokori = [], jou = {}, kyokuBan = 0, okutteru = false, yogore = false, yoyaku = false, maeKyoku = null;

// 次に書くひとかたまり(入り 1 小節 / コーラス / 終わり 2 小節)
function tsugi() {
  if (!kyoku || (!yakuNokori.length && kyoku.owatta)) {
    kyoku = tsukuruKyoku(r, kyoku || maeKyoku, $("#hensei").value, shitei); kyoku.ban = ++kyokuBan;
    // リズム隊: おまかせなら曲ごとに交代(種が同じなら同じ順)。曲を作る乱数は使わないので、音の並びは前と変わらない
    { const e = $("#rhythm").value; kyoku.rhythm = e === "moto" || e === "shin" ? e : (seed + kyokuBan) % 2 ? "moto" : "shin"; kyoku.henseiNa += "　" + RHYTHM[kyoku.rhythm]; } yakuNokori = shinkou(kyoku, r); jou = {};
    if (q.get("tanshuku")) yakuNokori = yakuNokori.slice(0, 1);          // 試し用: テーマ 1 回だけの短い曲(?tanshuku=1)
    return { tr: hairi(kyoku, r), nagasa: 1, kyoku, yaku: { shu: "hajime" } };
  }
  if (!yakuNokori.length && kyoku.yoin === 1) { kyoku.yoin = 2; kyoku.owatta = true; return { tr: {}, nagasa: 2, kyoku, yaku: { shu: "owari" } }; }   // 収録する曲は、響きが消えるまで 2 小節待つ
  if (!yakuNokori.length) { if (kyoku.rokuga && !kyoku.yoin) kyoku.yoin = 1; else kyoku.owatta = true; return { tr: te(owari(kyoku, r)), nagasa: 2, kyoku, yaku: { shu: "owari" } }; }
  const yaku = yakuNokori.shift();
  return { tr: te(ensou(kyoku, yaku, r, jou)), nagasa: kyoku.nagasa, kyoku, yaku };
}
function te(tr) {                                // ビブラフォンのどちらの手で叩くか: 上へ動くときは右、下へ動くときは左、同じ音は交互
  let mae = null, t = 1;
  for (const e of (tr.vib || []).sort((a, b) => a.t - b.t)) { const p = e.p[0]; t = mae === null ? 1 : p > mae ? 1 : p < mae ? 0 : 1 - t; e.te = t; mae = p; }
  return tr;
}
function kakitasu() {                            // 先が 24 小節を切ったら書き足す。鳴っている小節と次の小節には触らない
  let kaita = false;
  while (J.kakareta - Math.max(0, J.ima) < 24) {
    const k = tsugi();
    if (J.kakareta + k.nagasa - Math.max(0, J.ima) > WA - 3) { modosu = k; break; }
    ireru(J.wa, k.tr, J.kakareta, k.nagasa, WA);
    for (let b = 0; b < k.nagasa; b++) J.hyou[J.kakareta + b] = { kyoku: k.kyoku, yaku: k.yaku, b };
    J.kakareta += k.nagasa; kaita = true;
  }
  return kaita;
}
let modosu = null; const _tsugi = tsugi; tsugi = function () { if (modosu) { const k = modosu; modosu = null; return k; } return _tsugi(); };

const tempoNo = (bar) => (J.hyou[Math.min(bar, J.kakareta - 1)] || J.hyou[J.kakareta - 1]).kyoku;
const GTR_BASE = new URL("audio/gtr/", location.href).href;
const JZ_BASE = new URL("audio/jz/", location.href).href;
const genkou = (ky) => 'import { note, song, sound, samples } from "walzerjs";\n' + kaku(J.wa, WA, ky.tempo, ky.swing, ky.dai, GTR_BASE, ky.rhythm, JZ_BASE);

async function okuru() {                         // 輪を書き直して渡す。walzer は次の小節の頭から新しい輪に替える
  if (okutteru) return; okutteru = true; yogore = false;
  try {
    const ky = tempoNo(J.ima + 1), src = genkou(ky), t0 = performance.now(); J.okuttaRhythm = ky.rhythm;
    const u = await player.update(src);
    if (ky.tempo !== J.kyokuTempo) { let nokori = u.at - player.position(); if (nokori < 0) nokori += WA * 240 / J.kyokuTempo;
      setTimeout(() => { J.kyokuTempo = ky.tempo; J.swing = ky.swing; }, Math.max(0, nokori * 1000)); }
    J.okutta = ky.tempo; J.okuri++; J.src = src;
    J.kiroku.push({ ima: J.ima, bar: u.bar, ms: Math.round(performance.now() - t0), tempo: ky.tempo, moji: src.length }); if (J.kiroku.length > 200) J.kiroku.shift();
  } catch (e) { J.e = String(e); console.warn("[combo]", e); yogore = true; }
  okutteru = false;
}

function mawaru() {
  if (!player) return;
  const byou = player.position(), w = Math.min(WA - 1, Math.floor(byou / (240 / J.kyokuTempo) + 1e-6));
  if (w < J.maeWa - WA / 2) J.mawari++;          // 輪を一周した
  J.maeWa = w; const ima = J.mawari * WA + w;
  if (ima !== J.ima) { J.ima = ima; egaku(); }
  if (kakitasu()) yogore = true;
  if (yogore || tempoNo(J.ima + 1).tempo !== J.okutta || tempoNo(J.ima + 1).rhythm !== J.okuttaRhythm) okuru();
}

// ---- 画面 ----
function egaku() {
  const h = J.hyou[J.ima]; if (!h) return; const ky = h.kyoku;
  $("#dai").textContent = ky.dai; $("#ban").textContent = "No. " + String(ky.ban).padStart(2, "0");
  $("#shousai").textContent = `${ky.henseiNa}　${ky.kata.na}　${ky.chou}　♩= ${ky.tempo}　${ky.nagasa} 小節`;
  $("#yaku").textContent = yakuNa(h.yaku);
  const hyou = $("#hyou");
  if (hyou.dataset.ban !== String(ky.ban)) {
    hyou.dataset.ban = ky.ban; hyou.replaceChildren(); hyou.style.setProperty("--retsu", ky.nagasa === 12 ? 4 : 8);
    ky.shousetsu.forEach((b, i) => { const d = document.createElement("div"); d.className = "masu"; if (i === 0 || ky.buNa[i] !== ky.buNa[i - 1]) d.dataset.bu = ky.buNa[i];
      for (const c of b) { const s = document.createElement("span"); s.textContent = c.na; d.appendChild(s); } hyou.appendChild(d); });
  }
  const naka = h.yaku.shu === "hajime" || h.yaku.shu === "owari" ? -1 : h.b;
  [...hyou.children].forEach((d, i) => d.classList.toggle("ima", i === naka));
  const kai = J.hyou.slice(0, J.ima + 1).filter(x => x.kyoku === ky && x.b === 0 && x.yaku.shu !== "hajime" && x.yaku.shu !== "owari").length;
  $("#kai").textContent = naka < 0 ? "" : `${kai} コーラス目　${naka + 1} / ${ky.nagasa}`;
  if ($("#fu").open && J.src) $("#fumen").textContent = J.src;
}

async function hajimeru(rokuga) {
  const b = $("#botan"), rb = $("#rokuga"); b.disabled = rb.disabled = true; b.textContent = "音を読み込み中…";
  try {
    if (player) { clearInterval(J.toki); J.toki = 0; rokugaOwari(); try { player.dispose(); } catch (e) {} player = null; }   // 頭からやり直す
    Object.assign(J, { wa: {}, hyou: [], kakareta: 0, ima: -1, mawari: 0, maeWa: 0 }); maeKyoku = kyoku || maeKyoku; kyoku = null; yakuNokori = []; modosu = null; yoyaku = !!rokuga; okutteru = false; yogore = false;
    const base = new URL("./", location.href).href;
    if (!J.ctx) { J.ctx = new AudioContext(); J.tap = J.ctx.createGain(); const deguchi = J.deguchi = J.ctx.createGain(); deguchi.gain.value = q.get("mute") ? 0 : onryouNoBai(); J.tap.connect(deguchi); deguchi.connect(J.ctx.destination); }   // ?mute=1 は試し用: 音を出さずに動かす
    await J.ctx.resume(); await document.fonts.ready;
    player = new Player({ context: J.ctx, output: J.tap, base, audio: base + "audio/", intensity: 1, onProgress: (p) => { if (!J.toki && p && p.total) b.textContent = `音を読み込み中… ${p.loaded ?? ""}/${p.total}`; } });
    // 先に全部の音を読ませておく(途中で新しい音を取りに行くと、差し替えが小節に間に合わない)
    const zen = (lo, hi) => { let s = []; for (let m = lo; m <= hi; m += 2) s.push(m); return s.join(" "); };
    const jumbi = `import { note, song, sound, samples } from "walzerjs";
const a = note("${zen(24, 96)}").sound("grand").gain(0); const v = note("${zen(48, 96)}").sound("vibraphone").gain(0);
const b = note("${zen(26, 58)}").sound("gm_acoustic_bass").gain(0); const sx = note("${zen(44, 78)}").sound("gm_tenor_sax").gain(0); samples(${JSON.stringify({ gtrE: Object.fromEntries(["E2", "A2", "C3", "Fs3", "A3", "C4", "Fs4", "A4", "C5", "Ds5", "A5", "C6"].map(f => [f.toLowerCase(), f + ".flac"])) })}, "${GTR_BASE}"); const g = note("${zen(40, 84)}").sound("gtrE").gain(0); const d = sound("rd hh kickSoft snareSoft ht mt lt cr").gain(0);
${jzYomu(JZ_BASE)} const jb = note("${zen(24, 58)}").sound("jzBass").gain(0); const jd = sound("${[["jzRide", 6], ["jzPedal", 2], ["jzKick", 4], ["jzSnare", 6]].map(([n, k]) => Array.from({ length: k }, (_, i) => n + ":" + i).join(" ")).join(" ")}").gain(0);
export default song({ bpm: 120, bars: 1 }, { a, v, b, sx, g, d, jb, jd });`;
    await player.load(jumbi);
    kakitasu(); const ky = tempoNo(0); J.kyokuTempo = J.okutta = ky.tempo; J.okuttaRhythm = ky.rhythm; J.swing = ky.swing; J.src = genkou(ky);
    await player.load(J.src);
    if (rokuga) rokugaHajime(ky);
    await player.play(0);
    const ban = J.loopBan = (J.loopBan || 0) + 1;
    J.ima = -1; J.toki = setInterval(mawaru, 80); requestAnimationFrame(function f() { if (!player || ban !== J.loopBan) return; egakuGakki(); requestAnimationFrame(f); });
    b.textContent = "止める"; b.disabled = false; rb.disabled = false;
    if (rokuga) { rb.textContent = "収録を止めて保存(演奏は続く)"; rb.onclick = rokugaOwari; }
    b.onclick = () => { clearInterval(J.toki); J.toki = 0; rokugaOwari(); player.dispose(); player = null; b.textContent = "演奏を始める"; b.onclick = () => hajimeru(false); };
    $("#tane").textContent = "種 " + seed;
  } catch (e) { J.e = String(e); b.textContent = "始められませんでした: " + e; console.error(e); }
}

// ---- 楽器の絵: いま鳴っている輪の音を、鳴る時刻に合わせて鍵盤とビブラフォンに映す ----
// 色は CSS の値を読むが、読めなかったときのために同じ値をここにも持つ(iPhone の Safari は、外のスタイルシートを読み込み中だと空を返すことがある。空のままだと音符に色が乗らない)
const IRO0 = { "--kami": "#f1ede2", "--shu": "#ff6a2b", "--ao": "#7fc4ff", "--ai": "#0d2b52" };
const iro = (na) => getComputedStyle(document.documentElement).getPropertyValue(na).trim() || IRO0[na];
const IRO = { kami: iro("--kami"), shu: iro("--shu"), ao: iro("--ao"), ai: iro("--ai") };
const KURO = [1, 3, 6, 8, 10], mod12 = (m) => ((m % 12) + 12) % 12, kuro = (m) => KURO.includes(mod12(m));
function kanbasu(id, m) { if (m) return m; const c = $(id), k = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const x = c.getContext("2d"); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); return { x, w, h }; }
function shiro(lo, hi) { const a = []; for (let m = lo; m <= hi; m++) if (!kuro(m)) a.push(m); return a; }

// いまの位置(輪の小節番号と、小節の中の位置 0〜48)。音が耳に届くまでの遅れを引く
function imaDoko() {
  const bar = 240 / J.kyokuTempo, zen = WA * bar, okure = (J.ctx.outputLatency || 0) + (J.ctx.baseLatency || 0);
  const s = (((player.position() - okure) % zen) + zen) % zen, w = Math.min(WA - 1, Math.floor(s / bar));
  return { w, tick: (s - w * bar) / bar * 48 };
}
// 前の小節・いまの小節・次の小節の音を、いまの小節の頭を 0 とした位置で並べる
function mado(g, w) {
  const a = [], sw = ((J.swing || 2 / 3) - 2 / 3) * 12;
  for (const k of [-1, 0, 1]) for (const e of J.wa[g]?.[(w + k + WA) % WA] || []) a.push({ ...e, t: e.t + k * 48 + (e.t % 12 === 8 ? sw : 0) });
  return a;
}

const PL = 33, PH = 96, PSHIRO = shiro(PL, PH);    // ピアノ: A1 から C7
function egakuPiano(d, m) {
  const { x, w, h } = kanbasu("#piano", m), kw = w / PSHIRO.length, osu = new Map();
  if (d) for (const g of ["pno", "pnoL", "pnoR"]) for (const e of mado(g, d.w)) {
    const nagasa = g === "pnoR" ? 200 : Math.max(e.d, 3);
    if (d.tick >= e.t && d.tick < e.t + nagasa) for (const p of e.p) osu.set(p, e.p.length > 1 ? IRO.ao : IRO.shu);   // 和音 = 伴奏の手、単音 = 旋律の手
  }
  PSHIRO.forEach((m, i) => { x.fillStyle = osu.get(m) || IRO.kami; x.fillRect(i * kw + 0.5, 0, kw - 1, osu.has(m) ? h - 3 : h); });
  for (let m = PL; m <= PH; m++) if (kuro(m)) { const i = PSHIRO.indexOf(m - 1), bw = kw * 0.62;
    x.fillStyle = IRO.ai; x.fillRect((i + 1) * kw - bw / 2 - 1, 0, bw + 2, h * 0.62 + 1);
    x.fillStyle = osu.get(m) || "#10151c"; x.fillRect((i + 1) * kw - bw / 2, 0, bw, h * 0.62 - (osu.has(m) ? 3 : 0)); }
}

const VL = 53, VH = 89, VSHIRO = shiro(VL, VH);    // ビブラフォン: F3 から F6。手前が幹音、奥が派生音
function vibX(m, w) { const kw = w / VSHIRO.length; if (!kuro(m)) return (VSHIRO.indexOf(m) + 0.5) * kw; return (VSHIRO.indexOf(m - 1) + 1) * kw; }
function egakuVib(d, m) {
  const { x, w, h } = kanbasu("#vib", m), kw = w / VSHIRO.length, es = d ? mado("vib", d.w) : [];
  const hikari = new Map();                      // 叩かれた板は光って、ゆっくり消える
  for (const e of es) { const dt = d.tick - e.t; if (dt >= 0 && dt < 60) for (const p of e.p) hikari.set(p, Math.max(hikari.get(p) || 0, Math.exp(-dt / 16))); }
  const ita = (m) => { const kuroi = kuro(m), cx = vibX(m, w), bw = kw * 0.74, f = (m - VL) / (VH - VL), len = (kuroi ? 0.36 : 0.4) * h * (1 - f * 0.3);
    const y0 = kuroi ? h * 0.06 + (h * 0.36 - len) : h * 0.5, k = hikari.get(m) || 0;
    x.fillStyle = `rgba(241,237,226,${0.2 + k * 0.8})`; x.fillRect(cx - bw / 2, y0, bw, len);
    if (k > 0.02) { x.fillStyle = `rgba(255,106,43,${k * 0.55})`; x.fillRect(cx - bw / 2, y0, bw, len); }
    x.fillStyle = "rgba(13,43,82,.55)"; x.beginPath(); x.arc(cx, y0 + len * 0.2, 1.6, 0, 7); x.arc(cx, y0 + len * 0.8, 1.6, 0, 7); x.fill();
    return { cx, cy: y0 + len * 0.5 }; };
  const basho = new Map(); for (let m = VL; m <= VH; m++) basho.set(m, ita(m));
  if (!d) return;
  for (const t of [0, 1]) {                       // マレット 2 本。次に叩く板へ先回りして、叩く瞬間に下りる
    const mine = es.filter(e => e.te === t).sort((a, b) => a.t - b.t), mae = mine.filter(e => e.t <= d.tick).pop(), tsugi = mine.find(e => e.t > d.tick);
    const pa = mae && basho.get(mae.p[0]), pb = tsugi && basho.get(tsugi.p[0]);
    let cx, cy, takasa;
    if (pa && pb) { const haba = tsugi.t - mae.t, f = Math.min(1, Math.max(0, (d.tick - mae.t) / haba)), s = f * f * (3 - 2 * f);
      cx = pa.cx + (pb.cx - pa.cx) * s; cy = pa.cy + (pb.cy - pa.cy) * s; takasa = Math.sin(Math.PI * f) * Math.min(1, haba / 10); }
    else if (pb) { const f = Math.min(1, Math.max(0, 1 - (tsugi.t - d.tick) / 10)); cx = pb.cx; cy = pb.cy; takasa = 1 - f * f; }
    else if (pa) { cx = pa.cx; cy = pa.cy; takasa = Math.min(1, (d.tick - mae.t) / 8); }
    else continue;
    const hx = cx + (t ? 14 : -14) * takasa, hy = cy - takasa * h * 0.16, r0 = 6 + takasa * 2.5;
    x.strokeStyle = "rgba(241,237,226,.75)"; x.lineWidth = 2.2; x.beginPath(); x.moveTo(w * (t ? 0.62 : 0.38) + (hx - w / 2) * 0.55, h + 6); x.lineTo(hx, hy); x.stroke();
    x.fillStyle = "rgba(0,0,0,.28)"; x.beginPath(); x.ellipse(cx, cy + 3, r0 * (1 + takasa), r0 * 0.5, 0, 0, 7); x.fill();
    x.fillStyle = t ? IRO.shu : IRO.ao; x.beginPath(); x.arc(hx, hy, r0, 0, 7); x.fill();
  }
}
// ベース: 指板を横にした絵。左が上駒、右へ行くほど高い音。押さえる場所に指、はじいた弦が揺れる
const GEN = [43, 38, 33, 28];                    // 上から G D A E
function egakuBass(d, m) {
  const { x, w, h } = kanbasu("#bass", m), L = w * 1.02, x0 = 16, doko = (n) => x0 + L * (1 - Math.pow(2, -n / 12)) * 1.15;
  x.fillStyle = "rgba(0,0,0,.28)"; x.fillRect(x0, h * 0.14, w - x0, h * 0.72);
  x.fillStyle = IRO.kami; x.fillRect(x0 - 5, h * 0.12, 5, h * 0.76);
  x.fillStyle = "rgba(241,237,226,.13)"; for (const n of [3, 5, 7, 12]) x.fillRect(doko(n) - 1, h * 0.14, 2, h * 0.72);
  let ima = null;
  if (d) for (const e of mado("bass", d.w)) if (e.t <= d.tick && d.tick < e.t + Math.max(e.d, 6) && (!ima || e.t > ima.t)) ima = e;
  let gen = -1, n = 0, yure = 0;
  if (ima) { const p = ima.p[0]; gen = GEN.findIndex(o => p >= o && p - o <= 9); if (gen < 0) gen = p < 28 ? 3 : 0; n = Math.max(0, p - GEN[gen]); yure = Math.exp(-(d.tick - ima.t) / 7) * ima.v; }
  GEN.forEach((o, i) => { const y = h * (0.24 + i * 0.173), futosa = 1.2 + i * 0.7;
    x.strokeStyle = i === gen ? IRO.shu : "rgba(241,237,226,.7)"; x.lineWidth = futosa; x.beginPath();
    if (i === gen && yure > 0.03) { const xs = doko(n); x.moveTo(x0, y); x.lineTo(xs, y);
      for (let k = 0; k <= 24; k++) { const f = k / 24, xx = xs + (w - xs) * f; x.lineTo(xx, y + Math.sin(Math.PI * f) * Math.sin(d.tick * 2.6) * 5 * yure); } }
    else { x.moveTo(x0, y); x.lineTo(w, y); }
    x.stroke();
    if (i === gen) { x.fillStyle = IRO.shu; x.beginPath(); if (n === 0) { x.arc(x0 - 2, y, 5, 0, 7); } else x.arc(doko(n) - 7, y, 8, 0, 7); x.fill(); } });
}

// ドラム: 上から見た配置。叩かれた太鼓やシンバルが光って消える
const DORAMU = { cr: [0.2, 0.26, 0.15, 1], hh: [0.1, 0.66, 0.11, 1], snareSoft: [0.31, 0.7, 0.12, 0], ht: [0.42, 0.3, 0.095, 0], mt: [0.58, 0.3, 0.105, 0], kickSoft: [0.5, 0.74, 0.16, 0], lt: [0.73, 0.68, 0.13, 0], rd: [0.86, 0.32, 0.17, 1] };
function egakuDrums(d, m) {
  const { x, w, h } = kanbasu("#drums", m), s = Math.min(w, h * 2.1), ox = (w - s) / 2, hikari = {};
  if (d) for (const g of ["ride", "hat", "kick", "snare", "tom", "crash"]) for (const e of mado(g, d.w)) { const dt = d.tick - e.t; if (dt >= 0 && dt < 30) hikari[e.p] = Math.max(hikari[e.p] || 0, Math.exp(-dt / (g === "ride" || g === "crash" ? 9 : 4)) * (0.35 + e.v * 0.65)); }
  for (const [na, [fx, fy, fr, kin]] of Object.entries(DORAMU)) { const cx = ox + fx * s, cy = fy * h, r0 = fr * s * 0.5, k = hikari[na] || 0;
    x.beginPath(); x.arc(cx, cy, r0, 0, 7); x.fillStyle = kin ? `rgba(255,200,120,${0.16 + k * 0.84})` : `rgba(241,237,226,${0.14 + k * 0.86})`; x.fill();
    x.lineWidth = 2; x.strokeStyle = kin ? "rgba(255,200,120,.6)" : "rgba(241,237,226,.55)"; x.stroke();
    if (kin) { x.beginPath(); x.arc(cx, cy, r0 * 0.18, 0, 7); x.stroke(); }
    if (k > 0.05) { x.beginPath(); x.arc(cx, cy, r0 + (1 - k) * 12, 0, 7); x.strokeStyle = `rgba(255,106,43,${k})`; x.lineWidth = 3; x.stroke(); } }
}
// 五線譜: 上の段に旋律(ビブラフォン = 朱、ピアノ = 青)、下の段にベース(実音より 1 オクターブ上に書く慣習どおり)。
// 横は時間に比例。縦線の所がいま鳴っている位置で、譜面が右から左へ流れる。裏拍の 8 分は譜面の慣習どおり拍の真ん中に書く
const DIA = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6], HEN = [0, -1, 0, -1, 0, 0, -1, 0, -1, 0, -1, 0];   // 黒鍵はフラットで書く
const dan = (p) => (Math.floor(p / 12) - 1) * 7 + DIA[((p % 12) + 12) % 12];                       // 五線の上での高さ(C4 = 28)
function egakuGosen(d, m) {
  const { x, w, h } = kanbasu("#gosen", m), sp = h / 25, yT = h * 0.43, yB = h * 0.9, x0 = sp * 7, atama = x0 + (w - x0) * 0.2, pt = (w - x0) / (48 * 3.7);
  const KIGOU = `"Apple Symbols", "Noto Music", "Segoe UI Symbol", serif`;
  x.lineWidth = 1; x.strokeStyle = "rgba(241,237,226,.5)"; x.beginPath();
  for (const y0 of [yT, yB]) for (let i = 0; i < 5; i++) { x.moveTo(0, y0 - i * sp); x.lineTo(w, y0 - i * sp); }
  x.stroke(); x.fillStyle = IRO.kami; x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.font = `${sp * 7.2}px ${KIGOU}`; x.fillText("\u{1D11E}", sp * 2.6, yT + sp * 1.3); x.font = `${sp * 4.6}px ${KIGOU}`; x.fillText("\u{1D122}", sp * 2.6, yB - sp * 0.6);
  if (!d) return;
  x.save(); x.beginPath(); x.rect(x0, 0, w - x0, h); x.clip();
  x.strokeStyle = IRO.shu; x.lineWidth = 2; x.beginPath(); x.moveTo(atama, yT - sp * 6.5); x.lineTo(atama, yB + sp * 1.5); x.stroke();
  let abs = J.mawari * WA + d.w; if (d.w > J.maeWa + WA / 2) abs -= WA;
  for (let k = -1; k <= 4; k++) {
    const bar = abs + k; if (bar < 0 || bar >= J.kakareta) continue;
    const xb = atama + (k * 48 - d.tick) * pt, hh = J.hyou[bar]; if (xb > w + 10 || xb + 48 * pt < x0 - 10) continue;
    x.strokeStyle = "rgba(241,237,226,.5)"; x.lineWidth = 1; x.beginPath(); x.moveTo(xb - sp, yT - 4 * sp); x.lineTo(xb - sp, yT); x.moveTo(xb - sp, yB - 4 * sp); x.lineTo(xb - sp, yB); x.stroke();
    if (hh && hh.yaku.shu !== "hajime" && hh.yaku.shu !== "owari") { const b = hh.kyoku.shousetsu[hh.b]; x.fillStyle = "#b9c6d8"; x.font = `600 ${sp * 1.7}px "JetBrains Mono", Menlo, monospace`; x.textAlign = "left";
      b.forEach((c, i) => x.fillText(c.na, xb + i * 24 * pt, yT - sp * 7.3)); }
    const ns = [];
    for (const [g, iro, zure] of [["sax", IRO.shu, 0], ["vib", IRO.shu, 0], ["pno", IRO.ao, 0], ["pnoL", IRO.ao, 0], ["pnoR", IRO.ao, 0], ["bass", IRO.kami, 12], ["org", IRO.shu, 0], ["orgL", IRO.shu, 0], ["gtr", IRO.ao, 0], ["orgB", IRO.kami, 12]]) {
      const es = g === "gtr" ? gtrAwase(GTR.flatMap(k => J.wa[k]?.[((bar % WA) + WA) % WA] || [])) : J.wa[g]?.[((bar % WA) + WA) % WA] || [], sanren = new Set(es.filter(e => e.t % 12 === 4).map(e => Math.floor(e.t / 12)));
      for (const e of es) { const tn = e.t % 12 === 8 && !sanren.has(Math.floor(e.t / 12)) ? e.t - 2 : e.t;
        const ue = e.p.filter(p => g !== "bass" && p >= 55), shita = e.p.filter(p => g === "bass" || p < 55).map(p => p + zure);
        if (ue.length) ns.push({ e, tn, ps: ue, iro, dan0: 30, y0: yT }); if (shita.length) ns.push({ e, tn, ps: shita, iro, dan0: 18, y0: yB }); }
    }
    ns.sort((a, b) => a.tn - b.tn);
    const hen = new Map();                        // 小節の中で効いている臨時記号(段ごと)
    for (const n of ns) {
      const xn = xb + n.tn * pt, rel = k * 48 + n.e.t - d.tick, naru = rel <= 0 && rel + Math.max(n.e.d, 4) > 0, sugita = rel + Math.max(n.e.d, 4) <= 0;
      x.globalAlpha = sugita ? 0.38 : 1; x.fillStyle = x.strokeStyle = n.iro; x.lineWidth = 1.3;
      const ys = n.ps.map(p => n.y0 - (dan(p) - n.dan0) * sp / 2), heikin = n.ps.reduce((s, p) => s + dan(p), 0) / n.ps.length, ueMuki = heikin < n.dan0 + 4, shiro = n.e.d >= 22;
      n.ps.forEach((p, i) => { const dd = dan(p), y = ys[i], a = HEN[((p % 12) + 12) % 12], kagi = n.y0 + ":" + dd;
        x.strokeStyle = "rgba(241,237,226,.6)"; x.beginPath();                                   // 加線
        for (let q = n.dan0 - 2; q >= dd; q -= 2) { const yy = n.y0 - (q - n.dan0) * sp / 2; x.moveTo(xn - sp, yy); x.lineTo(xn + sp, yy); }
        for (let q = n.dan0 + 10; q <= dd; q += 2) { const yy = n.y0 - (q - n.dan0) * sp / 2; x.moveTo(xn - sp, yy); x.lineTo(xn + sp, yy); }
        x.stroke(); x.strokeStyle = n.iro;
        if ((hen.get(kagi) || 0) !== a) { hen.set(kagi, a); x.font = `${sp * 2.3}px ${KIGOU}`; x.textAlign = "center"; x.fillText(a ? "\u266D" : "\u266E", xn - sp * 1.45, y + sp * 0.7); }
        x.beginPath(); x.ellipse(xn, y, sp * 0.62 * (naru ? 1.25 : 1), sp * 0.44 * (naru ? 1.25 : 1), -0.35, 0, 7); if (shiro) { x.lineWidth = 1.6; x.stroke(); } else x.fill(); });
      const yLo = Math.max(...ys), yHi = Math.min(...ys), sx = xn + (ueMuki ? sp * 0.56 : -sp * 0.56), ys0 = ueMuki ? yLo : yHi, ys1 = ueMuki ? yHi - sp * 3.2 : yLo + sp * 3.2;
      x.lineWidth = 1.3; x.beginPath(); x.moveTo(sx, ys0); x.lineTo(sx, ys1);
      if (n.e.d < 10) { x.quadraticCurveTo(sx + sp * 0.9, ys1 + (ueMuki ? sp : -sp), sx + sp * 0.7, ys1 + (ueMuki ? sp * 1.8 : -sp * 1.8)); }   // 8 分の旗
      x.stroke();
    }
    x.globalAlpha = 1;
  }
  x.restore(); x.textAlign = "left";
}
// ギターの和音は音の上では弦ごとの 4 パートに分かれている。絵と譜面では、同じ位置の音を 1 つの和音に戻す
const GTR = ["gtr", "gtr2", "gtr3", "gtr4"];
function gtrAwase(es) { const m = new Map(); for (const e0 of es) { if (e0.tsuzuki) continue; const e = e0.miseD ? { ...e0, d: e0.miseD } : e0;   /* 揺らすために 2 つに分けた音は 1 つに戻して見せる */ const k = Math.round(e.t * 100); if (m.has(k)) m.get(k).p.push(...e.p); else m.set(k, { ...e, p: [...e.p] }); } return [...m.values()].map(e => ({ ...e, p: e.p.sort((a, b) => a - b) })).sort((a, b) => a.t - b.t); }
// ---- 立体のステージ: ソロの間はその楽器へ寄る ----
let butai = null, erabi = "jidou", teAppu = false;   // teAppu = 鍵盤や指板を触って入れた手元のアップ
try { butai = tsukuruButai($("#butai")); } catch (e) { J.e3d = String(e); $("#butaiZu").hidden = true; $("#heimen").open = true; }
// いま誰が主役か。テーマは全体、ソロはその楽器、4 小節交換は 4 小節ごとに奏者とドラム、入りはドラム。切り替えは 8 分音符ひとつ早めに始める
function shuyaku(d) {
  let abs = J.mawari * WA + d.w; if (d.w > J.maeWa + WA / 2) abs -= WA; if (d.tick > 42) abs++;
  const h = J.hyou[abs]; if (!h) return { doko: "zen", yoko: 0, hensei: "quartet" };
  const y = h.yaku, hensei = h.kyoku.hensei, n = h.kyoku.nagasa || 1;
  // 照明の色のための場面。熱は、同じ奏者の次のコーラスへ向けてコーラスの中で少しずつ上げる
  const tsugi = J.hyou[abs + n - (h.b || 0)], n0 = y.netsu ?? 0.4, n1 = tsugi && tsugi.kyoku === h.kyoku && tsugi.yaku.shu === y.shu && tsugi.yaku.dare === y.dare ? tsugi.yaku.netsu : n0;
  const ba = { shu: y.shu, dare: y.dare, netsu: n0 + (n1 - n0) * Math.min(1, ((h.b || 0) + d.tick / 48) / n), key: h.kyoku.key, tan: h.kyoku.kata?.shu === "minor", fuu: h.kyoku.fuu };
  if (y.shu === "hajime") return { doko: "drums", yoko: 0, hensei, ba };
  if (y.shu === "solo") return { doko: y.dare, yoko: y.dare === "bass" ? 0 : y.kai % 2 ? 0.8 : -0.8, hensei, ba, appu: (h.b || 0) % 4 >= 2 };   // 4 小節のうち後ろの 2 小節は手元のアップ
  if (y.shu === "yon") { const dare = yonDare(h.kyoku, y, h.b); return { doko: dare, yoko: dare === "drums" ? -0.5 : 0.5, hensei, ba: { ...ba, dare } }; }
  return { doko: "zen", yoko: 0, hensei, ba };
}
function egakuButai(d) {
  if (!butai) return;
  const c = butai.canvas, k = Math.min(2, window.devicePixelRatio || 1);
  if (roku) butai.ookisa(RW, BH); else butai.ookisa(Math.max(2, Math.round(c.clientWidth * k)), Math.max(2, Math.round(c.clientHeight * k)));
  const s = d ? shuyaku(d) : { doko: "zen", yoko: 0, hensei: HENSEI[$("#hensei").value] ? HENSEI[$("#hensei").value].moto || $("#hensei").value : "quartet" }; J.shuyaku = s.doko; J.hensei = s.hensei;
  J.iro = butai.egaku({ d, mado: (g) => g === "gtr" ? gtrAwase(GTR.flatMap(k => mado(k, d.w))) : mado(g, d.w), shiten: erabi === "jidou" ? s.doko : erabi, yoko: erabi === "jidou" ? s.yoko : 0, hensei: s.hensei, ba: s.ba, appu: erabi === "jidou" ? !!s.appu : teAppu });
  if (J.maeHensei !== s.hensei) { J.maeHensei = s.hensei;          // 編成が替わったら、視点のボタンと譜面の凡例を合わせる
    document.querySelectorAll("#shiten button[data-h]").forEach((o) => { o.hidden = !o.dataset.h.includes(s.hensei); if (o.hidden && erabi === o.dataset.s) $("#shiten [data-s=jidou]").click(); });
    const na = { quartet: ["ビブラフォン", "ピアノ", "ベース"], trio: ["", "ピアノ", "ベース"], sax: ["テナーサックス", "ピアノ", "ベース"], organ: ["オルガン", "ギター", "オルガンの左手"] }[s.hensei];
    document.querySelectorAll("#hanrei b").forEach((o, i) => { o.textContent = na[i]; o.previousElementSibling.hidden = !na[i]; }); }
}
document.querySelectorAll("#shiten button").forEach((b) => { b.onclick = () => { erabi = b.dataset.s; teAppu = false; document.querySelectorAll("#shiten button").forEach(o => o.setAttribute("aria-pressed", o === b)); if (!player) ugokasu(); }; });
// 待機中は 1 枚ずつしか描かないので、視点を変えたらカメラが着くまで 2 秒ほど描きつづける
let ugokiMade = 0; function ugokasu() { const hajime = !ugokiMade || performance.now() > ugokiMade; ugokiMade = performance.now() + 2000; if (!hajime) return;
  const mawasu = () => { if (player || performance.now() > ugokiMade) return; egakuGakki(); requestAnimationFrame(mawasu); }; requestAnimationFrame(mawasu); }
let saigoE = 0;   // 最後に描いた時刻
function egakuGakki() { saigoE = performance.now(); const d = player ? imaDoko() : null; egakuButai(d); egakuGosen(d); if (!butai || $("#heimen").open) { egakuVib(d); egakuPiano(d); egakuBass(d); egakuDrums(d); } if (roku) egakuRokuga(d); }

// ---- 収録: 画面を 1 枚の絵(1920×1080)に組み直し、音と一緒に MP4 にする ----
let roku = null;
const RW = 1920, RH = 1080, BH = 850;            // BH: 収録の絵のうちステージが占める高さ
// 収録の絵(立体): 上にステージ、その上に曲名と進行を重ね、下に五線譜の帯
function egakuRokuga(d) {
  if (!butai) return egakuRokugaHeimen(d);
  const x = roku.x, h = J.hyou[Math.max(0, J.ima)], ky = (h && h.kyoku) || roku.kyoku, F = "Oswald, 'Zen Kaku Gothic New', 'Hiragino Sans', sans-serif", N = "'Zen Kaku Gothic New', 'Hiragino Sans', sans-serif", M = "'JetBrains Mono', Menlo, monospace";
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = IRO.ai; x.fillRect(0, 0, RW, RH); x.drawImage(butai.canvas, 0, 0, RW, BH);
  const g = x.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, "rgba(13,43,82,.92)"); g.addColorStop(1, "rgba(13,43,82,0)"); x.fillStyle = g; x.fillRect(0, 0, RW, 300);
  x.textBaseline = "alphabetic"; x.textAlign = "left";
  x.fillStyle = IRO.shu; x.font = `700 26px ${F}`; x.fillText("No. " + String(ky.ban).padStart(2, "0"), 64, 66);
  x.fillStyle = IRO.kami; let ookisa = 84; do { x.font = `700 ${ookisa}px ${F}`; ookisa -= 4; } while (x.measureText(ky.dai.toUpperCase()).width > 1000 && ookisa > 40);
  x.fillText(ky.dai.toUpperCase(), 61, 146);
  x.fillStyle = "#b9c6d8"; x.font = `400 22px ${N}`; x.fillText(`${ky.henseiNa}　${ky.kata.na}　${ky.chou}　♩= ${ky.tempo}　${ky.nagasa} 小節`, 64, 186);
  const koko = h && h.kyoku === ky, yn = koko ? yakuNa(h.yaku) : "終わり"; x.font = `700 28px ${N}`; const yw = x.measureText(yn).width + 32;
  x.fillStyle = IRO.shu; x.fillRect(64, 208, yw, 46); x.fillStyle = IRO.ai; x.fillText(yn, 80, 242);
  const naka = !koko || h.yaku.shu === "hajime" || h.yaku.shu === "owari" ? -1 : h.b;
  if (naka >= 0) { x.fillStyle = "#b9c6d8"; x.font = `400 20px ${M}`; x.fillText(`${naka + 1} / ${ky.nagasa}`, 80 + yw, 240); }
  x.textAlign = "right"; x.font = `700 18px ${N}`; x.fillStyle = IRO.kami; x.fillText("無 限 ジ ャ ズ コ ン ボ", RW - 64, 60);
  const retsu = ky.nagasa === 12 ? 4 : 8, gyou = Math.ceil(ky.nagasa / retsu), mw = retsu === 4 ? 112 : 84, mh = 40, gx = RW - 64 - mw * retsu, gy = 80;   // 進行の表(右上)
  x.fillStyle = "rgba(13,43,82,.6)"; x.fillRect(gx, gy, mw * retsu, mh * gyou);
  x.font = `600 ${retsu === 4 ? 17 : 14}px ${M}`; x.textAlign = "center";
  ky.shousetsu.forEach((b, i) => { const cx = gx + (i % retsu) * mw, cy = gy + Math.floor(i / retsu) * mh, ima = i === naka;
    if (ima) { x.fillStyle = IRO.kami; x.fillRect(cx, cy, mw, mh); }
    x.strokeStyle = "rgba(255,255,255,.2)"; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, mw, mh);
    x.fillStyle = ima ? IRO.ai : IRO.kami; b.forEach((c, k) => x.fillText(c.na, cx + mw * (k + 0.5) / b.length, cy + mh * 0.66)); });
  x.textAlign = "left"; x.fillStyle = IRO.ai; x.fillRect(0, BH, RW, RH - BH); x.fillStyle = IRO.kami; x.fillRect(0, BH, RW, 3);
  x.save(); x.translate(64, BH + 14); egakuGosen(d, { x, w: RW - 128, h: RH - BH - 24 }); x.restore();
}
function egakuRokugaHeimen(d) {
  const x = roku.x, h = J.hyou[Math.max(0, J.ima)], ky = (h && h.kyoku) || roku.kyoku, F = "Oswald, 'Zen Kaku Gothic New', 'Hiragino Sans', sans-serif", N = "'Zen Kaku Gothic New', 'Hiragino Sans', sans-serif", M = "'JetBrains Mono', Menlo, monospace";
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = IRO.ai; x.fillRect(0, 0, RW, RH); x.textBaseline = "alphabetic"; x.textAlign = "left";
  x.fillStyle = IRO.kami; x.font = `700 22px ${N}`; x.fillText("無 限 ジ ャ ズ コ ン ボ", 80, 70); x.fillRect(80, 86, RW - 160, 4);
  x.textAlign = "right"; x.font = `400 18px ${M}`; x.fillStyle = "#b9c6d8"; x.fillText("種 " + seed, RW - 80, 70); x.textAlign = "left";
  x.fillStyle = IRO.shu; x.font = `700 30px ${F}`; x.fillText("No. " + String(ky.ban).padStart(2, "0"), 80, 144);
  x.fillStyle = IRO.kami; let ookisa = 128; do { x.font = `700 ${ookisa}px ${F}`; ookisa -= 6; } while (x.measureText(ky.dai.toUpperCase()).width > 1080 && ookisa > 50);
  x.fillText(ky.dai.toUpperCase(), 76, 262);
  x.fillStyle = "#b9c6d8"; x.font = `400 26px ${N}`; x.fillText(`${ky.henseiNa}　${ky.kata.na}　${ky.chou}　♩= ${ky.tempo}　${ky.nagasa} 小節`, 80, 312);
  const koko = h && h.kyoku === ky, yn = koko ? yakuNa(h.yaku) : "終わり"; x.font = `700 34px ${N}`; const yw = x.measureText(yn).width + 40;
  x.fillStyle = IRO.shu; x.fillRect(80, 344, yw, 56); x.fillStyle = IRO.ai; x.fillText(yn, 100, 385);
  const naka = !koko || h.yaku.shu === "hajime" || h.yaku.shu === "owari" ? -1 : h.b;
  if (naka >= 0) { x.fillStyle = "#b9c6d8"; x.font = `400 24px ${M}`; x.fillText(`${naka + 1} / ${ky.nagasa}`, 100 + yw, 384); }
  const waku = (na, bx, by, bw, bh, f) => { x.fillStyle = IRO.kami; x.font = `700 19px ${N}`; x.fillText(na, bx, by - 12); x.save(); x.translate(bx, by); f({ x, w: bw, h: bh }); x.restore(); };
  waku("ビ ブ ラ フ ォ ン", 80, 462, 1130, 200, (m) => egakuVib(d, m));
  waku("ピ ア ノ", 80, 712, 1130, 84, (m) => egakuPiano(d, m));
  waku("ベ ー ス", 1280, 668, 270, 110, (m) => egakuBass(d, m));
  waku("ド ラ ム", 1570, 668, 270, 110, (m) => egakuDrums(d, m));
  x.save(); x.translate(80, 836); egakuGosen(d, { x, w: 1760, h: 224 }); x.restore();
  // 進行の表(右)
  const retsu = 4, gyou = Math.ceil(ky.nagasa / retsu), gx = 1280, gy = 140, gw = 560, mh = Math.min(58, 470 / gyou), mw = gw / retsu;
  x.font = `600 20px ${M}`; x.textAlign = "center";
  ky.shousetsu.forEach((b, i) => { const cx = gx + (i % retsu) * mw, cy = gy + Math.floor(i / retsu) * mh, ima = i === naka;
    if (ima) { x.fillStyle = IRO.kami; x.fillRect(cx, cy, mw, mh); }
    x.strokeStyle = "rgba(255,255,255,.18)"; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, mw, mh);
    x.fillStyle = ima ? IRO.ai : IRO.kami; b.forEach((c, k) => x.fillText(c.na, cx + mw * (k + 0.5) / b.length, cy + mh * 0.62));
    if (i === 0 || ky.buNa[i] !== ky.buNa[i - 1]) { x.fillStyle = IRO.shu; x.font = `700 15px ${F}`; x.textAlign = "left"; x.fillText(ky.buNa[i], cx + 6, cy + 18); x.font = `600 20px ${M}`; x.textAlign = "center"; } });
  x.textAlign = "left";
}
function rokugaHajime(ky) {
  const c = document.createElement("canvas"); c.width = RW; c.height = RH;
  const kata = ['video/mp4;codecs="avc1.640028,mp4a.40.2"', "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
  const oto = J.ctx.createMediaStreamDestination(); J.tap.connect(oto);
  const nagare = new MediaStream([...c.captureStream(30).getVideoTracks(), ...oto.stream.getAudioTracks()]);
  const rec = new MediaRecorder(nagare, { mimeType: kata, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 192_000 }), kake = [];
  rec.ondataavailable = (e) => { if (e.data.size) kake.push(e.data); };
  rec.onstop = () => { J.tap.disconnect(oto); const blob = new Blob(kake, { type: kata.split(";")[0] }), mp4 = kata.startsWith("video/mp4");
    const owariBan = (J.hyou[Math.max(0, J.ima)] || { kyoku: ky }).kyoku.ban, han = owariBan > ky.ban ? `No${String(ky.ban).padStart(2, "0")}-${String(owariBan).padStart(2, "0")}` : `No${String(ky.ban).padStart(2, "0")}_${ky.dai.replace(/\s+/g, "_")}`;
    const na = `JazzCombo_${han}_seed${seed}.${mp4 ? "mp4" : "webm"}`;
    J.rokuga = { blob, na, kata, byou: (performance.now() - t0) / 1000 };
    $("#rokugaJou").textContent = `収録しました: ${na}　${(blob.size / 1e6).toFixed(1)} MB${mp4 ? "" : "(このブラウザは MP4 で録れないため WebM)"}`;
    if (!q.get("mute")) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = na; a.click(); }
    const rb = $("#rokuga"); rb.disabled = false; rb.textContent = "新しい曲を頭から MP4 に収録"; rb.onclick = () => hajimeru(true); };
  // タブが裏へ回ったり窓が隠れたりすると requestAnimationFrame が止まり、収録の絵が固まる。裏でも止まらない Worker の時計で描きつづける
  let tokei = null; try { tokei = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 33)"], { type: "text/javascript" }))); let n = 0;
    tokei.onmessage = () => { if (!roku || !player) return; if (performance.now() - saigoE > 90) { egakuGakki(); if (++n % 3 === 0) mawaru(); } }; } catch (e) {}
  const t0 = performance.now(); roku = { x: c.getContext("2d"), rec, kyoku: ky, tokei }; egakuRokuga(null); rec.start(1000);
  $("#rokugaJou").textContent = "収録中… 止めるまで何曲でも録り続けます。タブは前に出したままが確実です";
}
function rokugaOwari() { if (!roku) return; const rec = roku.rec; if (roku.tokei) roku.tokei.terminate(); roku = null; if (rec.state !== "inactive") rec.stop(); }
egakuGakki(); addEventListener("resize", () => { if (!player) egakuGakki(); });
if (HENSEI[q.get("hensei")]) $("#hensei").value = q.get("hensei");
if (RHYTHM[q.get("rhythm")]) $("#rhythm").value = q.get("rhythm");   // ?rhythm=moto / shin
$("#hensei").onchange = () => { $("#henseiJou").textContent = player ? "次の曲から変わります" : ""; if (!player) egakuGakki(); };
$("#botan").onclick = () => hajimeru(false); $("#rokuga").onclick = () => hajimeru(true);
// コード進行の指定。借りるのは進行だけで、テーマとソロは毎回こちらで作る
{ const bun = $("#shiteiBun"), jou = $("#shiteiJou"), KAGI = "jazzcombo.shitei";
  const iu = (t, ayamari = false) => { jou.textContent = t; jou.classList.toggle("ayamari", ayamari); };
  try { bun.value = localStorage.getItem(KAGI) || ""; } catch (e) {}
  if (q.get("shinkou")) { bun.value = q.get("shinkou"); $("#shitei").open = true; }   // ?shinkou=… でも渡せる(試し用)
  const yomu = () => { const y = yomuShinkou(bun.value); if (y.ayamari) { iu("読めませんでした: " + y.ayamari, true); return null; }
    iu(`${y.nagasa} 小節　♩= ${y.tempo}\n${y.bun}` + y.chui.map(c => "\n・" + c).join("")); return y; };
  $("#shiteiHajimeru").onclick = () => { const y = yomu(); if (!y) return; shitei = y; try { localStorage.setItem(KAGI, bun.value); } catch (e) {}
    jou.textContent += "\nこの進行で演奏します。「指定をやめる」を押すまで、曲が替わっても同じ進行です"; hajimeru(false); };
  $("#shiteiYameru").onclick = () => { shitei = null; iu(player ? "指定をやめました。次の曲から、いつもの曲に戻ります" : "指定をやめました"); };
  J.shiteiYomu = () => yomuShinkou(bun.value); }

// 舞台の楽器を触るとそのパートへ寄り、寄った楽器の鍵盤や指板を触るとさらに手元のアップになる。アップでもう一度触るか、何も無い所を触ると自動へ戻る(無限フュージョン機関と同じ操作)
{ const c = $("#butai"); let osu = null; const jidou = () => { $("#shiten [data-s=jidou]").click(); if (!player) ugokasu(); };
  c.addEventListener("pointerdown", (e) => { osu = { x: e.clientX, y: e.clientY }; });
  c.addEventListener("pointerup", (e) => { if (!butai || !osu || Math.hypot(e.clientX - osu.x, e.clientY - osu.y) > 8) return; osu = null;
    if (teAppu) return jidou();
    const r = c.getBoundingClientRect(), miru = (dx, dy) => butai.ataru((e.clientX + dx - r.left) / r.width * 2 - 1, -((e.clientY + dy - r.top) / r.height * 2 - 1));
    let a = miru(0, 0); const mawari = [];   // 棹は細くて当てにくいので、外れたらまわりも探す
    if (!a || (a.na === erabi && !a.temoto)) for (const rr of [12, 24]) for (let k = 0; k < 8; k++) { const h = miru(Math.cos(k * Math.PI / 4) * rr, Math.sin(k * Math.PI / 4) * rr); if (h) mawari.push(h); }
    a = mawari.find(h => h.na === erabi && h.temoto) || a || mawari[0];
    if (!a) return jidou();
    const b = $(`#shiten [data-s=${a.na}]`); if (!b || b.hidden) return;
    const onaji = erabi === a.na; if (onaji && !a.kanou) return jidou();
    b.click(); teAppu = onaji && a.temoto; if (!player) ugokasu(); });
  c.addEventListener("pointermove", (e) => { if (!butai) return; const r = c.getBoundingClientRect(); c.style.cursor = butai.ataru((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)) ? "pointer" : ""; }); }

// 音量のつまみ。出口だけを絞る(収録は J.tap から取るので、つまみに左右されない)。耳の感じに合うよう二乗で効かせる
function onryouNoBai() { const v = +($("#onryou")?.value ?? 100) / 100; return v * v; }
{ const e = $("#onryou"), ji = $("#onryouJi"); if (e) {
  try { const m = localStorage.getItem("onryou"); if (m !== null && m !== "" && +m >= 0 && +m <= 100) e.value = m; } catch {}   /* 記事に埋め込まれた枠では保存できないことがある */
  const utsusu = () => { if (ji) ji.textContent = e.value; if (J.deguchi && !q.get("mute")) J.deguchi.gain.setTargetAtTime(onryouNoBai(), J.ctx.currentTime, 0.02); try { localStorage.setItem("onryou", e.value); } catch {} };
  e.addEventListener("input", utsusu); if (ji) ji.textContent = e.value; } }
