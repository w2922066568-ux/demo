"""Astra 6.3 | First Light, an original stereo score. 128 BPM, 32 bars, F#m -> A.
All instruments, resonators, transition sounds and reverbs are synthesized here.
Run from the studio environment to rebuild score.wav.
"""
import os,time
os.environ['OMP_NUM_THREADS']='1'
from pathlib import Path
import numpy as np
from scipy import signal,ndimage
import soundfile as sf
os.chdir(Path(__file__).resolve().parent)
tic=time.perf_counter()
def log(*args): print(f'{time.perf_counter()-tic:5.2f}',*args,flush=True)
SR=48000
B=60/128
N=60*SR
rng=np.random.default_rng(6363)
pi=np.pi
tau=2*pi
def tline(d):return np.arange(round(d*SR))/SR
def h(m):return 440*2**((m-69)/12)
def db(x):return 20*np.log10(np.maximum(1e-9,x))
def rms(x):return np.sqrt(np.mean(x*x))
def unit(x): return x/(rms(x)+1e-8)
def nrm(x): return x/(np.max(np.abs(x))+1e-8)
def ease(x):
 x=np.clip(x,0,1)
 return x*x*(3-2*x)
def ar(t,a=.004,r=.01):return ease(t/a)*ease((t[-1]-t)/r)
def filt(x,fc,kind='lowpass',order=2):
 return signal.sosfilt(signal.butter(order,fc,kind,fs=SR,output='sos'),x,axis=0)
def noise(t,lo,hi,ord=2):
 return unit(filt(rng.normal(size=len(t)),(lo,hi),'bandpass',ord))
def sint(x):return np.sin(tau*x)
def stereo(x,pan):
 if x.ndim==1:return x[:,None]*np.sqrt([1-pan,1+pan])
 return x*np.sqrt([1-pan,1+pan])
def blank():return np.zeros((N,2),dtype=np.float32)
parts='kick clap hat perc sub bass bed str keys lead arp bells blast fx wash'.split()
M={k:blank() for k in parts}
def put(key,b,x,v=1,p=0):
 j=round(b*B*SR)
 if j+len(x)<0 or j>N:return
 a=max(0,-j); z=min(len(x),N-j)
 M[key][j+a:j+z]+=stereo(x[a:z],p)*v

# low note and close/open keyboard voicings
pitches={
'F':(30,[45,52,56,61,66],[57,61,64,68,73]),
'Fe':(28,[45,52,54,61,66],[57,61,64,66,73]),
'D':(26,[45,52,54,61,66],[57,61,64,66,73]),
'E':(28,[47,52,56,59,66],[56,59,64,66,71]),
'S':(28,[47,52,57,59,66],[57,59,64,66,71]),
'A':(33,[45,52,56,61,64],[56,59,61,64,69]),
'C':(37,[45,52,57,61,64],[57,59,61,64,69]),
'Cm':(37,[44,52,56,59,64],[56,59,61,64,68]),
'B':(35,[47,54,57,61,64],[54,57,61,64,69]),
}
prog='F Fe D S F D C E D E D E F C D E F Fe D Cm B S D E F C D E A C A A'.split()

# Drum kit. The low end has identical phase on every downbeat.
def drumkick():
 t=tline(.41)
 p=46.3*t+1.14*(1-np.exp(-66*t))+.31*(1-np.exp(-480*t))+.61*(1-np.exp(-14*t))
 main=np.sin(tau*p)*np.exp(-3.4*t)*ar(t,.00065,.145)
 knock=np.exp(-t*38)*(.19*np.sin(tau*p*2+.3)+.075*np.sin(tau*p*3))
 snap=ar(t,.00018,.29)*(.19*noise(t,2400,12500)*np.exp(-790*t)+.125*noise(t,680,3900)*np.exp(-255*t))
 return nrm(np.tanh(1.6*(main+knock+snap))*ar(t,.00016,.025))
drk=drumkick()
onsets=[]
def kick(b,v=1):
 put('kick',b,drk,v)
 onsets.append((b,v))
def clap(b,v=1,fill=False):
 t=tline(.42)
 p=174*t+.85*(1-np.exp(-t*107))
 body=(sint(p)+.4*sint(1.55*p)+.21*sint(p*2.21))*np.exp(-t*22)*ar(t,.0008)
 stick=.19*noise(t,4100,13000)*np.exp(-t*124)
 pair=[]
 for i in range(2):
  taps=0
  for d in [0,.009,.016,.026]:
   tt=t-d-rng.uniform(-.001,.001)
   taps+=ease(tt*2800)*np.exp(-np.maximum(tt,0)*(21 if d>.018 else 180))
  splash=.30*noise(t,870,2150)*taps+.16*noise(t,3500,12000)*np.exp(-t*16)
  x=.81*body+stick+splash*(.55 if fill else 1)
  pair.append(np.tanh(x*1.53)*ar(t,.00042,.08))
 put('clap',b,np.stack(pair,1),v)
def hat(b,v=1,op=False,p=0):
 t=tline(.32 if op else .093)
 metal=0
 for f in [367,485,557,700,919,1207]:
  metal+=np.sign(np.sin(tau*(rng.uniform(0,1)+f*1.63*t)))
 metal=unit(filt(metal,[6700,15600],'bandpass'))
 x=metal*.34+noise(t,7100,14500)+.23*noise(t,3900,7400)
 env=np.exp(-t*rng.uniform(.88,1.12)*(13 if op else 64))
 put('hat',b,x*env*ar(t,.00048,.03)*.49,v,p)
def foley(b,k,v=.5,p=0):
 t=tline(.18)
 f=[430,680,860,1290,1640][k]
 x=(sint(f*t+.42*(1-np.exp(-150*t)))+.6*sint(f*1.61*t)+.55*sint(f*2.04*t)+.63*noise(t,f*1.4,f*3.6))*np.exp(-t*(47+8*k))
 put('perc',b,np.tanh(x)*ar(t,.00031,.05),v,p)
def tom(b,n,v,p):
 t=tline(.41)
 x=(sint(h(n)*t+.56*(1-np.exp(-t*130)))+.3*sint(h(n)*t*1.51)+.18*noise(t,730,4300)*np.exp(-180*t))
 put('perc',b,np.tanh(x*1.5)*np.exp(-9*t)*ar(t,.0003,.105),v,p)

for b in (0,2,4,6,8,9,10,11,12,13,14):
 kick(b,.52 if b<8 else .64)
for b in [10,12,14,15,15.25,15.5]:hat(b,.15+.11*(b-10),False,.32)
for b in [15.5,15.75]:clap(b,.46 if b==15.5 else .69,True)
for i in range(4,28):
 a=4*i
 if 16<=i<=21:continue
 drop=10<=i<=15 or i>=22
 for j in ([0,1,2] if i in [9,15,27] else range(4)):kick(a+j,1 if drop else .90)
 for j in [1,3]:
  if j==3 and i in [9,15,27]: continue
  clap(a+j+.009,1 if drop else .8)
 for j in range(16):
  if j>=12 and i in [9,15,27]:break
  if j%4==2:hat(a+j*.25,.81 if drop else .69,True, .17)
  elif j%4==0:hat(a+j*.25,.31,False,-.15)
  elif drop or i>=6: hat(a+j*.25+.023,rng.uniform(.18,.39) if j%4==1 else .45,False,-.39)
 for j,k in ([(3,1),(6,3),(10,0),(15,2)] if i%2 else [(1,2),(4,3),(7,1),(11,2)]):
  if j>=12 and i in [9,15,27]:continue
  foley(a+j*.25+.018,k,.32 if drop else .45,rng.uniform(-.7,.7))
 if i in [7,11,13,23,25]:clap(a+3.775,.29,True)
 if i in (9,15,27):
  for j in range(4):tom(a+3+.25*j,[52,49,47,42][j],.89-.04*j,.54-.34*j)
for i in range(16,20):
 a=4*i
 for j in ([0,1.75,3.5] if i%2==0 else [0,.75,2.75,3.5]):kick(a+j,.92 if j==0 else .79)
 clap(a+2,.88)
 for j in range(16):
  if j%2 or j in [6,10]: hat(a+j*.25+(.025 if j%2 else 0),rng.uniform(.22,.46),j==6,.55*sint(j*.2))
 for j in [0,3,5,7,9,11,12,14]:foley(a+.25*j+.012,j%5,.43,.61*sint(j*.31))
 if i%2:
  for j in range(6):hat(a+3.25+j*.125,.24+j*.09,False,-.48+j*.16)
for b in (80,81,82,83,84,85,86):kick(b,.84)
for b in np.arange(80.,87,.125):
 if b<82 and b%.5:continue
 if b<85 and b%.25:continue
 f=(b-80)/7
 clap(b,.225+.52*f+(.13 if b%1==0 else 0),True)
 hat(b,.18+.41*f,False,.5*sint(f*2))
for b in [112,114,116]:kick(b,.77-.10*(b-112))
log('drums')

# The keyboard, shimmering logo chimes, plucked arpeggiator, portamento lead.
def key(b,n,v=1,p=0,d=1.85,kind='keys',glide=0):
 f=h(n)
 t=tline(d)
 if kind=='keys':
  x=0
  for k,amp in enumerate([1,.43,.41,.2,.22,.14,.04,.063,.02,.019,.02],1):
   w=f*k*np.sqrt(1+.00023*k*k)
   x+=amp*(sint(w*t+.13*k)+.6*sint(w*1.0021*t+.10*k))*np.exp(-t*(1.9+.44*k+f*.00079))
  x+=.12*noise(t,680,3560)*np.exp(-120*t)
  x=np.tanh(.6*x)*ar(t,.0026,min(d*.35,.32))
 elif kind=='bells':
  x=0
  for k,a,u in [(1,1,1),(1.002,.45,1.44),(2.003,.31,2.7),(3.002,.09,2.4),(4.17,.18,4.5),(5.44,.085,7),(7.604,.09,7.5)]:
   x+=a*sint(f*t*k)*np.exp(-1.7*u*t)
  x=x*.62*ar(t,.0029,min(d*.34,.31))
 elif kind=='arp':
  x=sint(f*t+.25*sint(f*t*2)*np.exp(-22*t)+.044*sint(f*t)*np.exp(-7*t))
  x+=.48*sint(f*1.006*t+.04)+.27*sint(f*2.003*t)*np.exp(-t*12)+.25*sint(f*.501*t)
  x=x*.53*np.exp(-t*(8.4+f*.0016))*ar(t,.0019,.075)
 else:
  # Curved pitch entrances and a late gentle vibrato.
  phase=f*(t+glide*.018*(1-np.exp(-t/.018))+.000123*ease((t-.046)/.14)*sint(5.15*t))
  def osc(detune):
   y=phase*(1+detune)
   return (sint(y)+.34*sint(2*y+.08)+.22*sint(3*y+.04)+.28*sint(y*.5)+.115*sint(4*y+.12)+.082*sint(5*y)+.079*sint(6*y+.12)+.036*sint(7*y))
  mid=osc(0)*.60
  sides=[]
  for det in [-1,1]:
   x=mid+osc(.004*det)*.28+osc(-.009*det)*.19+.12*sint(phase*1.002+det*.14)
   x+=.22*sint(2*phase+.19*sint(2.99*phase))*np.exp(-26*t)
   x=.74*np.tanh(.98*x)*ar(t,.009,min(.106,d*.45))*(.66+.34*np.exp(-18*t))
   sides.append(x)
  x=np.stack(sides,1)
 put(kind,b,x,v,p)

def logo(start,variant,vol):
 # Ascending triad with an added sixth, a suspended answer.
 seq=[(0,69),(.75,73),(1.5,76),(2,78),(3.5,76)]
 if variant==1:seq=[(0,69),(.75,73),(1.5,76),(2,78),(3.5,81),(5,80),(6,76)]
 if variant==2:seq=[(0,69),(.5,73),(1,76),(1.5,78),(2,81)]
 for j,(o,n) in enumerate(seq):
  key(start+o,n,vol*(1 if j==0 or j==3 else .82),-.21+j*.062,3.2)
  key(start+o+.012,n+12,vol*.47, .39-j*.129,2.38,'bells')
logo(0,0,1.15)
logo(8,1,.97)
logo(120,2,1)
key(4,68,.82,.14);key(5.5,66,.69,-.15);key(6,61,.83,.04)
for i in [0,2,3,4,5,6,7,8,9,16,18,20,28,29,30]:
 root,voicing,top=pitches[prog[i]]
 for j,m in enumerate(voicing):
  key(4*i+j*.029,m,.78 if i<4 or i>=28 else .50,-.3+.129*j,2.8)
for b,n in [(112,76),(113.5,73),(114,71),(115.5,69),(116,64),(117.5,68),(118,69)]:
 key(b,n,1,-.035,2.91)
 key(b,n+12,.38,.29,2.08,'bells')
for i in range(4,28):
 if 16<=i<=21:continue
 root,low,high=pitches[prog[i]]
 drop=10<=i<=15 or i>=22
 for j in range(16):
  if j>11 and i in (9,15,27):continue
  if i<6 and j%2:continue
  if drop and j%2 and i<22:continue
  n=high[[1,2,4,3,2,1,0,2,3,1,2,4,3,2,0,1][j]]
  if j in (2,10,14) and i%2:n+=12
  v=([.67,.33,.92,.46,.54,.34,.81,.47][j%8])*(.69 if drop else 1)
  key(i*4+j*.25+(.016 if j%2 else 0),n,v,.63*sint(.151*j+.08*i),.48,'arp')
 if i in (4,6,8):
  for o,n in [(0,high[1]),(.75,high[3]),(1.5,high[4]),(2.0,high[3]),(3.5,high[2])]:
   key(i*4+o,n+12,.65, .15*sint(o),1.35,'bells')
   key(i*4+o,n,.85,.02,1.54)
 elif i in (5,7,9):
  for o,n in [(.0,high[0]),(1.5,high[1]),(2,high[2])]:
   key(4*i+o,n,.78,-.21,1.18)
for i in range(16,22):
 notes=pitches[prog[i]][2]
 for j in range(16):
  if j>=12 and i==21:break
  if j not in [0,3,6,8,11,14] and i<20:continue
  n=notes[[0,1,3,2,4,3,1,2,0,1,3,2,4,3,1,2][j]]+(12 if j%2 else 0)
  key(4*i+.25*j,n,.89,.61*sint(j*.29),.42,'arp')
  if j in [0,6,11]:key(4*i+.25*j,n,.51,.36*sint(i*.2),.76,'bells')
# The same phrase returns a sixth higher on the final cadential figure.
phrases=[
[(0,69,.66),(.75,73,.63),(1.5,76,.41),(2,78,1.15),(3.5,76,.42)],
[(0,71,1.25),(1.5,68,.45),(2,71,.68),(2.75,76,.69),(3.5,78,.42)],
[(0,73,.68),(.75,76,.61),(1.5,78,.37),(2,81,1.03),(3.25,76,.61)],
[(0,73,1.2),(1.5,71,.35),(2,69,.65),(2.75,73,1.09)],
[(0,69,.62),(.75,73,.61),(1.5,76,.38),(2,78,.67),(2.75,76,.42),(3.25,78,.62)],
[(0,80,.63),(.75,78,.59),(1.5,76,1.54)]
]
for start in (10,22):
 for j,phrase in enumerate(phrases):
  if j==4 and start==22:phrase=[(0,78,.66),(.75,76,.64),(1.5,78,.41),(2,81,.72),(2.75,83,1.09)]
  if j==5 and start==22:phrase=[(0,80,1.21),(1.5,78,.4),(2,76,1.39)]
  for ii,(o,n,d) in enumerate(phrase):
   b=4*(start+j)+o
   v=1 if d>.68 else .90
   key(b,n, v*(1 if start==22 else .93),0,B*d+.087,'lead',-.078 if o in [0,2] else -.025)
   key(b+.013,n-12,.65,-.16, .52)
   key(b,n+12,.42 if start==22 else .32,.15,.83,'bells')
   if start==22 and d>.64:key(b+.032,n-12,.39,.22,B*d+.060,'lead')
log('melody')
# PolyBLEP strings. Each section crosses into the following chord.
def ramp(phase,f):
 x=phase-np.floor(phase)
 d=f/SR
 return x*2-1+np.maximum(1-x/d,0)**2-np.maximum(1-(1-x)/d,0)**2
def strings(b,ch,d,amp,wide,att,rel):
 t=tline(d*B+rel)
 root,low,top=pitches[ch]
 notes=top if wide else low
 pair=[]
 for s in [1,-1]:
  x=0
  for j,n in enumerate(notes):
   f=h(n)
   center=f*(t+.00031*sint(rng.uniform(.3,.9)*t+rng.random()))
   y=0
   for k in [-1,0,1]:
    p=center*(1+(k*.0067+s*.0025)*rng.uniform(.78,1.18))+rng.random()
    y+=ramp(p,f)
   x+=(y+.54*sint(center))*[1.19,1.05,1,.78,.68][j]*(.82+.18*sint(.62*t+j*.17+s*.1))
  pair.append(x)
 x=np.stack(pair,1)
 if wide:
  phase=t/B
  pulse=sum(.14*ease((phase-o)/.012)*np.exp(-8*np.maximum(0,phase-o)) for o in [.02,.75,1.5,2,2.75,3.5])
  swell=.43+.19*ease(t/1.64)+.31*np.exp(-6*t)+pulse
  x=filt(x,900)*(1-swell[:,None])+filt(x,5980)*swell[:,None]
  x=filt(x,235,'highpass')*ar(t,att,rel)[:,None]*(.79+pulse[:,None])
 else:
  swell=.13+.49*ease(t/2.1)
  x=filt(x,420)*(1-swell[:,None])+filt(x,1880)*swell[:,None]
  x=filt(x,135,'highpass')*ar(t,att,rel)[:,None]
 put('str' if wide else 'bed',b,x,amp)
for i,ch in enumerate(prog):
 leadin=.06 if i else 0
 if i==22: leadin=0
 bb=4*i-leadin
 a=.86 if i<4 else (.69 if 16<=i<20 else 1.0)
 strings(bb,ch,4,a if i<31 else .62,False,.22 if i!=0 else .114,.74)
 if i in range(10,16) or i in range(22,28):
  strings(bb,ch,4 if i%6!=3 else 3.08,1 if i>=22 else .80,True,.047,.29)
 elif i in (2,3,8,9,20,21,28,29):
  strings(bb,ch,4,[.25,.36,.44,.57,.46,.67,.62,.38][[2,3,8,9,20,21,28,29].index(i)],True,.51,.54)
log('strings')

# Bass split into a clean sine-driven foundation and a staccato, 
# harmonic-rich upper layer with considerably more stereo information.
def sub(b,n,d,v):
 t=tline(d*B)
 p=h(n)*(t+.0027*(1-np.exp(-t*66)))
 x=sint(p)+.33*sint(p*2+.02)+.11*sint(p*3+.031)
 put('sub',b,np.tanh(1.14*x)*ar(t,.013,.057),v)
def reese(b,n,d,v,depth=0):
 t=tline(d*B)
 p=h(n)*(t+.0028*(1-np.exp(-t*152)))
 pair=[]
 for k in [-1,1]:
  q=p*(1+.004*k)
  x=ramp(q*2,h(n)*2)+.73*ramp(p*2*(1-.008*k)+.27,h(n)*2)+.55*ramp(p*4+.14,h(n)*4)
  x=filt(np.tanh(x*1.2),113,'highpass')
  sweep=np.exp(-13*t)*.68+.12+.21*depth
  x=filt(x,397)*(1-sweep)+filt(x,2390)*sweep
  x+=.36*sint(2*p+.03*sint(p*3))
  pair.append(x*ar(t,.004,.046)*(.65+.35*np.exp(-10*t)))
 put('bass',b,np.stack(pair,1),v)
for i,ch in enumerate(prog):
 a=4*i
 n=pitches[ch][0]
 if i<4 or i>=28:
  sub(a,n,4,.64 if i<=3 else [1,.74,.56,.27][i-28])
  if i in (2,3,28):reese(a,n,4,.43)
 elif 16<=i<20:
  for j,du in ([(0,1.34),(1.75,.62),(2.75,.35),(3.5,.49)] if i%2==0 else [(0,.49),(.75,.9),(2,.47),(2.75,.43),(3.5,.49)]):
   sub(a+j,n,du,.97)
   reese(a+j,n,du,1.2,1)
 elif i in (20,21):
  sub(a,n,4,.92)
  for j in range(8 if i==20 else 6):reese(a+j*.5,n,.46,.97,.91)
 else:
  drop=i>=10
  sub(a,n,4 if i not in (9,15,27) else 3.07,1.05 if drop else .94)
  for j,du,octave in [(0,.38,0),(.5,.39,0),(1.25,.22,1),(1.5,.44,0),(2,.24,0),(2.5,.44,0),(3.25,.24,1),(3.5,.38,0)]:
   if j>3 and i in (9,15,27):continue
   reese(a+j,n+octave*12,du,(1 if not octave else .63)*(.93 if drop else .75))
log('bass')

# Air & transient effects
def whoosh(end,d,v,sign=1):
 t=tline(B*d)
 u=t/(B*d)
 # A pitched comb in a broadband sweep.
 pair=[]
 for k in [-1,1]:
  freq=100*44**u
  wave=noise(t,180,10700)
  f=np.cumsum(freq)/SR
  sweep=sum(sint(f*(1+.029*i+k*.008)+rng.random()) for i in range(1,8))*.13
  x=noise(t,140,700)*(1-u)+wave*u+sweep+.23*noise(t,4600,14300)
  x*=u**1.85*ar(t,.008,.029)
  pair.append(x if sign==1 else x[::-1])
 put('wash',end-(d if sign==1 else 0),np.stack(pair,1),v)
def impact(b,n,v):
 t=tline(2.1)
 f=h(n)
 phase=f*t+1.5*(1-np.exp(-16*t))+.79*(1-np.exp(-87*t))
 body=np.tanh(1.33*sint(phase)+.45*sint(2*phase))*np.exp(-2.85*t)*ar(t,.0028,.64)
 put('blast',b,body,v)
 pair=[]
 for j in [-1,1]:
  x=.68*noise(t,220,430)*np.exp(-t*6.4)+.34*noise(t,370,2890)*np.exp(-t*3.4)
  x+=.45*noise(t,5000,13300)*np.exp(-t*3.6)+.21*noise(t,1600,13500)*np.exp(-t*1.58)
  x+=.28*noise(t,540,8000)*np.exp(-130*t)
  pair.append(x*ar(t,.00041,.6))
 put('fx',b,np.stack(pair,1),v)
def glints(start,d,v,notes,qty):
 for j in range(qty):
  offset=rng.random()**1.5*d
  t=tline(rng.uniform(.07,.39))
  f=h(int(rng.choice(notes))+12*int(rng.integers(1,3)))*rng.uniform(.996,1.004)
  x=(sint(f*t)+.51*sint(1.501*f*t)+.41*sint(2.13*f*t)+.39*noise(t,4500,13100))*ar(t,.00058,t[-1]*.7)*np.exp(-t*24)
  put('fx',start+offset,x,v*rng.uniform(.21,.75)*(1-.55*offset/d),rng.uniform(-.9,.9))
def passer(b,d,v,f,pan):
 t=tline(d*B)
 u=t/(d*B)
 phi=f*(t+6.8*(1-np.exp(-10*u))*(d*B)/10)
 x=ar(t,.035,.024)*np.exp(-u*3.5)*(sint(phi)+.5*sint(phi*1.51)+.63*noise(t,680,3720))
 put('fx',b,np.stack([x*(1-u),x*u],1)[:,::pan],v)
for b,v in [(0,1),(8,.63),(16,.95),(24,.47),(32,.52),(40,1.19),(48,.6),(56,.51),(64,.86),(72,.51),(80,.63),(88,1.46),(96,.69),(104,.76),(112,1.13),(120,.56)]:
 impact(b,pitches[prog[b//4]][0],v)
for b,d,v in [(0,2,.44),(8,1.4,.39),(16,2,.73),(24,1,.37),(32,1.5,.42),(40,4,.98),(48,1,.41),(56,.83,.36),(64,1.7,.74),(72,1.5,.52),(80,4,.77),(87,7,1.41),(96,1.5,.41),(104,1,.51),(112,2,.84),(120,2.72,.63)]:
 if b:whoosh(b,d,v)
 if b!=87:whoosh(b,4 if b in (40,88,112) else 2,.62*v,-1)
for b,d,v,c in [(0,3,.47,33),(8,1.5,.62,27),(24,1.7,.49,21),(40,2,.72,42),(48,2,.32,23),(64,1.2,.47,21),(88,3,.92,84),(104,2,.54,31),(112,4,.66,41),(122,2,.41,28)]:glints(b,d,v,[69,73,76,78],c)
for j,b in enumerate([2.,6,12,18.5,23.5,27,33.5,39,46,51,55,61,64,66,68,70,72,73.5,75,76,78,80,82,83,84,85,86,90,94,98,103,110]):
 passer(b,.76 if b<80 or b>=88 else .5,.41 if 64<=b<=86 else .27,120+51*(j%5),(-1)**j)
# Increasingly narrow and bright climb to the caesura.
t=tline(B*7.0)
u=t/t[-1]
phi=np.cumsum(h(52)*4**u)/SR
w=(sint(phi)+sint(phi*1.011)+.65*sint(2*phi)+.38*sint(3*phi))*u**1.71*ar(t,.02,.054)
put('fx',80,w,.31,.09)
# Tape cut before the bell. No sends from the preceding scene can leak past it.
pause=round(87*B*SR)
restart=round(88*B*SR)
for x in M.values():
 x[pause-1140:pause]*=np.linspace(1.,0.,1140)[:,None]
 x[pause:restart]=0
key(87,93,1.34,0,1.24,'bells')
log('fx')
# Cache stems to allow detailed mix and level checks without recomputing synths.
np.savez('score_stems.npz',**M,onsets=np.array(onsets))

# Rebuild both the character layers and the stereo master from a single command.
if __name__=='__main__':
 import subprocess,sys
 import gc
 del M
 gc.collect()
 for script in ('score_halo.py','score_mix.py'):
  subprocess.run([sys.executable,script],check=True)
 for tmp in ('score_halo.npy','score_reverse.npy','score_stems.npz'):
  Path(tmp).unlink(missing_ok=True)
 log('complete')
