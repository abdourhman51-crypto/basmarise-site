cd "$(dirname "$0")"; n=$1; rm -rf t/$n; mkdir -p t; for i in 0 1 2 3; do node rec.js $n t/$n two $i 4 & done; wait; cp ../v2/sheet.py . 2>/dev/null; python3 sheet.py t/$n s$n.jpg 10; ls t/$n | wc -l
