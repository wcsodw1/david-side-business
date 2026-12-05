#!/bin/sh
# 把照片縮成長邊 1600px、JPEG 品質 82（手機原圖 4MB → 約 300KB），再放進 album/photos/
# 用法：scripts/resize-photos.sh 原圖資料夾 album/photos/cooking/first
# 加第三個參數 keep：保留原檔名（菜單照片請先把檔名改成菜名，例如 豬肉炒青椒.jpg）
# 需要 ImageMagick（brew install imagemagick）
set -e
mkdir -p "$2"
i=1
for f in "$1"/*.[jJ][pP][gG] "$1"/*.[jJ][pP][eE][gG] "$1"/*.[pP][nN][gG] "$1"/*.[hH][eE][iI][cC]; do
  [ -f "$f" ] || continue
  magick "$f" -auto-orient -resize '1600x1600>' -quality 82 -strip "$2/$( [ "$3" = keep ] && basename "${f%.*}" || printf %03d $i ).jpg"
  i=$((i+1))
done
echo "完成 $((i-1)) 張 → $2"
