# 無限ジャズコンボ

押すたびに新しい曲を作り、止めるまで演奏し続けるカルテット(ビブラフォン、ピアノ、ベース、ドラム)。
曲・テーマ・ソロ・伴奏は決まりごとと乱数で作り、音は [walzer](https://github.com/DominikScholz/walzer) が鳴らす。

## 中身

- `combo.js` 曲と演奏を作る。音は出さず、walzer の曲(文字列)を書き出す
- `web/` 画面。64 小節の輪を walzer に鳴らさせ、鳴っている所より先の小節だけを書き足し続ける。楽器の絵、流れる五線譜、MP4 収録
- `tools/kubaru.sh` まとめて配る(`all` で音源も)
- `tools/ikkyoku.mjs` 1 曲を walzer の曲ファイルにする
- `tools/shiraberu.mjs` 生成したソロの形を数で調べる
- `walzer/` 音を鳴らすエンジン(サブモジュール、MIT)

## 用意

```sh
git submodule update --init
(cd walzer && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci)
mkdir -p dist && rsync -a walzer/public/engine walzer/public/audio dist/
```

`tools/kubaru.sh` は `web/main.js` を 1 本にまとめて `dist/` に置き、配り先へ送る。配り先は自分の環境に合わせて書き換える。

## 画面の切り替え(URL)

- `?seed=数` 同じ演奏を再現する
- `?mute=1` 音を出さずに動かす(収録には音が入る)
- `?tanshuku=1` テーマ 1 回だけの短い曲にする

## 音源の出どころ

ピアノ・ビブラフォンは VCSL (CC0)、ベースは FluidR3 (MIT、実行時に取得)、ドラムは uzu-drumkit と Sonic Pi (CC0)。
