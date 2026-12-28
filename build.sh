#!/usr/bin/env bash
# Builds the extension into dist/ and hear-and-read.zip. The voice model is downloaded once and checked.
set -euo pipefail
cd "$(dirname "$0")"
V=.voice; U=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
get() { # name, sha256
  mkdir -p $V; [ -f "$V/$1" ] || curl -fL --retry 3 -o "$V/$1" "$U/$1"
  echo "$2  $V/$1" | shasum -a 256 -c - >/dev/null || { echo "The download of $1 is damaged. Delete $V/$1 and try again."; exit 1; }
}
get kokoro-v1.0.int8.onnx 6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb
get voices-v1.0.bin bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d
rm -rf dist hear-and-read.zip; mkdir -p dist/voice
B="npx esbuild --charset=utf8 --log-level=error"
$B src/tts-worker.js --bundle --format=esm --minify --external:./ort.mjs --external:'node:*' --outfile=dist/tts-worker.js
$B src/offscreen.js src/popup.js --bundle --format=esm --outdir=dist
$B src/background.js --outfile=dist/background.js
$B src/extract.js --bundle --format=iife --global-name=__hear --footer:js='__hear.default;' --outfile=dist/extract.js
O=node_modules/onnxruntime-web/dist
cp $O/ort.wasm.min.mjs dist/ort.mjs; cp $O/ort-wasm-simd-threaded.{mjs,wasm} dist/
cp $V/kokoro-v1.0.int8.onnx dist/voice/kokoro.onnx; cp node_modules/@met4citizen/headtts/dictionaries/en-us.txt dist/voice/
node scripts/voice.mjs $V/voices-v1.0.bin af_heart dist/voice/af_heart.bin
cp src/{manifest.json,popup.html,popup.css,offscreen.html} dist/; cp node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2 dist/font.woff2
mkdir -p dist/icons; cp icons/*.png dist/icons/; cp LICENSE NOTICE THIRD_PARTY.txt dist/
(cd dist && zip -qr ../hear-and-read.zip .)
echo "Done: dist/ to load into Chrome, hear-and-read.zip for the Chrome Web Store."
