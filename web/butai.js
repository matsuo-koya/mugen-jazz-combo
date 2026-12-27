// 立体のステージ。四つの楽器を奏者の側から見下ろす向きに置き、鳴っている音をそのまま楽器の上に映す。
// 向きの決まり: 奏者は +z 側に立って −z を向く。だからどの楽器も「左が低い音」で、寄っても引いても左右が入れ替わらない。
// (正面の客席から撮ると、鍵盤もビブラフォンも左右が逆になり、寄るときにカメラが楽器の真上で裏返る)
import * as T from "three";

const KURO = [1, 3, 6, 8, 10], kuro = (m) => KURO.includes(((m % 12) + 12) % 12);
const IRO = { ai: 0x0d2b52, yuka: 0x123a6b, kami: 0xf1ede2, shu: 0xff6a2b, ao: 0x7fc4ff, kin: 0xd8a84a, ki: 0x9a5524, sumi: 0x0a1626 };
const hasamu = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const BASHO = { vib: [-2.5, 0, 1.6], pno: [2.3, 0, 1.75], bass: [0.0, 0, -1.5], drums: [-2.7, 0, -2.3], org: [2.2, 0, 1.3], gtr: [-3.2, 0.7, 1.6], leslie: [0.4, 0, -2.2], sax: [-2.4, 0, 1.5] };
// 編成ごとに舞台へ出す楽器
const DERU = { quartet: ["vib", "pno", "bass", "drums"], trio: ["pno", "bass", "drums"], organ: ["org", "gtr", "drums", "leslie"], sax: ["sax", "pno", "bass", "drums"] };
// 視点: [見る点, カメラの位置]。寄りは「奏者の肩越し」
// 手元のアップ: 押さえている所から見たカメラの位置
const APPU = { gtr: [0.2, 0.18, 1.1], org: [0, 0.5, 0.52], pno: [0, 0.6, 0.62], bass: [0.25, 0.1, 1.5], vib: [0, 0.9, 0.85], sax: [0.15, 0.08, 0.9] };
const SHITEN = {
  zen: { miru: [0.3, 0.6, -0.5], oku: [0.3, 5.0, 6.7] },
  zenOrgan: { miru: [0.1, 0.7, -0.2], oku: [0.1, 5.0, 7.0] },
  org: { miru: [2.2, 0.95, 1.25], oku: [2.2, 3.1, 3.6] },
  gtr: { miru: [-2.3, 1.4, 1.6], oku: [-2.3, 1.9, 5.0] },
  zenTrio: { miru: [0.9, 0.7, -0.9], oku: [0.9, 4.5, 5.9] },   // ビブラフォンのいない引き
  vib: { miru: [-2.5, 0.9, 1.45], oku: [-2.5, 3.5, 4.3] },
  sax: { miru: [-2.3, 1.05, 1.5], oku: [-2.0, 1.75, 4.5] },
  pno: { miru: [2.3, 0.8, 1.6], oku: [2.3, 3.2, 3.95] },
  bass: { miru: [0.0, 1.8, -1.5], oku: [0.0, 2.2, 4.3] },
  drums: { miru: [-2.7, 0.85, -2.5], oku: [-2.7, 3.7, 1.3] },
};

// 叩く先の動き: 前に叩いた所から次に叩く所へ先回りし、叩く瞬間に下りる(平面の図と同じ決まり)
function utsu(mine, tick, basho) {
  let mae = null, tsugi = null;
  for (const e of mine) { if (e.t <= tick) mae = e; else { tsugi = e; break; } }
  const pa = mae && basho(mae), pb = tsugi && basho(tsugi);
  if (pa && pb) { const haba = tsugi.t - mae.t, f = hasamu((tick - mae.t) / haba), s = f * f * (3 - 2 * f); return { p: pa.clone().lerp(pb, s), ue: Math.sin(Math.PI * f) * Math.min(1, haba / 10) }; }
  if (pb) { const f = hasamu(1 - (tsugi.t - tick) / 10); return { p: pb.clone(), ue: 1 - f * f }; }
  if (pa) return { p: pa.clone(), ue: Math.min(1, (tick - mae.t) / 8) };
  return null;
}
const bou = (nagasa, futosa, iro) => { const g = new T.CylinderGeometry(futosa, futosa * 1.25, nagasa, 10); g.rotateX(Math.PI / 2); g.translate(0, 0, nagasa / 2); return new T.Mesh(g, new T.MeshStandardMaterial({ color: iro, roughness: 0.6 })); };
const zai = (iro, o = {}) => new T.MeshStandardMaterial({ color: iro, roughness: 0.55, metalness: 0.1, ...o });

// ---- ビブラフォン: F3 から F6。手前が幹音、奥が派生音 ----
function tsukuruVib() {
  const g = new T.Group(), VL = 53, VH = 89, shiroi = []; for (let m = VL; m <= VH; m++) if (!kuro(m)) shiroi.push(m);
  const sp = 0.136, haba = shiroi.length * sp, ita = new Map();
  for (let m = VL; m <= VH; m++) {
    const k = kuro(m), x = (k ? shiroi.indexOf(m - 1) + 1 : shiroi.indexOf(m) + 0.5) * sp - haba / 2, f = (m - VL) / (VH - VL), len = (k ? 0.5 : 0.56) * (1 - f * 0.34);
    const z = k ? -0.12 - len / 2 : 0.12 + len / 2, y = k ? 0.95 : 0.9;
    const mat = new T.MeshStandardMaterial({ color: 0xe6dfca, roughness: 0.35, metalness: 0.25, emissive: IRO.shu, emissiveIntensity: 0 });
    const me = new T.Mesh(new T.BoxGeometry(sp * 0.8, 0.03, len), mat); me.position.set(x, y, z); g.add(me);
    const kuda = new T.Mesh(new T.CylinderGeometry(sp * 0.3, sp * 0.3, 0.62 * (1 - f * 0.7), 12), zai(IRO.kin, { metalness: 0.35, roughness: 0.4 })); kuda.position.set(x, y - 0.06 - kuda.geometry.parameters.height / 2, z); g.add(kuda);
    ita.set(m, { me, p: new T.Vector3(x, y + 0.02, z) });
  }
  const waku = zai(IRO.sumi, { roughness: 0.4 });
  for (const z of [-0.72, 0.0, 0.72]) { const b = new T.Mesh(new T.BoxGeometry(haba + 0.2, 0.04, 0.05), waku); b.position.set(0, 0.85, z); g.add(b); }
  for (const x of [-haba / 2 - 0.08, haba / 2 + 0.08]) { for (const z of [-0.7, 0.7]) { const b = new T.Mesh(new T.BoxGeometry(0.05, 0.86, 0.05), waku); b.position.set(x, 0.43, z); g.add(b); } const c = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 1.45), waku); c.position.set(x, 0.85, 0); g.add(c); }
  const maretto = [IRO.ao, IRO.shu].map((c) => { const o = new T.Group(); o.add(bou(1.0, 0.012, 0xc9b48a)); const a = new T.Mesh(new T.SphereGeometry(0.05, 20, 14), zai(c, { roughness: 0.8, emissive: c, emissiveIntensity: 0.25 })); o.add(a); g.add(o); return o; });
  let teMe = [...ita.values()][Math.floor(ita.size / 2)].me;
  return { g, temoto: (p) => p.y > 0.75, te(v) { return teMe.getWorldPosition(v); }, egaku(es, tick) {
    for (const v of ita.values()) v.k = 0;
    for (const e of es) { const dt = tick - e.t; if (dt >= 0 && dt < 60) for (const p of e.p) { const v = ita.get(p); if (v) { v.k = Math.max(v.k, Math.exp(-dt / 16)); if (dt < 6) teMe = v.me; } } }
    for (const v of ita.values()) { v.me.material.emissiveIntensity = v.k * 1.5; v.me.position.y = v.p.y - 0.02 - v.k * 0.006; }
    [0, 1].forEach((t) => {
      const mine = es.filter(e => e.te === t && ita.has(e.p[0])).sort((a, b) => a.t - b.t), u = utsu(mine, tick, (e) => ita.get(e.p[0]).p), o = maretto[t];
      const p = u ? u.p : new T.Vector3(t ? 0.35 : -0.35, 0.92, 0.4), ue = u ? u.ue : 1;
      o.position.set(p.x + (t ? 0.05 : -0.05) * ue, p.y + 0.05 + ue * 0.3, p.z);
      o.lookAt(g.localToWorld(new T.Vector3(p.x * 0.55 + (t ? 0.3 : -0.3), 1.25 + ue * 0.12, 1.35)));
    });
  } };
}

// ---- ピアノ: A0 から C8 の 88 鍵。和音は青、単音の旋律は朱 ----
function tsukuruPiano() {
  const g = new T.Group(), sp = 0.065, shiroi = []; for (let m = 21; m <= 108; m++) if (!kuro(m)) shiroi.push(m);
  const haba = shiroi.length * sp, ken = new Map();
  for (let m = 21; m <= 108; m++) {
    const k = kuro(m), x = (k ? shiroi.indexOf(m - 1) + 1 : shiroi.indexOf(m) + 0.5) * sp - haba / 2;
    const mat = new T.MeshStandardMaterial({ color: k ? 0x10151c : IRO.kami, roughness: k ? 0.35 : 0.5, emissive: 0x000000, emissiveIntensity: 1 });
    const me = new T.Mesh(k ? new T.BoxGeometry(sp * 0.58, 0.05, 0.3) : new T.BoxGeometry(sp * 0.92, 0.05, 0.48), mat);
    me.position.set(x, k ? 0.82 : 0.78, k ? -0.09 : 0); g.add(me); ken.set(m, { me, y: me.position.y, k: 0, iro: new T.Color(0), moto: mat.color.clone() });
  }
  const kuroi = zai(0x070b12, { roughness: 0.25, metalness: 0.3 });
  const s = new T.Shape(), w = haba / 2 + 0.14;            // 上から見た形。低音側(左)の辺が長い
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, 1.25); s.bezierCurveTo(w, 2.1, 0.5, 2.0, 0.1, 2.7); s.bezierCurveTo(-0.3, 3.4, -w, 3.5, -w, 2.9); s.closePath();
  const dou = new T.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false }); dou.rotateX(-Math.PI / 2);
  const d = new T.Mesh(dou, kuroi); d.position.set(0, 0.62, -0.27); g.add(d);
  const futa = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }).rotateX(-Math.PI / 2), zai(0x0b1220, { roughness: 0.15, metalness: 0.5 })); futa.position.set(0, 0.965, -0.27); g.add(futa);
  const tana = new T.Mesh(new T.BoxGeometry(haba + 0.28, 0.14, 0.56), kuroi); tana.position.set(0, 0.68, 0.0); g.add(tana);
  const ura = new T.Mesh(new T.BoxGeometry(haba + 0.28, 0.2, 0.06), kuroi); ura.position.set(0, 0.86, -0.27); g.add(ura);
  for (const [x, z] of [[-w + 0.15, 0.1], [w - 0.15, 0.1], [-w + 0.4, -2.9]]) { const a = new T.Mesh(new T.CylinderGeometry(0.06, 0.045, 0.62, 12), kuroi); a.position.set(x, 0.31, z); g.add(a); }
  const AO = new T.Color(IRO.ao), SHU = new T.Color(IRO.shu);
  let teMe = [...ken.values()][Math.floor(ken.size * 0.6)].me;
  return { g, temoto: (p) => p.z > -0.3 && p.y > 0.55, te(v) { return teMe.getWorldPosition(v); }, egaku(es, tick, dt) {
    const osu = new Map();
    for (const e of es) { const nagasa = e.nagai ? 200 : Math.max(e.d, 3); if (tick >= e.t && tick < e.t + nagasa) for (const p of e.p) osu.set(p, e.p.length > 1 ? AO : SHU); }
    for (const [p, c] of osu) if (c === SHU && ken.has(p)) teMe = ken.get(p).me;   // 手元のアップは単音(右手の旋律)を追う
    for (const [m, v] of ken) { const c = osu.get(m), mato = c ? 1 : 0; v.k += (mato - v.k) * Math.min(1, dt * (c ? 40 : 14)); if (c) v.iro.copy(c);
      v.me.position.y = v.y - 0.022 * v.k; v.me.material.color.copy(v.moto).lerp(v.iro, v.k); v.me.material.emissive.copy(v.iro).multiplyScalar(v.k * 0.7); }
  } };
}

// ---- ウッドベース: 正面を見せて立てる。押さえる指が指板を上下し、はじいた弦がふくらむ ----
function tsukuruBass() {
  const g = new T.Group(), ki = zai(IRO.ki, { roughness: 0.45 }), kuroi = zai(0x120c08, { roughness: 0.4 });
  // 胴: なで肩、上下のふくらみ、くびれの両端に角。コントラバスの典型的な輪郭(バイオリン属の形)
  const hanbun = new T.Path(); hanbun.moveTo(0, 0);
  hanbun.bezierCurveTo(0.26, 0, 0.45, 0.08, 0.45, 0.28); hanbun.bezierCurveTo(0.45, 0.4, 0.42, 0.46, 0.385, 0.5);            // 下のふくらみから下の角へ
  hanbun.bezierCurveTo(0.27, 0.53, 0.25, 0.72, 0.35, 0.79);                                                                // くびれ(C 字)
  hanbun.bezierCurveTo(0.36, 0.86, 0.35, 0.95, 0.29, 1.03); hanbun.bezierCurveTo(0.22, 1.11, 0.1, 1.15, 0.06, 1.22);        // 上のふくらみから、なで肩で棹の付け根へ
  const migi = hanbun.getPoints(14), s = new T.Shape([...migi, ...migi.slice(0, -1).reverse().map(v => new T.Vector2(-v.x, v.y))]);
  const omote = zai(0xb86f2e, { roughness: 0.38 });                                                                         // 表板は明るい飴色、横板は濃い色
  const dou = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), [omote, ki]); dou.position.set(0, 0.16, -0.2); g.add(dou);
  const fuchi = new T.Mesh(new T.ShapeGeometry(new T.Shape(s.getPoints().map(v => new T.Vector2(v.x * 0.955, 0.61 + (v.y - 0.61) * 0.97)))), omote); fuchi.position.set(0, 0.16, 0.025);   // 縁取り(パーフリング)の内側
  const fuchiSen = new T.Mesh(new T.ShapeGeometry(new T.Shape(s.getPoints().map(v => new T.Vector2(v.x * 0.975, 0.61 + (v.y - 0.61) * 0.985)))), kuroi); fuchiSen.position.set(0, 0.16, 0.0225); g.add(fuchiSen, fuchi);
  // f 字孔: 駒の両脇。上の丸は内側、下の丸は外側。まん中に刻み
  const fAna = (muki) => { const o = new T.Group(), naka = [[-0.03, 0.1], [-0.016, 0.128], [0.004, 0.108], [0.002, 0.035], [-0.002, -0.035], [-0.004, -0.108], [0.016, -0.128], [0.034, -0.098]].map(([x, y]) => new T.Vector3(x, y, 0));
    const ks = new T.CatmullRomCurve3(naka).getPoints(40), hidari = [], migiL = [];
    ks.forEach((q, k) => { const a = ks[Math.max(0, k - 1)], b = ks[Math.min(40, k + 1)], dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1, w = 0.003 + 0.0085 * Math.sin(Math.PI * k / 40);
      hidari.push(new T.Vector2(q.x - dy / n * w, q.y + dx / n * w)); migiL.push(new T.Vector2(q.x + dy / n * w, q.y - dx / n * w)); });
    o.add(new T.Mesh(new T.ShapeGeometry(new T.Shape([...hidari, ...migiL.reverse()])), kuroi));
    for (const [x, y, rr] of [[-0.03, 0.098, 0.0125], [0.034, -0.096, 0.017]]) { const m = new T.Mesh(new T.CircleGeometry(rr, 20), kuroi); m.position.set(x, y, 0); o.add(m); }
    for (const x of [-0.012, 0.012]) { const m = new T.Mesh(new T.PlaneGeometry(0.012, 0.005), kuroi); m.position.set(x, 0, 0); o.add(m); }
    o.scale.set(muki * 1.25, 1.25, 1); o.rotation.z = -muki * 0.09; o.position.set(muki * 0.185, 0.62, 0.0275); return o; };
  g.add(fAna(1), fAna(-1));
  const NUT = 2.2, KOMA = 0.6, L = NUT - KOMA, Z = 0.1;         // 弦の両端の高さ
  const shiban = new T.Mesh(new T.BoxGeometry(0.11, 1.18, 0.03), kuroi); shiban.position.set(0, NUT - 0.59, Z - 0.03); g.add(shiban);
  const sao = new T.Mesh(new T.BoxGeometry(0.07, 0.95, 0.07), ki); sao.position.set(0, NUT - 0.42, Z - 0.08); g.add(sao);
  const atama = new T.Mesh(new T.BoxGeometry(0.09, 0.3, 0.07), ki); atama.position.set(0, NUT + 0.15, Z - 0.08); g.add(atama);
  const maki = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.1, 16).rotateZ(Math.PI / 2), ki); maki.position.set(0, NUT + 0.33, Z - 0.08); g.add(maki);
  const uzu = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.13, 16).rotateZ(Math.PI / 2), kuroi); uzu.position.set(0, NUT + 0.33, Z - 0.08); g.add(uzu);   // 渦巻きの芯
  for (const [k, yy] of [[-1, 0.07], [1, 0.12], [-1, 0.19], [1, 0.24]]) { const jiku = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.07, 8).rotateZ(Math.PI / 2), zai(0xc9a24a, { metalness: 0.7, roughness: 0.35 })); jiku.position.set(k * 0.075, NUT + yy, Z - 0.08); g.add(jiku);
    const tsumami = new T.Mesh(new T.BoxGeometry(0.012, 0.05, 0.035), zai(0xc9a24a, { metalness: 0.7, roughness: 0.35 })); tsumami.position.set(k * 0.115, NUT + yy, Z - 0.08); g.add(tsumami); }
  const koma = new T.Mesh(new T.BoxGeometry(0.2, 0.03, 0.08), zai(0xd9c49a)); koma.position.set(0, KOMA, Z - 0.04); g.add(koma);
  for (const x of [-0.075, 0.075]) { const ashiK = new T.Mesh(new T.BoxGeometry(0.035, 0.05, 0.06), zai(0xd9c49a)); ashiK.position.set(x, KOMA - 0.02, Z - 0.05); g.add(ashiK); }   // 駒の 2 本の足
  const oS = new T.Shape([[-0.035, 0], [0.035, 0], [0.06, 0.34], [-0.06, 0.34]].map(([x, y]) => new T.Vector2(x, y)));                                                          // 緒止め: 下がすぼまった形
  const o = new T.Mesh(new T.ExtrudeGeometry(oS, { depth: 0.02, bevelEnabled: false }), kuroi); o.position.set(0, KOMA - 0.42, Z - 0.075); g.add(o);
  const ashi = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.18, 8), zai(0x888888, { metalness: 0.8 })); ashi.position.set(0, 0.08, -0.1); g.add(ashi);
  // 弦: 向かって左から E A D G(奏者から見た並びを正面に返したもの)
  const GEN = [28, 33, 38, 43], gen = GEN.map((_, i) => { const x = (i - 1.5) * 0.028, me = new T.Mesh(new T.CylinderGeometry(0.0035 + (3 - i) * 0.0012, 0.0035 + (3 - i) * 0.0012, L, 6), zai(IRO.kami, { metalness: 0.6, roughness: 0.3, emissive: IRO.shu, emissiveIntensity: 0 }));
    me.position.set(x, KOMA + L / 2, Z); g.add(me); return { me, x }; });
  const lens = new T.Shape(); lens.moveTo(0, 0); for (let k = 1; k <= 24; k++) lens.lineTo(Math.sin(Math.PI * k / 24), k / 24); for (let k = 23; k >= 0; k--) lens.lineTo(-Math.sin(Math.PI * k / 24), k / 24);
  const yure = new T.Mesh(new T.ShapeGeometry(lens), new T.MeshBasicMaterial({ color: IRO.shu, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })); yure.visible = false; g.add(yure);
  const yubi = new T.Mesh(new T.SphereGeometry(0.038, 18, 12), zai(IRO.shu, { emissive: IRO.shu, emissiveIntensity: 0.5 })); g.add(yubi);
  const hajiku = new T.Mesh(new T.SphereGeometry(0.034, 18, 12), zai(IRO.ao, { emissive: IRO.ao, emissiveIntensity: 0.4 })); g.add(hajiku);
  g.scale.setScalar(1.3);
  let maeY = NUT - 0.3, maeX = 0;
  return { g, temoto: (p) => p.y > KOMA + L * 0.45, te(v) { return yubi.getWorldPosition(v); }, egaku(es, tick, dt) {
    let ima = null; for (const e of es) if (e.t <= tick && tick < e.t + Math.max(e.d, 6) && (!ima || e.t > ima.t)) ima = e;
    const tsugi = es.filter(e => e.t > tick).sort((a, b) => a.t - b.t)[0], doko = (e) => { const p = e.p[0]; let i = 3; while (i > 0 && p < GEN[i]) i--; if (p - GEN[i] > 9 && i < 3) i++; return { i, n: Math.max(0, p - GEN[i]) }; };
    let k = 0, sen = -1, yy = maeY, xx = maeX;
    if (ima) { const a = doko(ima); sen = a.i; k = Math.exp(-(tick - ima.t) / 7) * ima.v; yy = NUT - L * (1 - Math.pow(2, -a.n / 12)) + (a.n ? 0.03 : 0.02); xx = gen[a.i].x; }
    else if (tsugi && tsugi.t - tick < 8) { const a = doko(tsugi); yy = NUT - L * (1 - Math.pow(2, -a.n / 12)) + 0.03; xx = gen[a.i].x; }
    maeY += (yy - maeY) * Math.min(1, dt * 22); maeX += (xx - maeX) * Math.min(1, dt * 22);
    yubi.position.set(maeX, maeY, Z + 0.03);
    gen.forEach((s, i) => { s.me.material.emissiveIntensity = i === sen ? 0.4 + k * 1.6 : 0; });
    if (sen >= 0 && k > 0.03) { const nagasa = maeY - KOMA; yure.visible = true; yure.position.set(gen[sen].x, KOMA, Z + 0.004); yure.scale.set(0.004 + 0.03 * k, nagasa, 1); yure.material.opacity = 0.35 + 0.3 * Math.abs(Math.sin(tick * 2.6)); }
    else yure.visible = false;
    const hx = sen >= 0 ? gen[sen].x : maeX, hiku = ima ? Math.exp(-(tick - ima.t) / 3) : 0;
    hajiku.position.set(hx + 0.035 - hiku * 0.03, NUT - 1.22, Z + 0.035);
  } };
}

// ---- ハモンドオルガン: 上の鍵盤が右手(旋律は朱、和音は青)、下の鍵盤が左手のベース。隣にレスリー ----
function tsukuruOrgan() {
  const g = new T.Group(), sp = 0.065, LO = 36, HI = 96, shiroi = []; for (let m = LO; m <= HI; m++) if (!kuro(m)) shiroi.push(m);
  const haba = shiroi.length * sp, ki = zai(0x6b3a1c, { roughness: 0.5 }), kuroi = zai(0x120c08, { roughness: 0.4 });
  const dan = (y, z) => { const ken = new Map();
    for (let m = LO; m <= HI; m++) { const k = kuro(m), x = (k ? shiroi.indexOf(m - 1) + 1 : shiroi.indexOf(m) + 0.5) * sp - haba / 2;
      const mat = new T.MeshStandardMaterial({ color: k ? 0x10151c : IRO.kami, roughness: k ? 0.35 : 0.5, emissive: 0x000000 });
      const me = new T.Mesh(k ? new T.BoxGeometry(sp * 0.58, 0.045, 0.22) : new T.BoxGeometry(sp * 0.92, 0.045, 0.36), mat); me.position.set(x, k ? y + 0.035 : y, k ? z - 0.07 : z); g.add(me);
      ken.set(m, { me, y: me.position.y, k: 0, iro: new T.Color(0), moto: mat.color.clone() }); }
    return ken; };
  const ue = dan(1.0, -0.2), shita = dan(0.88, 0.16);
  const hako = (w, h, d, x, y, z, m = ki) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  hako(haba + 0.3, 0.8, 0.95, 0, 0.42, -0.1); hako(0.1, 0.42, 0.95, -haba / 2 - 0.1, 0.98, -0.1); hako(0.1, 0.42, 0.95, haba / 2 + 0.1, 0.98, -0.1);
  hako(haba + 0.1, 0.1, 0.4, 0, 0.82, 0.16, kuroi); hako(haba + 0.1, 0.1, 0.4, 0, 0.94, -0.2, kuroi); hako(haba + 0.3, 0.42, 0.08, 0, 0.98, -0.56);
  const ita = hako(haba + 0.1, 0.02, 0.24, 0, 1.1, -0.44, kuroi); ita.rotation.x = 0.5;
  [0x5a2d12, 0x5a2d12, IRO.kami, IRO.kami, 0x15191f, IRO.kami, 0x15191f, 0x15191f, IRO.kami].forEach((c, i) => { for (const [x0, deru] of [[-0.75, [8, 8, 8, 0, 0, 0, 0, 0, 0]], [0.2, [8, 8, 8, 8, 0, 0, 0, 0, 4]]]) {   // ドローバー 2 組(右手用と伴奏用)
    const d = hako(0.035, 0.03, 0.06 + deru[i] * 0.012, x0 + i * 0.05, 1.13, -0.42 + deru[i] * 0.005, zai(c)); d.rotation.x = 0.5; } });
  for (let i = 0; i < 13; i++) { const k = [1, 3, 6, 8, 10].includes(i % 12); hako(0.07, 0.04, k ? 0.3 : 0.55, (i - 6) * 0.11, k ? 0.1 : 0.06, k ? 0.5 : 0.62, k ? kuroi : zai(0xc9a26a)); }   // 足鍵盤(飾り)
  const AO = new T.Color(IRO.ao), SHU = new T.Color(IRO.shu), KAMI = new T.Color(0xffd08a);
  const osu = (ken, map, dt) => { for (const [m, v] of ken) { const c = map.get(m), mato = c ? 1 : 0; v.k += (mato - v.k) * Math.min(1, dt * (c ? 40 : 14)); if (c) v.iro.copy(c);
    v.me.position.y = v.y - 0.018 * v.k; v.me.material.color.copy(v.moto).lerp(v.iro, v.k); v.me.material.emissive.copy(v.iro).multiplyScalar(v.k * 0.7); } };
  let teMe = [...ue.values()][Math.floor(ue.size / 2)].me;
  return { g, temoto: (p) => p.y > 0.8, te(v) { return teMe.getWorldPosition(v); }, egaku(m, tick, dt) {
    const a = new Map(), b = new Map();
    for (const e of [...m("org"), ...m("orgL")]) if (tick >= e.t && tick < e.t + Math.max(e.d, 3)) for (const p of e.p) a.set(p, e.p.length > 1 ? AO : SHU);
    for (const e of m("orgB")) if (tick >= e.t && tick < e.t + Math.max(e.d, 3)) for (const p of e.p) b.set(p < LO ? p + 12 : p, KAMI);   // 鍵盤より低い音は 1 オクターブ上の鍵で示す
    for (const [p, c] of a) if (c === SHU && ue.has(p)) teMe = ue.get(p).me;
    osu(ue, a, dt); osu(shita, b, dt);
  } };
}
// レスリー: 上の窓の中で回るホーン
// テナーサックス: スタンドに立てて置く。管は首・胴・U 字・朝顔の順に太くなる。鳴っている間は朝顔の内側と、押さえている鍵が灯る
function tsukuruSax() {
  const g = new T.Group(), hon = new T.Group(), kin = () => new T.MeshStandardMaterial({ color: IRO.kin, roughness: 0.28, metalness: 0.7, emissive: IRO.shu, emissiveIntensity: 0 }), kuroi = zai(0x0c0d10, { roughness: 0.5 }), tetsu = zai(0x1a1f27, { roughness: 0.5, metalness: 0.5 });
  const kuda = (ten, futosa, bun = 24) => { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ten.map(p => new T.Vector3(...p))), bun, futosa, 14, false), kin()); hon.add(m); return m; };
  kuda([[-0.26, 1.50, 0], [-0.16, 1.56, 0], [-0.05, 1.56, 0], [0.0, 1.47, 0]], 0.017);                          // 首
  kuda([[0.0, 1.49, 0], [0.01, 1.2, 0], [0.03, 0.9, 0]], 0.03, 12); kuda([[0.03, 0.92, 0], [0.05, 0.62, 0], [0.07, 0.42, 0]], 0.043, 12);   // 胴(下ほど太い)
  kuda([[0.07, 0.44, 0], [0.09, 0.30, 0], [0.19, 0.24, 0], [0.29, 0.31, 0], [0.31, 0.46, 0]], 0.056);          // U 字
  kuda([[0.31, 0.44, 0], [0.32, 0.62, 0], [0.34, 0.76, 0]], 0.064, 10);
  const asagao = new T.Mesh(new T.CylinderGeometry(0.15, 0.064, 0.2, 28, 1, true), new T.MeshStandardMaterial({ color: IRO.kin, roughness: 0.28, metalness: 0.7, side: T.DoubleSide, emissive: IRO.shu, emissiveIntensity: 0 })); asagao.position.set(0.355, 0.86, 0); asagao.rotation.z = -0.12; hon.add(asagao);
  const kuchi = new T.Mesh(new T.CylinderGeometry(0.014, 0.02, 0.13, 12).rotateZ(Math.PI / 2 - 0.25), kuroi); kuchi.position.set(-0.31, 1.485, 0); hon.add(kuchi);
  const kagi = []; for (let i = 0; i < 9; i++) { const y = 1.36 - i * 0.105, x = 0.005 + (1.47 - y) * 0.062, o = new T.Mesh(new T.CylinderGeometry(i < 6 ? 0.024 : 0.032, i < 6 ? 0.024 : 0.032, 0.012, 16).rotateX(Math.PI / 2), kin()); o.position.set(x, y, 0.036 + (i < 6 ? 0 : 0.012)); hon.add(o); kagi.push(o); }
  hon.rotation.z = 0.2; hon.position.set(-0.1, 0.02, 0); hon.scale.setScalar(1.12); g.add(hon);
  const bo = (x1, y1, z1, x2, y2, z2, f = 0.012) => { const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2), m = new T.Mesh(new T.CylinderGeometry(f, f, a.distanceTo(b), 8), tetsu); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m); };
  for (const k of [0, 1, 2]) { const a = k * 2.094 + 0.5; bo(0, 0.2, 0, Math.cos(a) * 0.36, 0.02, Math.sin(a) * 0.36); } bo(0, 0.2, 0, 0, 0.62, 0, 0.014); bo(0, 0.62, 0, -0.12, 0.9, 0); bo(0, 0.4, 0, 0.2, 0.36, 0);   // スタンド
  let hikari = 0;
  return { g, temoto: () => true, te(v) { return kagi[Math.min(3, kagi.length - 1)].getWorldPosition(v); }, egaku(m, tick, dt) { const es = m("sax"), e = es.find(x => tick >= x.t && tick < x.t + x.d); hikari += ((e ? 1 : 0) - hikari) * Math.min(1, dt * 14);
    asagao.material.emissiveIntensity = hikari * 0.9; const p = e ? e.p[0] : 0;
    kagi.forEach((o, i) => { const osu = e && i <= Math.max(0, Math.min(8, Math.round((72 - p) / 3))); o.material.emissiveIntensity += ((osu ? 0.9 : 0) - o.material.emissiveIntensity) * Math.min(1, dt * 18); }); } };
}
function tsukuruLeslie() {
  const g = new T.Group(), ki = zai(0x6b3a1c, { roughness: 0.5 }), kuroi = zai(0x0c0806, { roughness: 0.6 });
  const hako = (w, h, d, x, y, z, m = ki) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  hako(0.95, 1.0, 0.7, 0, 0.5, 0); hako(0.95, 0.08, 0.7, 0, 1.56, 0); for (const [x, z] of [[-0.44, -0.31], [0.44, -0.31], [-0.44, 0.31], [0.44, 0.31]]) hako(0.07, 0.48, 0.07, x, 1.26, z);
  hako(0.8, 0.44, 0.02, 0, 1.26, -0.3, kuroi); for (let i = 0; i < 4; i++) hako(0.8, 0.03, 0.03, 0, 0.3 + i * 0.16, 0.36, kuroi);
  const mawaru = new T.Group(); mawaru.position.set(0, 1.26, 0); g.add(mawaru);
  for (const s of [1, -1]) { const h = new T.Mesh(new T.CylinderGeometry(0.13, 0.03, 0.3, 20, 1, true).rotateZ(-s * Math.PI / 2), new T.MeshStandardMaterial({ color: IRO.kin, roughness: 0.35, metalness: 0.4, side: T.DoubleSide, emissive: IRO.shu, emissiveIntensity: s > 0 ? 0.5 : 0 })); h.position.set(s * 0.2, 0.03, 0); h.rotation.z = s * 0.3; mawaru.add(h); }   // 口は外向きで、少し上を向く
  return { g, egaku(m, tick, dt) { const naru = [...m("org"), ...m("orgL")].some(e => tick >= e.t && tick < e.t + e.d); this.haya = (this.haya ?? 0.4) + ((naru ? 1.8 : 0.35) - (this.haya ?? 0.4)) * Math.min(1, dt * 1.2); mawaru.rotation.y += this.haya * 2 * Math.PI * dt; } };
}
// ---- ギター(フルアコ): 正面を見せて立てる。押さえている所に印、はじいた弦が光る ----
function tsukuruGuitar() {
  const g = new T.Group(), ki = zai(0xa4551a, { roughness: 0.28 }), kuroi = zai(0x140d08, { roughness: 0.4 });
  const NUT = 1.06, KOMA = 0.21, L = NUT - KOMA, Z = 0.03, OPEN = [40, 45, 50, 55, 59, 64];
  // 胴: シングルカッタウェイのフルアコ。高音弦の側(+x、構えると下になる側)の肩をえぐり、f 字孔とピックガードを付ける
  const V = (x, y) => new T.Vector2(x, y), s = new T.Shape();
  s.moveTo(0, 0); s.splineThru([V(0.19, 0.02), V(0.255, 0.14), V(0.215, 0.27), V(0.19, 0.33), V(0.2, 0.4), V(0.175, 0.475)]);     // 高音側: 下のふくらみ、くびれ、角の先まで
  s.bezierCurveTo(0.14, 0.395, 0.06, 0.39, 0.04, 0.47); s.lineTo(0.04, 0.535); s.lineTo(-0.04, 0.535);                            // えぐり(丸い角のカッタウェイ)からネックの付け根へ
  s.splineThru([V(-0.13, 0.5), V(-0.2, 0.42), V(-0.19, 0.33), V(-0.215, 0.27), V(-0.255, 0.14), V(-0.19, 0.02), V(0, 0)]);        // 低音側は丸い肩のまま
  const dou = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.014, bevelSegments: 3 }), ki); dou.position.set(0, 0.05, -0.09); g.add(dou);
  { const ana = new T.MeshBasicMaterial({ color: 0x0a0604 }), TOP = 0.0045;
    for (const m of [-1, 1]) {                                                                                                    // f 字孔: 細い S 字の筋と両端の丸
      const f = new T.Shape(); f.moveTo(0.004, -0.075); f.bezierCurveTo(0.03, -0.03, -0.022, 0.03, 0.004, 0.075); f.lineTo(-0.004, 0.075); f.bezierCurveTo(-0.03, 0.03, 0.022, -0.03, -0.004, -0.075); f.closePath();
      const me = new T.Mesh(new T.ShapeGeometry(f), ana); me.position.set(m * 0.135, 0.3, TOP); me.scale.x = m; me.rotation.z = m * 0.08; g.add(me);
      for (const [dx, dy] of [[0.012, -0.078], [-0.012, 0.078]]) { const maru = new T.Mesh(new T.CircleGeometry(0.009, 14), ana); maru.position.set(m * (0.135 + dx), 0.3 + dy, TOP); g.add(maru); } }
    const pg = new T.Shape(); pg.moveTo(0.04, 0.5); pg.lineTo(0.075, 0.47); pg.quadraticCurveTo(0.125, 0.4, 0.1, 0.3); pg.lineTo(0.045, 0.32); pg.closePath();   // 浮かせたピックガード
    const guard = new T.Mesh(new T.ExtrudeGeometry(pg, { depth: 0.004, bevelEnabled: false }), zai(0x1a0f0a, { roughness: 0.25 })); guard.position.set(0, 0, Z - 0.012); g.add(guard);
    for (const [x, y] of [[0.17, 0.16], [0.13, 0.1]]) { const tsumami = new T.Mesh(new T.CylinderGeometry(0.012, 0.014, 0.014, 16).rotateX(Math.PI / 2), zai(0xd9b46a, { metalness: 0.5, roughness: 0.35 })); tsumami.position.set(x, y, TOP + 0.007); g.add(tsumami); } }
  const hako = (w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  hako(0.06, 0.62, 0.012, 0, NUT - 0.31, Z - 0.012, kuroi); hako(0.05, 0.52, 0.03, 0, NUT - 0.26, Z - 0.035, ki);
  // ヘッド: 先へ広がる板を少し後ろへ倒し、糸巻きを左右に 3 つずつ。弦はナットから各ポストへ
  { const hs = new T.Shape(); hs.moveTo(-0.03, 0); hs.lineTo(0.03, 0); hs.lineTo(0.046, 0.05); hs.lineTo(0.05, 0.17); hs.quadraticCurveTo(0.03, 0.2, 0, 0.185); hs.quadraticCurveTo(-0.03, 0.2, -0.05, 0.17); hs.lineTo(-0.046, 0.05); hs.closePath();
    const head = new T.Group(); head.position.set(0, NUT, Z - 0.012); head.rotation.x = -0.2; g.add(head);
    head.add(new T.Mesh(new T.ExtrudeGeometry(hs, { depth: 0.016, bevelEnabled: false }).translate(0, 0, -0.016), kuroi));
    const kin = zai(0xc9cdd2, { metalness: 0.8, roughness: 0.3 }), tsumami = zai(IRO.kami, { roughness: 0.4 });
    for (let i = 0; i < 6; i++) { const hidari = i < 3, k = hidari ? i : 5 - i, x = (hidari ? -1 : 1) * 0.026, y = 0.045 + k * 0.045;
      const post = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 0.014, 8).rotateX(Math.PI / 2), kin); post.position.set(x, y, 0.006); head.add(post);
      const jiku = new T.Mesh(new T.CylinderGeometry(0.0025, 0.0025, 0.03, 6).rotateZ(Math.PI / 2), kin); jiku.position.set(x + (hidari ? -0.026 : 0.026), y, -0.01); head.add(jiku);
      const t = new T.Mesh(new T.SphereGeometry(0.009, 10, 8), tsumami); t.scale.set(0.6, 1.3, 1); t.position.set(x + (hidari ? -0.044 : 0.044), y, -0.01); head.add(t);
      const x0 = (i - 2.5) * 0.0095, len = Math.hypot(x - x0, y), ito = new T.Mesh(new T.CylinderGeometry(0.0012, 0.0012, len, 4), kin); ito.position.set((x + x0) / 2, y / 2, 0.004); ito.rotation.z = Math.atan2(x0 - x, y); head.add(ito); }
    hako(0.062, 0.008, 0.008, 0, NUT + 0.002, Z - 0.002, zai(IRO.kami)); }
  hako(0.09, 0.012, 0.02, 0, KOMA, Z - 0.01, zai(0x9aa3ad, { metalness: 0.8 })); hako(0.07, 0.035, 0.012, 0, 0.38, Z - 0.008, zai(0x9aa3ad, { metalness: 0.8 })); hako(0.05, 0.12, 0.012, 0, 0.11, Z - 0.008, zai(0x9aa3ad, { metalness: 0.8 }));
  const fy = (n) => NUT - L * (1 - Math.pow(2, -n / 12));
  for (let n = 1; n <= 15; n++) hako(0.06, 0.003, 0.004, 0, fy(n), Z - 0.004, zai(0xc8c8c8, { metalness: 0.8 }));
  for (const n of [3, 5, 7, 9, 12]) { const o = new T.Mesh(new T.CircleGeometry(0.006, 12), new T.MeshBasicMaterial({ color: IRO.kami })); o.position.set(0, (fy(n) + fy(n - 1)) / 2, Z - 0.0055); g.add(o); }
  const gen = OPEN.map((_, i) => { const x = (i - 2.5) * 0.0095, me = new T.Mesh(new T.CylinderGeometry(0.0016, 0.0016, L, 5), zai(IRO.kami, { metalness: 0.6, roughness: 0.3, emissive: IRO.shu, emissiveIntensity: 0 })); me.position.set(x, KOMA + L / 2, Z); g.add(me); return { me, x, k: 0 }; });
  const yubi = OPEN.map(() => { const o = new T.Mesh(new T.SphereGeometry(0.011, 14, 10), zai(IRO.shu, { emissive: IRO.shu, emissiveIntensity: 0.6 })); o.visible = false; g.add(o); return o; });
  g.scale.setScalar(2.0); g.rotation.z = -0.9;      // 立てずに、構えたときの斜めの向き(ヘッドが右上)
  // 音を弦とフレットに割り振る。単音は 5 フレット前後のポジション、和音は上の音から高い弦へ順に
  const oku = (ps) => { const a = [...ps].sort((x, y) => y - x), out = []; let sen = 5;
    if (a.length === 1) { let yoi = null; for (let i = 0; i < 6; i++) { const n = a[0] - OPEN[i]; if (n < 0 || n > 15) continue; const d = Math.abs(n - 6); if (!yoi || d < yoi.d) yoi = { i, n, d }; } return yoi ? [yoi] : []; }
    const ue = a[0] - OPEN[5]; if (ue < 3 && a[0] - OPEN[4] <= 15) sen = 4;           // 上の音が 1 弦の低い所なら 2 弦から
    for (const p of a) { while (sen >= 0 && (p - OPEN[sen] < 0 || p - OPEN[sen] > 15)) sen--; if (sen < 0) break; out.push({ i: sen, n: p - OPEN[sen] }); sen--; }
    return out; };
  const teL = new T.Vector3(0, (fy(6) + fy(7)) / 2, Z);
  return { g, temoto: (p) => p.y > 0.46, te(v) { return g.localToWorld(v.copy(teL)); }, egaku(m, tick, dt) {
    let ima = null; for (const e of m("gtr")) if (e.t <= tick && tick < e.t + Math.max(e.d, 5) && (!ima || e.t > ima.t)) ima = e;
    const oto = ima ? oku(ima.p) : [], k = ima ? Math.exp(-(tick - ima.t) / 8) : 0;
    if (oto.length) { const o = oto[0]; teL.set(0, o.n ? (fy(o.n) + fy(o.n - 1)) / 2 : NUT, Z); }
    gen.forEach((s) => { s.k = 0; }); yubi.forEach((o) => { o.visible = false; });
    oto.forEach((o, j) => { gen[o.i].k = 0.3 + k * 1.5; const y = o.n ? (fy(o.n) + fy(o.n - 1)) / 2 : NUT + 0.006; yubi[j].visible = true; yubi[j].position.set(gen[o.i].x, y, Z + 0.008); yubi[j].scale.setScalar(o.n ? 1 : 0.6); });
    gen.forEach((s) => { s.me.material.emissiveIntensity = s.k; s.me.scale.x = s.me.scale.z = 1 + s.k * 1.2; });
  } };
}

// ---- ドラム: 奏者から見た並び。左にハイハットとスネア、右にフロアタムとライド ----
function tsukuruDrums() {
  const g = new T.Group(), dou = zai(IRO.ai, { roughness: 0.35, metalness: 0.4, color: 0x1d4f8f }), kawa = () => new T.MeshStandardMaterial({ color: IRO.kami, roughness: 0.7, emissive: IRO.shu, emissiveIntensity: 0 }), kane = () => new T.MeshStandardMaterial({ color: IRO.kin, roughness: 0.35, metalness: 0.4, emissive: 0xffc878, emissiveIntensity: 0, side: T.DoubleSide });
  const tetsu = zai(0x9aa3ad, { metalness: 0.9, roughness: 0.3 }), bu = {};
  const taiko = (na, r, h, x, y, z, rx = 0, rz = 0) => { const o = new T.Group(); o.add(new T.Mesh(new T.CylinderGeometry(r, r, h, 32, 1, true), dou));
    const fuchi = new T.Mesh(new T.TorusGeometry(r, 0.012, 8, 40).rotateX(Math.PI / 2), tetsu); fuchi.position.y = h / 2; o.add(fuchi);
    const k = new T.Mesh(new T.CircleGeometry(r * 0.985, 40).rotateX(-Math.PI / 2), kawa()); k.position.y = h / 2; o.add(k);
    o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); bu[na] = { o, hikaru: k.material, p: new T.Vector3(0, h / 2 + 0.01, r * 0.2), k: 0, taiko: true }; return o; };
  const shinbaru = (na, r, x, y, z, rx = 0, rz = 0) => { const o = new T.Group(), m = kane(); const s = new T.Mesh(new T.CylinderGeometry(r * 0.16, r, r * 0.09, 40, 1, true), m); o.add(s);
    const kasa = new T.Mesh(new T.SphereGeometry(r * 0.17, 20, 8, 0, 7, 0, Math.PI / 2), m); kasa.position.y = r * 0.02; o.add(kasa);
    o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o);
    const a = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, y, 8), tetsu); a.position.set(x, y / 2, z); g.add(a);
    bu[na] = { o, hikaru: m, p: new T.Vector3(0, r * 0.05, r * 0.6), k: 0, rx, rz, yure: 0 }; return o; };
  const kick = taiko("kickSoft", 0.42, 0.4, 0, 0.44, -0.55, Math.PI / 2);        // 打面を奏者に向ける
  void kick; taiko("snareSoft", 0.26, 0.15, -0.52, 0.66, 0.2, 0.06); taiko("ht", 0.2, 0.2, -0.26, 1.0, -0.42, 0.3); taiko("mt", 0.22, 0.22, 0.26, 1.0, -0.42, 0.3); taiko("lt", 0.3, 0.42, 0.78, 0.52, 0.22, 0.03);
  shinbaru("hh", 0.25, -1.02, 0.9, 0.05); const shita = new T.Mesh(new T.CylinderGeometry(0.25, 0.04, 0.022, 40, 1, true), kane()); shita.position.set(-1.02, 0.86, 0.05); g.add(shita);
  shinbaru("rd", 0.38, 1.02, 1.08, -0.42, 0.22, -0.1); shinbaru("cr", 0.32, -0.8, 1.32, -0.62, 0.2, 0.12);
  const isu = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.07, 24), zai(IRO.sumi)); isu.position.set(0, 0.55, 0.95); g.add(isu);
  const bachi = [0, 1].map(() => { const o = new T.Group(); o.add(bou(0.72, 0.011, 0xe2cfa0)); g.add(o); return o; });
  const TE = { rd: 1, cr: 1, lt: 1, mt: 1, snareSoft: 0, ht: 0 }, saki = (e) => { const b = bu[e.p]; return b.o.localToWorld(b.p.clone()).sub(g.getWorldPosition(new T.Vector3())); };
  return { g, egaku(mado, tick, dt) {
    for (const b of Object.values(bu)) b.k = 0;
    const tataku = [];
    for (const na of ["ride", "hat", "kick", "snare", "tom", "crash"]) for (const e of mado(na)) { const b = bu[e.p]; if (!b) continue;
      const d = tick - e.t; if (d >= 0 && d < 30) b.k = Math.max(b.k, Math.exp(-d / (b.taiko ? 4 : 9)) * (0.35 + e.v * 0.65));
      if (e.p in TE) tataku.push(e); }
    for (const [na, b] of Object.entries(bu)) { b.hikaru.emissiveIntensity = b.k * (b.taiko ? 1.3 : 0.9);
      if (!b.taiko && na !== "hh") { b.o.rotation.x = b.rx + Math.sin(tick * 1.9) * 0.1 * b.k; b.o.rotation.z = b.rz + Math.cos(tick * 1.4) * 0.07 * b.k; } }
    bu.hh.o.position.y = 0.9 - bu.hh.k * 0.03;                                    // 足で閉じる
    bu.kickSoft.o.scale.setScalar(1 + bu.kickSoft.k * 0.035);
    tataku.sort((a, b) => a.t - b.t); const te = [[], []], mae = [-99, -99];       // 手の割り振り: 得意な側が塞がっていたら反対の手
    for (const e of tataku) { let t = TE[e.p]; if (e.t - mae[t] < 4 && e.t - mae[1 - t] >= 4) t = 1 - t; te[t].push(e); mae[t] = e.t; }
    g.updateMatrixWorld(true);
    [0, 1].forEach((t) => { const u = utsu(te[t], tick, saki), o = bachi[t];
      const p = u ? u.p : new T.Vector3(t ? 0.5 : -0.45, 0.95, 0.25), ue = u ? u.ue : 1;
      o.position.set(p.x, p.y + 0.02 + ue * 0.26, p.z);
      o.lookAt(g.localToWorld(new T.Vector3(p.x * 0.45 + (t ? 0.22 : -0.22), Math.max(1.0, p.y + 0.12) + ue * 0.1, p.z + 0.7))); });
  } };
}

export function tsukuruButai(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const scene = new T.Scene(); scene.background = new T.Color(IRO.ai); scene.fog = new T.Fog(IRO.ai, 11, 24);
  const camera = new T.PerspectiveCamera(36, 2.26, 0.1, 60);
  const yuka = new T.Mesh(new T.CircleGeometry(9, 72).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: IRO.yuka, roughness: 0.85 })); scene.add(yuka);
  for (const r of [2.2, 4.4, 6.6]) { const wa = new T.Mesh(new T.RingGeometry(r, r + 0.02, 96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: IRO.kami, transparent: true, opacity: 0.1 })); wa.position.y = 0.004; scene.add(wa); }
  const sora = new T.HemisphereLight(0xbcd6ff, 0x0a1a33, 1.0); scene.add(sora);
  const hi = new T.DirectionalLight(0xfff1dc, 1.1); hi.position.set(3, 8, 6); scene.add(hi);
  const gakki = { vib: tsukuruVib(), pno: tsukuruPiano(), bass: tsukuruBass(), drums: tsukuruDrums(), org: tsukuruOrgan(), gtr: tsukuruGuitar(), leslie: tsukuruLeslie(), sax: tsukuruSax() }, akari = {};
  const EGAKU = { vib: (o, m, t, dt) => o.egaku(m("vib"), t, dt), pno: (o, m, t, dt) => o.egaku([...m("pno"), ...m("pnoL"), ...m("pnoR").map(e => ({ ...e, nagai: true }))], t, dt), bass: (o, m, t, dt) => o.egaku(m("bass"), t, dt) };
  for (const [na, o] of Object.entries(gakki)) { o.g.position.set(...BASHO[na]); scene.add(o.g);
    const s = new T.SpotLight(0xffe9c8, 1.2, 0, 0.42, 0.55, 0); s.position.set(BASHO[na][0] * 0.9, 7, BASHO[na][2] + 2.5); s.target.position.set(BASHO[na][0], 0.8, BASHO[na][2] - (na === "pno" ? 0.9 : 0)); scene.add(s, s.target); akari[na] = s;
    const maru = new T.Mesh(new T.CircleGeometry(na === "pno" ? 2.6 : 1.7, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0, depthWrite: false })); maru.position.set(BASHO[na][0], 0.008, BASHO[na][2] - (na === "pno" ? 1.3 : 0)); scene.add(maru); o.maru = maru; }
  const ima = { miru: new T.Vector3(...SHITEN.zen.miru), oku: new T.Vector3(...SHITEN.zen.oku) }, mato = { miru: new T.Vector3(), oku: new T.Vector3() };
  let maeToki = performance.now(), jikan = 0, W = 0, H = 0;
  // 照明の色は曲の展開に合わせてゆっくり移る。iro = いまの色(背景の色相・彩度・明るさ、照明の暖かさ 0 冷〜1 熱)。
  // テーマは曲ごとの藍(調で少し違い、短調は紫寄り)。ソロは熱が上がるにつれ藍から紫、葡萄色へ、照明は白から琥珀、橙へ。ベースのソロは青緑に沈む。終わりは暗く引く
  const iro = { h: 214, s: 0.73, l: 0.19, at: 0.3 }, SP = [new T.Color(0xdfeaff), new T.Color(0xffe9c8), new T.Color(0xff9d62)], hikari = new T.Color();
  const matoIro = (ba) => { if (!ba) return { h: 214, s: 0.73, l: 0.19, at: 0.3 };
    const moto = 214 + (((ba.key ?? 0) * 7) % 5 - 2) * 7 + (ba.tan ? 18 : 0), t = Math.max(0, Math.min(1, ((ba.netsu ?? 0.4) - 0.3) / 0.65)), shizuka = ba.fuu === "jojou";
    if (ba.shu === "owari") return { h: moto, s: 0.6, l: 0.11, at: 0.2 };
    if (ba.shu === "hajime") return { h: moto, s: 0.7, l: 0.17, at: 0.3 };
    if (ba.shu === "solo" && ba.dare === "bass") return { h: 178, s: 0.6, l: 0.15, at: 0.15 };
    if (ba.shu === "tema") return { h: moto, s: 0.72, l: 0.19, at: 0.3 };
    if (ba.shu === "ato") return { h: moto + 18, s: 0.66, l: 0.2, at: 0.45 };
    return { h: moto + t * (shizuka ? 62 : 118) + (ba.dare === "drums" ? 24 : 0), s: (0.7 - t * 0.08) * (shizuka ? 0.8 : 1), l: 0.185 + t * 0.03, at: 0.25 + t * 0.75 }; };
  const sen = new T.Raycaster(), ten = new T.Vector2(), basho = new T.Vector3();
  return {
    canvas,
    // 画面の点(-1〜1)にある楽器。{ na: 楽器の名前, kanou: 手元のアップがあるか, temoto: 鍵盤や指板に当たったか }。何も無ければ null
    ataru(x, y) { ten.set(x, y); sen.setFromCamera(ten, camera); let yoi = null;
      for (const [na, o] of Object.entries(gakki)) { if (!o.g.visible || na === "leslie") continue; const h = sen.intersectObject(o.g, true)[0]; if (h && (!yoi || h.distance < yoi.d)) yoi = { na, d: h.distance, p: h.point, o }; }
      if (!yoi) return null; yoi.o.g.worldToLocal(basho.copy(yoi.p)); return { na: yoi.na, kanou: !!APPU[yoi.na], temoto: !!(APPU[yoi.na] && yoi.o.temoto && yoi.o.temoto(basho)) }; },
    ookisa(w, h) { if (w === W && h === H) return; W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    // d: いまの位置(無ければ待機)。mado(名前): いまの小節の頭を 0 とした音の並び。shiten: 見せる楽器。yoko: 寄りの角度を少し振る(-1〜1)
    egaku({ d, mado, shiten = "zen", yoko = 0, hensei = "quartet", ba = null, appu = false }) {   // appu = 手元のアップ(弾いている鍵盤、指板、音板の所へ寄る)   // ba = 曲のいまの場面 {shu, dare, netsu, key, tan, fuu}
      const deru = DERU[hensei] || DERU.quartet; for (const na in gakki) gakki[na].g.visible = akari[na].visible = deru.includes(na);
      if (shiten !== "zen" && !deru.includes(shiten)) shiten = "zen";
      const toki = performance.now(), dt = Math.min(0.1, (toki - maeToki) / 1000); maeToki = toki; jikan += dt;
      const tick = d ? d.tick : 0, kara = () => [];
      const m = d ? mado : kara;
      for (const na of deru) (EGAKU[na] || ((o, mm, t, d2) => o.egaku(mm, t, d2)))(gakki[na], m, tick, dt);
      const yori = shiten !== "zen", s = yori ? SHITEN[shiten] || SHITEN.zen : hensei === "trio" ? SHITEN.zenTrio : hensei === "organ" ? SHITEN.zenOrgan : SHITEN.zen;
      mato.miru.set(...s.miru); mato.oku.set(...s.oku);
      const temoto = yori && appu && APPU[shiten] && gakki[shiten].te;
      if (temoto) { gakki[shiten].te(mato.miru); const [x, y, z] = APPU[shiten]; mato.oku.copy(mato.miru); mato.oku.x += x + yoko * 0.15 + Math.sin(jikan * 0.23) * 0.04; mato.oku.y += y; mato.oku.z += z; }
      else { mato.oku.x += yori ? yoko * 1.1 + Math.sin(jikan * 0.23) * 0.18 : Math.sin(jikan * 0.11) * 0.9;
        mato.oku.y += Math.sin(jikan * 0.17) * (yori ? 0.06 : 0.15); }
      if (W / H < 1.6) mato.oku.sub(mato.miru).multiplyScalar(1 + (1.6 - W / H) * 0.7).add(mato.miru);   // 縦長の画面では引く
      const a = 1 - Math.exp(-dt / 0.42); ima.miru.lerp(mato.miru, a); ima.oku.lerp(mato.oku, a);
      camera.position.copy(ima.oku); camera.lookAt(ima.miru);
      for (const [na, l] of Object.entries(akari)) { const t = !yori ? 1.2 : na === shiten ? 2.6 : 0.35; l.intensity += (t - l.intensity) * Math.min(1, dt * 3);
        const o = gakki[na].maru.material; o.opacity += ((yori && na === shiten ? 0.1 : 0) - o.opacity) * Math.min(1, dt * 3); }
      const kurai = yori ? 0.6 : 1.0; sora.intensity += (kurai - sora.intensity) * Math.min(1, dt * 3); hi.intensity += ((yori ? 0.65 : 1.1) - hi.intensity) * Math.min(1, dt * 3);
      { const mi = matoIro(ba), k = 1 - Math.exp(-dt / 2.4); for (const x in iro) iro[x] += (mi[x] - iro[x]) * k;
        const h = (((iro.h % 360) + 360) % 360) / 360; scene.background.setHSL(h, iro.s, iro.l); scene.fog.color.copy(scene.background);
        yuka.material.color.setHSL(h, Math.min(1, iro.s * 0.97), iro.l + 0.055); sora.color.setHSL(h, 0.9, 0.87); sora.groundColor.setHSL(h, 0.67, 0.12);
        if (iro.at < 0.5) hikari.copy(SP[0]).lerp(SP[1], iro.at * 2); else hikari.copy(SP[1]).lerp(SP[2], (iro.at - 0.5) * 2);
        for (const na in akari) { akari[na].color.copy(hikari); gakki[na].maru.material.color.setHSL(h, 1, 0.81); } hi.color.copy(hikari).lerp(SP[1], 0.5); }
      renderer.render(scene, camera);
      return { h: iro.h, s: iro.s, l: iro.l, at: iro.at };
    },
  };
}
