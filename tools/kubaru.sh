#!/bin/sh
# まとめて Spark の試聴ページ置き場へ配る。使い方: tools/kubaru.sh [audio も送るなら all]
cd "$(dirname "$0")/.." || exit 1
node -e 'require("./walzer/node_modules/esbuild").build({entryPoints:["web/main.js"],bundle:true,format:"esm",outfile:"dist/app.js",target:"es2022",logLevel:"warning"}).catch(()=>process.exit(1))' || exit 1
cp web/index.html dist/
SP() { ssh -F "$HOME/Library/Application Support/NVIDIA/Sync/config/ssh_config" -o ProxyCommand=none -o Hostname=sparkstation10.taila0f08c.ts.net -o BatchMode=yes -o ConnectTimeout=15 SPARKstation10 "$@"; }
if [ "$1" = all ]; then tar -C dist -cf - . | SP 'tar -C ~/avatar/app/static/rj/jazzcombo -xf -'; else tar -C dist -cf - index.html app.js | SP 'tar -C ~/avatar/app/static/rj/jazzcombo -xf -'; fi
echo kubatta
