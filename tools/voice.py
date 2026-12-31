# Records every name in a list made by tools/say.mjs, with the Kokoro voice reading the IPA itself. Runs on this Mac only.
#   HF_HUB_OFFLINE=1 uv run --python 3.12 --with kokoro --with soundfile --with scipy --with 'torch<2.10' python tools/voice.py todo.json public/say [part of]
# A name said on its own often starts with a stray "uh". So the voice says "It is said, <name>." and the name is cut out at the pause, using the model's own timings.
# Every finished mp3 is read back and checked. One with a problem is said again another way, and the best try is kept.
import json,sys,os,subprocess,numpy as np
from scipy.signal import butter,sosfiltfilt
SR,H,VOW=24000,240,"AIOWYɑæəɛɜɪiuʊʌɔ"
TRIES=[(c,s) for s in(.8,.74,.86) for c in("ɪt ɪz sˈɛd, ","hɪɹ ɪz ðə nˈAm, ","ðə nˈɛkst wˈʌn ɪz, ","sˈA, ")]
BAND=butter(4,[500,3000],"band",fs=SR,output="sos")
def rms(a):
    k=len(a)//H;return np.sqrt((a[:k*H].reshape(k,H)**2).mean(1)+1e-12)
def voiced(a,f):
    x=a[max(0,f*H-360):f*H+600];x=x-x.mean();r=np.correlate(x,x,"full")[len(x)-1:];return len(r)>300 and r[70:300].max()>.45*r[0]
def stray(a,vowel):
    """Milliseconds of vowel sound that end before the first real vowel does begin (vowel = sample where the model starts it)."""
    b=rms(sosfiltfilt(BAND,a));b=b/np.percentile(b,95);end=max(0,int(vowel/H)-5);t=0
    while t<end:
        if b[t]>.4 and voiced(a,t):
            z=t
            while z<end and b[z]>.4:z+=1
            pk=b[t:z].max()
            if z-t>=4 and pk>=.8 and z<end and b[z:end].min()<.5*pk:return(z-t)*10
            t=z
        t+=1
    return 0
def problems(a,vowel):
    pk=np.abs(a).max();e=rms(a);out=[]
    if pk<.1 or len(e)<20:return["silent"]
    if (np.abs(a)>=.99).sum()>2:out.append("clipped")
    if e[:2].max()>.1*e.max():out.append("cut start")
    if e[-2:].max()>.08*e.max():out.append("cut ending")
    s=stray(a,vowel)
    if s:out.append(f"stray vowel {s} ms")
    return out
def first_vowel(ph):return next(i for i,c in enumerate(ph) if c in "ˈˌ" and ph[i+1] in VOW or c in VOW)
def main():
    import torch,warnings;warnings.filterwarnings("ignore")
    from kokoro import KModel,KPipeline
    todo,out=json.load(open(sys.argv[1])),sys.argv[2];os.makedirs(out,exist_ok=True)
    m=KModel(repo_id="hexgrad/Kokoro-82M").eval();p=KPipeline(lang_code="a",model=False,repo_id="hexgrad/Kokoro-82M");pack=p.load_voice("af_heart")
    part,of=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>4 else (0,1);bad=[];again=0
    def say(ph,pre,speed):
        """The name's samples, and where its first vowel starts."""
        ps=pre+ph+"."
        with torch.no_grad():o=m(ps,pack[len(ps)-1],speed,return_output=True)
        a=o.audio.numpy();c=np.cumsum(o.pred_dur.numpy())*600;i=len(pre);v=int(c[i+first_vowel(ph)])
        # Start in the longest quiet stretch between the comma and the first vowel, right before the name gets loud.
        e=rms(a);lo,hi=int(c[i-2]/H)-6,int(v/H)+4
        for quiet in(.012,.02,.035,.06):
            best=(0,0);n=0
            for k,x in enumerate([*(e[lo:hi]<quiet*e.max()),False]):
                if x:n+=1
                else:
                    if n>best[0]:best=(n,k)
                    n=0
            if best[0]>=4:break
        else:return None
        s=(lo+best[1])*H-min(best[0]-1,5)*H;z=np.nonzero(e>.012*e.max())[0][-1]*H+H
        a=np.concatenate([a[s:z+2400],np.zeros(1200,a.dtype)]);return a/np.abs(a).max()*.8,v-s
    for i,(k,ph) in enumerate(todo):
        if i%of!=part:continue
        miss=[c for c in ph if c not in m.vocab]
        if miss:bad.append((ph,miss))
        f=f"{out}/{k}.mp3";keep=None
        for n,(pre,speed) in enumerate(TRIES):
            r=say(ph,pre,speed)
            if not r:continue
            enc=subprocess.run(["ffmpeg","-v","error","-f","f32le","-ar",str(SR),"-ac","1","-i","-","-af","afade=t=in:d=0.01,areverse,afade=t=in:d=0.04,areverse","-b:a","48k","-f","mp3","-"],input=r[0].astype("<f4").tobytes(),capture_output=True).stdout
            back=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i","-","-f","f32le","-ar",str(SR),"-ac","1","-"],input=enc,capture_output=True).stdout,"<f4")
            w=problems(back,r[1])
            if keep is None or len(w)<len(keep[1]):keep=(enc,w)
            if not w:break
        again+=n>0
        if keep:open(f,"wb").write(keep[0])
        if not keep or keep[1]:bad.append((k,ph,keep[1] if keep else "no pause found"))
    print("done",part,"said again",again,"problems",bad)
if __name__=="__main__":main()
