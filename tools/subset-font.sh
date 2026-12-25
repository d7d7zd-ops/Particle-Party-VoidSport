#!/bin/sh
# 用法：tools/subset-font.sh <ZCOOLKuaiLe-Regular.ttf>   改动文案后重跑，只保留界面用到的字
cd "$(dirname "$0")/.." && cat src/*.js src/sim/*.js index.html > /tmp/_chars.txt && pyftsubset "$1" --text-file=/tmp/_chars.txt --unicodes=U+0020-007E --flavor=woff2 --layout-features='*' --output-file=assets/kuaile.woff2 && rm /tmp/_chars.txt
