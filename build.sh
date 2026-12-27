#!/usr/bin/env bash
# Builds dist/: one self-contained index.html (no network needed) + PWA files.
set -euo pipefail
cd "$(dirname "$0")"
ID="${BUILD_ID:-OR-$(date -u +%m%d-%H%M)}"
mkdir -p dist
node -e '
const fs=require("fs"); const id=process.argv[1];
const assets=["assets/atlas.webp","assets/sfx/sprite.mp3",...fs.readdirSync("assets/art").map(f=>"assets/art/"+f),...fs.readdirSync("assets/fonts").map(f=>"assets/fonts/"+f),...fs.readdirSync("assets/fig").map(f=>"assets/fig/"+f),...fs.readdirSync("assets/b").map(f=>"assets/b/"+f),...fs.readdirSync("assets/m").map(f=>"assets/m/"+f),...fs.readdirSync("assets/mus").map(f=>"assets/mus/"+f),...fs.readdirSync("assets/wing").map(f=>"assets/wing/"+f),...fs.readdirSync("assets/anim").filter(f=>f.endsWith(".webp")&&!f.includes("_lb")&&!f.includes("_rig")).map(f=>"assets/anim/"+f),...[7127,7257,7208,7221,7199,7235].map(i=>`assets/hd/${i}.webp`)];
const js=["core","data","audio","decor","theme","collection","fix","show","shooter","hub","anim","anim2","rigs","inspect","story","extras","final","wing_data","wing","main"].map(f=>fs.readFileSync(`src/${f}.js`,"utf8")).join("\n").replace(/__BUILD_ID__/g,id).replace(/__ASSET_TOTAL__/g,String(assets.length+5));
let html=fs.readFileSync("web/shell.html","utf8");
const pwa=`<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">`;
const reg=`\nif("serviceWorker" in navigator&&location.protocol==="https:"){navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>{const up=()=>r.update().catch(()=>{});up();document.addEventListener("visibilitychange",()=>{if(!document.hidden)up();});}).catch(()=>{});let had=!!navigator.serviceWorker.controller,re=false;navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!had){had=true;return;}if(re)return;re=true;const go=()=>{if(typeof Game!=="undefined"&&Game.scene==="puzzle")return setTimeout(go,2000);try{Save.write();}catch(e){}location.reload();};go();});}\n`;
fs.writeFileSync("dist/index.html", html.replace("<!--PWA-->",pwa).replace("/*GAME*/",()=>js+reg));
fs.writeFileSync("dist/play.html", html.replace("<!--PWA-->","").replace("/*GAME*/",()=>js));
// claude.ai artifact page: the publisher wraps it in its own document skeleton
const style=html.match(/<style>[\s\S]*?<\/style>/)[0];
fs.writeFileSync("dist/artifact.html", `<title>Pollack’s Treasure Hunt</title>\n${style}\n<canvas id="game"></canvas>\n<script>\n${js}\n</script>\n`);
// every photo is precached so the home-screen app works with no connection
// the other sharp close-up photos are cached the first time they are opened
fs.writeFileSync("dist/sw.js", fs.readFileSync("web/sw.js","utf8").replace(/__BUILD_ID__/g,id).replace("/*ASSETS*/", assets.map(a=>JSON.stringify("./"+a)).join(",")));
fs.copyFileSync("web/manifest.webmanifest","dist/manifest.webmanifest");
' "$ID"
rm -rf dist/assets && cp -r assets dist/assets
[ -f web/icon-512.png ] && cp web/icon-*.png dist/ || true
# GitHub Pages serves the repo root of this branch: the home-screen app lives at the root, next to assets/
cp dist/index.html dist/sw.js dist/manifest.webmanifest . && cp dist/icon-*.png . 2>/dev/null || true
touch .nojekyll
echo "$ID"
