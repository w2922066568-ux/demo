"""Half a Beat, an original solo piano and chamber score for Astra.
Build from this directory. DSP runs in Python using NumPy, SciPy, and libsndfile.
"""
import numpy as np
from scipy import signal,ndimage,interpolate
import soundfile as sf
import os,sys,time,subprocess
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
sr=48000
duration=60; N=sr*duration
B=.625
R=np.random.default_rng(19980826)
start=time.perf_counter()
def log(s):print(f"{time.perf_counter()-start:.2f}s",s,flush=True)
def lin(d):return np.arange(round(d*sr))/sr
def ix(b):return round(b*B*sr)
def H(m):return 440*2**((m-69)/12)
def env(x,a=.004,r=.05):return ramp(x/a)*ramp((x[-1]-x)/r)
def ramp(x):
 u=np.clip(x,0,1);return u*u*(3-2*u)
def decay(x,d):return np.exp(-x/d)
def s(t):return np.sin(2*np.pi*t)
def gauss(x):return np.exp(-x*x)
def freq(t,fp):return np.cumsum(fp)/sr
def noise(t,lo,hi,n=2):return unit(bp(R.normal(size=len(t)),lo,hi,n))
def bp(y,lo,hi,n=2):return signal.sosfilt(signal.butter(n,[lo,hi],'bandpass',fs=sr,output='sos'),y,axis=0)
def unit(y):return y/max(.0000001,np.std(y))
def peak(y):return y/max(.0000001,np.max(np.abs(y)))
def spread(y,p):
 if y.ndim==1:y=y[:,None]
 return y*np.sqrt(np.stack((1-p,1+p),axis=-1))
def db(x):return 20*np.log10(np.maximum(1.e-9,x))
def slow(t,hz):
 u=np.linspace(0,t[-1],int(3+t[-1]*hz))
 return interpolate.CubicSpline(u,R.normal(size=len(u)),bc_type='natural')(t)
def blank():return np.zeros((N,2),dtype='f4')
parts='felt motif bowed high bass whist pulse wood sea foley swell'.split()
stems={}
def write(b,y,v=1.,p=0.,bus='felt'):
 if bus not in stems:stems[bus]=blank()
 k=ix(b)
 x0=max(0,-k)
 x1=min(N-k,len(y))
 if x1>x0:stems[bus][k+x0:k+x1]+=spread(y[x0:x1],p)*v
def volcurve(t,ps):
 return np.interp(t,*np.array(ps).T)
def save(label):
 np.savez('music_'+label+'.npz',**stems)
 stems.clear()
 log(label)
# Hammer, bridge, sympathetic resonance and three subtly detuned strings
def felt(b,m,v=.8,d=3.3,bus='felt',offset=0,pan=0):
 t=lin(d)
 f=H(m)*2**(.000035*(m-64))
 u=v*R.uniform(.86,1.11)
 x=0
 hammer=[1.,.70,.51,.35,.22,.157,.04,.042,.06,.053,.04,.02,.02,.02,.017]
 det=R.uniform(.21,.51)
 damp=.5+(f/322)**.7*.35
 for i,a in enumerate(hammer,1):
  w=f*i*np.sqrt(1.+(.000076+abs(m-53)**2*.00000024)*i*i)
  tau=1/(damp+(.083+.039*f/257)*i**1.38)
  wire=w*t+.003*i*(1.-decay(t,.017))+i*R.uniform(.005,.037)
  stereo=.54*s(wire)+.31*s(wire+det*t*i+.016)+.15*s(wire-det*.73*t*i-.008)
  tim=1.27*gauss((w-225)/237)+.61*gauss((w-749)/256)+.39*gauss((w-1560)/1079)+.15
  amp=a*(1.67/(.95+.065*i*i*(f/264)**1.2/(.25+u)))
  if i==1:amp=(.76 if f<155 else 1.33 if f>360 else 1.12)
  x+=amp*(.63+.51*tim)*stereo*(decay(t,tau)*.66+.34*decay(t,2.54*tau))
 attack=env(t,.0082-.003*u,min(.57,d*.37))
 x*=attack
 x+=.182*noise(t,142,611)*decay(t,.031)*env(t,.0016)
 x+=.078*noise(t,1240,5200)*decay(t,.021)*env(t,.0012)
 x+=.04*noise(t,4070,8140)*decay(t,.018)*env(t,.0014)
 x+=.31*s((109.+.23*f)*t+.108)*decay(t,.021)*env(t,.0016)
 x+=.059*noise(t,90,548)*gauss((t-min(.51,d*.75))/.018)
 pos=np.clip((m-63)*.017+pan,-.67,.67)
 write(b+offset/B,x,u,pos,bus)
def broken(b,notes,v,gap=.5,d=2.8,extra=False):
 for j,n in enumerate(notes):
  if not n:continue
  felt(b+j*gap,n,v*[1.08,.71,.86,.6,1.,.64,.9,.81][j%8],d,offset=R.uniform(-.015,.021))
def veil(b,notes,v,gap=.029,d=3.,bus='felt'):
 for j,n in enumerate(notes):felt(b+j*gap,n,v*(1-.044*j),d,bus,offset=R.uniform(-.005,.006))
def piano():
 # Shoreline theme and interrupted phrases
 veil(0,[38,57,64,66],.45,.055,3.45)
 felt(.48,81,.61,3.75,'motif')
 felt(2,74,.69,3.74,'motif')
 felt(3.52,73,.54,2.93,'motif')
 veil(4,[37,52,57,64],.44,.032,3.55)
 felt(4.07,69,.71,2.75,'motif')
 felt(6.48,66,.53,2.3,'motif')
 felt(7,64,.42,2.3,'motif')
 for i,ch in enumerate([
 [38,45,54,57,62,64,57,69],[37,45,52,57,61,57,64,69],
 [35,42,50,57,61,62,66,64],[31,43,50,57,62,66,57,59],
 [30,42,50,57,62,64,66,69],[33,45,52,57,62,59,57,52],
 ]):broken(8+4*i,ch,[.49,.45,.57,.55,.63,.56][i])
 def theme(b,notes,v,d=2.79):
  for j,(o,n) in enumerate(notes):
   felt(b+o,n,v*(1-.14*(j%2)),d,'motif',offset=R.uniform(-.011,.016),pan=-.072)
 theme(8,[(0,69),(1,74),(2,76),(3,74),(4.5,73),(5.5,71),(6,69),(7.5,64)],.98)
 theme(16,[(0,66),(.95,69),(2,73),(2.5,74),(3.5,73),(4,71),(5.5,69),(6,66),(7.03,62)],.87)
 theme(24,[(0,69),(1,74),(2,76),(3,78),(4,76),(4.98,74),(5.5,71),(6,69),(7.48,64)],1.03)
 for i in [10,14,18,22,26,30]:
  felt(i+.068,[45,45,42,47,45,45][(i-10)//4],.28,2.68)
 veil(32,[35,54,57,62],.48,.04,3.65)
 theme(32,[(0,66),(.92,69),(3.,64)],.68,3.21)
 veil(36,[31,50,59,66],.41,.055,3.4)
 felt(38.5,62,.51,2.18)
 veil(40,[33,52,57,62],.44,.041,2.59)
 theme(40,[(0,69),(1,74),(2,76),(3,74)],.62,1.74)
 veil(44,[38,54,57,64],.35,.029,3.34)
 veil(48,[35,50,57,61],.35,.033,3.26)
 theme(48,[(0,66),(1.5,64),(2,62)],.55,2.0)
 veil(52,[38,54,57,64],.25,.031,2.23)
 for i,ch in enumerate([
 [31,43,50,57,62,69,66,74],[30,42,50,57,62,64,69,64],
 [28,40,47,54,59,62,66,71],[33,45,52,57,62,69,61,64]
 ]):
  broken(64+4*i,ch,.64,d=2.74)
  felt(64+4*i+.045,ch[0]+12,.42,2.5)
  felt(64+4*i+2.07,ch[2],.39,2.4)
 theme(64,[(0,74),(2,71),(3,69),(4,69),(6,74),(7,76),(8,78),(9,76),(10,74),(11.52,71),(12,69),(13.5,73),(14.5,76)],.77)
 veil(80,[38,45,54,64,69],.68,.023,3.48)
 theme(80,[(0,74),(1.52,69),(2,66)],.93)
 veil(84,[31,50,57,59,66],.44,.032,3.51)
 theme(84,[(0,71),(1.5,69),(2,64)],.68)
 veil(88,[38,45,54,57],.54,.03,3.47)
 theme(88.5,[(0,69),(1,74),(2,76),(3,74)],.85,2.89)
 veil(92,[38,50,57,66,69],.37,.046,2.4)
 felt(92.61,86,.32,2.07,pan=.24)
 save('keys')
if 'keys' in sys.argv:piano()
# Oral whistle driven by a single breath envelope and a continuous nonlinear pitch trajectory.
def whistle(b,notes,strength,style=1,pan=0):
 d=notes[-1][0]+notes[-1][2]
 t=lin(d*B); tw=t/B
 amp=np.zeros_like(t);pitch=np.full_like(t,notes[0][1]-1.55)
 air=np.zeros_like(t)
 # Closure at the lips attenuates the tonal core without stopping breath entirely.
 for j,(o,n,l) in enumerate(notes):
  u=(tw-o)*B; length=l*B
  short=length<.44
  nxt=notes[j+1][1] if j+1<len(notes) else n
  prev=notes[j-1][1] if j>0 else n-1.78
  glide=.068 if j==0 else .038 if short else .057
  sweep=ramp((u+.016)/glide)
  tone=n+(.104+.043*style)*np.sin(np.clip(u/length,0,1)*3.9)
  tone-=.17*gauss((u-.102)/.047)
  tone+=.078*gauss((u-.19)/.057)
  vibr=(.055+style*.081)*s(u*5.48+.073*s(.9*u+.27*j))*ramp((u-.21)/.29)
  tone+=vibr
  if j+1==len(notes):
   tone-=(.62+.78*style)*ramp((u-length+.128)/.126)
  else:
   tone+=.17*(nxt-n)*ramp((u-length+.066)/.063)
  pitch=pitch*(1-sweep)+tone*sweep
  fall=min(.157 if j+1==len(notes) else .124,length*.37)
  shape=ramp(u/(.056 if j==0 else .044))*ramp((length-u)/fall)
  shape*=.71+.18*gauss((u-.155)/.12)+.16*gauss((u-.35)/.19)
  amp+=shape*([1,.91,.9,.99,.82,.95,.83][j%7])*(1.+style*R.uniform(-.067,.045))
  air+=gauss((u-.034)/.033)
 pitch+=(.036+.026*style)*slow(t,13)+.014*slow(t,76)+.007*slow(t,442)
 if style>.5 and len(notes)==4:
  pitch+=1.93*gauss((tw-2.69)/.067)
 frequency=H(pitch)
 phase=freq(t,frequency)
 mod=1+.018*slow(t,135)+.042*slow(t,19)+.044*slow(t,8)
 breath=noise(t,882,3720)*.064+noise(t,3310,7840)*.033+noise(t,544,1930)*.027
 flut=s(phase+.00071*noise(t,87,955))+(.024+.008*s(.8*t))*s(2*phase+.09)+.013*s(3*phase+.24)
 x=(flut*amp*mod+breath*(.31+amp+.4*air))*env(t,.016,.086)
 write(b,x,strength,pan,'whist')
def voice():
 A=[(0,81,.9),(1,86,.95),(2,88,1.0),(3,86,.905)]
 # Prompt and answer.
 whistle(44,A,.87,.02,-.055)
 whistle(52,A,.84,.14,.035)
 whistle(60.5,A,.97,.96,-.046)
 whistle(64.5,[(0,83,.89),(1,81,1.41),(2.5,78,.46),(3,79,.82)],.93,.94,-.074)
 whistle(68.5,[(0,81,.94),(1,86,.87),(2,88,.96),(3,90,.9)],.88,1.08,.034)
 whistle(72.5,[(0,88,1.3),(1.5,86,.47),(2,83,1.29),(3.5,81,.45),(4,85,.92),(5,86,1.17),(6.5,88,.71),(7.5,86,2.6)],.92,.93,.041)
 for b,v in [(43.42,.4),(51.53,.32),(59.8,.8),(67.995,.31),(72.07,.36)]:
  t=lin(.247)
  x=noise(t,1480,6330)+.58*noise(t,230,1009)+.44*noise(t,620,3810)
  write(b,x*env(t,.14,.07)*(.74+.07*slow(t,14)),v*.072,-.1,'whist')
 save('voice')
if 'voice' in sys.argv:voice()
# Five-part bowed chamber ensemble. Staggered attacks, player-specific bow rates and formants.
def bow(b,m,d,v,p,lead=.31):
 t=lin(B*d+.46+lead)
 for player in range(3 if m>=54 else 2):
  f=H(m+R.uniform(-.093,.088))
  drift=.032*slow(t,2.1)+.019*slow(t,34)+.14*decay(t,.29)
  drift+=R.uniform(.086,.156)*s(R.uniform(4.55,5.48)*t+.13*slow(t,1.8)+R.random())*ramp((t-.12)/.36)
  w=f*(1+.0577*drift)+.56*noise(t,26,408)
  phase=np.cumsum(w)/sr+R.random()
  u=phase%1
  step=f/sr
  y=u*2.-1.+np.maximum(1-u/step,0)**2-np.maximum(1-(1-u)/step,0)**2
  y+=.07*noise(t,1760,7000)+.025*noise(t,109,3100)
  y=bp(y,79,7300)
  # Body, bridge hill and air resonance
  body=.97*bp(y,140,1190)+.28*bp(y,1970,3650)+.30*bp(y,440,618)+.24*bp(y,271,412)
  body+=.18*y-.31*s(phase)
  swell=.48+.5*ramp(t/(t[-1]*.76))
  g=env(t,R.uniform(.36,.89),.78)*(.93+.11*slow(t,2.3)+.02*slow(t,33))
  write(b-lead/B+.08*R.random(),body*g*swell,v,p+.21*(player-1),'bowed' if m<60 else 'high')
def basso(b,m,d,v):
 t=lin(d*B+.48)
 ph=H(m)*(t+.00079*s(t*.39))+.058*(1-decay(t,.051))
 y=s(ph)+.33*s(2*ph+.11)+.21*s(3*ph+.16)+.11*s(4*ph+.1)
 y+=.06*noise(t,92.,375)*decay(t,.13)
 write(b,y*env(t,.136,.67)*(.65+.39*decay(t,.53)),v,0,'bass')
def ensemble():
 for k,ch in enumerate([
 [38,45,54,64,66],[37,45,52,61,64],[38,45,54,62,66],[37,45,52,61,64],
 [35,42,50,57,66],[31,43,50,59,62],[30,42,50,57,69],[33,45,52,62,64],
 [35,42,50,57,62],[31,43,50,59,66],[33,45,52,57,64],[38,45,54,62,66],
 [35,42,50,57,61],None,None,None,[31,43,50,59,74],[30,42,50,57,69],
 [28,40,47,59,66],[33,45,52,59,64],[38,45,54,62,66],[31,43,50,59,62],
 [38,45,54,62,66]
 ]):
  if ch is None:continue
  v=[.15,.22,.31,.45,.57,.72,.86,.75,.28,.16,.25,.21,.17,0,0,0,.99,1.0,1.08,.94,.68,.43,.25][k]
  basso(k*4,ch[0],4,v)
  for j,n in enumerate(ch[1:]):
   bow(k*4,n,4,v*[1,.88,.78,.68][j],[.2,-.29,.53,-.49][j],.84 if k==16 else .36)
  if k in (6,7,16,17,18,19,20):
   bow(k*4,ch[-2]+12,4,v*.54,.37,.63)
 for bb,n,d,v in [(19,64,1.5,.43),(20.5,66,1.5,.49),(22,69,2,.46),(24,74,2,.67),(26,73,2,.72),(28,69,1.5,.58),(29.5,71,1.5,.62),(31,69,1.,.52),(64,67,2,.66),(66,69,2,.8),(68,74,2,.83),(70,76,2,.75),(72,78,2,.81),(74,79,1,.68),(75,78,1,.66),(76,76,2.7,.83),(78.7,73,1.3,.61),(80,74,4,.59)]:
  bow(bb,n,d,v,-.12,.43)
 save('ensemble')
if 'ensemble' in sys.argv:ensemble()
# Distant gulls, tideline foam, a breeze traversing a pair of spaced microphones
def wave(sec,d,v):
 t=lin(d)
 swell=env(t,.37*d,.62*d)
 bright=env(t,.24*d,.69*d)
 dark=unit(noise(t,69,249)+noise(t,81,175)*.45)
 pair=[]
 for j in range(2):
  close=noise(t,191,743)*(.65+.15*slow(t,5))
  crush=noise(t,497,1771)*(.47+.19*slow(t,11))
  foam=noise(t,1726,8840)*(.49+.14*slow(t,18))
  out=dark*swell*.53+close*swell+crush*bright+foam*bright
  out*=.66+.17*s(t*.37+.32*j)+.11*slow(t,2)
  pair.append(out)
 y=np.stack(pair,1)
 for j in range(round(d*81)):
  at=R.uniform(.04,.91)*d
  k=round(at*sr)
  u=lin(.06);freq=R.uniform(310.,2850.)
  bubble=s(freq*u*(1+.27*(1-decay(u,.018))))*env(u,.0009,.026)*decay(u,.006)
  y[k:k+len(u)]+=spread(bubble,R.uniform(-.94,.94))*bright[k]*R.uniform(.055,.48)
 write(sec/B,y,v,0,'sea')
def gull(sec,d,p,v,f):
 t=lin(d)
 shift=slow(t,14)*.031
 y=interpolate.PchipInterpolator([0,.14,.25,.69,.88,1],[.74,1.4,1.29,1.01,.84,.59])(t/t[-1])
 phase=np.cumsum(f*(y+shift))/sr
 a=s(phase)+.43*s(2*phase+.11)+.39*s(3*phase)+.2*s(4*phase+.18)
 a+=.16*noise(t,1100,3600)
 write(sec/B,a*(1.+.16*slow(t,22))*env(t,.14*d,.79*d),v,p,'foley')
def breeze():
 t=lin(5.16)
 h=env(t,1.96,2.73)
 gain=.48+.12*slow(t,4)+.04*slow(t,23)
 x=noise(t,210,510)*gain+.36*noise(t,570,1410)+.21*noise(t,1570,4160)
 low=noise(t,95,222)*.48
 y=x+.53*low+.14*noise(t,460,3110)
 y+=s(np.cumsum(382+63*s(t*.18)+22*slow(t,2.1))/sr)*.15
 pan=-.94+1.88*ramp((t-.94)/3.05)
 write(14.67/B,spread(y*h,pan),1.35,0,'sea')
def click(b,v=1,accent=1):
 t=lin(.157)
 f=1216.66*accent
 body=(s(t*f+.219*(1.-decay(t,.0016)))+.46*s(t*f*1.52+.049)+.31*s(t*f*2.63))*decay(t,.009)
 wood=.46*s(t*f*.36+.21)*decay(t,.026)+.97*noise(t,1350,8700)*decay(t,.008)
 write(b,(body+wood)*env(t,.00044,.036),v,.11 if b%2 else -.12,'wood')
def pulse(b,v,primary=True):
 t=lin(.409)
 if primary:
  y=s(64*t+.6*(1.-decay(t,.023))+.207*(1.-decay(t,.0014)))+.38*s(131*t+.7*(1.-decay(t,.035)))
  y+=.24*noise(t,178,947)*decay(t,.018)+.17*noise(t,603,6777)*decay(t,.004)
  y*=env(t,.0016,.084)*decay(t,.093)
 else:
  y=.53*s(177*t+.4*(1.-decay(t,.009)))+.31*s(268*t)+.53*noise(t,376,2380)
  y+=.21*noise(t,3670,8940)
  y*=env(t,.0016,.099)*decay(t,.051)
 write(b,y,v,0,'pulse')
def tick(b,v,p):
 t=lin(.088)
 y=noise(t,3950,10700)*.35+.39*noise(t,1973,5810)
 y*=env(t,.004,.059)*decay(t,.024)
 write(b,y,v,p,'pulse')
def camera(b,v):
 for u,d,f,p in [(0,.013,338,-.31),(.012,.008,1750,-.43),(.065,.022,433,-.215),(.077,.007,1889,-.19),(.086,.011,741,-.29)]:
  t=lin(.092)
  y=s(f*t)+.72*s(f*1.27*t)+.67*noise(t,541,9710)
  write(b+u/B,y*env(t,.00029,.036)*decay(t,d),v,p,'foley')
def effects():
 for data in [(0.,4.76,.57),(3.1,3.9,.46),(9.26,5.53,.74),(11.61,5.83,1.37),(13.06,4.98,.81),(16.17,4.9,.92),(19.14,5.23,.77),(22.4,4.11,.42),(25.,3.37,.36),(30.,3.2,.31),(37.6,5.9,.71),(40.06,4.42,.96),(42.1,5.82,.81),(45.6,5.1,.86),(49.21,5.93,.79),(52.63,4.3,.54),(55.42,4.43,.76)]:
  wave(*data)
 breeze()
 for b in range(43,65):
  click(b, .33 if b==43 else .65 if b in (44,52) else .77 if b in (56,60) else .59 if 56<=b<64 else .44,1.18 if b%4==0 else 1.)
 for b in range(8,32):
  if b%4==0:pulse(b,.38 if b<16 else .84)
  if b%4==2:pulse(b,.24 if b<16 else .43,False)
  if b>15:tick(b+.5,.30,R.uniform(-.5,.5))
 for b in range(64,80):
  if b%4==0:pulse(b,.96)
  if b%4==2:pulse(b,.47,False)
  if b%4==3:pulse(b+.46,.38)
  tick(b+.5,.34,R.uniform(-.5,.5))
  tick(b+.75,.13,R.uniform(-.52,.52))
 pulse(80,.71);pulse(88,.52)
 camera(.17,.84);camera(80.07,.32)
 gull(13.09,.697,-.46,.068,991)
 gull(13.792,.48,-.42,.047,1052)
 gull(14.91,.609,.42,.044,908)
 gull(50.11,.81,.54,.041,847)
 gull(50.94,.678,.57,.022,914)
 for end,d,v in [(5,1.19,.35),(12.5,2.32,.68),(20,1.46,.4),(25,1.06,.27),(35,.96,.19),(40,2.21,1.),(50,1.71,.33),(55,1.32,.36)]:
  t=lin(d)
  p=H(74)*t+R.random()
  y=.66*s(p)+.5*s(p*1.005)+.42*s(1.497*p)+.4*s(2.001*p)+.47*noise(t,379,3430)
  y*=env(t,d*.77,.116)*(t/d)**1.76
  write((end-d+.047)/B,y,v,.06,'swell')
 # Fine-grained tape transport and light mechanical rattle 
 t=lin(60)
 a=noise(t,900.,7600.)*.005+noise(t,147.,579.)*.009
 a+=.004*s(50.1*t)+.001*s(99.96*t)
 write(0,a*env(t,.09,.83),1.,0,'foley')
 for sec in np.arange(.23,3.51,.0476):
  tick(sec/B,.078*(1.-sec/4.),-.28)
 save('fx')
if 'fx' in sys.argv:effects()
def ir(d,pre,lo,hi,early):
 t=lin(d)
 arrival=ramp((t-pre)/.085)*decay(t-pre,d/7.6)
 impulse=R.normal(size=(len(t),2))*arrival[:,None]
 impulse/=np.sqrt((impulse**2).sum(0))
 impulse=bp(impulse,lo,hi)
 for j,(offset,level) in enumerate([(.012,.23),(.018,.18),(.023,.17),(.031,.145),(.046,.139),(.062,.117),(.067,.112),(.09,.092)]):
  impulse[round(sr*offset),j%2]+=level*early
  impulse[round(sr*(offset+.0034)),1-j%2]+=level*.67*early
 return impulse.astype('f4')
def reverb(x,response):
 return signal.oaconvolve(x,response,axes=0)[:len(x)]
def level(y):
 return np.sqrt(np.mean(y.reshape(240,-1)**2,axis=1))
def mix():
 for name in ('keys','voice','ensemble','fx'):
  stems.update(dict(np.load('music_'+name+'.npz')))
 # Level targets in a quarter-second, before sends
 plan={
 'felt':(.068,.65,.48),'motif':(.079,.55,.58),
 'whist':(.079,.33,.56),
 'bowed':(.062,.39,.67),'high':(.068,.38,.63),'bass':(.052,.08,.24),
 'wood':(.021,.26,.08),'pulse':(.074,.42,.18),
 'sea':(.031,.27,.09),'foley':(.011,.38,.32),'swell':(.033,.42,.81)}
 master=blank(); near=blank(); far=blank()
 for name,(vol,small,large) in plan.items():
  x=stems[name]
  if name=='whist':
   x=bp(x,614,6510).astype('f4')
   x[ix(64):ix(80)]*=1.12
  if name in ('felt','motif'):
   x=bp(x,56,6610,1).astype('f4')
  if name=='foley':
   x[:ix(2)]*=np.interp(lin(2*B),[0,.82,1.22],[.142,.142,1.])[:,None]
  active=level(x)
  reference=np.percentile(active[active>.0001],95)
  x=x*(vol/reference)
  if name=='foley':
   x*=np.interp(lin(60),[0,.8,1.,12.,12.4,15.8,16.2,49.6,50.,50.185,50.29,51.95,52.3],[.77,.77,1.,1.,.51,.51,1.,1.,.28,.28,.44,.44,1.])[:,None]
  if name=='sea':
   x[ix(23):ix(32)]*=1.+.19*env(lin(9*B),.79,.89)[:,None]
  master+=x;near+=x*small;far+=x*large
  log((name,round(float(np.max(np.abs(x))),3),round(float(x.std()),3)))
 master+=reverb(near,ir(.86,.007,98,7810,1))
 master+=reverb(far,ir(3.79,.034,173,5320,.27))
 log("room")
 master=bp(master,34,18400).astype('f4')
 lev=np.sqrt(ndimage.uniform_filter1d(np.mean(master*master,1),size=round(sr*.23)).clip(1.e-8))
 gain=np.minimum(1.,(.112/lev)**.44)
 gain=ndimage.uniform_filter1d(gain,size=round(sr*.089))
 master*=gain[:,None]*1.41
 master*=env(lin(60),.018,.78)[:,None]
 ceiling=np.max(np.abs(master),axis=1)
 look=ndimage.maximum_filter1d(ceiling,size=6500,origin=1820)
 safety=ndimage.uniform_filter1d(np.minimum(1,.874/np.maximum(.001,look)),size=2199)
 master*=safety[:,None]
 log(('gain reduction',db(safety.min()),'peak',db(np.max(abs(master))),'rms',db(master.std())))
 print([round(float(db(x)),1) for x in np.sqrt(np.mean(master.reshape(24,-1)**2,1))])
 sf.write('music.wav',master,sr,subtype='PCM_24')
if 'mix' in sys.argv:mix()
if len(sys.argv)==1:
 for section in ('keys','voice','ensemble','fx','mix'):
  subprocess.run([sys.executable,__file__,section],check=True)
