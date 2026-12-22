"""Builds site/snd/*.mp3 from the recordings listed in site/snd/CREDITS.md. Pass the folder of source wavs (44.1 kHz)."""
import sys, wave, subprocess, numpy as np
from scipy.signal import butter, sosfilt, resample_poly
from scipy.ndimage import uniform_filter1d
SR=44100; src=sys.argv[1]; rng=np.random.default_rng(7)
def load(n):
    w=wave.open(f'{src}/{n}.wav'); x=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,w.getnchannels()).astype(float)/32768; return x.mean(1)
def filt(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo,'high',fs=SR,output='sos'),x)
    if hi: x=sosfilt(butter(o,hi,'low',fs=SR,output='sos'),x)
    return x
def slow(x,r): # r below 1 is lower and longer
    return resample_poly(x,int(round(1000/r)),1000)
def fade(x,a,b):
    x=x.copy(); n=int(a*SR); m=int(b*SR); x[:n]*=np.sin(np.linspace(0,np.pi/2,n))**2; x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2; return x
def quilt(parts,sec,grain,over): # a long, never quite repeating texture from overlapping pieces
    out=np.zeros(int((sec+grain)*SR)); t=0; g=int(grain*SR); h=int(over*SR); win=np.ones(g); win[:h]=np.sin(np.linspace(0,np.pi/2,h)); win[-h:]=np.cos(np.linspace(0,np.pi/2,h))
    while t<sec*SR:
        p=parts[rng.integers(len(parts))]; i=rng.integers(0,max(1,len(p)-g)); s=p[i:i+g]; s=np.pad(s,(0,g-len(s))); out[int(t):int(t)+g]+=(s*win)[:len(out)-int(t)]; t+=g-h
    return out[:int(sec*SR)]
def level(x,win=1.2,k=.6): # evens out slow swings, so nothing jumps
    e=np.sqrt(uniform_filter1d(x**2,int(win*SR))+1e-9); return x*(np.median(e)/e)**k
def tame(x,ms=6,thr=3.0): # rounds off clicks and slaps
    n=int(ms/1000*SR); e=np.sqrt(uniform_filter1d(x**2,n)+1e-12); t=np.sqrt((x**2).mean())*thr; g=np.minimum(1,t/e); return x*uniform_filter1d(g,n)
def save(n,chs,peak,rate='96k'):
    x=np.stack(chs,1); x=x*peak/abs(x).max(); pcm=(np.clip(x,-1,1)*32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac',str(x.shape[1]),'-i','-','-b:a',rate,f'site/snd/{n}.mp3'],input=pcm,check=True); m=x.mean(1); print(n,'%.1fs rms %.1f dB'%(len(m)/SR,20*np.log10(m.std())))
fiji=filt(load('fiji_beach'),45,7000); brook=[filt(load(f'env_sounds_water.{i}')[int(.9*SR):int(5*SR)],160,5200,2) for i in (1,2,3,4)]; lake=[load('lake_waves_2_calm'),load('lake_waves_2_variety')]; wind=load('wind')
# the big wave, always there: slowed surf, wide and low
low=slow(fiji,.62); save('wash',[filt(level(quilt([low],34,7.5,3.2),2.5,.55),50,2600) for _ in 'LR'],.8)
# water under the board
save('rush',[filt(tame(level(quilt([slow(b,.74) for b in brook],18,2.6,1.1))),180,3400) for _ in 'LR'],.75)
save('lap',[filt(tame(quilt([slow(l,.85) for l in lake],16,3.6,1.2),3,1.9),120,3300) for _ in 'LR'],.75,'80k')
w=filt(level(wind,2.5,.7),160,2200); save('wind',[quilt([w],16,6,2.5) for _ in 'LR'],.8,'64k')
# breakers rolling in, long and soft. The three swells in the recording, at their own pace
S=lambda a,b:fiji[int(a*SR):int(b*SR)]
for i,(a,b,r) in enumerate([(3.6,6.6,.62),(6.0,8.0,.52),(10.2,13.2,.6)]):
    m=slow(S(a,b),r); L=fade(filt(m,50,3200),.9,1.9); R=np.roll(L,int(.011*SR)); save(f'crash{i+1}',[L,R*.9],.8,'80k')
# splashes: a swell cut to a quick, round shape, with the brook running out of it
for i in range(3):
    n=int(1.9*SR); t=np.arange(n)/SR; a=[4.3,6.7,11.6][i]; body=slow(S(a,a+1.7),.8)[:n]; body=np.pad(body,(0,n-len(body))); run=slow(brook[i],.82)[:n]; run=np.pad(run,(0,n-len(run)))
    e=np.minimum(1,t/.05)**1.5*np.exp(-t*3.3); e2=np.minimum(1,t/.25)*np.exp(-t*1.9); x=filt(tame(body/body.std()*e+.55*run/run.std()*e2,6,3.2),70,4200); save(f'splash{i+1}',[fade(x,.004,.4)],.85,'64k')
    n=int(1.0*SR); t=np.arange(n)/SR; r=slow(brook[(i+1)%4],1.02)[int(.4*SR):][:n]; x=filt(r*np.minimum(1,t/.09)*np.exp(-t*3.6),500,5200); save(f'spray{i+1}',[fade(tame(x),.01,.3)],.8,'64k')
