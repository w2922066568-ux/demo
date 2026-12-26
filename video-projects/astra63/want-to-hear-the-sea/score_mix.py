"""Stereo mix bus for First Light. Run score.py to build the instruments first."""
from pathlib import Path
import os,time
os.environ['OMP_NUM_THREADS']='1'
import numpy as np
from scipy import signal,ndimage
import soundfile as sf
os.chdir(Path(__file__).resolve().parent)
tic=time.perf_counter()
def log(*a): print(f'{time.perf_counter()-tic:5.2f}',*a,flush=True)
SR=48000
B=60/128
N=60*SR
rng=np.random.default_rng(6363)
S=np.load('score_stems.npz')
def db(x):return 20*np.log10(np.maximum(1e-9,x))
def rms(x):return np.sqrt(np.mean(x*x))
def ease(x):
 x=np.clip(x,0,1)
 return x*x*(3-2*x)
def filt(x,fc,kind='lowpass',order=2):
 return signal.sosfilt(signal.butter(order,fc,kind,fs=SR,output='sos').astype('f'),x,axis=0)
def blank():return np.zeros((N,2),dtype=np.float32)
def ix(b):return round(b*B*SR)
gains=dict(kick=.605,clap=.622,hat=.257,perc=.442,sub=.442,bass=.424,bed=.086,str=.19,keys=.331,lead=.74,arp=.35,bells=.259,blast=.464,fx=.21,wash=.117,halo=.153,reverse=.18)
send=dict(halo=.66,reverse=.31,clap=.21,hat=.10,perc=.25,bass=.09,bed=.29,str=.27,keys=.58,lead=.38,arp=.34,bells=.58,fx=.47,wash=.24)
ping=dict(keys=.21,lead=.167,arp=.31,bells=.27,perc=.152,fx=.085)
side=dict(halo=.60,reverse=.24,sub=.89,bass=.69,bed=.72,str=.75,keys=.29,lead=.29,arp=.45,bells=.21,blast=.38)
duck=np.zeros(N,dtype='f')
for b,v in S['onsets']:
 start=ix(b)
 a=max(0,start-430)
 z=start+ix(.788)
 t=(np.arange(a,z)-start)/SR/B
 env=(1-ease((t-.09)/.665))*ease((t+.018)/.017)
 duck[a:z]=np.maximum(duck[a:z],env*v)
duck=duck[:,None]
def ir(d,pr,lo,hi):
 t=np.arange(int(d*SR))/SR
 white=rng.normal(size=(len(t),2))
 e=np.exp(-6.7*t/d)*ease((t-pr)/.032)
 ir=white*e[:,None]
 ir/=np.sqrt((ir**2).sum(0))
 ir=filt(ir.astype('f'),(lo,hi),'bandpass')
 return ir
def rev(x,ir):
 n=ix(87)
 z=ix(88)
 y=signal.oaconvolve(x,ir,mode='full',axes=0)[:N]
 # keep the bell's own reverb
 q=n-1760
 y[q:z+34000]*=np.interp(np.arange(q,z+34000),[q,n,n+10000,z+34000],[1,0,.12,1])[:,None]
 return y
def delay(x):
 y=blank()
 for k in range(1,5):
  for j in range(2):
   d=ix(.75*k)+(j*2-1)*(312 if k%2 else 186)
   y[d:,j]+=x[:-d,(k+j)%2]*(.41**(k-1))*(1.14 if j==k%2 else .66)
 y=filt(y,(385,5120),'bandpass')
 y[ix(87)-1400:ix(87)]*=np.linspace(1,0,1400)[:,None]
 y[ix(87):ix(88)]=0
 return y
mix=blank()
wet=blank()
echo=blank()
for k,v in gains.items():
 x=(np.load('score_'+k+'.npy') if k in ['halo','reverse'] else S[k])*v
 if k=='kick':x=filt(x,26,'highpass')
 if k=='sub':
  x[ix(112):]*=np.interp(np.arange(N-ix(112)),[0,ix(8),ix(14),ix(16)-1],[.92,.75,.49,0])[:,None]
 if k in ['bed','str','lead','keys','bass','bells','arp']:
  x=filt(x,{'bed':152,'str':246,'lead':197,'keys':154,'bass':99,'bells':405,'arp':227}[k],'highpass')
 if k in ['hat','clap','fx']:x=filt(x,16300,'lowpass')
 if k=='keys': x=1.23*np.tanh(.85*x)
 if k in send:wet+=x*send[k]
 if k in ping:echo+=x*ping[k]
 if k in side:x*=1-duck*side[k]
 mix+=x
 log(k,*['%5.1f'%db(rms(x[ix(a):ix(b)])) for a,b in [(0,16),(16,40),(40,64),(64,87),(88,112),(112,128)]])
log('sends')
echo=delay(echo)
mix+=echo*(1-duck*.43)
wet+=echo*.53
hall=rev(wet,ir(3.57,.032,239,6980))
chamber=rev(wet,ir(1.04,.011,314,8450))
mix+=(hall*.96+chamber*.56)*(1-duck*.52)
log('summed')
# broad tilt, DC and infrasonics, then glue and soft peak control
mix=filt(mix,21,'highpass')
mix+=filt(mix,2710,'highpass')*.21+filt(mix,5700,'highpass')*.24
mix-=filt(mix,(345,839),'bandpass')*.096
mix+=filt(mix,(102,158),'bandpass')*.044
mix=filt(mix,18600,'lowpass',3)
mix*=np.interp(np.arange(N),[0,ix(2),ix(8),ix(16),ix(39),ix(40),ix(63),ix(64),ix(85),ix(87),ix(88),ix(111),ix(112),ix(120),ix(128)],[1.11,.96,1.07,1.01,1.04,1.12,1.12,.942,1.03,1.04,1.17,1.164,1.04,.994,.79])[:,None]
energy=(mix**2).mean(1)
env=np.sqrt(np.maximum(ndimage.uniform_filter1d(energy,size=4147),1e-8))
env=ndimage.maximum_filter1d(env,size=5119,origin=2110)
comp=1/np.maximum(1,env/.493)**.33
mix*=ndimage.uniform_filter1d(comp,size=4507)[:,None]
mix*=.629
log('premaster peak',db(np.max(np.abs(mix))),'RMS',db(rms(mix)))
mix=np.tanh(mix*.913)*1.118
peak=np.max(np.abs(mix),axis=1)
lim=np.minimum(1,.867/np.maximum(1e-6,ndimage.maximum_filter1d(peak,size=1123,origin=360)))
lim=ndimage.uniform_filter1d(lim,size=311)
mix*=lim[:,None]
mix[-53000:]*=(1-ease(np.linspace(0,1,53000)))[:,None]
mix[:50]*=np.linspace(0,1,50)[:,None]
for a,b in [(0,8),(8,16),(16,32),(32,40),(40,64),(64,80),(80,87),(87,88),(88,112),(112,120),(120,128),(0,128)]:
 x=mix[ix(a):ix(b)]
 f,p=signal.welch(x,SR,axis=0,nperseg=8192)
 bands=[20,43,80,140,260,530,1100,2200,5000,12000,17500]
 log('beats',a,b,'%.2f peak %.2f RMS %.3f corr'%(db(np.max(np.abs(x))),db(rms(x)),np.corrcoef(x.T)[0,1]),' '.join('%4d'%db(np.sqrt(p[(f>=lo)&(f<hi)].mean(1).sum()*(f[1]-f[0]))) for lo,hi in zip(bands,bands[1:])))
sf.write('score.wav',mix,SR,subtype='PCM_24')
log('mastered')

