#!/usr/bin/env bash
# Builds dist/: one self-contained index.html (no network needed) + PWA files.
set -euo pipefail
cd "$(dirname "$0")"
ID="${BUILD_ID:-OR-$(date -u +%m%d-%H%M)}"
mkdir -p dist
node -e '
const fs=require("fs"); const id=process.argv[1];
const js=["core","data","audio","decor","collection","casey","show","shooter","hub","main"].map(f=>fs.readFileSync(`src/${f}.js`,"utf8")).join("\n").replace(/__BUILD_ID__/g,id);
let html=fs.readFileSync("web/shell.html","utf8");
const pwa=`<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">`;
const reg=`\nif("serviceWorker" in navigator&&location.protocol==="https:"){navigator.serviceWorker.register("sw.js").catch(()=>{});}\n`;
fs.writeFileSync("dist/index.html", html.replace("<!--PWA-->",pwa).replace("/*GAME*/",()=>js+reg));
fs.writeFileSync("dist/play.html", html.replace("<!--PWA-->","").replace("/*GAME*/",()=>js));
// claude.ai artifact page: the publisher wraps it in its own document skeleton
const style=html.match(/<style>[\s\S]*?<\/style>/)[0];
fs.writeFileSync("dist/artifact.html", `<title>Opening Rounds</title>\n${style}\n<canvas id="game"></canvas>\n<script>\n${js}\n</script>\n`);
// every photo is precached so the home-screen app works with no connection
const assets=["assets/atlas.webp",...fs.readdirSync("assets/fig").map(f=>"assets/fig/"+f),...fs.readdirSync("assets/b").map(f=>"assets/b/"+f)];
fs.writeFileSync("dist/sw.js", fs.readFileSync("web/sw.js","utf8").replace(/__BUILD_ID__/g,id).replace("/*ASSETS*/", assets.map(a=>JSON.stringify("./"+a)).join(",")));
fs.copyFileSync("web/manifest.webmanifest","dist/manifest.webmanifest");
' "$ID"
rm -rf dist/assets && cp -r assets dist/assets
[ -f web/icon-512.png ] && cp web/icon-*.png dist/ || true
# GitHub Pages copy (Settings > Pages > branch claude/project-thread-rad7u4, folder /docs)
rm -rf docs && mkdir docs && cp -r dist/index.html dist/sw.js dist/manifest.webmanifest dist/assets docs/ && cp dist/icon-*.png docs/ 2>/dev/null || true
touch docs/.nojekyll
echo "$ID"
