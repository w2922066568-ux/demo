"""Cocoon remains continuous and at its original pitch and tempo.
Stereo stem processing and the edit use the same 44.1 kHz clock.
"""
import os,sys,json,csv,math,gc,subprocess
from functools import lru_cache
from pathlib import Path as P
import numpy as np,soundfile as sf,scipy.signal as sp,scipy.ndimage as nd
import pyloudnorm as pyln
from voice import phrases
SR=44100
def n(t):return int(round(SR*t))
meter=pyln.Meter(SR,block_size=.32)
def db(x):return 20*np.log10(np.maximum(1.e-8,x))
def gain(x):return 10**(x*.05)
def biquad(x,f,db_gain,Q=.8):
 w=2*math.pi*f/SR;a=math.sin(w)/(2*Q);A=10**(db_gain/40);cos=math.cos(w)
 return sp.lfilter([1+a*A,-2*cos,1-a*A],[1+a/A,-2*cos,1-a/A],x,axis=0).astype('float32')
def ramp(a,b,f=0.08):
 size=b-a;w=np.ones(size,np.float32)
 l=min(n(f),size//2);w[:l]=.5-.5*np.cos(np.arange(l)*np.pi/l)
 if l:w[-l:]=w[:l][::-1]
 return w
def trace(x):
 chunks=round(SR*.01);l=len(x)//chunks
 y=x[:l*chunks].reshape(l,chunks)
 return np.mean(y*y,axis=1)
def interpolate(v,l):
 pos=np.arange(len(v))*(l/len(v))+.5*l/len(v)
 return np.interp(np.arange(l),pos,v).astype('float32')
def process(p):
 voice=p['voice'];a=n(p['a']);b=n(p['b'])
 def read(m):
  x,s=sf.read(f'audio/{voice}_{m}.wav',start=a,stop=b,dtype='float32',always_2d=True)
  assert s==SR and abs(b-a-len(x))<3,(voice,a,b,len(x));return x.mean(1)
 x=p['kim']*read('kim')+(1-p['kim'])*read('ft')
 # Band limiting and gentle presence. All non-dialogue portions are cut away.
 x=sp.sosfilt(sp.butter(2,83 if voice not in ['opening','portD'] else 135,fs=SR,btype='high',output='sos'),x).astype('float32')
 x=sp.sosfilt(sp.butter(2,11300 if voice!='opening' else 5800,fs=SR,btype='low',output='sos'),x).astype('float32')
 x=biquad(x,295,-1.5,.82)
 if voice=='opening':x=biquad(x,2450,-.8,1.4)
 else:x=biquad(x,2410,1.4,.91)
 win=np.zeros_like(x)
 for st,en in p['keep'] or [(p['a'],p['b'])]:
  u=max(0,n(st)-a);v=min(len(x),n(en)-a)
  win[u:v]=np.maximum(win[u:v],ramp(u,v,p['fade']))
 x*=win
 # A local peak detector avoids gain pumping in long breaths. Moderate only the hottest syllables.
 y=db(np.sqrt(nd.uniform_filter1d(trace(x),size=6).clip(1e-9)))
 high=np.percentile(y,95)
 amt=np.clip((nd.maximum_filter1d(y,size=6)-high+5)*.48,0,6.8)
 env=interpolate(nd.gaussian_filter1d(amt,1.5),len(x));x*=gain(-env)
 if voice=='back2' and p['at']<202:
  # Zhu De's quiet plea precedes the much louder reply.
  u=n(5.48-p['a']);v=n(6.8-p['a']);x[u:v]*=1.22
  x[n(6.91-p['a']):]*=.59
 if voice=='portD' and p['a']==27.26:
  x[n(4.65):]*=3.45
 if voice=='portD' and p['a']==4.68:
  x[n(1.24):]*=1.20
 if voice=='tragic':
  x[max(0,n(7.59)):]*=np.linspace(1,0,len(x)-n(7.59))**1.6
 if voice=='vol2' and p['a']>9:
  x[n(5.00):]*=np.linspace(1,0,len(x)-n(5.00))**.72
 if voice=='back2' and p['at']>202:
  x[n(1.55):]*=np.linspace(1,0,len(x)-n(1.55))**.9
 if voice=='opening':
  x[n(13.5):]*=np.linspace(1,0,len(x)-n(13.5))**1.1
 fly=max(1,abs(np.max(x)),abs(np.min(x)))
 lu=meter.integrated_loudness(x/fly)+db(fly)
 x*=gain(p['level']-3.01-lu)
 pk=.88
 x=pk*np.tanh(x/pk)
 return x.astype('float32')
def dialogue(L):
 voice=np.zeros((L,),np.float32)
 for p in phrases:
  x=process(p)
  a=n(p['at']);voice[a:a+len(x)]+=x
 return voice
def score():
 v,s=sf.read('audio/cocoon.wav',dtype='float32')
 assert s==SR
 # Same gain for a whole musical phrase, never switched by speaking.
 curve=[(0,-1.25),(10.5,-1.25),(13.2,-4.6),(29,-4.6),(37.8,-4.5),(41.4,-6.15),(68,-6.15),(87,-6.1),(91,-4.1),(105,-4.05),(110,-5.65),(116,-5.65),(118,-4.2),(132,-4.2),(138,-2.2),(151,-2.2),(156,-1.45),(181,-1.6),(187,-.8),(202,-.8),(210,-2.4),(213,-4.25),(223,-4.25),(226.2,-6.3),(249,-6.3),(252,-2.2),(260,-2.2),(266,.65),(288,.65)]
 # A subtle wide dip in the centre keeps space for speech while preserving stereo ambience.
 mid=(v[:,0]+v[:,1])*.5
 correction=biquad(mid,2130,-1.42,.80)-mid
 v+=correction[:,None]
 for k in range(0,len(v),441000):
  seg=v[k:k+441000]
  value=np.interp((np.arange(len(seg))+k)/SR,*zip(*curve))
  seg*=gain(value).astype('float32')[:,None]
 return v
def clean_peak(v,sr=SR):
 maximum=0.
 for k in range(0,len(v),sr*4):
  u=sp.resample_poly(v[max(k-100,0):k+sr*4+100],4,1,axis=0)
  maximum=max(maximum,float(np.abs(u).max()))
 return maximum
def main():
 music=score();L=len(music);speech=dialogue(L)
 mixed=music+speech[:,None]
 # Calibrate integrated loudness. The music and speech stems receive the same final limiter.
 def LU(x):return float(meter.integrated_loudness(x))
 c=.5
 raw=LU(mixed*c)-db(c)
 overall=gain(-15.1-raw)
 v0=np.max(abs(mixed),axis=1)*overall
 frames=round(SR*.002)
 m=np.pad(v0,(0,(-L)%frames)).reshape(-1,frames).max(axis=1)
 env=nd.maximum_filter1d(m,11)
 lim=np.maximum(db(env)+1.9,0)
 lms=nd.maximum_filter1d(lim,30,origin=13);lms=nd.gaussian_filter1d(lms,5)
 cut=np.maximum(lim,lms)
 cut=nd.gaussian_filter1d(nd.maximum_filter1d(cut,7),1.38)
 gaincurve=interpolate(gain(-cut),L)*overall
 music*=gaincurve[:,None];speech*=gaincurve
 mixed=music+speech[:,None]
 peak=clean_peak(mixed)
 if db(peak)>-1.6:
  coeff=gain(-1.6-db(peak));music*=coeff;speech*=coeff;mixed*=coeff
 stats={'orig_seconds':L/SR,'mix_lufs':LU(mixed),'music_lufs':LU(music),'speech_lufs_stereo':LU(speech)+3.01,'limiter_max_db':float(cut.max()),'limiter_pct':float(np.mean(cut>.1)*100),'truepeak_est_dbtp':float(db(clean_peak(mixed))),'voice_ranges':[]}
 for p in phrases:
  a=n(p['at']);b=a+n(p['b']-p['a'])
  u=speech[a:b];m=music[a:b]
  stats['voice_ranges'].append([p['at'],p['voice'],round(LU(u)+3.01,1),round(LU(m),1)])
 sf.write('render/music.wav',music,SR,subtype='PCM_24')
 sf.write('render/voice.wav',speech,SR,subtype='PCM_24')
 sf.write('render/mix.wav',mixed,SR,subtype='PCM_24')
 P('check/mix.json').write_text(json.dumps(stats,ensure_ascii=False,indent=1,default=float),'utf8')
 print(stats)
if __name__=='__main__':main()

