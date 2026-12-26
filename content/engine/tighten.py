# Cut every pause in the narration down to KEEP seconds; write vo_tight.wav + map.json (raw time -> tight time)
import sys;D='w/'+sys.argv[1]
import subprocess,numpy as np,json,soundfile as sf
SR=48000;KEEP=.17;MINL=.2
x=np.frombuffer(subprocess.run(('ffmpeg -v error -i '+D+'/vo.mp3 -ac 1 -ar 48000 -f f32le -').split(),capture_output=True).stdout,np.float32).astype(float)
h=480;e=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0,len(x)-h,h)]);q=e<10**(-43/20)
runs=[];i=0
while i<len(q):
    if q[i]:
        j=i
        while j<len(q) and q[j]:j+=1
        if (j-i)*.01>=MINL: runs.append((i*.01,j*.01))
        i=j
    else:i+=1
out=[];pts=[[0,0]];pos=0.;cur=0.;f=int(.012*SR)
for a,b in runs+[(len(x)/SR,len(x)/SR)]:
    head=a==0; s=a+(0 if head else KEEP*.55); k=b-(KEEP*.45 if b<len(x)/SR else 0)
    if s>pos:
        sg=x[int(pos*SR):int(s*SR)].copy()
        if len(sg)>2*f: sg[:f]*=np.linspace(0,1,f);sg[-f:]*=np.linspace(1,0,f)
        out.append(sg);cur+=len(sg)/SR;pts.append([s,cur])
    pos=max(pos,k,s);pts.append([pos,cur])
y=np.concatenate(out);sf.write(D+'/vo_tight.wav',y,SR);json.dump(pts,open(D+'/map.json','w'))
print('gaps',len(runs),'removed',round(len(x)/SR-len(y)/SR,2),'now',round(len(y)/SR,2),'max gap was',max(b-a for a,b in runs))
