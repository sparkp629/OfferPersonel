"""Synthesize synchronized foley and mix a separate stereo stem against the supplied voice."""
import argparse
import csv
import json
import math
import subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT=Path(__file__).resolve().parent
OUT=ROOT.parent/"out/film-audio"
OUT.mkdir(parents=True,exist_ok=True)
RATE=24000
RNG=np.random.default_rng(629)
shots=json.loads((ROOT/"timeline.json").read_text(encoding="utf8"))
stem=np.zeros((int(shots[-1]["end"]/30*RATE),2),np.float32)
log=[]

# Offsets are measured from picture cuts. Negative offsets are intentional sound leads.
# name, offset seconds, length seconds, target RMS dBFS, stereo pan (-1 left/+1 right).
cues={
"O01":[("baby",.13,1.64,-26,-.17),("cloth",.62,.47,-35,-.24)],
"O02":[("wheels",-.08,2.45,-28,.05),("wood",1.33,.16,-28,.20)],
"O03":[("wheels",.09,1.65,-26,-.18),("wheeljoint",.78,.35,-28,-.22)],
"O04":[("diesel",-.38,2.50,-25,-.12),("siren",.18,1.50,-32,-.52)],
"O05":[("road",-.22,2.05,-31,.35),("shopbell",.64,.86,-29,.30)],
"O06":[("fire",-.21,1.82,-28,.10),("oven",.18,1.20,-34,-.15)],
"O07":[("woodslide",.03,1.24,-26,-.08),("wood",1.19,.24,-28,.25)],
"O08":[("slap",.22,.32,-22,.08),("flour",.34,.74,-27,.16)],
"O09":[("yard",-.31,1.83,-33,-.33),("hop",.42,.82,-26,.20)],
"S04":[("station",-.26,4.73,-34,-.30),("steps",.32,3.99,-27,.24)],
"S05":[("steps",-.08,3.60,-26,-.28),("cloth",.89,1.00,-31,.24)],
"S06":[("keys",.52,.84,-23,-.12),("paper",2.27,1.02,-27,.22),("pencil",4.32,1.40,-29,.27)],
"S07":[("clock",-.18,1.27,-29,-.28),("button",1.11,.20,-27,-.25),("curtain",1.54,1.18,-29,.36)],
"S08":[("typing",.24,2.84,-27,.13),("enter",2.92,.20,-29,.15)],
"S09":[("pencil",.35,1.68,-29,.35),("paper",2.51,.59,-28,.24),("typing",3.63,2.38,-29,-.09)],
"S10":[("buzz",.72,1.07,-25,-.19),("notify",1.83,.76,-28,-.13)],
"S11":[("cutlery",.84,.73,-28,-.30),("paper",2.40,.91,-30,.22),("night",.07,6.78,-37,.37)],
"S12":[("paper",.47,.82,-28,-.23),("pencil",1.85,1.23,-28,.20),("peel",4.14,.70,-29,.31)],
"S13":[("folder",.49,1.26,-26,-.15),("paper",2.33,.74,-29,.22),("button",4.59,.20,-26,.11)],
"S14":[("typing",.51,1.84,-28,-.19),("button",2.64,.16,-27,.18),("route",3.52,1.12,-31,.26)],
"S15":[("city",-.36,5.27,-34,.25),("lift",1.17,2.64,-33,-.31)],
"S16":[("wind",-.45,6.49,-33,-.25),("pencil",2.15,1.17,-26,.18),("pencil",4.31,.92,-30,.18)],
"S17":[("enter",1.02,.37,-23,.18),("boot",1.19,.99,-31,-.17)],
"S18":[("flip",.06,2.27,-27,-.08),("wood",2.25,.15,-29,.13)],
"S19":[("notify",.66,.67,-30,-.19),("button",2.41,.16,-28,.19),("notify",4.60,.48,-33,.24)],
"S20":[("network",.20,3.12,-31,.04),("connect",2.63,.65,-30,.33)],
"S21":[("paper",.33,.81,-27,-.31),("peel",1.22,.58,-25,.22),("folder",2.34,.83,-28,-.04)],
"S22":[("typing",.28,2.30,-26,.15),("typing",3.13,1.36,-30,-.04),("enter",4.74,.27,-27,.13)],
"S23":[("card",.36,.31,-27,-.32),("card",1.37,.35,-27,.02),("pencil",2.14,1.60,-29,.24)],
"S24":[("paper",.35,.93,-28,-.20),("pencil",1.75,1.40,-29,.20),("connect",4.38,.76,-32,.34)],
"S25":[("button",.68,.20,-26,-.10),("route",1.64,1.35,-30,.13),("connect",4.76,.73,-30,.36)],
"S26":[("button",.90,.15,-27,.20),("notify",1.53,.77,-29,.13),("hinge",5.25,1.07,-28,-.04),("lid",6.65,.44,-23,.01)]
}
def tone(t,f):
    return np.sin(2*np.pi*f*t)
def band(t,a,b):
    return sosfilt(butter(3,[a,b],fs=RATE,btype="bandpass",output="sos"),RNG.normal(size=len(t)))
def ring(t,freqs,decay):
    return sum(tone(t,f)*np.exp(-t*decay*(1+i*.18))/(1+i*.4) for i,f in enumerate(freqs))
def hits(t,positions,make):
    a=np.zeros(len(t))
    for pos in positions:
        k=round(pos*RATE)
        if k<len(a): a[k:]+=make(t[:len(t)-k])
    return a
def tick(t,pitch=890):
    return band(t,450,4900)*np.exp(-110*t)+.44*ring(t,[pitch,pitch*1.39],77)
def step(t):
    return 1.5*tone(t,69)*np.exp(-22*t)+band(t,110,1400)*np.exp(-19*t)+.5*band(t,900,3100)*np.exp(-((t-.105)/.055)**2)
def sample(name,dt):
    t=np.arange(round(dt*RATE))/RATE
    p=t/dt
    if name=="baby":
        rate,a=wavfile.read(ROOT/"assets/sound/baby.wav")
        assert rate==RATE
        return a[:len(t)].astype(float)
    if name=="wheels":
        return (band(t,120,1700)*(.51+.24*tone(t,16))+.14*tone(t,126+1.8*t))*np.sin(np.pi*p)**.6
    if name=="wheeljoint": return hits(t,[0,.12,.19],lambda u: tick(u,520))
    if name in ("wood","button","enter","lid","card","slap"):
        hz={"wood":320,"button":1040,"enter":485,"lid":147,"card":690,"slap":175}[name]
        return ring(t,[hz,hz*1.61,hz*2.7],24 if name=="lid" else 44)+band(t,170,3900)*np.exp(-t*(23 if name=="slap" else 62))
    if name=="diesel":
        phase=2*np.pi*np.cumsum(37+9*np.sin(p*np.pi))/RATE
        return (np.sin(phase)+.42*np.sin(phase*2)+.25*np.sin(phase*4)+band(t,63,680))*(.25+.75*np.sin(np.pi*p))
    if name=="siren":
        f=435+104*(1+np.tanh(5*np.sin(t*9)))/2
        return np.sin(2*np.pi*np.cumsum(f)/RATE)*np.sin(np.pi*p)**1.5
    if name in ("road","station","city","oven","wind","night","lift"):
        a,b={"road":(46,980),"station":(85,1260),"city":(47,760),"oven":(48,430),"wind":(110,930),"night":(330,2400),"lift":(59,540)}[name]
        return band(t,a,b)*(.67+.20*tone(t,.43)+.11*tone(t,1.17)) + (.06*tone(t,55) if name in ("city","oven","lift") else 0)
    if name in ("shopbell","keys","cutlery"):
        frequencies={"keys":[2117,3288,4735],"shopbell":[1171,1876,2821],"cutlery":[1538,2483,4214]}[name]
        return hits(t,[0,.12,.24] if name=="keys" else [0,.20],lambda u:ring(u,frequencies,RNG.uniform(9,18))+band(u,600,3600)*np.exp(-u*85))
    if name=="fire":
        return .3*band(t,140,2100)+hits(t,RNG.uniform(0,dt,round(dt*12)),lambda u:band(u,750,3900)*np.exp(-85*u))
    if name in ("steps","hop"):
        times=np.arange(.025,dt,.49 if name=="steps" else .38)
        return hits(t,times,step)
    if name=="yard":
        return sum(np.sin(2*np.pi*np.cumsum(f+70*np.sin(t*4+i))/RATE)*np.exp(-((p-c)/.12)**2) for i,(c,f) in enumerate([(0.22,688),(.45,425),(.75,590)]))+.5*band(t,470,2500)
    if name in ("cloth","woodslide","flour","paper","pencil","curtain","peel","folder","hinge"):
        low,high={"cloth":(420,2490),"woodslide":(190,1790),"flour":(280,2690),"paper":(1200,6700),"pencil":(1650,5400),"curtain":(350,1900),"peel":(940,5800),"folder":(390,3800),"hinge":(240,1600)}[name]
        texture=band(t,low,high)
        if name=="pencil": return texture*(.15+.85*np.sin(t*15)**4)*np.sin(np.pi*p)
        if name=="hinge": texture+=.30*np.sin(2*np.pi*np.cumsum(420+140*p)/RATE)
        return texture*np.sin(np.pi*p)**.65*(.54+.46*np.sin(t*(7 if name=="woodslide" else 13)+.4)**2)
    if name in ("typing","flip","clock"):
        if name=="typing": positions=np.cumsum(RNG.uniform(.065,.27,max(4,int(dt*13))))
        elif name=="flip": positions=np.cumsum(np.linspace(.038,.22,round(dt*9)))
        else:positions=np.arange(.04,dt,.43)
        return hits(t,positions,lambda u: (band(u,1100,6500)*np.exp(-52*u) if name=="flip" else tick(u,RNG.uniform(560,1340) if name=="typing" else 1830)))
    if name=="buzz": return (tone(t,142)+.41*tone(t,284))*(np.exp(-((p-.24)/.16)**4)+np.exp(-((p-.72)/.16)**4))
    if name in ("notify","route","boot","network","connect"):
        notes={"notify":[830,1110],"route":[310,390,466,585],"boot":[206,311,412],"network":[349,523,415,622,466,698],"connect":[510,765]}[name]
        a=np.zeros_like(t)
        for i,f in enumerate(notes):
            k=int(len(t)*.63*i/max(1,len(notes)-1))
            u=t[:len(t)-k]
            a[k:]+=ring(u,[f,f*2],8 if name!="network" else 12)*(1-np.exp(-u*85))
        return a
    raise ValueError(name)

def put(code,start,cue):
    name,offset,dt,level,pan=cue
    a=sample(name,dt)
    a-=np.mean(a)
    fade=min(len(a)//4,round(RATE*.012))
    a[:fade]*=np.linspace(0,1,fade)
    a[-fade:]*=np.linspace(1,0,fade)
    a*=10**(level/20)/max(1e-8,np.sqrt(np.mean(a*a)))
    a=np.clip(a,-.34,.34)
    t0=round((start/30+offset)*RATE)
    gains=np.array([math.sqrt((1-pan)/2),math.sqrt((1+pan)/2)])
    stereo=a[:,None]*gains
    # Quiet early reflections give indoor impacts depth and leave speech centered.
    delay=round(.033*RATE)
    if len(a)>delay: stereo[delay:]+=.115*a[:-delay,None]*gains[::-1]
    stop=min(len(stem),t0+len(a))
    stem[t0:stop]+=stereo[:stop-t0].astype(np.float32)
    log.append([code,name,round(t0/RATE,3),round(stop/RATE,3),level,pan])

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("voice",type=Path)
    args=parser.parse_args()
    for shot in shots:
        assert cues[shot["id"]]
        for cue in cues[shot["id"]]:put(shot["id"],shot["start"],cue)
    stemfile=OUT/"foley.wav"
    wavfile.write(stemfile,RATE,(np.clip(stem,-1,1)*32767).astype(np.int16))
    with (OUT/"cues.csv").open("w",newline="",encoding="utf-8-sig") as file:
        w=csv.writer(file);w.writerow(["sequence","effet","debut_s","fin_s","niveau_dbfs","pan"]);w.writerows(log)
    graph=("[0:a]loudnorm=I=-17:TP=-2:LRA=9,aresample=48000,aformat=channel_layouts=stereo,asplit=2[v][key];"
           "[1:a]aresample=48000[fx];[fx][key]sidechaincompress=threshold=0.06:ratio=2:attack=18:release=170:detection=rms[duck];"
           "[v][duck]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.86:level=0:latency=1[out]")
    subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(args.voice),"-i",str(stemfile),"-filter_complex",graph,"-map","[out]","-ar","48000","-c:a","pcm_s24le",str(OUT/"mix.wav")],check=True)
    print(len(log),"cues across",len(shots),"shots")

if __name__=="__main__":main()

