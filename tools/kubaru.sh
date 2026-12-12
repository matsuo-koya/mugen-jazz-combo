#!/bin/sh
# まとめて試聴ページ置き場へ配る。使い方: tools/kubaru.sh [audio も送るなら all]
# 配り先は tools/kubaru.local(git には入れない)に書く。例:
#   SP() { ssh 自分のサーバー "$@"; }
#   SAKI='~/public_html/jazzcombo'
cd "$(dirname "$0")/.." || exit 1
node -e 'require("./walzer/node_modules/esbuild").build({entryPoints:["web/main.js"],bundle:true,format:"esm",outfile:"dist/app.js",target:"es2022",logLevel:"warning"}).catch(()=>process.exit(1))' || exit 1
cp web/index.html dist/
[ -f tools/kubaru.local ] || { echo "dist/ にまとめた(tools/kubaru.local が無いので配っていない)"; exit 0; }
. tools/kubaru.local
if [ "$1" = all ]; then tar -C dist -cf - . | SP "tar -C $SAKI -xf -"; else tar -C dist -cf - index.html app.js | SP "tar -C $SAKI -xf -"; fi
echo kubatta
