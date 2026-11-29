#!/bin/sh
set -eu
git clone --depth 1 https://github.com/anandin/the-wild-between.git .wild-source
test "$(git -C .wild-source rev-parse HEAD)" = 001ecddebd9a5ed64cfadcccde0daf9342397a1b
rm -rf dist
mkdir -p dist
cp -R .wild-source/index.html .wild-source/assets .wild-source/LICENSE .wild-source/README.md dist/
cp wild-lila.html dist/index.html
cp wild-cache-reset.js dist/sw.js
test -s dist/index.html
test -s dist/assets/three.min.js
