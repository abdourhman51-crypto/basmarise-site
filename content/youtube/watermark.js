// العلامة المائية: رأس ضروس وحده بحد أبيض وخلفية شفافة، باش يبان حتى وهو صغير. node watermark.js
const {chromium}=require('playwright'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/mascot.js','utf8').split('const avatar=')[0];
const {defs,mascot}=new Function('require',src+';return {defs,mascot}')(require);
const head=mascot.slice(mascot.indexOf('<path d="M500 372'),mascot.indexOf('<g transform="translate(0 62)">')).replace(/stroke-width="16"/g,'stroke-width="26"').replace(/stroke-width="13"/g,'stroke-width="18"');
const svg=n=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="42 24 916 916" width="${n}" height="${n}" style="display:block">${defs}<filter id="o" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="24"/><feGaussianBlur stdDeviation="3"/><feComponentTransfer result="a"><feFuncA type="linear" slope="3" intercept="-1"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="a" operator="in" result="w"/><feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter><g filter="url(#o)">${head}</g></svg>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:300,height:300}});
await p.setContent('<body style="margin:0;background:transparent">'+svg(300));await p.screenshot({path:__dirname+'/watermark.png',omitBackground:true});
if(process.argv[2]){const u='data:image/png;base64,'+fs.readFileSync(__dirname+'/watermark.png','base64');await p.setViewportSize({width:900,height:320});
await p.setContent('<body style="margin:0;display:flex">'+['#fff','#0B1A2A','#d9a05b'].map(c=>`<div style="width:300px;height:320px;background:${c};display:flex;align-items:end;gap:14px;padding:10px;box-sizing:border-box"><img src="${u}" width="150"><img src="${u}" width="50"><img src="${u}" width="32"></div>`).join(''));await p.screenshot({path:process.argv[2]})}
await b.close()})();
