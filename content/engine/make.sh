cd "$(dirname "$0")"; n=$1; set -e; rm -rf fr/$n; mkdir -p fr/$n ../out
D=$(python3 -c "import json;print(int(json.load(open('w/$n/shots.json'))['D']*30))")
python3 mix.py $n > w/$n/mix.txt 2>&1
q=$(( (D+3)/4 )); for i in 0 1 2 3; do node rec.js $n fr/$n 30 $((i*q)) $(( (i+1)*q<D?(i+1)*q:D )) > w/$n/r$i.txt 2>&1 & done; wait
ls fr/$n | wc -l; echo want $D
ffmpeg -v error -y -framerate 30 -i fr/$n/%05d.jpg -i w/$n/master.wav -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -vf "scale=in_range=pc:out_range=tv" -color_range tv -c:a aac -b:a 256k -shortest -movflags +faststart ../out/ep$n.mp4
cp fr/$n/00000.jpg ../out/cover$n.jpg; rm -rf fr/$n; cat w/$n/mix.txt; ffprobe -v error -show_entries format=duration,size -of csv=p=0 ../out/ep$n.mp4
ffmpeg -hide_banner -i ../out/ep$n.mp4 -vf blackdetect=d=0.05 -an -f null - 2>&1 | grep black_start || echo no-black
