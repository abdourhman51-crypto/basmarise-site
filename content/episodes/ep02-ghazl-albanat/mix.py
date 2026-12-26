# Episode 2 sound: everything except the voice is synthesised here. No downloaded or generated samples.
import subprocess,json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,lfilter,fftconvolve
MAP=np.array(json.load(open('map.json')));SH=json.load(open('shots.json'));S=1.05;SR=48000
X=lambda r:float(np.interp(r,MAP[:,0]+np.arange(len(MAP))*1e-9,MAP[:,1]))/S
D=MAP[-1,1]/S;N=int(SR*D);T=np.arange(N)/SR;rg=np.random.default_rng(7);db=lambda x:10**(x/20)
tt=lambda d:np.arange(int(d*SR))/SR
def flt(x,lo=None,hi=None,o=2):
    if lo and hi:s=butter(o,[lo,hi],'band',fs=SR,output='sos')
    elif lo:s=butter(o,lo,'high',fs=SR,output='sos')
    else:s=butter(o,hi,'low',fs=SR,output='sos')
    return sosfilt(s,x)
def fade(x,a=.003,b=.03):
    a=max(1,int(a*SR));b=max(1,min(int(b*SR),len(x)));x=x.copy();x[:a]*=np.linspace(0,1,a);x[-b:]*=np.linspace(1,0,b);return x
nz=lambda d:rg.standard_normal(int(d*SR))
def sweep(d,f0,f1,q=.5): # noise through a moving band
    n=nz(d);out=np.zeros(len(n));k=24;L=len(n)//k
    for i in range(k):
        f=f0*(f1/f0)**(i/(k-1));y=flt(n[max(0,i*L-L):(i+2)*L],f*(1-q/2),min(f*(1+q),22000));w=np.hanning(len(y));a=max(0,i*L-L);out[a:a+len(y)]+=y*w
    return out
# ---- effects
def whoosh(d=.45,up=1):
    x=sweep(d,350,3800) if up else sweep(d,4200,300);t=np.linspace(0,1,len(x));return x*np.sin(np.pi*t**(1.4 if up else .7))**2
def boom(f=46,d=1.1): t=tt(d);return np.sin(2*np.pi*(f*t+70*(1-np.exp(-t*26))/26))*np.exp(-t*4.2)+.25*flt(nz(d),None,900)*np.exp(-t*30)
def pop(f=520): t=tt(.12);return np.sin(2*np.pi*(f*t+f*1.6*t*t*6))*np.exp(-t*38)
def ding(f=1318,d=1.1): t=tt(d);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for r,a,k in((1,1,4),(2.76,.45,7),(5.4,.22,12)))
def chime(d=1.1): 
    x=np.zeros(int((d+.6)*SR))
    for i,n in enumerate((84,86,88,91,93,96,98,100)): y=ding(440*2**((n-69)/12),.6)*.5;k=int(i*.055*SR);x[k:k+len(y)]+=y
    return x
def riser(d): t=tt(d);u=t/d;return (sweep(d,300,6000)*.5+.35*np.sin(2*np.pi*np.cumsum(180*4**u)/SR))*u**2
def knock(f=210,d=.16): t=tt(d);return (np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*2.3*t))*np.exp(-t*34)+.4*flt(nz(d),900,3500)*np.exp(-t*90)
def key(): t=tt(.05);return flt(nz(.05),1800,7000)*np.exp(-t*110)+.4*np.sin(2*np.pi*330*t)*np.exp(-t*90)
def snip(): t=tt(.2);x=flt(nz(.2),3500,12000);e=np.exp(-((t-.03)/.012)**2)+1.3*np.exp(-((t-.12)/.01)**2);return x*e+.2*np.sin(2*np.pi*3900*t)*np.exp(-np.abs(t-.12)*70)
def blow(): t=tt(.35);return flt(nz(.35),500,3000)*np.sin(np.pi*np.linspace(0,1,len(t))**.5)**2
def cloth(d=.6): t=tt(d);return flt(nz(d),300,2600)*(.6+.4*np.sin(2*np.pi*17*t))*np.sin(np.pi*t/d)
def step(): t=tt(.1);return np.sin(2*np.pi*95*t)*np.exp(-t*45)+.3*flt(nz(.1),500,2500)*np.exp(-t*70)
def crunch():
    x=np.zeros(int(.42*SR))
    for o in(.0,.06,.13,.2): y=flt(nz(.09),1200,8000)*np.exp(-tt(.09)*55);k=int(o*SR);x[k:k+len(y)]+=y
    return x
def gears(d): 
    x=np.zeros(int(d*SR))
    for i in range(int(d*17)): y=key()*(.6+.4*(i%2));k=int(i/17*SR);x[k:k+len(y)]+=y[:len(x)-k]
    return x
def motor(d,v0=.4,v1=1): t=tt(d);v=np.linspace(v0,v1,len(t));p=np.cumsum(v)/SR;return (.5*np.sin(2*np.pi*95*p)+.3*np.sin(2*np.pi*190*p)+.25*flt(nz(d),400,2500)*(.5+.5*np.sin(2*np.pi*11*p)))*v
def fizz(d): return flt(nz(d),3500,11000)*(rg.random(int(d*SR))>.6)*(.6+.4*np.sin(2*np.pi*6*tt(d)))
def crowd(d):
    x=np.zeros(int(d*SR));t=tt(d)
    for i in range(16):
        f=110*2**(rg.random()*1.4);v=f*(1+.05*np.sin(2*np.pi*(3+rg.random()*3)*t+i));ph=np.cumsum(v)/SR;s=(2*(ph%1)-1);fm=400+900*rg.random();x+=flt(s,fm,fm*1.7)*np.clip(np.sin(2*np.pi*(1.5+rg.random()*3)*t+i*2),0,1)
    return x+.8*flt(nz(d),300,1400)
def sad(): 
    x=[]
    for f in(392,370,349,311): t=tt(.24 if f!=311 else .6);p=np.cumsum(f*(1+.012*np.sin(2*np.pi*6*t)))/SR;x.append(fade(flt(2*(p%1)-1,250,1500),.02,.06))
    return np.concatenate(x)
def fire(d): x=flt(nz(d),None,500)*.25;k=rg.integers(0,len(x)-500,int(d*22));p=np.zeros(len(x));p[k]=rg.random(len(k));return x+flt(p,1200,7000)*14
def squeak(): t=tt(.22);return np.sin(2*np.pi*np.cumsum(700+900*np.sin(np.pi*t/.22))/SR)*np.sin(np.pi*t/.22)
def vib(d=.5): t=tt(d);return np.sin(2*np.pi*165*t)*(.5+.5*np.sign(np.sin(2*np.pi*24*t)))*np.sin(np.pi*t/d)
# ---- bus
fx=np.zeros((N,2));mu=np.zeros((N,2))
def put(x,t,g,pan=0,fi=.003,fo=.03,bus=fx):
    x=fade(x/(np.abs(x).max()+1e-9),fi,fo)*db(g);i=int(t*SR)
    if i<0:x=x[-i:];i=0
    x=x[:max(0,N-i)];bus[i:i+len(x),0]+=x*min(1,1-pan);bus[i:i+len(x),1]+=x*min(1,1+pan)
A=[X(r) for r in SH]+[D]
at=lambda raw,l=0:X(raw)+l   # seconds after a raw narration point; shot-local time equals real time
for i,a in enumerate(A[1:-1]): put(whoosh(.36+.12*(i%3),i%2),a-.2,-19-(i%3),pan=(-.4,.35,0)[i%3],fo=.08)
# hook
put(boom(),0,-8,fo=.5);put(chime(),.02,-17,fo=.5);put(cloth(),.42,-17);put(squeak(),.6,-19);put(boom(58,.8),X(2.28),-8,fo=.4);put(ding(988),X(2.28),-15,fo=.5);put(squeak()[::-1],X(1.5)+.78,-15,pan=.4)
put(boom(40,1.2),X(3.44),-14,fo=.6);put(ding(660,1.4),X(3.44)+.2,-20,fo=.8);put(cloth(.7),X(5.26),-13)
for i in range(7): put(knock(170+i*14),X(5.26)+.28+i*.045,-14,pan=(i%3-1)*.3)
# before
for a,b in((10.05,13.01),): put(fire(X(b)-X(a)),X(a),-15,fi=.05,fo=.1)
for i in range(4): put(cloth(.3),X(10.15)+i*.4,-20,pan=-.3+.2*i)
put(squeak(),X(11.85),-22);put(ding(1568),X(13.05),-17,fo=.5);put(ding(1976),X(13.05)+.35,-20,pan=.4,fo=.5);put(crowd(1.3),X(13.01),-26,fi=.1,fo=.2)
put(gears(X(17.65)-X(14.45)),X(14.45),-17,fo=.05);put(blow(),X(14.45)+.75,-15,pan=-.5);put(blow(),X(14.45)+1.1,-15,pan=.5);put(riser(1.4),X(16.3)-.65,-17,fo=.02);put(boom(44,1.3),X(16.3)+.78,-4,fo=.6);put(knock(120,.3),X(16.3)+.78,-8)
# friends
put(ding(1760),X(20.07)+.2,-19,fo=.5);put(ding(2093),X(20.07)+.8,-15,fo=.6);put(pop(700),X(20.07)+.8,-15)
for i in range(6): put(step(),X(22.01)+.05+i*.15,-14,pan=.5-.07*i)
put(knock(150),X(23.51)+.05,-13);[put(key(),X(23.51)+.25+i*.05,-19,pan=(i%5-2)*.2) for i in range(12)]
put(motor(X(28.07)-X(24.71),.4,1.3),X(24.71),-15,fi=.05,fo=.15);[put(knock(140,.1),X(24.71)+i*.23,-17,pan=-.3) for i in range(8)];put(fizz(X(28.11)-X(26.66)),X(26.66),-19,fi=.1,fo=.2)
put(ding(1568),X(28.07)+.1,-15,fo=.5);put(ding(1175),X(28.07)+.92,-15,fo=.5);put(pop(420),X(29.31)+.05,-10);put(chime(),X(29.31)+.1,-17,fo=.5)
# fair
for a,b,g in((30.09,35.53,-19),(35.53,37.81,-24),(38.71,40.39,-17),(44.31,45.71,-16)): put(crowd(X(b)-X(a)),X(a),g,fi=.12,fo=.15)
put(boom(),X(30.09),-11,fo=.5);put(boom(),X(32.13)+.05,-12,fo=.5);[put(ding(1318*r),X(34.16)+.1+i*.13,-19,fo=.4) for i,r in enumerate((1,1.26,1.5))]
[put(knock(90,.08),X(34.16)+i*.17,-18) for i in range(7)]
put(sad(),X(35.53)+.05,-15,fo=.2);put(whoosh(.5,0),X(35.53)+1.15,-11,pan=.5);put(knock(180),X(35.53)+1.2,-9)
put(flt(nz(.7),2500,8000),X(37.91),-25,fi=.1,fo=.3)
put(riser(.6),X(38.71)-.6,-15,fo=.02);put(boom(),X(38.71)+.12,-6,fo=.5);put(chime(),X(38.71)+.15,-12,fo=.6);put(chime(),X(39.61),-18,pan=.3,fo=.5)
put(cloth(.45),X(40.39)+.1,-17);put(knock(130,.3),X(40.39)+.85,-6);put(boom(60,.5),X(40.39)+.85,-10,fo=.3)
put(snip(),X(42.17)+.18,-15);put(snip(),X(42.17)+.62,-8);put(cloth(.35),X(42.17)+.8,-18);put(ding(1568),X(42.17)+1.05,-13,fo=.5)
[put(knock(200+30*(i%4)),X(44.31)+.05+i*.15,-13,pan=(i%4-1.5)*.35) for i in range(9)]
[put(key(),X(45.71)+.08+i*.045,-15,pan=(i%3-1)*.4) for i in range(25)];[put(knock(110+rg.integers(90)),X(45.71)+.1+i*.085,-16,pan=(i%5-2)*.3) for i in range(12)]
put(riser(1.1),X(45.71)+.05,-17,fo=.02);put(boom(42,1.4),X(45.71)+1.15,-4,fo=.6);put(ding(1046,1.4),X(45.71)+1.15,-11,fo=.6);put(chime(),X(47.01)+.1,-17,fo=.5)
# lesson
put(ding(523,1.2),X(48.63)+.1,-17,fo=.6);put(cloth(.8),X(48.63)+.1,-22);[put(boom(50-3*i,.9),X(50.33)+a,-6,fo=.5) or put(knock(150-15*i,.25),X(50.33)+a,-9) for i,a in enumerate((.38,1.02,1.62))]
put(chime(),X(6.37)+.1,-19,fo=.5);put(pop(420),X(7.57)+.12,-13);put(ding(1175),X(7.57)+.15,-17,fo=.5)
[put(knock(95,.08),X(17.87)+i*.14,-17,pan=.5-.06*i) for i in range(12)];put(ding(784,1.3),X(17.87)+.12,-15,fo=.7)
put(boom(48,.9),X(53.105)+.12,-10,fo=.4);put(ding(1046,1.2),X(53.105)+.14,-15,fo=.6);put(knock(150),X(53.105)+.6,-15)
put(ding(1760),X(55.825)+.2,-18,fo=.5);put(sad(),X(57.025)+.05,-20,fo=.2);put(pop(300),X(57.805)+.42,-13)
[put(pop(460+80*i),X(a)+.06,-9) or put(ding(1046*r,.9),X(a)+.08,-12,fo=.5) for i,(a,r) in enumerate(((59.655,1),(60.955,1.26),(62.215,1.5)))];put(chime(),X(59.655)+.2,-17,fo=.5);put(boom(70,.4),X(62.215)+.38,-9,fo=.2)
put(knock(140),X(63.685)+.05,-13);put(cloth(.7),X(63.685)+.2,-20);put(riser(.5),X(65.735)-.4,-17,fo=.02);put(pop(420),X(65.735)+.1,-9);put(chime(),X(65.735)+.12,-13,fo=.6)
put(whoosh(.3),X(67.585)+.08,-16);put(pop(520),X(67.585)+.3,-13)
put(pop(360),X(69.145)+.08,-11);[put(key(),X(69.145)+a,-7) for a in(.6,.8,.98)];put(ding(1318),X(69.145)+1.25,-11,fo=.5);put(pop(620),X(69.145)+1.25,-11)
put(vib(.4),X(70.855),-14);put(ding(1568),X(70.855)+.08,-13,fo=.5);[put(pop(500+90*i),X(70.855)+.51+i*.23,-12) for i in range(3)]
put(crowd(1.7),X(72.845),-20,fi=.1,fo=.3);[put(step(),X(72.845)+i*.15,-16,pan=-.3+.05*i) for i in range(10)];put(chime(),X(72.845)+.1,-14,fo=.6);put(ding(1318,1.4),D-1.0,-15,fo=.6)
# ---- music: one tempo, one key, the colours change with the story
hz=lambda n:440*2**((n-69)/12);B=60/116
def pluck(n,d=.7,br=.5):
    f=hz(n);p=int(SR/f);x=np.zeros(int(d*SR));x[:p]=flt(rg.uniform(-1,1,p+64),None,2500+5000*br)[64:];a=[1]+[0]*(p-1)+[-.498,-.498];return lfilter([1],a,x)*np.exp(-tt(d)*2.2)
def mar(n,d=.5): t=tt(d);f=hz(n);return np.sin(2*np.pi*f*t)*np.exp(-t*8)+.35*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*24)
def org(n,d): t=tt(d);f=hz(n);v=1+.004*np.sin(2*np.pi*6*t);p=np.cumsum(f*v)/SR;return sum(a*np.sin(2*np.pi*p*k) for k,a in((1,1),(2,.55),(3,.3),(4,.3),(8,.12)))
def bas(n,d=.45): t=tt(d);f=hz(n);return np.tanh(1.6*np.sin(2*np.pi*f*t)+.5*np.sin(4*np.pi*f*t))*np.exp(-t*4)
def pno(n,d=1.6): t=tt(d);f=hz(n);return sum(np.sin(2*np.pi*f*k*(1+.0004*k*k)*t)*np.exp(-t*(1.8+.9*k))/k**1.2 for k in range(1,7))
def kick(): t=tt(.22);return np.sin(2*np.pi*(48*t+3*(1-np.exp(-t*45))))*np.exp(-t*14)
def snap(): t=tt(.14);return flt(nz(.14),1300,6500)*np.exp(-t*32)
def shk(): t=tt(.06);return flt(nz(.06),6500,14000)*np.exp(-t*55)
PR={'maj':[(48,(60,64,67)),(55,(59,62,67)),(57,(60,64,69)),(53,(60,65,69))],'min':[(45,(57,60,64)),(41,(57,60,65)),(50,(57,62,65)),(52,(56,59,64))],'emo':[(41,(57,60,65)),(48,(55,60,64)),(43,(55,59,62)),(45,(57,60,64))]}
SEC=[(0.0,'maj','play'),(3.44,'min','myst'),(10.05,'min','old'),(14.45,'min','clock'),(20.07,'maj','curio'),(24.71,'maj','build'),(30.09,'maj','fair'),(35.53,'min','myst'),(38.71,'maj','fair'),(45.71,'maj','full'),(48.63,'emo','think'),(53.105,'emo','piano'),(59.655,'maj','curio'),(65.735,'maj','full'),(69.145,'maj','play')]
st=[X(a) for a,_,_ in SEC]
MEL=[7,4,0,4,7,9,7,4]
nb=int(D/B)+1
for k in range(nb*4):       # sixteenth grid
    t=k*B/4
    if t>=D-.02:break
    i=max(j for j in range(len(st)) if st[j]<=t+1e-6);mode,kind=SEC[i][1:];bar=int(t/(B*4));root,ch=PR[mode][bar%4];q=k%16;h=lambda x,g,pan=0:put(x,t+(rg.random()-.5)*.006,g+rg.random()*1.5,pan,fo=.05,bus=mu)
    if q==0: # soft pad under everything
        d=B*4+.5;pt=tt(d)
        for j,n in enumerate((root+12,)+ch): put((np.sin(2*np.pi*hz(n)*pt)+.4*np.sin(2*np.pi*hz(n)*2.003*pt)+.15*np.sin(2*np.pi*hz(n)*3*pt)),t,-23,pan=(-.3,.3,-.15,.15)[j],fi=.35,fo=.45,bus=mu)
    if kind in('play','full'):
        if q in(0,6,8,14):h(bas(root),-13)
        if q%2==0:h(pluck(ch[(q//2)%3]+12,.5,.8),-15,pan=(-.35,.35)[q//2%2])
        if q in(0,3,6,10,12):h(mar(ch[[0,2,1,2,0][(0,3,6,10,12).index(q)]]+24),-17,pan=.2)
        if q%8==0:h(kick(),-10)
        if q%8==4:h(snap(),-18)
        if q%2==1 or kind=='full':h(shk(),-27,pan=.3)
        if kind=='full' and q in(0,4,8,12):h(org(ch[q//4%3]+12,B*.8),-22)
    elif kind=='myst':
        if q%4==0:h(pluck(root+12 if q%8==0 else ch[1],.9,.2),-14)
        if q in(2,10):h(mar(ch[2]+12),-19,pan=-.3)
        if q==0:h(bas(root,.9),-15)
        if q%2==0:h(shk(),-31)
    elif kind=='old': # music-box / harpsichord
        if q%2==0:h(pluck(ch[[0,1,2,1][q//2%4]]+12,.7,1),-14,pan=.2)
        if q%8==0:h(pluck(root,.9,.6),-13)
        if q%4==2:h(mar(ch[2]+24,.3),-23,pan=-.3)
    elif kind in('clock','build'):
        if q%2==0:h(mar(ch[(q//2)%3]+(12 if kind=='clock' else 24)),-15,pan=(-.3,.3)[q//2%2])
        if q%4==0:h(bas(root,.3),-13);h(kick(),-13)
        h(shk(),-29+3*(q%4==2),pan=.3)
        if kind=='build' and q%8==4:h(snap(),-20)
        if kind=='build' and q%4==2:h(pluck(ch[2]+12,.4,.9),-16)
    elif kind=='curio':
        if q in(0,3,6,8,11,14):h(pluck(ch[(q//3)%3]+12,.35,.6),-13,pan=(-.25,.25)[q%2])
        if q in(0,8):h(bas(root,.35),-13)
        if q%8==4:h(snap(),-22)
        if q%4==2:h(shk(),-28)
    elif kind=='fair': # calliope oom-pah
        if q%8==0:h(bas(root if q==0 else root-5,.3),-11);h(kick(),-12)
        if q%8==4:[h(org(n,.16),-20) for n in ch];h(snap(),-20)
        if q%2==0:h(org(root+24+MEL[(q//2+bar*3)%8] if mode=='maj' and bar%4 in(0,1,3) else ch[(q//2)%3]+12,.17),-17,pan=.15)
        if q%4==2:h(shk(),-26)
    elif kind in('think','piano'):
        if q%8==0:h(pno(root),-12)
        if q%4==2:h(pno(ch[(q//4)%3]+12,1.2),-14,pan=.2)
        if kind=='think' and q%4==0:h(pluck(ch[q//4%3],.6,.4),-18,pan=-.3)
        if q%4==0:h(shk(),-31)
rev=np.stack([nz(1.1),nz(1.1)],1)*np.exp(-tt(1.1)*5)[:,None];rev=sosfilt(butter(2,[300,6000],'band',fs=SR,output='sos'),rev,axis=0);rev/=np.sqrt((rev**2).sum(0))
wet=lambda x,g:x+g*np.stack([fftconvolve(x[:,c],rev[:,c])[:N] for c in(0,1)],1)
mu=wet(mu,.22);fxw=wet(fx,.15)
# ---- voice and mix
af='highpass=f=70,atempo=%s,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3500:t=q:w=1:g=2.5,equalizer=f=9000:t=q:w=1:g=1,acompressor=threshold=-22dB:ratio=3:attack=8:release=160:makeup=5'%S
vo=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','a/vo_tight.wav','-af',af,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float)
v=np.zeros((N,2));v[:min(N,len(vo))]=vo[:N];v*=db(-3)/np.abs(v).max()
env=sosfilt(butter(1,5,fs=SR,output='sos'),np.abs(v).max(1));k=np.clip(env/.06,0,1)
lv=np.sqrt(np.maximum(1e-9,sosfilt(butter(1,.5,fs=SR,output='sos'),(mu**2).mean(1))));mu=mu/np.maximum(lv.max()*.35,lv)[:,None]*.03
mu=mu-.45*sosfilt(butter(1,[900,4200],'band',fs=SR,output='sos'),mu,axis=0) # leave the speech band to the narrator
kk=np.clip(sosfilt(butter(1,2.2,fs=SR,output='sos'),(np.abs(v).max(1)>.02).astype(float)),0,1)
M=mu/(1+kk*2.6)[:,None]; F=fxw*.46/(1+kk*1.0)[:,None]
mix=v+M+F
mix=np.tanh(mix*1.05)*.8;sf.write('mix.wav',mix,SR,subtype='PCM_24')
r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
print('voice %.1f music %.1f fx %.1f'%(r(v),r(M),r(F)))
subprocess.run('ffmpeg -v error -y -i mix.wav -af loudnorm=I=-14:TP=-1.2:LRA=9 -ar 48000 master.wav'.split(),check=True)
w=int(.25*SR);L=np.array([r(mix[i:i+w]) for i in range(0,N-w,w//2)]);print('quietest 250ms %.1f dB at %.2fs, loudest %.1f'%(L.min(),L.argmin()*.125,L.max()))
print(subprocess.run('ffmpeg -hide_banner -i master.wav -af silencedetect=n=-32dB:d=0.1,ebur128=peak=true -f null -'.split(),capture_output=True,text=True).stderr[-460:])
b=lambda x:sosfilt(butter(2,[300,4000],'band',fs=SR,output='sos'),x,axis=0)
sp=np.abs(v).max(1)>.05;print('in speech, speech band: voice over music %.1f dB, voice over fx %.1f dB'%(r(b(v)[sp])-r(b(M)[sp]),r(b(v)[sp])-r(b(F)[sp])))
