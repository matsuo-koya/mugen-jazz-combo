// ギターの音色の聴き比べ用: テーマ 1 回(伴奏)とギターのソロ 1 回だけの短い曲を、音色を替えて書き出す
import { writeFileSync } from "node:fs";
import { ransuu, tsukuruKyoku, ensou, kaku, ireru } from "../combo.js";
// 候補: [音源, 音作り, 和音を同時に鳴らすか]。BASE は録音の置き場所(手元で python3 -m http.server 4188 --directory dist を立てておく)
const BASE = "http://127.0.0.1:4188/audio/gtr/", IMA = ".hpf(150).lpf(1800, 3)";
const KOUHO = { a_ima: ['sound("gtrE")', IMA] };
const DAKE = process.env.DAKE;                    // DAKE=1 ならギターだけを書き出す(音量合わせ用)
for (const [na, [oto, kusari, mae]] of Object.entries(KOUHO)) {
  const r = ransuu(1), ky = tsukuruKyoku(r, null, "organ"), jou = {}, wa = {}; let bar = 0;
  // SOLO=1 なら、オルガンのソロ 1 回とギターのソロ 1 回(ソロの弾き方の試聴用)
  const JUN = process.env.SOLO ? [{ shu: "solo", dare: "org", netsu: 0.6, kai: 0, zen: 1 }, { shu: "solo", dare: "gtr", netsu: 0.7, kai: 0, zen: 1 }] : [{ shu: "tema", netsu: 0.4, kai: 1 }, { shu: "solo", dare: "gtr", netsu: 0.6, kai: 0, zen: 1 }];
  for (const y of JUN) {
    const tr = ensou(ky, y, r, jou);
    if (mae) { for (const g of ["gtr", "gtr2", "gtr3", "gtr4"]) for (const e of tr[g]) { e.yurui = 0; e.sl = 0; e.vb = 0; } tr.gtrP = []; }
    if (DAKE) for (const g in tr) if (DAKE === "1" ? !g.startsWith("gtr") : !DAKE.split(",").includes(g)) tr[g] = [];
    ireru(wa, tr, bar, ky.nagasa, 4096); bar += ky.nagasa; }
  let src = kaku(wa, bar, ky.tempo, ky.swing, na, BASE).replace("bars: " + bar, "bars: " + bar + ", loop: false, tail: 2");
  src = src.replaceAll('sound("gtrE")', oto).replaceAll(IMA, kusari); if (mae) src = src.replaceAll(".gain(.2).pan(.36)", ".gain(.55).pan(.36)");
  if (!DAKE && !src.includes(kusari)) throw new Error("音作りの置き換えに失敗: " + na);
  writeFileSync(`tameshi/gtr_${na}.music.js`, 'import { note, song, sound, samples } from "walzerjs";\n' + src);
  console.log(na, src.length, "文字", bar, "小節", (bar * 240 / ky.tempo).toFixed(0), "秒");
}
