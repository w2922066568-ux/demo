const TAU = Math.PI * 2;
const clamp = (v, a=0, b=1) => Math.min(b,Math.max(a,v));
const easeOut = v=>1-(1-clamp(v))**3;
const at=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
const mixHex=(c0,c1,t)=>"#"+[1,3,5].map(i=>{
  const a=parseInt(c0.slice(i,i+2),16), b=parseInt(c1.slice(i,i+2),16);
  return Math.round(a+(b-a)*t).toString(16).padStart(2,"0");
}).join("");

export function createLedger(canvas){
  const ctx=canvas.getContext("2d",{alpha:false});
  const W = 1080, H = 1920, X = 509, Y = 803;
  const gold = "#f4ca8c", copper = "#ffa289", jade = "#78f5d3", paper = "#fff0d6";
  const beats = [[.945,gold],[3.585,copper],[7.655,jade],[10.045,gold],[13.865,jade],
    [14.105,copper],[19.136,copper],[29.17,gold],[31.87,jade],[34.44,gold],
    [41.375,"#fff3dc"],[41.435,jade],[41.49,gold],[46.87,jade],[52.872,gold]];
  const palette = [
    ["#0c1117","#352821",gold],["#0b1719","#254644",jade],
    ["#121719","#40302b",copper],["#151519","#452823",copper],
    ["#101719","#26373b",jade],["#12191a","#354236",gold],
    ["#111519","#362725",copper],["#0b1b1a","#1e5146",jade],
    ["#101820","#233c40",jade],["#0a1417","#233736",gold]
  ];
  const place = (v,a,b)=>a+(b-a)*v;
  const tint = (s,a)=>s+Math.round(255*clamp(a)).toString(16).padStart(2,"0");
  const ring = (x,y,r,c,w=1,a0=0,a1=TAU) => {
    if(r<.1)return;
    ctx.strokeStyle=c;ctx.lineWidth=w;
    ctx.beginPath();ctx.arc(x,y,r,a0,a1);ctx.stroke();
  };
  const spot = (x,y,r,c) => {
    if(r<.1)return;
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  };
  const stroke = (points,paint,w=1) => {
    ctx.beginPath();
    for(let i=0;i<points.length;i++){
      if(i===0)ctx.moveTo(points[i][0],points[i][1]);
      else ctx.lineTo(points[i][0],points[i][1]);
    }
    ctx.strokeStyle=paint;ctx.lineWidth=w;ctx.stroke();
  };
  const poly = (points,fill,line,w=1)=>{
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    if(line){ctx.strokeStyle=line;ctx.lineWidth=w;ctx.stroke();}
  };
  const txt = (s,x,y,size,c,opts={}) => {
    const {align="center",weight=700,family='"Microsoft YaHei","PingFang SC",sans-serif'}=opts;
    ctx.fillStyle=c;ctx.textAlign=align;ctx.textBaseline="middle";
    ctx.font=weight+" "+size+"px "+family;ctx.fillText(s,x,y);
  };
  const num = (s,x,y,size,c) => txt(s,x,y,size,c,{family:"Bahnschrift, Consolas, monospace",weight:750});
  const grain = document.createElement("canvas"), gg=grain.getContext("2d");
  grain.width=grain.height=144;
  function rnd(i,k){const n=Math.sin(i*127.1+k*63.91)*42857.319;return n-Math.floor(n);}
  const pixels=gg.createImageData(144,144);
  for(let i=0;i<pixels.data.length;i+=4){
    const q=rnd(i/4,4);
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=q>.53?255:0;
    pixels.data[i+3]=Math.ceil(Math.abs(q-.5)*32);
  }
  gg.putImageData(pixels,0,0);
  const texture=ctx.createPattern(grain,"repeat");
  const dust=Array.from({length:136},(_,i)=>[rnd(i+1,1),rnd(i+1,2),rnd(i+1,3)]);
  let density = 1;
  function fitCanvas(scale){
    const w=Math.round(W*scale),h=Math.round(H*scale);
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
    }
    density=w/W;
    ctx.setTransform(density,0,0,h/H,0,0);
  }
  function light(x,y,rx,c,alpha){
    const g=ctx.createRadialGradient(x,y,8,x,y,rx);
    g.addColorStop(0,tint(c,alpha));
    g.addColorStop(1,tint(c,0));
    ctx.fillStyle=g;ctx.fillRect(x-rx,y-rx,rx*2,rx*2);
  }
  function backdrop(t,id,colors,energy){
    const [ground,lit,accent]=colors;
    ctx.globalAlpha=1;
    ctx.fillStyle=ground;ctx.fillRect(0,0,W,H);
    const fog=ctx.createRadialGradient(X,734,28,X,808,930);
    fog.addColorStop(0,lit);fog.addColorStop(1,tint(ground,0));
    ctx.fillStyle=fog;ctx.fillRect(0,0,W,H);
    const rest=t>=40.66&&t<41.375;
    light(243,888,670,id===0?"#955333":id>=7?"#468270":"#356c62",rest?.07:.12+energy.low*.10);
    light(829,696,599,id===0?"#a97840":"#a44a3b",rest?.05:.07+energy.mid*.08);
    const l = [X-346,X-229,X-114,X,X+114,X+229,X+346];
    for(const x of l)stroke([[x-78,472],[x+77,1147]],tint(accent,.075),1);
    for(let y=496;y<=1098;y+=54)stroke([[82,y],[937,y]],tint(accent,.065),1);
    for(let i=0;i<dust.length;i++){
      const [j,k,n]=dust[i];
      const d=rest?.22:1;
      const velocity= t<37.79? t*42 : 37.79*42 + Math.min(t-37.79,2.87)*181 + Math.max(0,t-40.66)*42;
      const py=492+((k*568-velocity*(.34+.29*n))%614+614)%614;
      const x=79+j*855+Math.sin(t*.88+7*k)*21;
      const glow=tint(i%3?accent:paper,(.13+.22*n+.11*energy.high)*d);
      if(energy.high>.61 && i%5===0){
        stroke([[x,py],[x+(j-.5)*13,py-4-8*energy.high]],glow,1.2);
      }else spot(x,py,.68+n*1.77,glow);
    }
    ctx.fillStyle=texture;ctx.fillRect(0,0,W,H);
  }
  function foil(x1,y1,x2,y2,a,b,c){
    const grad=ctx.createLinearGradient(x1,y1,x2,y2);
    grad.addColorStop(0,a);grad.addColorStop(.53,b);grad.addColorStop(1,c);
    return grad;
  }
  function flatPlate(x,y,width,height,tone,trim,alpha=1){
    const p=[[-width*.50,-height*.44],[-width*.43,-height*.50],[width*.41,-height*.50],
      [width*.50,-height*.42],[width*.50,height*.43],[width*.43,height*.50],
      [-width*.42,height*.50],[-width*.50,height*.42]];
    ctx.save();ctx.translate(x,y);
    ctx.globalAlpha*=alpha;
    ctx.save();ctx.translate(0,11);
    poly(p,tint(tone,.74),tint(trim,.40),2.5);
    ctx.restore();
    ctx.shadowBlur=27*density;ctx.shadowColor=tint(trim,.36);
    poly(p,foil(-width*.5,-height*.4,width*.5,height*.5,"#31403f",tone,"#101b20"),tint(trim,.85),2.5);
    ctx.shadowBlur=0;
    stroke([[-width*.43,-height*.41],[width*.42,-height*.41]],tint(trim,.40),1.4);
    stroke([[-width*.42,height*.42],[width*.42,height*.42]],tint(trim,.35),1.4);
    ctx.restore();
  }
  function bookPage(side,tone,trim,open,art){
    const flip=side<0?-1:1;
    const width=385*open,height=473;
    const x=X+flip*(219+12*open);
    ctx.save();ctx.translate(x,Y);
    ctx.rotate(flip*(.051+.052*(1-open)));
    ctx.transform(1,side*.04,.06*side,1,0,0);
    flatPlate(0,0,width,height,tone,trim);
    ctx.globalAlpha*=Math.min(1,(open-.4)*1.75);
    if(ctx.globalAlpha>0){
      for(let i=0;i<9;i++) stroke([[-width*.41,-164+43*i],[width*.41,-164+43*i]],tint(trim,.126),1);
      stroke([[-width*.34,-193],[-width*.34,177]],tint(trim,.15),1);
      art(width,height);
    }
    ctx.restore();
  }
  function bookSpine(t,opacity=1){
    const seam=foil(X,Y-272,X,Y+277,tint(gold,0),tint(gold,.67*opacity),tint(gold,0));
    stroke([[X-1,Y-262],[X-1,Y+269]],seam,6);
    for(const z of [-200,-120,-40,40,120,200]){
      ring(X,Y+z,7,tint(gold,.40*opacity),1.6);
    }
  }
  function coin(x,y,r,color,mark,t,thin=1){
    ctx.save();ctx.translate(x,y);
    ctx.scale(Math.max(.14,thin),1);
    light(0,0,r*2.0,color,.15);
    ctx.shadowBlur=14*density;ctx.shadowColor=tint(color,.60);
    spot(0,5,r+2,tint(color,.27));
    spot(0,0,r,foil(-r,-r,r,r,"#60573d","#24322e","#102724"));
    ring(0,0,r,color,2.2);
    ctx.shadowBlur=0;
    ring(0,0,r*.81,tint(color,.48),1.8);
    const a=t*.71;
    for(let j=0;j<24;j++){
      const q=j*TAU/24+a;
      stroke([[Math.cos(q)*r*.83,Math.sin(q)*r*.83],[Math.cos(q)*r*.91,Math.sin(q)*r*.91]],tint(color,.45),1.0);
    }
    num(mark,0,3,r*.76,color);
    ctx.restore();
  }
const outline=new Path2D("M-283 -147H282Q300 -147 300 -130V-31Q273 -28 273 0Q273 28 300 31V129Q300 147 282 147H-282Q-300 147 -300 129V31Q-273 28 -273 0Q-273 -28 -300 -31V-130Q-300 -147 -283 -147Z");
  function seat(x,y,sz,color,title,value,q){
    ctx.save();ctx.translate(x,y);ctx.scale(sz,sz);
    const w=600,h=293;

    const paperFill=foil(-w/2,-h/2,w/2,h/2,"#765935","#b98f52","#664a2e");
    ctx.fillStyle=paperFill;ctx.shadowBlur=32*density;ctx.shadowColor=tint(color,.55);ctx.fill(outline);
    ctx.strokeStyle=color;ctx.lineWidth=2.8;ctx.stroke(outline);
    ctx.shadowBlur=0;
    ctx.save();ctx.clip(outline);
    for(let i=0;i<7;i++)stroke([[-300,-142+i*44],[300,-142+i*44]],tint(color,.13),1.5);
    const spotlight=foil(-w/2,0,w/2,0,tint(color,0),tint(color,.12+.18*q),tint(color,0));
    ctx.fillStyle=spotlight;ctx.fillRect(-w/2,-h/2,w,h);
    ctx.setLineDash([6,8]);stroke([[141,-143],[141,143]],tint("#fff1be",.70),1.6);ctx.setLineDash([]);
    for(let i=0;i<13;i++)if(i%3!==1){
      ctx.fillStyle=tint("#2f1b13",.73);ctx.fillRect(168+i*6,-28,i%4===0?4:2,55);
    }
    txt(title,-63,-74,26,"#fff4d6",{weight:750});
    num(value,-63,19,107,"#fff4de");
    txt("单张门票",-65,103,24,"#f9e7bb",{weight:550});
    ctx.restore();ctx.restore();
  }
  function amount(t,a,b,text,color,x,y){
    const p=easeOut((t-a)/(b-a));
    ctx.save();ctx.globalAlpha*=.12+.88*p;
    flatPlate(x,y-53*(1-p),201,91,"#243633",color);
    num(text,x,y-53*(1-p),45,paper);
    ctx.restore();
  }
  function spark(x,y,r,c,w,alpha){
    ctx.save();ctx.globalCompositeOperation="lighter";ctx.globalAlpha*=alpha;
    ctx.beginPath();ctx.ellipse(x,y,r,r*.69,-.12,0,TAU);ctx.lineWidth=w;
    ctx.strokeStyle=c;ctx.shadowColor=c;ctx.shadowBlur=17*density;ctx.stroke();ctx.restore();
  }
  function explosions(t){
    for(const [atTime,paint] of beats){
      const u=(t-atTime)/.68;
      if(u<0||u>1)continue;
      const major=atTime>=41.375&&atTime<41.50;
      const r=86+(major?565:340)*Math.pow(u,.63);
      spark(X,Y,r,paint,major?6:2.8,(1-u)**2*(major?.75:.27));
    }
  }

  const colorBook = {left:"#203d3d",right:"#4e2d2b"};
  const routeColors=[jade,gold,copper];
  function drawHook(t,p){
    const input=easeOut((t+.16)/.72), cut=at(t,6.82,7.91);
    const pair=at(t,3.585,4.15);
    ctx.save();ctx.globalAlpha*=1-.81*cut;
    ctx.translate(X,Y-59-16*cut);
    ctx.rotate(-.087+.11*pair+.40*cut);
    ctx.transform((.82+.18*input)*(1-.57*cut),.12*cut,.07*cut,1,0,0);
    seat(0,0,1+(.020*p.low),gold,"剧院入场券","$10",p.mid);
    ctx.restore();
    const fly=at(t,.945,1.45);
    if(fly>0){
      ctx.save();ctx.globalAlpha*=fly*(1-.62*cut);
      const shift=169*pair;
      coin(X+227-shift,Y+114+17*cut,89*(.9+.1*fly),gold,"$10",t,1-.075*p.low);
      ctx.restore();
    }
    if(pair>0){
      ctx.save();ctx.globalAlpha*=pair*(1-.85*cut);
      const bottom=Y+188;
      const g=foil(X-309,0,X+310,0,tint(copper,0),tint(gold,.61),tint(jade,0));
      stroke([[X-312,bottom+30],[X+312,bottom+30]],g,2);
      txt("现金",X-172,bottom+62,26,jade);
      txt("已买的票",X+175,bottom+62,26,copper);
      ctx.restore();
    }
  }
  function drawChoice(t,p,page){
    const unroll=at(t,7.655,8.18);
    const open=.84+.16*unroll;
    const first=at(t,7.655,8.35), second=at(t,10.045,10.66);
    page(-1,colorBook.left,jade,open,()=>{
      txt("第一组 · 丢了现金",0,-169,30,jade);
      coin(0,-28,104,jade,"$10",t,.90+.10*first);
      txt("到剧院才发现",0,112,27,paper);
      txt("丢了一张 10 美元钞票",0,161,26,"#c1d5ce",{weight:550});
    });
    page(1,colorBook.right,copper,open,()=>{
      txt("第二组 · 丢了门票",0,-169,30,copper);
      ctx.save();ctx.globalAlpha*=.40+.60*second;
      ctx.rotate(-.03-.12*(1-second));
      seat(0,-25,.48,gold,"已付款","$10",p.mid);
      ctx.restore();
      txt("票已买，无法找回",0,112,27,paper);
      txt("重新买票还要 10 美元",0,161,26,"#e2bdb1",{weight:550});
    });
  }
  function gauge(t,anchorTime,score,trim,label,n){
    const u=easeOut((t-anchorTime)/.54);
    txt(label,0,-164,31,trim);
    ring(0,-2,120,tint(trim,.14),9);
    const part=u*score/100;
    ctx.lineCap="round";
    ctx.shadowBlur=22*density;ctx.shadowColor=tint(trim,.62);
    ring(0,-2,120,trim,9,-Math.PI/2,-Math.PI/2+TAU*part);
    ctx.shadowBlur=0;ctx.lineCap="butt";
    const angle=-Math.PI/2+TAU*part;
    spot(Math.cos(angle)*120,-2+Math.sin(angle)*120,6.5,"#fff2d9");
    num(u>.01?Math.round(u*score)+"%":"—",0,0,88,paper);
    txt("仍愿意买票",0,156,29,trim);
    if(n>0)num("N = "+n,0,194,19,"#dccbb0");
  }
  function drawResults(t,p,page){
    page(-1,colorBook.left,jade,1,()=>gauge(t,13.865,88,jade,"丢了现金",183));
    page( 1,colorBook.right,copper,1,()=>gauge(t,14.105,46,copper,"丢了门票",200));
  }
  function drawAccounts(t,p,page){
    const age=t-19.136;
    const settle=at(age,.16,1.46);
    const stamp=at(age,3.01,4.00);
    const amountY=126;
    const header = (lab,accent) => txt(lab,0,-161,34,accent);
    page(-1,colorBook.left,jade,1,()=>{
      header("丢现金",jade);
      const route=foil(0,-84,0,126,tint(jade,.5),tint(jade,.13),tint(jade,.50));
      stroke([[0,-111],[0,amountY]],route,2);
      amount(age,.42,1.42,"−$10",jade,-51,-76);
      ctx.save();ctx.globalAlpha*=.30+.70*settle;
      txt("记作现金损失",0,12,30,"#ceeade");
      txt("这场演出的账",0,100,26,"#c8c8ac");
      num("$10",0,165,68,jade);
      ctx.restore();
    });
    page(1,colorBook.right,copper,1,()=>{
      header("丢门票",copper);
      amount(age,.67,1.51,"$10",copper,-60,-78);
      amount(age,2.31,3.1,"+$10",gold,49,19);
      ctx.save();ctx.globalAlpha*=.37+.63*stamp;
      txt("这场演出的账",0,100,26,"#e4c2b1");
      num(stamp>.52?"$20":"$10",0,165,68,copper);
      ctx.restore();
    });
  }
  function drawIncome(t,p,page){
    const age=t-29.17;
    const inRight=at(t,31.01,31.91);
    page(-1,colorBook.left,jade,1,()=>{
      txt("工资",0,-164,34,jade);
      coin(0,-6,113,jade,"¥100",t,.94+.06*p.low);
      txt("例行收入",0,146,31,paper);
    });
    page(1,colorBook.right,copper,1,()=>{
      txt("意外奖金",0,-164,34,copper);
      coin(10,-5,113,copper,"¥100",t,.28+.72*inRight);
      txt("额外收入",0,146,31,paper);
    });
    if(age>2.66){
      const k=at(age,2.66,3.10);
      ctx.save();ctx.globalAlpha*=.72*k;
      const rule=foil(X-293,0,X+293,0,tint(jade,0),tint(gold,.67),tint(copper,0));
      stroke([[X-310,Y+249],[X+310,Y+249]],rule,2.5);
      ctx.restore();
    }
  }
  const budgetColumns=[[-260,"房租","¥1,200"],[0,"日常","¥600"],[260,"娱乐","¥200"]];
  function category(x,y,value,lab,trim,p,breath=false) {
    const depth=breath?0:6;
    flatPlate(x,y+depth,203,280,"#283e38",trim,.97);
    const edgeX=x-69;
    stroke([[edgeX,y-91],[edgeX,y+80]],tint(trim,.26),1.8);
    for(let i=0;i<4;i++)stroke([[x-71,y-50+i*39],[x+71,y-50+i*39]],tint(trim,.14),1);
    txt(lab,x,y-71,31,trim);
    num(value,x,y+15,47,paper);
    stroke([[x-61,y+88],[x-61+122*p,y+88]],tint(trim,.8),4);
  }
  function drawBudget(t,p,tighten=false){
    const k=tighten?at(t,37.79,40.62):0;
    const open=tighten?1:at(t,34.44,34.97);
    const quiet=t>=40.66&&t<41.375;
    const off=quiet?0:(p.high*.5);
    ctx.save();ctx.translate(X,Y);
    ctx.rotate(-.03*Math.sin(k*1.9));
    flatPlate(0,0,814*(1-.21*k),458*(1-.14*k),"#152f29",gold,1);
    txt("本月分账 · 示例",0,-164+30*k,26,gold);
    for(let j=0;j<3;j++){
      const [x,caption,price]=budgetColumns[j];
      const appear=at(t,34.44+j*.20,34.90+j*.20);
      ctx.save();ctx.globalAlpha*=.36+.64*appear;
      ctx.scale(1-.18*k,1-.12*k);
      category(x,17-31*(1-open),price,caption,routeColors[j],.58+.42*appear,tighten);
      ctx.restore();
    }
    if(tighten){
      for(let j=0;j<4;j++){
        const r=414-j*22 - k*70;
        ctx.setLineDash([22-j*2,13]);
        ctx.save();ctx.globalAlpha*=quiet?.43:(.20+k*.35);
        ctx.scale(1,.52);
        ring(0,31,r,j%2?copper:gold,2+off*k*2,t*.63*(j%2?1:-1),t*.63*(j%2?1:-1)+TAU);
        ctx.restore();
      }
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function bookShatter(t) {
    const age=t-41.375;
    if(age<0||age>1.12)return;
    const flight=easeOut(age/.98);
    const converge=at(age,.30,1.12);
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(let i=0;i<82;i++){
      const [a,z,r]=dust[i], theta=a*TAU;
      const x0=X+Math.cos(theta)*(103+66*z), y0=Y+Math.sin(theta)*(92+43*z);
      const x1=x0+Math.cos(theta)*(197+z*258)*flight;
      const y1=y0+Math.sin(theta)*(120+z*222)*flight;
      const x=place(converge,x1,X+(z-.5)*555);
      const y=place(converge,y1,Y+138+r*15);
      ctx.save();ctx.translate(x,y);ctx.rotate(theta+age*2);
      ctx.globalAlpha*=(1-converge*.82)*Math.min(1,age/.047);
      ctx.fillStyle=i%4===0?gold:i%2===0?jade:copper;
      ctx.fillRect(-2,0,3+14*z,2+2.7*r);
      ctx.restore();
    }
    ctx.restore();
    light(X,Y,688,"#ffe8b8",(1-clamp(age/.44))*.47);
  }
  function drawTotal(t,p){
    const age=t-41.375;
    const arrive=at(age,.36,1.28);
    ctx.save();ctx.globalAlpha*=arrive;
    ctx.translate(X,Y+30*(1-arrive));ctx.scale(.88+.12*arrive,.9+.1*arrive);
    txt("合计余额 · 示例",0,-147,35,jade);
    const total=Math.round(2000*at(age,.59,1.85)).toLocaleString("en-US");
    num("¥"+total,0,-7,122,paper);
    stroke([[-331,94],[331,94]],tint(jade,.46),2);
    num("1,200   +   600   +   200",0,149,40,gold);
    ctx.restore();
  }
  function drawQuestion(t,p){
    const age=t-46.87;
    const a=at(age,.04,.73);
    const moving=at(age,1.43,2.51);
    const x0=X-246+(moving*484), y=Y-17-74*Math.sin(moving*Math.PI);
    ctx.save();
    ctx.globalAlpha*=.46+.54*a;
    const rail=foil(X-310,0,X+313,0,tint(gold,.52),jade,tint(jade,.78));
    stroke([[X-290,Y+93],[X+286,Y+93]],rail,4);
    for(let i=0;i<21;i++)stroke([[X-290+i*28.8,Y+90],[X-290+i*28.8,Y+(i%5===0?113:101)]],tint(jade,.36),1.8);
    const leftLabel=tint(gold,1-moving*.48), rightLabel=tint(jade,.53+moving*.47);
    txt("奖金",X-245,Y+152,31,leftLabel);
    txt("工资",X+246,Y+152,31,rightLabel);
    stroke([[x0,Y+92],[x0,y+71]],tint(jade,.39),2);
    spot(x0,Y+93,7,jade);
    coin(x0,y,89,gold,"¥100",t,1-.61*Math.sin(Math.PI*moving));
    ctx.restore();
  }
  function drawEnd(t){
    const a=at(t,52.872,54.22);
    ctx.save();ctx.globalAlpha*=.57*a;
    const r=391;
    const grad=foil(X-r,Y-r,X+r,Y+r,tint(gold,.92),tint(jade,.79),tint(gold,.53));
    ring(X,Y+12,r,grad,2.4,-Math.PI/2,-Math.PI/2+TAU*a);
    for(let j=0;j<=60;j++){
      const ang=(j*TAU/60)-Math.PI/2;
      if(j/60>a)continue;
      const rr=r-23,l=j%5===0?10:4;
      stroke([[X+Math.cos(ang)*rr,Y+12+Math.sin(ang)*rr],[X+Math.cos(ang)*(rr-l),Y+12+Math.sin(ang)*(rr-l)]],tint(jade,j%5===0?.63:.30),1.6);
    }
    ctx.restore();
  }



  const bookChapters = [drawChoice,drawResults,drawAccounts,drawIncome];

  function paintSpread(t,p,visible) {
    if(!visible.length)return;
    const coverage=visible.reduce((s,layer)=>s+layer.weight,0);
    const sides=[[],[]];
    for(const {index,weight} of visible){
      bookChapters[index-1](t,p,(side,tone,trim,open,content)=>{
        sides[side<0?0:1].push({tone,trim,open,content,weight:weight/coverage,index});
      });
    }
    ctx.save();
    ctx.globalAlpha*=coverage;
    for(const [side,parts] of sides.entries()){
      const open=parts.reduce((s,x)=>s+x.open*x.weight,0);
      const [a,b]=parts;
      const tone=b?mixHex(a.tone,b.tone,b.weight):a.tone;
      const trim=b?mixHex(a.trim,b.trim,b.weight):a.trim;
      bookPage(side===0?-1:1,tone,trim,open,()=>{
        for(const [k,page] of parts.entries()){
          ctx.save();
          ctx.globalAlpha*=at(page.weight,.39,.94);
          ctx.translate((k===0?-1:1)*(1-page.weight)*10,(k===0?-1:1)*(1-page.weight)*23);
          page.content();
          ctx.restore();
        }
      });
    }
    bookSpine(t);
    ctx.restore();
  }

  function paintBase(t,visible) {
    if(!visible.length)return;
    const arrival=easeOut((t-41.58)/.68);
    const coverage=visible.reduce((s,x)=>s+x.weight,0);
    const question=visible.find(x=>x.index===8);
    const mix=question?question.weight/coverage:0;
    ctx.save();
    ctx.globalAlpha*=coverage*arrival;
    flatPlate(X,Y+30*(1-arrival),place(mix,796,808)*(.88+.12*arrival),
      421*(.9+.1*arrival),mixHex("#1a423a","#243536",mix),mixHex(jade,gold,mix));
    ctx.restore();
  }

  function paint(t,p,layers){
    const [first,second]=layers;
    const colors=second?palette[first.index].map((color,i)=>mixHex(color,palette[second.index][i],second.weight)):palette[first.index];
    const focus=second&&second.weight>.5?second.index:first.index;
    backdrop(t,focus,colors,p);
    ctx.save();
    ctx.translate(X,Y);
    const scale=1+.016*p.low;
    ctx.scale(scale,scale);
    ctx.translate(-X,-Y);
    for(const {index,weight} of layers){
      if(index!==0) continue;
      ctx.save();ctx.globalAlpha*=at(weight,.23,1);drawHook(t,p);ctx.restore();
    }
    paintSpread(t,p,layers.filter(x=>x.index>=1&&x.index<=4));
    const budgets=layers.filter(x=>x.index===5||x.index===6);
    if(budgets.length){
      ctx.save();ctx.globalAlpha*=budgets.reduce((s,x)=>s+x.weight,0);
      drawBudget(t,p,budgets.some(x=>x.index===6));ctx.restore();
    }
    paintBase(t,layers.filter(x=>x.index===7||x.index===8));
    for(const {index,weight} of layers){
      if(index<7) continue;
      ctx.save();ctx.globalAlpha*=layers.every(x=>x.index===7||x.index===8)?at(weight,.48,.94):weight;
      if(index===7) drawTotal(t,p);
      if(index===8) drawQuestion(t,p);
      if(index===9) drawEnd(t);
      ctx.restore();
    }
    ctx.restore();
    if(t>=41.375&&t<42.50)bookShatter(t);
    explosions(t);
  }

  return {fitCanvas,paint};
}
