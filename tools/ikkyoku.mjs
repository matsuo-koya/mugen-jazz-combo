// 1 曲を頭から終わりまで作って walzer の曲ファイルにする(試し用)。使い方: node tools/ikkyoku.mjs 種 出力.music.js
import { writeFileSync } from "node:fs";
import { ransuu, tsukuruKyoku, shinkou, ensou, owari, kaku, ireru, yakuNa, GAKKI, setKan, setPnoSolo } from "../combo.js";
if (process.env.HATTEN) setPnoSolo({ hatten: +process.env.HATTEN });   // HATTEN=1 でピアノソロの強弱と展開(試し版)
if (process.env.KAN) setKan(JSON.parse(process.env.KAN));   // KAN='{"oto":"gm_trumpet","lo":55,"hi":82,"tema":0}' で管を替える
const seed = +process.argv[2] || 1, out = process.argv[3] || "tameshi/ikkyoku.music.js";
const r = ransuu(seed), kyoku = tsukuruKyoku(r, null, process.argv[4] || null), yaku = shinkou(kyoku, r).slice(+process.env.KARA || 0, +process.env.KAZU || 99), jou = {};   // KAZU=5 なら頭から 5 コーラスだけ
const zen = yaku.length * kyoku.nagasa + 2, wa = {}; let bar = 0; const kazu = {};
console.log(kyoku.dai, "|", kyoku.henseiNa, kyoku.kata.na, kyoku.chou, kyoku.tempo, "bpm", kyoku.nagasa, "小節", "swing", kyoku.swing.toFixed(3));
console.log(kyoku.shousetsu.map(b => b.map(c => c.na).join(" ")).join(" | "));
for (const y of yaku) {
  const tr = ensou(kyoku, y, r, jou); ireru(wa, tr, bar, kyoku.nagasa, 4096);
  console.log(String(bar).padStart(4), yakuNa(y), (y.brk ? "[ブレイク] " : "") + (y.stop ? "[ストップタイム] " : "") + (y.pedal ? "[ペダル] " : "") + (y.hitori ? "[ギターひとり] " : "") + "熱", y.netsu.toFixed(2), GAKKI.map(g => g + ":" + (tr[g]?.length || 0)).join(" "));
  bar += kyoku.nagasa;
}
ireru(wa, owari(kyoku, r), bar, 2, 4096);
const src = kaku(wa, zen, kyoku.tempo, kyoku.swing, kyoku.dai, "http://127.0.0.1:4188/audio/gtr/", process.env.RHYTHM || "moto", "http://127.0.0.1:4188/audio/jz/").replace("bars: " + zen, "bars: " + zen + ", loop: false, tail: 4");
writeFileSync(out, 'import { note, song, sound, samples } from "walzerjs";\n' + src);
console.log(out, src.length, "文字", zen, "小節", (zen * 240 / kyoku.tempo).toFixed(0), "秒");
// 確かめ: ベースは和音の頭で根音か
let atama = 0, root = 0;
for (let b = 0; b < yaku.length * kyoku.nagasa; b++) for (const e of wa.bass[b] || []) if (e.t === 0) { atama++; if ((e.p[0] - kyoku.shousetsu[b % kyoku.nagasa][0].root) % 12 === 0) root++; }
console.log("ベース 1 拍目が根音:", root, "/", atama);
