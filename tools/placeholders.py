# Temporary atmospheric placeholders (brand palette) until real photos are generated.
import sys, math
from PIL import Image, ImageDraw, ImageFilter
NAVY=(11,26,42); TEAL=(34,211,197); BLUE=(47,128,216); VIO=(124,58,237); PAPER=(240,244,243)
def glow(img, xy, r, col, a):
    lay=Image.new("RGBA", img.size, (0,0,0,0)); d=ImageDraw.Draw(lay)
    x,y=xy; d.ellipse([x-r,y-r,x+r,y+r], fill=col+(a,))
    img.alpha_composite(lay.filter(ImageFilter.GaussianBlur(r*0.6)))
def arc(img, pts, col, w, blur):
    lay=Image.new("RGBA", img.size, (0,0,0,0)); d=ImageDraw.Draw(lay)
    d.line(pts, fill=col+(255,), width=w, joint="curve")
    img.alpha_composite(lay.filter(ImageFilter.GaussianBlur(blur)))
def smile(W,H,x0,x1,y0,dip,rise):
    pts=[]
    for i in range(121):
        t=i/120; x=x0+(x1-x0)*t
        y=y0+dip*math.sin(math.pi*min(t,0.75)/0.75)*(1-t)*1.6 - (rise*max(0,t-0.6)**2*6)
        pts.append((x,y))
    return pts
def make(name, W, H, dark, glows, side):
    base=Image.new("RGBA",(W,H), (NAVY if dark else PAPER)+(255,))
    for (fx,fy,fr,col,a) in glows: glow(base,(W*fx,H*fy),W*fr,col,a)
    p=smile(W,H,W*(0.08 if side=="l" else 0.4),W*(0.6 if side=="l" else 0.95),H*0.55,H*0.12,H*0.35)
    arc(base,p,TEAL if dark else BLUE,int(W*0.006),W*0.01)
    arc(base,p,(255,255,255) if dark else TEAL,int(W*0.0015),1)
    base.convert("RGB").save(f"img/{name}.webp","WEBP",quality=82)
S=[
 ("hero",2400,1350,True,[(.25,.6,.35,TEAL,90),(.4,.35,.3,BLUE,80),(.15,.2,.2,VIO,60)],"l"),
 ("night",2000,1125,True,[(.2,.75,.2,TEAL,90),(.35,.6,.25,BLUE,60)],"l"),
 ("ads",2000,1125,False,[(.25,.5,.3,TEAL,70),(.35,.4,.25,BLUE,40)],"l"),
 ("content",2000,1125,False,[(.25,.5,.3,BLUE,60),(.2,.4,.2,TEAL,60)],"l"),
 ("reply",2000,1125,True,[(.3,.55,.3,TEAL,80),(.2,.35,.25,VIO,60)],"l"),
 ("chair",2000,1125,False,[(.25,.55,.3,TEAL,60),(.15,.3,.2,BLUE,40)],"l"),
 ("corridor",3200,1370,True,[(.15,.5,.25,TEAL,90),(.5,.45,.3,BLUE,80),(.85,.4,.25,VIO,90)],"r"),
 ("beauty",2000,1125,False,[(.25,.5,.3,TEAL,50),(.2,.3,.2,VIO,30)],"l"),
 ("smile",2000,1125,True,[(.25,.55,.3,TEAL,80),(.3,.3,.25,BLUE,60),(.1,.2,.2,VIO,50)],"l"),
]
only=set(sys.argv[1:])
for s in S:
    if not only or s[0] in only: make(*s)
