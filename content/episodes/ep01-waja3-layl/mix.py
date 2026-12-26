import subprocess,numpy as np,glob
from scipy.signal import butter,sosfilt,fftconvolve,resample
import json
MAP=np.array(json.load(open('map.json')));SH=json.load(open('shots.json'))+[69.3];S=1.04
X=lambda r:float(np.interp(r,MAP[:,0]+np.arange(len(MAP))*1e-9,MAP[:,1]))/S
SR=48000;D=MAP[-1,1]/S;N=int(SR*D);P='/home/user/lead-engine-/brand/nota/toon/ep01/audio/pick/'
def load(f,af=None):
    if not f.startswith('a/'): f=glob.glob(P+f+'_*.mp3')[0]
    c=['ffmpeg','-v','error','-i',f]+(['-af',af] if af else [])+['-ac','2','-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(c,capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float)
db=lambda x:10**(x/20)
fx=np.zeros((N,2));low=np.zeros((N,2))
whs=[g.split('/')[-1].rsplit('.',1)[0].replace('_','_',1) for g in sorted(glob.glob(P+'whoosh_*.mp3'))]
def loadw(i): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',sorted(glob.glob(P+'whoosh_*.mp3'))[i%3],'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).astype(float)
def trim(x):
    e=np.abs(x).max(1);k=np.where(e>e.max()*.02)[0];return x[k[0]:]
def put(x,t,g,pan=0,dur=None,rate=1,fi=.003,fo=.05,bus=None,tr=True):
    if tr:x=trim(x)
    if rate!=1:x=resample(x,int(len(x)/rate))
    x=x/(np.abs(x).max()+1e-9)*db(g)
    if dur:x=x[:int(dur*SR)]
    x=x.copy();a=int(fi*SR);b=min(int(fo*SR),len(x));x[:a]*=np.linspace(0,1,a)[:,None];x[-b:]*=np.linspace(1,0,b)[:,None]
    x=x*np.array([min(1,1-pan),min(1,1+pan)]);i=int(t*SR)
    if i<0:x=x[-i:];i=0
    x=x[:max(0,N-i)];(fx if bus is None else bus)[i:i+len(x)]+=x
def thump(f=52,d=.32):
    t=np.arange(int(d*SR))/SR;y=np.sin(2*np.pi*(f*t+30*(1-np.exp(-t*30))/30))*np.exp(-t*13);return np.stack([y,y],1)
def heart1():
    a=thump(55);b=thump(46)*.65;x=np.zeros((int(.65*SR),2));x[:len(a)]+=a;k=int(.24*SR);x[k:k+len(b)]+=b;return x
def R(raw,l=0): # same warp as the picture: l runs inside the shot
    i=max([k for k in range(len(SH)-1) if SH[k]<=raw+1e-6]);a,b=X(SH[i]),X(SH[i+1]);return a+(l+(raw-SH[i])/1.07)*(b-a)/((SH[i+1]-SH[i])/1.07)
clock,typ,bl,ph,gr,pr=[load('a/%s.mp3'%n) for n in ['clock','typing','blood','phone','groan','pressure']]
bell,boom,chime,creak,crk,ding,pop,riser,room,scr,tip,tromb=[load(n) for n in ['bell','boom','chime','creak','crinkle','ding','pop','riser','room','scratch','tiptoe','trombone']]
W=[loadw(i) for i in range(3)]
# ambience
put(clock,0,-15,dur=5.7,fo=.4,tr=False); put(clock,R(66.42),-15,fo=.05,tr=False); put(clock,R(26.72),-22,dur=1.7,fo=.3); put(clock,R(35.28),-22,dur=4.1,fo=.5)
# 1 hook
put(boom,0,-9,dur=1.6,fo=.8); put(creak,.55,-17,dur=.8,pan=.2)
put(W[0],R(2.36,-.12),-15,pan=-.3); 
for k in range(3): put(heart1(),R(4.34,.05+k*.55),-7+k)
put(gr,R(5.2),-17)
put(chime,R(6.05),-19,dur=1.2,fo=.5); put(W[1],R(6.05,-.1),-17,pan=.3)
put(scr,R(8.22,-.05),-19,dur=.5); put(riser,R(8.22,-.0),-20,dur=.95,fo=.02); put(boom,R(8.22,.95),-8,dur=1.2,fo=.6); put(gr,R(8.22,.97),-11,rate=1.35)
put(riser,R(10.68,.1),-15,dur=1.9,fo=.05); put(W[2],R(12.6),-10); put(boom,R(13.0),-13,dur=1,fo=.5)
put(W[0],R(13.8),-13); put(pop,R(14.25),-15); put(ding,R(16.28,.05),-21); put(pop,R(17.2),-18,rate=.8)
for a in(.62,1.05,1.5): put(thump(120,.12),R(18.05,a),-9,pan=-.4); put(pop,R(18.05,a),-15,pan=-.4,rate=.5)
put(boom,R(20.45,.58),-6,dur=1.6,fo=.7); put(crk,R(20.45,.6),-12,dur=1,rate=.7); put(W[1],R(20.45,-.08),-16)
put(pr,R(22.35),-9,dur=2.6,fo=.3); put(W[2],R(24.12,-.12),-14); put(creak,R(24.3),-15,rate=.7,dur=2,fo=.4); put(pr,R(25.46),-13,rate=.85,dur=1.3,fo=.3)
put(W[0],R(26.72),-15); put(creak,R(27.3),-18,dur=.7)
put(bl,R(28.42),-9,dur=2.1,fo=.3); put(pr,R(30.26),-10,dur=2.6,rate=.9,fo=.2); put(bl,R(30.26),-14,dur=2.2,fo=.2); put(riser,R(32.68),-17,dur=1.75,fo=.02)
for a in(.02,.72,1.34): put(heart1(),R(32.68,a/1.07),-3)
put(boom,R(34.6),-3,dur=1.3,fo=.9); put(thump(70,.4),R(34.6),-3); put(W[2],R(34.6,-.15),-10)
put(W[1],R(35.28,.35),-13,pan=.4); put(pop,R(36.98,.3),-13,rate=.45); put(chime,R(38.36),-22,dur=1.2,fo=.6)
put(crk,R(39.68,.6),-15,rate=.6,dur=1.1,fo=.3); put(thump(48,.5),R(39.68,.62),-9)
put(W[0],R(41.46),-17); put(ding,R(41.46,.45),-20)
put(typ,R(44.02,.1),-12,dur=1,fo=.05)
for i in range(3): put(W[i],R(45.1,.05+i*.22),-15,pan=.4-.4*i)
put(pop,R(47.02,.04),-10); put(pop,R(47.02,.8),-10,rate=1.15); put(typ,R(47.02,1.35),-20,dur=.5)
put(ph,R(49.1,.1),-11,dur=1.7,fo=.2); put(W[1],R(51.16),-16); put(clock,R(51.16),-13,rate=2.6,dur=.9,fo=.05,tr=False); put(ding,R(51.16,.86),-14)
put(typ,R(53.34,.1),-14,dur=.62); put(ding,R(53.34,.76),-11); put(chime,R(53.34,.8),-18,dur=.9,fo=.4); put(boom,R(53.34,1.4),-10,dur=.7,fo=.4); put(pop,R(53.34,1.4),-10,rate=.6)
put(tip,R(55.64),-17,dur=2.0,fo=.2); 
for i in range(3): put(pop,R(55.64,.12+i*.28),-13,rate=.9+.15*i)
put(chime,R(57.86),-16,dur=1.2,fo=.4); put(W[2],R(57.86,-.1),-16); put(tromb,R(59.5),-22,dur=1.5,fo=.4)
put(chime,R(61.2,.6),-19,dur=1.3,fo=.6)
put(W[0],R(63.4,-.05),-14)
for i,a in enumerate((.5,.68,.84)): put(pop,R(63.4,a),-12,rate=1+.12*i)
put(ph,R(64.92,0),-15,dur=.8,fo=.2); put(ding,R(64.92,.1),-13)
for i in range(3): put(pop,R(64.92,.5+i*.16),-15,rate=1+.1*i)
put(W[1],R(66.42,-.1),-17); put(creak,R(66.9),-19,dur=.6); put(boom,R(67.78,.28),-10,dur=.6,fo=.3); put(W[2],R(42.72,-.1),-19)
# voice
vo=load('a/vo_tight.wav','highpass=f=75,atempo=%s,equalizer=f=220:t=q:w=1:g=-1.5,equalizer=f=3600:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=8:release=160:makeup=5'%S)
v=np.zeros((N,2));v[:min(N,len(vo))]=vo[:N]; v*=db(-3)/np.abs(v).max()
# inside-the-tooth reverb on part of the narration
ir=np.random.default_rng(3).standard_normal((int(.9*SR),2))*np.exp(-np.arange(int(.9*SR))/SR*6)[:,None];ir=sosfilt(butter(2,[250,3500],'band',fs=SR,output='sos'),ir,axis=0);ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([fftconvolve(v[:,c],ir[:,c])[:N] for c in(0,1)],1);m=np.zeros(N);T=np.arange(N)/SR
for a,b,g in((R(10.6),R(13.0),.16),(R(13.0),R(26.6),.13),(R(30.2),R(35.1),.13)): m=np.maximum(m,g*np.clip(np.minimum((T-a)/.15,(b-T)/.15),0,1))
v=v+wet*m[:,None]
env=sosfilt(butter(1,6,fs=SR,output='sos'),np.abs(v).max(1));duck=1/(1+np.clip(env/.05,0,1)*1.1)
mu=load('a/music.mp3','atempo=%.4f'%(66/D));mu=mu[:N] if len(mu)>=N else np.vstack([mu,np.zeros((N-len(mu),2))]);mu=mu/np.abs(mu).max()
mu=mu/np.maximum(.12,np.sqrt(sosfilt(butter(1,.6,fs=SR,output='sos'),(mu**2).mean(1)))[:,None])*.12 # level the bed, no dips
mu=mu/np.abs(mu).max()
# synthesized bed: pad + soft pulse, keeps the floor alive from first to last frame
ch=[(55,82.4,110,130.8),(43.65,87.3,110,130.8),(65.4,98,130.8,164.8),(49,98,123.5,146.8)];pad=np.zeros(N);bar=4*60/90
for k in range(int(D/bar)+2):
    f=ch[k%4];w=np.clip(np.minimum((T-k*bar+.4)/.8,((k+1)*bar+.4-T)/.8),0,1)
    for q in f: pad+=w*(np.sin(2*np.pi*q*2*T)+.5*np.sin(2*np.pi*q*2.006*T+1)+.25*np.sin(2*np.pi*q*4.01*T))/len(f)
pad=np.stack([pad*(1+.12*np.sin(T*.9)),pad*(1-.12*np.sin(T*.9))],1);b=60/90;ph=T%b;pul=np.sin(2*np.pi*(48*ph+2*(1-np.exp(-ph*40))))*np.exp(-ph*9);tick=np.random.default_rng(1).standard_normal(N)*np.exp(-((T+b/2)%b)*70);tick=sosfilt(butter(2,6000,'high',fs=SR,output='sos'),tick)
bed=pad*.075+(pul*.16+tick*.03)[:,None]
gm=np.interp(T,[0,X(13),X(32),X(35.6),X(41),D],[.5,.55,.65,.5,.55,.55])
fd=1/(1+np.clip(env/.06,0,1)*.45)
mu=(mu*gm[:,None]+bed)*duck[:,None]
mix=v*1.0+mu*.8+fx*fd[:,None]*.95
mix=np.tanh(mix*1.05)
import soundfile as sf
sf.write('mix.wav',mix*.8,SR,subtype='PCM_24'); 
rms=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
print('voice',rms(v),'music',rms(mu*.8),'fx',rms(fx*fd[:,None]*.95))
subprocess.run('ffmpeg -v error -y -i mix.wav -af loudnorm=I=-14:TP=-1.2:LRA=9 -ar 48000 master.wav'.split(),check=True)
w=int(.25*SR);L=np.array([rms(mix[i:i+w]*.8) for i in range(0,N-w,w//2)]);print('quietest 250ms: %.1f dB at %.2fs, loudest %.1f'%(L.min(),L.argmin()*.125,L.max()))
print(subprocess.run('ffmpeg -hide_banner -i master.wav -af ebur128=peak=true -f null -'.split(),capture_output=True,text=True).stderr[-420:])
