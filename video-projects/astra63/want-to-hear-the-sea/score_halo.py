"""Resonant vowel bank, reverse swells and anticipations."""
import numpy as np
from scipy import signal
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
SR=48000
B=60/128
rng=np.random.default_rng(632)
def h(n):return 440*2**((n-69)/12)
def ix(b):return round(b*SR*B)
def ease(x):
 x=np.clip(x,0,1)
 return x*x*(3-2*x)
def sint(x):return np.sin(np.pi*2*x)
halo=np.zeros((SR*60,2),dtype='f')
reverse=np.zeros_like(halo)
def choir(b,n,d,level=1,gated=False):
 t=np.arange(ix(d))/SR
 u=t/t[-1]
 l=h(n)
 for chan,sign in enumerate([-1,1]):
  breath=rng.normal(size=len(t))
  source=0
  for j in range(4):
   vibrato=.00136*sint(t*rng.uniform(4.2,5.6)+rng.random())*ease(u/.32)+.0024*sint(t*rng.uniform(.79,1.35)+rng.random())
   f=l*2**((j*7-11+sign*2)/1200)*(1+vibrato-.056*np.exp(-39*t))
   phase=np.cumsum(f)/SR+rng.random()
   voice=0
   for k in range(1,int(5400/l)):
    voice+=(1/k**1.19)*sint(k*phase+.15)
   source+=voice
  source+=.087*breath
  def vowel(formants):
   y=source*.055
   for hz,q,a in formants:
    out=signal.lfilter(*signal.iirpeak(hz*rng.uniform(.971,1.031),q,fs=SR),source)
    y+=out*a
   return y
  ooh=vowel([(390,4,.78),(920,6,.52),(2340,11,.22),(3720,12,.14)])
  ah=vowel([(690,4,.87),(1150,5,.54),(2720,10,.32),(3590,11,.19)])
  blend=.76*ease(u/.62)*(1-ease((u-.68)/.24))
  x=ooh*(1-blend)+ah*blend
  vel=(.74+.26*ease(u/.67))*ease(t/min(.245,.24*t[-1]))*ease((t[-1]-t)/min(.34,.33*t[-1]))
  if gated:
   p=(t/B)%2
   gate=.12+.88*sum(ease((p-a)/.032)*ease((z-p)/.088) for a,z in [(0,.48),(.75,1.11),(1.5,1.95)])
   vel*=gate
  x*=vel
  halo[ix(b):ix(b)+len(t),chan]+=level*x/np.std(x)*.41
for b,n,d,v in [(1.5,54,3.76,.58),(4,56,4.12,.67),(7.78,57,4.35,.87),(11.70,59,4.32,.83),
(16,61,4,.65),(20,57,4,.52),(24,52,4,.52),(28,56,4,.6),(31.9,57,4.30,.78),(35.84,59,4.16,.81),
(40,57,4.38,.87),(43.9,59,4.35,.85),(47.82,61,4.42,.92),(51.86,64,4.33,.87),(55.9,66,4.47,.87),(59.9,64,3.96,.92),
(64,61,4,.72),(68,57,4,.72),(72,54,4,.83),(76,56,4,.83),(80,59,4.12,.85),(84,64,3,1.03),
(88,57,4.35,1.03),(91.77,59,4.48,1.03),(95.86,61,4.48,1.14),(99.88,64,4.4,1.16),(103.94,66,4.25,1.22),(107.9,64,4.37,1.16),
(111.92,61,4.4,.88),(115.86,59,4.36,.79),(119.86,57,6.81,.76)]:
 choir(b,n,d,v,16<=b<32 or 64<=b<80)
 if 8<=b<16 or 88<=b<=120:
  choir(b,{57:64,59:66,61:69,64:69 if b<103 else 68,66:69}[n],d,v*.61)
np.save('score_halo.npy',halo)
def rewind(b,ns,d,v):
 t=np.arange(ix(d))/SR
 for sign in [-1,1]:
  x=0
  for n in ns:
   ph=h(n)*t*rng.uniform(.995,.999)+rng.random()
   x+=sint(ph+sign*.07)+.54*sint(2.01*ph)+.22*sint(2.997*ph)+.12*sint(4.05*ph)
  x=x*np.exp(-t*5.2/d)*ease(t/.036)*ease((t[-1]-t)/.24)
  reverse[ix(b)-len(t):ix(b),int(sign>0)]+=v*x[::-1]/np.sqrt(len(ns))
for b,ns,d,v in [(4,[64,68],1,.65),(8,[61,73,76],2,.74),(16,[61,64,66],2.5,.96),(24,[61,64,69],2.25,.66),(32,[61,64,66],1,.82),(40,[69,73,76],2.35,1.08),(48,[61,66],1,.6),(56,[61,66,69],1,.56),(64,[61,66,68],1.19,.94),(68,[61],.88,.86),(72,[57,61,66],1.28,.84),(76,[56,64],1.24,.71),(80,[59,64,66],1.25,.92),(87,[64,68,71,76],2.92,1.16),(96,[61,64],2,.76),(104,[61,64,66],1.34,.71),(112,[61,64,69],2.29,1),(120,[61,64,71],1.72,.94)]:rewind(b,ns,d,v)
np.save('score_reverse.npy',reverse)
