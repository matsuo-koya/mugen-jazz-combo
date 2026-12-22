// ベースとドラムの録音の聴き比べ用: 同じ演奏を、音源だけ替えて書き出す。
// 使い方: BASS=gm|rubner|sneaky DR=ima|jz NA=名前 [DAKE=bass,ride…] [BG=ベースの gain] [DG='{"ride":.3}'] [HENSEI=trio] [SEED=1] node tools/rhythm_kiku.mjs
// 録音は dist/audio/jz(Virtuosity Drums と Rubner / Sneakybass、どれも CC0)。手元で python3 -m http.server 4188 --directory dist を立てておく
import { writeFileSync } from "node:fs";
import { ransuu, tsukuruKyoku, shinkou, ensou, kaku, ireru } from "../combo.js";
const E = process.env, BASS = E.BASS || "gm", DR = E.DR || "ima", NA = E.NA || `${BASS}_${DR}`, BASE = "http://127.0.0.1:4188/audio/jz/";
const NOTE = ["c", "cs", "d", "ds", "e", "f", "fs", "g", "gs", "a", "as", "b"], na = (m) => NOTE[m % 12] + (Math.floor(m / 12) - 1);
const RUB = [24, 27, 31, 34, 38, 41, 45, 48, 52, 55, 57], SNK = [24, 27, 31, 34, ...Array.from({ length: 24 }, (_, i) => 36 + i)];
// 強さで録音の層を選び、同じ層の 2 本を交互に使う
const SOU = { rd: ["jzRide", [0.42, 0.7]], hh: ["jzPedal", []], kickSoft: ["jzKick", [0.65]], snareSoft: ["jzSnare", [0.4, 0.7]] }, ban = {};
const kaeru = (e) => { const s = SOU[e.p]; if (!s) return; const sou = s[1].filter(x => e.v > x).length; ban[e.p + sou] = 1 - (ban[e.p + sou] || 0); e.p = `${s[0]}:${sou * 2 + ban[e.p + sou]}`; };
const r = ransuu(+E.SEED || 1), ky = tsukuruKyoku(r, null, E.HENSEI || "trio"), yaku = shinkou(ky, r).slice(+E.KARA || 0, (+E.KARA || 0) + (+E.KAZU || 3)), jou = {}, wa = {}; let bar = 0;
for (const y of yaku) {
  const tr = ensou(ky, y, r, jou);
  if (DR === "jz") for (const g of ["ride", "hat", "kick", "snare"]) for (const e of tr[g] || []) kaeru(e);
  if (E.DAKE) for (const g in tr) if (!E.DAKE.split(",").includes(g)) tr[g] = [];
  ireru(wa, tr, bar, ky.nagasa, 4096); bar += ky.nagasa;
}
let src = kaku(wa, bar, ky.tempo, ky.swing, NA).replace("bars: " + bar, "bars: " + bar + ", loop: false, tail: 2");
const mae = [];
if (BASS !== "gm") {
  const roots = BASS === "rubner" ? RUB : SNK;
  mae.push(`samples(${JSON.stringify({ jzBass: Object.fromEntries(roots.map(m => [na(m), m + ".flac"])) })}, "${BASE}${BASS}/");`);
  if (!src.includes('.sound("gm_acoustic_bass")') && !E.DAKE) throw new Error("ベースの行が見つからない");
  src = src.replace('.sound("gm_acoustic_bass")', '.sound("jzBass")').replace(".gain(.95).lpf(1800)", `.gain(${E.BG || 3}).lpf(${E.BL || 1800})`);
}
if (DR === "jz") {
  const n = (d, k) => Array.from({ length: k }, (_, i) => `${d}-${i + 1}.flac`);
  mae.push(`samples(${JSON.stringify({ jzRide: n("ride", 6), jzPedal: n("pedal", 2), jzKick: n("kick", 4), jzSnare: n("snare", 6) })}, "${BASE}drums/");`);
  const DG = { ride: 1, hat: 1, kick: 1, snare: 1, ...JSON.parse(E.DG || "{}") }, MOTO = { ride: ".gain(.3).hpf(500)", hat: ".gain(.3).hpf(2000)", kick: ".gain(.5).lpf(2500)", snare: ".gain(.42).lpf(7000)" };
  for (const g in MOTO) { const [, a, b] = MOTO[g].match(/\.gain\(([.\d]+)\)(.*)/); src = src.replace(new RegExp(`(const ${g} = .*?)\\.gain\\(${a.replace(".", "\\.")}\\)`), `$1.gain(${DG[g]})`); }
}
writeFileSync(`tameshi/rh_${NA}.music.js`, 'import { note, song, sound, samples } from "walzerjs";\n' + mae.join("\n") + "\n" + src);
console.log(NA, ky.dai, ky.tempo, "bpm", bar, "小節", (bar * 240 / ky.tempo).toFixed(0), "秒", yaku.map(y => y.shu + (y.dare ? ":" + y.dare : "")).join(" "));
