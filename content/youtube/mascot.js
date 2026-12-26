// يرسم صورة القناة والغلاف: node mascot.js
const {chromium}=require('playwright'),fs=require('fs');
const star=(x,y,r,f='#FFD84A',o=1)=>{let d='';for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,q=i%2?r*.3:r;d+=(i?'L':'M')+(x+Math.cos(a)*q).toFixed(1)+' '+(y+Math.sin(a)*q).toFixed(1)}return `<path d="${d}Z" fill="${f}" opacity="${o}"/>`};
const O='stroke="#170F33" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"';
const W=n=>O.replace('"16"','"'+n+'"');
const defs=`<defs>
<radialGradient id="bg" cx=".5" cy=".46" r=".72"><stop offset="0" stop-color="#6A3FE0"/><stop offset=".5" stop-color="#35208A"/><stop offset="1" stop-color="#0B1A2A"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#22D3C5" stop-opacity=".95"/><stop offset=".62" stop-color="#22D3C5" stop-opacity=".45"/><stop offset="1" stop-color="#22D3C5" stop-opacity="0"/></radialGradient>
<linearGradient id="tooth" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#EAFBFA"/><stop offset="1" stop-color="#9FDDE6"/></linearGradient>
<linearGradient id="hat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A06BFF"/><stop offset="1" stop-color="#5B21B6"/></linearGradient>
<linearGradient id="ray" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFE680" stop-opacity=".95"/><stop offset="1" stop-color="#FFE680" stop-opacity="0"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#FFE680" stop-opacity=".9"/><stop offset="1" stop-color="#FFE680" stop-opacity="0"/></radialGradient></defs>`;
// الشخصية في مربع 1000 × 1000
const mascot=`<circle cx="500" cy="500" r="440" fill="url(#halo)"/>
<path d="M500 372C420 318 268 322 238 452C214 560 276 640 300 740C322 836 352 892 398 886C446 880 440 760 500 760S554 880 602 886C648 892 678 836 700 740C724 640 786 560 762 452C732 322 580 318 500 372Z" fill="url(#tooth)" ${O}/>
<path d="M276 470C284 408 326 380 372 376" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/>
<g><ellipse cx="404" cy="530" rx="50" ry="62" fill="#170F33"/><ellipse cx="596" cy="530" rx="50" ry="62" fill="#170F33"/>
<circle cx="422" cy="506" r="20" fill="#fff"/><circle cx="614" cy="506" r="20" fill="#fff"/><circle cx="388" cy="556" r="10" fill="#22D3C5"/><circle cx="580" cy="556" r="10" fill="#22D3C5"/>
<path d="M346 446Q396 414 446 442M554 430Q606 404 652 440" fill="none" ${O}/>
<ellipse cx="326" cy="612" rx="34" ry="22" fill="#FF8FA8" opacity=".75"/><ellipse cx="674" cy="612" rx="34" ry="22" fill="#FF8FA8" opacity=".75"/>
<path d="M436 612Q500 636 564 612Q556 690 500 690T436 612Z" fill="#7A1740" ${W(13)}/><path d="M466 668Q500 646 534 668Q520 684 500 684T466 668Z" fill="#FF6F8E"/></g>
<g><path d="M306 372C330 250 380 130 520 84C600 58 700 78 742 150C676 128 640 150 634 196C628 262 676 320 700 372Z" fill="url(#hat)" ${O}/>
<path d="M286 330Q500 402 712 330L724 388Q500 470 274 388Z" fill="#22D3C5" ${O}/>
<circle cx="746" cy="164" r="32" fill="#FFD84A" ${O}/>${star(486,226,62)}${star(590,156,26,'#fff')}${star(406,302,22,'#fff')}</g>
<g transform="translate(0 62)"><ellipse cx="500" cy="800" rx="330" ry="150" fill="url(#glow)" opacity=".75"/>
<path d="M300 820L236 640L330 680L376 610L436 700L500 640L564 700L624 610L670 680L764 640L700 820Z" fill="url(#ray)" opacity=".45"/>
<path d="M500 850C440 806 320 796 214 826V946C320 918 440 926 500 966C560 926 680 918 786 946V826C680 796 560 806 500 850Z" fill="#FF5A6E" ${O}/>
<path d="M500 842C446 796 340 780 240 806V914C340 890 446 902 500 940C554 902 660 890 760 914V806C660 780 554 796 500 842Z" fill="#FFF6D6" ${W(12)}/>
<path d="M500 846V934M290 836Q380 822 452 854M290 868Q380 854 452 886M710 836Q620 822 548 854M710 868Q620 854 548 886" fill="none" stroke="#D9B65A" stroke-width="9" stroke-linecap="round"/>
<circle cx="226" cy="862" r="38" fill="#fff" ${W(13)}/><circle cx="774" cy="862" r="38" fill="#fff" ${W(13)}/>
</g>${star(196,706,36)}${star(820,690,42)}${star(150,470,24,'#fff')}${star(862,420,28,'#fff')}`;
const avatar=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1024" height="1024">${defs}<rect width="1000" height="1000" fill="url(#bg)"/><g transform="translate(50 6) scale(.9)">${mascot}</g></svg>`;
let sky='';let s=7;const R=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<90;i++)sky+=star(R()*2560,R()*1440,4+R()*13,R()>.75?'#22D3C5':'#fff',.25+R()*.5);
// أشياء من القصص تطير من الكتاب
const candy=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M0 40L-10 128H10Z" fill="#FFF6D6" ${W(9)}/><path d="M-60 10C-80-40-30-70 0-58C40-80 84-36 58 8C70 52-60 58-60 10Z" fill="#FF8FC0" ${W(9)}/><path d="M-26 0Q0-34 24-4T-14 20" fill="none" stroke="#fff" stroke-width="7"/></g>`;
const brush=(x,y)=>`<g transform="translate(${x} ${y}) rotate(-32)"><rect x="-100" y="-13" width="200" height="26" rx="13" fill="#22D3C5" ${W(9)}/><path d="M42-13V-46H92V-13Z" fill="#fff" ${W(9)}/></g>`;
const sun=(x,y)=>`<g transform="translate(${x} ${y})">${[...Array(10)].map((_,i)=>`<path d="M-11-60L0-88L11-60Z" transform="rotate(${i*36})" fill="#FFC23A" ${W(7)}/>`).join('')}<circle r="48" fill="#FFD84A" ${W(9)}/></g>`;
const cam=(x,y)=>`<g transform="translate(${x} ${y}) rotate(8)"><rect x="-66" y="-42" width="132" height="90" rx="13" fill="#B5703C" ${W(9)}/><circle cy="4" r="30" fill="#EAFBFA" ${W(9)}/><circle cy="4" r="12" fill="#170F33"/><rect x="-42" y="-62" width="38" height="20" fill="#8A4F24" ${W(9)}/></g>`;
const banner=`<html dir="rtl"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lalezar&family=Alexandria:wght@600&display=block"><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2560 1440" width="2560" height="1440">${defs}<rect width="2560" height="1440" fill="url(#bg)"/>${sky}
<path d="M0 1130C320 1010 560 1090 900 1040S1700 960 2560 1100V1440H0Z" fill="#241563"/><path d="M0 1250C500 1130 900 1230 1400 1170S2200 1130 2560 1220V1440H0Z" fill="#0B1A2A"/>
<g transform="translate(650 528) scale(.342)">${mascot}</g>
${candy(470,640)}${brush(330,850)}${sun(180,650)}
${cam(2080,650)}${candy(2420,760)}<g transform="translate(2260 850) scale(.8)"><path d="M-70 0H70V22H-70ZM-46 0V-88H46V0Z" fill="#1c1240" ${W(11)}/><path d="M-46-26H46V0H-46Z" fill="#22D3C5"/></g>
<g direction="rtl" text-anchor="middle"><text x="1440" y="722" font-family="Lalezar" font-size="166" fill="#fff" stroke="#170F33" stroke-width="26" paint-order="stroke" stroke-linejoin="round">حكايات أسنان</text>
<text x="1440" y="806" font-family="Alexandria" font-weight="600" font-size="42" fill="#FFD84A">قصص قصيرة وغريبة، لكل الناس</text><text x="1440" y="866" font-family="Alexandria" font-weight="600" font-size="31" fill="#BFF3EE">من بسمة رايز</text></g></svg></body></html>`;
(async()=>{const b=await chromium.launch();let p=await b.newPage({viewport:{width:1024,height:1024}});await p.setContent('<body style="margin:0">'+avatar);await p.screenshot({path:__dirname+'/avatar.png'});
p=await b.newPage({viewport:{width:2560,height:1440}});await p.setContent(banner,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:__dirname+'/banner.png'});
const t=process.argv[2];if(t){const a=fs.readFileSync(__dirname+'/avatar.png','base64'),n=fs.readFileSync(__dirname+'/banner.png','base64');p=await b.newPage({viewport:{width:1300,height:760}});await p.setContent(`<body style="margin:0;background:#fff"><div style="height:212px;width:1300px;overflow:hidden;position:relative"><img src="data:image/png;base64,${n}" style="position:absolute;width:2152px;left:-426px;top:-499px"></div>${[420,98,48,28].map(w=>`<img src="data:image/png;base64,${a}" style="width:${w}px;border-radius:50%;margin:20px">`).join('')}</body>`);await p.screenshot({path:t})}await b.close()})();
