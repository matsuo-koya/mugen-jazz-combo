// 64 小節の輪に切り出したときの曲の文字数の最大を調べる(walzer の上限は 100,000 文字)。使い方: node tools/wa_ookisa.mjs 編成 種の数
import { ransuu, tsukuruKyoku, shinkou, ensou, kaku, ireru } from "../combo.js";
const hensei = process.argv[2] || "organ", N = +process.argv[3] || 12; let saidai = 0, doko = "";
for (let seed = 1; seed <= N; seed++) {
  const r = ransuu(seed), ky = tsukuruKyoku(r, null, hensei), yaku = shinkou(ky, r), jou = {}, wa = {}; let bar = 0;
  for (const y of yaku) { ireru(wa, ensou(ky, y, r, jou), bar, ky.nagasa, 4096); bar += ky.nagasa; }
  for (let b0 = 0; b0 + 64 <= bar || b0 === 0; b0 += 4) {
    const mado = {}; for (const g in wa) { mado[g] = []; for (let b = 0; b < 64; b++) mado[g][b] = wa[g][b0 + b] || []; }
    const n = kaku(mado, 64, ky.tempo, ky.swing, ky.dai).length; if (n > saidai) { saidai = n; doko = `種 ${seed} 小節 ${b0}`; }
  }
}
console.log(hensei, "最大", saidai, "文字", doko);
