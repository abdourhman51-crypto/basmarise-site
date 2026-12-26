import json,sys,numpy as np
for n in sys.argv[1:]:
    w=json.load(open(f'w/{n}/words.json'));m=np.array(json.load(open(f'w/{n}/map.json')))
    X=lambda r:np.interp(r,m[:,0]+np.arange(len(m))*1e-9,m[:,1])/1.05
    print('##',n,'end',round(m[-1,1]/1.05,1));print(' '.join(f"{i}{a[0]}{X(a[1]):.1f}" for i,a in enumerate(w)))
