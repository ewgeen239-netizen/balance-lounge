#!/bin/bash
# encode.sh <breath|rush> <tall|wide> <frames dir> <out dir>: the web files of one film
set -e; K=$1; S=$2; F=$3; O=$4; mkdir -p "$O"
[ $K = breath ] && FPS=24 || FPS=30
IN="-framerate $FPS -i $F/%04d.png"; TAG="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
VF="scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv"
ffmpeg -loglevel error -y $IN -vf "$VF,format=yuv420p" -c:v libx264 -preset veryslow -crf ${CRF264:-26} -profile:v high $TAG -movflags +faststart -an "$O/$K-$S.mp4"
SVT_LOG=1 ffmpeg -loglevel error -y $IN -vf "$VF,format=yuv420p10le" -c:v libsvtav1 -preset 4 -crf ${CRFAV1:-40} -svtav1-params "tune=0:film-grain=4" $TAG -movflags +faststart -an "$O/$K-$S.av1.mp4"
cwebp -quiet -q 62 -m 6 "$F/0000.png" -o "$O/$K-$S.webp"
cwebp -quiet -q 62 -m 6 "$F/$(ls $F | tail -1)" -o "$O/$K-$S-end.webp"
if [ $S = tall ]; then T=$(mktemp -d); ffmpeg -loglevel error -y $IN -vf "fps=8,scale=396:-2" $T/%04d.png; img2webp -loop 1 -d 125 -lossy -q 52 -m 6 $T/*.png -o "$O/$K-lite.webp" >/dev/null 2>&1; rm -r $T; fi
ls -la "$O" | grep "$K" | awk '{print $5,$9}'
