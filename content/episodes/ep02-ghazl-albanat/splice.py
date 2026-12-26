import subprocess,numpy as np,json,re,soundfile as sf
SR=48000;ld=lambda f:np.frombuffer(subprocess.run(f'ffmpeg -v error -i {f} -ac 1 -ar 48000 -f f32le -'.split(),capture_output=True,check=True).stdout,np.float32).astype(float)
o=ld('v1keep/vo2.mp3');n=ld('a/new.mp3')
def quiet(x,a,b):
    h=480;c=np.arange(a,b,.005);e=[np.sqrt((x[int(t*SR):int(t*SR)+h]**2).mean()) for t in c];i=int(np.argmin(e));print('cut %.3f level %.1f dB'%(c[i]+.005,20*np.log10(e[i]+1e-9)));return float(c[i]+.005)
c1=quiet(o,6.12,6.56);c2=quiet(o,14.2,14.42);c3=quiet(o,47.38,47.56);n1=quiet(n,3.3,3.62);n2=quiet(n,5.42,5.78)
act=lambda x:np.sqrt(np.mean(x[np.abs(x)>.02]**2));n=n*act(o)/act(n);print('level',act(o),act(n))
segs=[(o,0,c1),(n,0,n1),(o,c1,c2),(n,n1,n2),(o,c2,c3),(n,n2,len(n)/SR)];out=[];off=[];pos=0
for x,a,b in segs:
    y=x[int(a*SR):int(b*SR)].copy();f=int(.008*SR);y[:f]*=np.linspace(0,1,f);y[-f:]*=np.linspace(1,0,f);off.append(pos-a);out.append(y);pos+=len(y)/SR
sf.write('a/vo2.wav',np.concatenate(out),SR);subprocess.run('ffmpeg -v error -y -i a/vo2.wav -b:a 256k a/vo2.mp3'.split(),check=True)
O=lambda t:t+(off[0] if t<c1 else off[2] if t<c2-.01 else off[4]);NW=lambda t:t+(off[1] if t<n1 else off[3] if t<n2 else off[5])
json.dump(dict(c1=c1,c2=c2,c3=c3,n1=n1,n2=n2,off=off,end=pos),open('splice.json','w'));print('raw length',pos,off)
w=[[a,O(b),O(c)] for a,b,c in json.load(open('v1keep/words.json')) if b<47.47]
nw="وفي .08 .32|قصته، .4 1.12|درس 1.28 1.6|لكل 1.68 2.16|عيادة 2.24 2.72|أسنان. 2.8 3.36|في 3.6 3.68|مدينة 3.92 4.16|ناشفيل 4.28 4.56|الأمريكية. 4.64 5.48|وهذا 5.76 6.16|هو 6.24 6.32|الدرس 6.4 6.72|لكل 6.8 7.2|طبيب 7.28 7.6|أسنان: 7.72 8.4|مهارتك 8.48 9.04|وحدها 9.12 9.6|لا 9.68 9.76|تكفي، 9.84 10.4|لأن 10.48 10.72|المريض 10.8 11.2|لا 11.36 11.44|يراها. 11.52 12.24|يرى 12.32 12.48|اسم 12.6 12.72|عيادتك، 12.8 13.52|وكيف 13.64 13.92|تستقبله، 14 14.8|وأين 14.88 15.28|يجدك. 15.36 16.24|موريسون 16.36 16.8|لم 16.96 17.12|يغير 17.2 17.52|السكر. 17.6 18.32|غير 18.4 18.72|طريقة 18.88 19.36|تقديمه. 19.48 20|عندك 20.384 20.64|عيادة 20.72 21.04|أسنان؟ 21.12 21.68|اكتب 21.84 22.16|كلمة 22.24 22.64|«سكر»، 22.8 23.44|ونرسل 23.52 24|لك 24.12 24.24|ثلاثة 24.32 24.8|أسئلة، 24.88 25.36|تعرف 25.56 25.76|بها 25.84 26.08|كيف 26.16 26.48|يراك 26.6 26.8|المريض. 26.88 27.5"
for x in nw.split('|'): a,b,c=x.split(' ');w.append([a,NW(float(b)),NW(float(c))])
w.sort(key=lambda x:x[1]);json.dump(w,open('words.json','w'),ensure_ascii=False)
