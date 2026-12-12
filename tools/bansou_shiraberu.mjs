// ピアノの伴奏の押さえ方を数で調べる: 同じ和音が続くとき形が変わっているか、テンションが入っているか
import { ransuu, tsukuruKyoku, shinkou, ensou } from "../combo.js";
const SH = { maj7: [0, 4, 7, 11], "6": [0, 4, 7, 9], "7": [0, 4, 7, 10], "7b9": [0, 4, 7, 10], "7alt": [0, 4, 8, 10], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9] };
const z = { n4: 0, t4: 0, tz4: 0, on4: 0, n: 0, tsuzuki: 0, onaji: 0, ueOnaji: 0, tension: 0, oto: 0, ne: 0, hikui: 0, takai: 0, semai: 0 }, rei = [], katachi = {};
for (let seed = 1; seed <= 40; seed++) {
  const r = ransuu(seed), ky = tsukuruKyoku(r), jou = {};
  for (const y of shinkou(ky, r)) {
    const tr = ensou(ky, y, r, jou), es = [...tr.pno, ...(tr.pnoL || [])].filter(e => e.p.length > 1).sort((a, b) => a.t - b.t); let mae = null;
    for (const e of es) {
      const saki = e.t % 48 >= 44, bar = (Math.floor(e.t / 48) + (saki ? 1 : 0)) % ky.nagasa, b = ky.shousetsu[bar], c = b[!saki && b.length === 2 && e.t % 48 >= 24 ? 1 : 0], kagi = c.root + ":" + c.q;
      const iv = e.p.map(p => ((p - c.root) % 12 + 12) % 12); z.n++;
      for (const i of iv) { z.oto++; if (!SH[c.q].includes(i)) z.tension++; if (i === 0) z.ne++; }
      if (Math.min(...e.p) < 46) z.hikui++; if (Math.max(...e.p) > 84) z.takai++;
      if (e.p.length >= 4) { z.n4 += 4; z.t4 += iv.filter(i => !SH[c.q].includes(i)).length; if (mae && mae.kagi === kagi && mae.kazu === 4) { z.tz4++; if (mae.p.join() === e.p.join()) z.on4++; } katachi[c.q] ??= new Set(); katachi[c.q].add(iv.join(",")); }
      if (mae && mae.kagi === kagi && mae.kazu === e.p.length) { z.tsuzuki++; if (mae.p.join() === e.p.join()) z.onaji++; if (Math.max(...mae.p) === Math.max(...e.p)) z.ueOnaji++;
        if (seed === 3 && rei.length < 8 && e.p.length >= 4) rei.push(`${c.na}: ${mae.p.join(" ")} → ${e.p.join(" ")}`); }
      mae = { kagi, p: e.p, kazu: e.p.length };
    }
  }
}
const pc = (a, b) => (100 * a / b).toFixed(1) + "%";
console.log("押さえた回数", z.n, " 同じ和音が続いた回数", z.tsuzuki);
console.log("続いたとき全く同じ形", pc(z.onaji, z.tsuzuki), " いちばん上の音が同じ", pc(z.ueOnaji, z.tsuzuki));
console.log("和音の音以外(テンション)の割合", pc(z.tension, z.oto), " 根音の割合", pc(z.ne, z.oto), " 低すぎ(<46)", z.hikui, " 高すぎ(>84)", z.takai);
console.log("4 音の押さえ: テンションの割合", pc(z.t4, z.n4), " 同じ和音が続いたとき全く同じ形", pc(z.on4, z.tz4), "(" + z.on4 + "/" + z.tz4 + ")");
console.log("形の種類(4 音)", Object.fromEntries(Object.entries(katachi).map(([k, v]) => [k, v.size])));
console.log(rei.join("\n"));
