# two frames per shot, contact sheets
cd "$(dirname "$0")"; rm -rf t2; T=$(node -e "
const f=require('fs');const M=JSON.parse(f.readFileSync('map.json'));const X=r=>{let i=0;while(i<M.length-2&&M[i+1][0]<r)i++;const[a,b]=M[i],[c,d]=M[i+1];return(c>a?b+(d-b)*Math.min(1,(r-a)/(c-a)):d)/1.05};
const s=f.readFileSync('ep02.js','utf8');const R=[...s.matchAll(/^  \[([\d.]+), '/gm)].map(m=>+m[1]);f.writeFileSync('shots.json',JSON.stringify(R));const a=R.map(X);a.push(M[M.length-1][1]/1.05);console.error(a.length-1,'shots',a.at(-1).toFixed(2),a.slice(1).map((x,i)=>(x-a[i]).toFixed(1)).join(' '));const o=[];for(let i=0;i<a.length-1;i++)o.push(a[i]+(a[i+1]-a[i])*.2,a[i]+(a[i+1]-a[i])*.85);console.log(o.map(x=>x.toFixed(3)).join())")
A=$(echo $T|cut -d, -f1-20); B=$(echo $T|cut -d, -f21-40); C=$(echo $T|cut -d, -f41-60); D=$(echo $T|cut -d, -f61-)
node rec.js ep02.html t2/a at $A & node rec.js ep02.html t2/b at $B & node rec.js ep02.html t2/c at $C & node rec.js ep02.html t2/d at $D & wait
for x in a b c d; do python3 sheet.py t2/$x s2$x.jpg 7; done
