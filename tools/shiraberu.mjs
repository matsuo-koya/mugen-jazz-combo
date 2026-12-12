// 生成した演奏の中身を数で調べる(音は聴けないので、まず形がおかしくないかを見る)
import { ransuu, tsukuruKyoku, shinkou, ensou } from "../combo.js";
const SH = { maj7: [0, 4, 7, 11], "6": [0, 4, 7, 9], "7": [0, 4, 7, 10], "7b9": [0, 4, 7, 10], "7alt": [0, 4, 8, 10], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9] };
const tobi = {}, zen = { n: 0, tsuyoi: 0, tsuyoiWaon: 0, onaji: 0, ookii: 0, kyuu: 0, masu: 0 }; const kata = {};
for (let seed = 1; seed <= 40; seed++) {
  const r = ransuu(seed), ky = tsukuruKyoku(r), jou = {}; kata[ky.kata.na] = (kata[ky.kata.na] || 0) + 1;
  for (const y of shinkou(ky, r)) {
    const tr = ensou(ky, y, r, jou); if (y.shu !== "solo") continue;
    const s = (y.dare === "vib" ? tr.vib : tr.pno).filter(e => e.p.length === 1).sort((a, b) => a.t - b.t);
    zen.masu += ky.nagasa * 8; let mae = null; const aru = new Set();
    for (const e of s) {
      zen.n++; aru.add(Math.floor(e.t / 6));
      if (e.t % 24 === 0) { zen.tsuyoi++; const b = ky.shousetsu[Math.floor(e.t / 48) % ky.nagasa], c = b[b.length === 2 && (e.t % 48) >= 24 ? 1 : 0]; if (SH[c.q].includes(((e.p[0] - c.root) % 12 + 12) % 12)) zen.tsuyoiWaon++; }
      if (mae !== null) { const d = Math.abs(e.p[0] - mae); tobi[Math.min(d, 9)] = (tobi[Math.min(d, 9)] || 0) + 1; if (d === 0) zen.onaji++; if (d > 7) zen.ookii++; }
      mae = e.p[0];
    }
  }
}
console.log("曲の型", kata);
console.log("ソロの音数", zen.n, " 8 分の升あたり", (zen.n / zen.masu).toFixed(2));
console.log("強拍の音が和音の音", (100 * zen.tsuyoiWaon / zen.tsuyoi).toFixed(0) + "%", " 同じ音の連続", (100 * zen.onaji / zen.n).toFixed(1) + "%", " 5 度より大きい跳躍", (100 * zen.ookii / zen.n).toFixed(1) + "%");
console.log("音の動き(半音数: 回数)", tobi);
