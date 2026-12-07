"""Prepare moving photographic plates, using the two original GIFs for the opening."""
import json
import math
import subprocess
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
OUT = ROOT.parent / "out/film"
OUT.mkdir(parents=True, exist_ok=True)
W, H = 768, 432
Y, X = np.mgrid[:H, :W].astype("float32")
x, y = X/W, Y/H
cv2.setNumThreads(2)

# Target, radius and travel of local movement. Values are fractions of the picture.
gestures = {
    "O02": (.54,.48,.30,.32,-.035,.008), "O04": (.72,.60,.32,.45,-.06,.012),
    "O05": (.93,.40,.12,.47,.095,0), "O07": (.33,.67,.33,.22,-.068,.032),
    "O08": (.42,.55,.24,.19,.012,.045), "O09": (.53,.32,.20,.25,.012,.07),
    "S04": (.44,.59,.20,.41,.012,-.027), "S05": (.64,.48,.20,.35,-.02,.025),
    "S06": (.37,.49,.21,.26,.018,.037), "S07": (.77,.46,.21,.49,.037,0),
    "S08": (.49,.52,.22,.14,.008,.013), "S11": (.48,.68,.22,.18,.004,-.005),
    "S12": (.43,.55,.35,.32,-.012,.018), "S13": (.34,.43,.26,.22,.013,-.034),
    "S17": (.69,.39,.27,.22,-.006,.034), "S21": (.49,.56,.31,.23,.052,-.027),
    "S22": (.47,.82,.26,.16,-.006,.014), "S26": (.72,.84,.18,.13,-.014,-.014)
}
def fit(im):
    h,w=im.shape[:2]
    nw=min(w,round(h*W/H)); nh=min(h,round(w*H/W))
    return cv2.resize(im[(h-nh)//2:(h-nh)//2+nh,(w-nw)//2:(w-nw)//2+nw],(W,H),interpolation=cv2.INTER_LANCZOS4)

def read_plate(name):
    return fit(cv2.imread(str(ASSETS/(name+".jpg"))))

def label(im, words, progress):
    # A small editorial lower third appears only when it identifies the subject.
    if progress <= 0 or progress >= 1: return im
    overlay=im.copy()
    cv2.rectangle(overlay,(34,350),(min(734,64+9*len(words)),388),(31,34,31),-1)
    cv2.rectangle(overlay,(34,350),(37,388),(112,194,224),-1)
    cv2.putText(overlay,words,(49,375),cv2.FONT_HERSHEY_SIMPLEX,.52,(239,242,239),1,cv2.LINE_AA)
    return cv2.addWeighted(im,1-min(1,progress*12,(1-progress)*12)*.94,overlay,min(1,progress*12,(1-progress)*12)*.94,0)

def draw(im, code, p, t):
    if code=="S18":
        day=round(1+364*(1-p)**2)
        cv2.putText(im,str(day),(310,220),cv2.FONT_HERSHEY_DUPLEX,1.65,(44,51,53),2,cv2.LINE_AA)
    if code=="S20":
        for k in range(4):
            q=(p*1.6+k/4)%1
            pt=(round(W*(.21+.59*q)),round(H*(.54+.10*math.sin(q*8+k))))
            cv2.circle(im,pt,3,(223,242,120),-1,cv2.LINE_AA)
    if code=="S25":
        q=min(1,p*1.6)
        pts=np.array([(int(511+69*u),int(196+32*u-14*math.sin(math.pi*u))) for u in np.linspace(0,q,40)],np.int32)
        cv2.polylines(im,[pts],False,(187,118,46),2,cv2.LINE_AA)
    titles={"S15":"GoVoyage   /   Booking   /   Kayak","S16":"Contenu utile   /   Technique   /   Transparence","S23":"Recherche   >   Donnees   >   Resultats","S26":"J'aime     + S'abonner"}
    if code in titles: im=label(im,titles[code],(p-.10)/(.52 if code=="S26" else .80))
    if code=="O08":
        opacity=np.clip((p-.46)/.54,0,1)**1.3
        im=cv2.addWeighted(im,1-opacity,np.full_like(im,(218,229,235)),opacity,0)
    if code=="O09":
        opacity=max(0,1-p*4)
        im=cv2.addWeighted(im,1-opacity,np.full_like(im,(218,229,235)),opacity,0)
    return im

def render(shot):
    code=shot["id"]; count=shot["end"]-shot["start"]
    dest=OUT/(code+".mp4")
    if code in ("O01","O03"):
        source=next(ROOT.parent.glob("Gemini*.gif")) if code=="O01" else ROOT.parent/"camion.gif"
        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(source),"-vf",f"fps=30,scale={W}:{H}","-frames:v",str(count),"-pix_fmt","yuv420p","-crf","15",str(dest)],check=True)
        return
    plate=read_plate(code)
    if code=="S26": closing=read_plate("END")
    dx=np.zeros_like(x);dy=dx.copy()
    if code in gestures:
        cx,cy,sx,sy,vx,vy=gestures[code]
        mask=np.exp(-2*((x-cx)**2/sx**2+(y-cy)**2/sy**2))
        dx=mask*(W*vx);dy=mask*(H*vy)
    proc=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","bgr24","-s",f"{W}x{H}","-r","30","-i","-","-an","-c:v","libx264","-threads","3","-preset","veryfast","-crf","15","-pix_fmt","yuv420p",str(dest)],stdin=subprocess.PIPE)
    for f in range(count):
        p=f/max(1,count-1); t=f/30; ease=p*p*(3-2*p)
        motion=ease
        if code in ("S08","S22"): motion=.5-.5*math.cos(t*15)
        if code=="S17": motion=math.exp(-((p-.48)/.17)**2)
        mx=X-dx*motion; my=Y-dy*motion
        if code in ("O06","O07"):
            mx=mx+np.sin(y*22+t*6)*np.exp(-((y-.40)/.30)**2)*1.9
        if code=="O06":
            my=my+(y-.72)*H*.045*ease
        im=cv2.remap(plate,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT_101)
        if code=="S10":
            # Screen wake, confined to the telephone rather than the whole frame.
            glow=np.exp(-((x-.52)/.12)**2-((y-.51)/.21)**2)*22*math.exp(-((p-.45)/.19)**2)
            im=cv2.add(im,np.repeat(glow[...,None],3,axis=2).astype(np.uint8))
        if code=="S26" and p>.66:
            mix=min(1,(p-.66)/.18);im=cv2.addWeighted(im,1-mix,closing,mix,0)
        im=draw(im,code,p,t)
        if code=="S26" and p>.93: im=cv2.convertScaleAbs(im,alpha=(1-p)/.07)
        proc.stdin.write(im.tobytes())
    proc.stdin.close()
    if proc.wait(): raise RuntimeError(code)

if __name__=="__main__":
    for shot in json.loads((ROOT/"timeline.json").read_text(encoding="utf8")):
        render(shot)
        print(shot["id"],flush=True)
