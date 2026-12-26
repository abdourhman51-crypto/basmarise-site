# render.sh page outdir fps startframe endframe : 4 parallel workers
cd "$(dirname "$0")"; n=$(( ($5-$4+3)/4 )); for i in 0 1 2 3; do a=$(($4+i*n)); b=$((a+n)); [ $b -gt $5 ] && b=$5; node rec.js $1 $2 $3 $a $b & done; wait
