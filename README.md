# 無限ジャズコンボ

押すたびに新しい曲を作り、止めるまで演奏し続けるジャズコンボ。
曲・テーマ・ソロ・伴奏は決まりごとと乱数で作り、音は [walzer](https://github.com/DominikScholz/walzer) が鳴らす。演奏中に生成 AI へは問い合わせない。

**ブラウザで聴く: https://matsuo-koya.github.io/mugen-jazz-combo/**

## 編成

| 選ぶ値 | 編成 |
|---|---|
| `quartet` | ビブラフォン、ピアノ、ベース、ドラム |
| `sax` | テナーサックス、ピアノ、ベース、ドラム |
| `trio` | ピアノ、ベース、ドラム |
| `jojou` | ピアノトリオ(叙情派)。会話するベースとブラシ |
| `organ` | オルガン、ギター、ドラム |

## 中身

- `combo.js` 曲と演奏を作る。音は出さず、walzer の曲(文字列)を書き出す
- `web/` 画面。64 小節の輪を walzer に鳴らさせ、鳴っている所より先の小節だけを書き足し続ける。立体のステージ(three.js)、流れる五線譜、MP4 収録
- `docs/` GitHub Pages に出している一式(`tools/pages.sh` が作る)
- `tools/kubaru.sh` まとめて自分のサーバーへ配る(配り先は `tools/kubaru.local` に書く)
- `tools/ikkyoku.mjs` 1 曲を walzer の曲ファイルにする
- `tools/shiraberu.mjs` ほか 生成した演奏の形を数で調べる
- `walzer/` 音を鳴らすエンジン(サブモジュール、MIT)

## 用意

```sh
git submodule update --init
npm ci
(cd walzer && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci)
sh tools/pages.sh        # docs/ に一式ができる
python3 -m http.server 8000 --directory docs
```

## 画面の切り替え(URL)

- `?hensei=quartet|sax|trio|jojou|organ` 編成を決める(無ければおまかせ)
- `?seed=数` 同じ演奏を再現する
- `?mute=1` 音を出さずに動かす(収録には音が入る)
- `?tanshuku=1` テーマ 1 回だけの短い曲にする

## 音源の出どころ

- ピアノ、ビブラフォン: VCSL (CC0)
- ベース、テナーサックス: FluidR3 GM (MIT、実行時に取得)
- ギター: tonejs-instruments の guitar-electric (Nicholaus P. Brosowsky、CC BY 3.0)
- オルガン、ブラシ: 合成音
- ドラム: uzu-drumkit と Sonic Pi (CC0)
- ふたり組 B のベース: D. Smolken の Rubner(1958 年製 Otto Rubner、Karoryfer Samples、CC0)
- ふたり組 B のドラム: Virtuosity Drums(Versilian Studios と Karoryfer Samples、演奏 Austin McMahon、CC0)。どちらも Google Creative Lab の agent-skills にある切り出しを、同梱の表どおりに調律と音量を直して使っている

それぞれの許諾文は `docs/audio/` と `docs/engine/` に置いてある。

## ライセンス

このリポジトリのコードは MIT ライセンス([LICENSE](LICENSE))。walzer と音源はそれぞれの許諾に従う(上の「音源の出どころ」と `docs/audio/`、`docs/engine/` を参照)。
