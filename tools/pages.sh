#!/bin/sh
# GitHub Pages 用の一式を docs/ に作る(main の /docs を公開している)。使い方: tools/pages.sh
cd "$(dirname "$0")/.." || exit 1
node -e 'require("./walzer/node_modules/esbuild").build({entryPoints:["web/main.js"],bundle:true,format:"esm",minify:true,outfile:"docs/app.js",target:"es2022",logLevel:"warning"}).catch(()=>process.exit(1))' || exit 1
cp web/index.html docs/
rsync -a --delete walzer/public/engine/ docs/engine/
rsync -a --delete --exclude gtr --exclude jz walzer/public/audio/ docs/audio/
rsync -a --delete dist/audio/jz/ docs/audio/jz/
printf 'rubner: D. Smolken double bass (1958 Otto Rubner), Karoryfer Samples, CC0 1.0\nhttps://github.com/sfzinstruments/dsmolken.double-bass\ndrums: Virtuosity Drums, performed by Austin McMahon, Versilian Studios and Karoryfer Samples, CC0 1.0\nhttps://github.com/sfzinstruments/virtuosity_drums\nTaken from the excerpts in https://github.com/googlecreativelab/agent-skills (gemjam/examples/jazz-trio).\nChanged: tuning and level corrected per that example, re-encoded as FLAC.\n' > docs/audio/jz/CREDITS.txt
mkdir -p docs/audio/gtr && rm -f docs/audio/gtr/*.mp3; rsync -a --include '*.flac' --exclude '*' dist/audio/gtr/ docs/audio/gtr/
cp walzer/LICENSE docs/engine/LICENSE-walzer.txt; cp walzer/public/THIRD_PARTY_NOTICES.txt docs/engine/
printf 'guitar-electric: tonejs-instruments (Nicholaus P. Brosowsky), CC BY 3.0\nhttps://github.com/nbrosowsky/tonejs-instruments\nChanged: leading silence (about 27 ms) trimmed, re-encoded as FLAC.\n' > docs/audio/gtr/CREDITS.txt
touch docs/.nojekyll
du -sh docs
