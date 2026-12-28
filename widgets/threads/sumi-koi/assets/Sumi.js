// SPDX-License-Identifier: 0BSD
// The preview and Quickshell use the same poses, string solver and hit tests.
// Each instance owns its animation clock. The host owns the three text clips.
function create(host, settings, Path, atlas) {
  const wake=host.wake;
  const showHint=host.hint;
  let pen;
  let width=0, height=0, pixelWidth=0, pixelHeight=0;
  let clock=0,hover=-1;
  const swings=[null,null,null];
  const colors=['red','indigo','gold'];
  let glance=null,pull=null,dragged=false,toy=null;

  const {cos,sin,PI,exp,abs,min,max,hypot,sqrt,atan2}=Math;
  const tau=2*PI;
  const mix=(a,b,u)=>a+(b-a)*u;
  const clamp=(v,a=0,b=1)=>min(b,max(a,v));
  const ease=t=>{
    const u=clamp(t);

    return u*u*(3-2*u);
  };

  const count=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const follow=(from,to,k,dt)=>mix(from,to,1-exp(-k*dt));
  let W=640,H=404,scale=1;

  function random(seed) {
    let n=seed;
    return ()=>{
      n=Math.imul(1664525,n)+1013904223|0;
      return (n>>>0)/4294967296;
    };
  }

  function line(c,curve,color,width,alpha=1) {
    c.save();
    c.lineWidth=width;
    c.strokeStyle=color;
    c.globalAlpha*=clamp(alpha);
    paintPath(c,curve,'stroke');
    c.restore();
  }

  function fill(c,curve,ink,alpha=1) {
    c.save();
    c.fillStyle=ink;
    c.globalAlpha*=clamp(alpha);
    paintPath(c,curve,'fill');
    c.restore();
  }

  function paintPath(c,path,op) {
    if (path.trace) {
      path.trace(c);
      c[op]();
    } else c[op](path);
  }

  function spot(c,x,y,r,color,opacity=1,ry=r) {
    if (r<=0 || ry<=0 || opacity<=0) return;

    c.save();
    c.fillStyle=color;
    c.globalAlpha*=clamp(opacity);
    c.beginPath();
    if (Path.prototype.trace) c.ellipse(x-r,y-ry,2*r,2*ry);
    else c.ellipse(x,y,r,ry,0,0,tau);
    c.fill();
    c.restore();
  }

  const ink='#111013',paperWhite='#fcf7e7';
  const rng=random(8671);
  const noise=i=>abs(sin(i*81.6+34.2)*563.16)%1;
  const cat={x:270,y:0,vy:0,vx:0,dir:1,lookX:.38,lookY:.2,lean:0,land:0,sink:0,crouch:0};
  const paws=[-1,1].map(side=>({side,lift:0,x:16+side*17,y:-10,beat:0,roll:0,wrap:0}));
  const stretchedPaws=[paws[1],paws[0]];
  const aim={x:180,y:-22,near:0};
  const ball={x:439,y:0,vx:0,vy:0,angle:0,spin:0,grounded:true,rest:true};
  const compression={amount:0,velocity:0,normal:0};
  const gaze={x:454,y:301,active:false};
  let floorY=0,ready=false,activity=0,pleasure=0,blink=0,blinkAt=2.75;
  const nap={lids:0,dip:0,yawn:0,fold:0,curl:0,cheek:0,wrap:0};
  const rise={arch:0,bow:0,near:0,far:0,focus:1};
  let waking=null;
  let fetches=0,phase='sit',age=0,hold=null,chirp=0,flip=0;
  const rub={warmth:0,x:0,y:0,dx:0,dy:0,until:-1,stroke:0,flicked:-1};
  const bell={angle:0,speed:0};
  const facePose={x:0,y:0,angle:0};
  const stroke={last:null,at:0,direction:0,run:0,returning:false};
  const particles=[];
  const radius=()=>22*scale;
  const gravity=()=>1520*scale;
  const gatherTime=.16;
  const batTime=1.13;
  let grip=null;
  const windup=.59;
  let flight=null;
  let pounceDir=1,turnFirst=false;
  const swish={x:0,y:0,speed:0,pull:0,play:0,phase:.38,tip:0,velocity:0};


  function resize(w,h) {
    if (w<=0 || h<=0 || (width===w && height===h)) return;

    const oldW=W, oldH=H;
    width=w;
    height=h;
    W=clamp(w,456,690);
    H=W*h/w;
    scale=clamp(W/570,.83,1.08);
    resized(oldW,oldH);

    if (toy) toy.home=fishHome(toy.i);
  }

  function frame(context,pw,ph,seconds) {
    if (!width || !height) return;

    pen=context;
    pixelWidth=pw;
    pixelHeight=ph;
    const dt=clamp(seconds,.0001,.075);
    const steps=Math.ceil(dt*120);

    for (let i=0;i<steps;i++) {
      clock+=dt/steps;
      update(dt/steps);
    }

    pen.setTransform(pw/W,0,0,ph/H,0,0);
    pen.lineCap='round';
    pen.lineJoin='round';
    pen.clearRect(0,0,W,H);
    render();
    hangingFish();
    pen=null;
  }

  function delay() {
    if (nap.wrap<1 || toy || hold || phase!=='sit' || particles.length) return 0;

    return settings.reducedMotion ? -1 : 50;
  }

  function project(x,y) {
    return {x:x*W/width,y:y*H/height};
  }

  function hitBox(i) {
    const span=clamp(width*.08,44,60);
    const length=clamp(width*.17+31,80,150);
    const left=clamp(width*.07-18,2,32)+span*i;
    const compact=width<=461;
    const bottom=[length,length*(compact ? .79 : .71),compact ? 44 : clamp(.22*width-12,53,127)][i];
    const size=[clamp(.085*width+15,42,78),clamp(.083*width+9,37,70),compact ? 32 : clamp(.066*width+12,33,59)][i];
    const top=bottom-max(44,size);

    return {left,top,bottom,size,span};
  }

  function fishAt(x,y) {
    if (x>width*.35+140 || y>154) return -1;

    for (let i=0;i<3;i++) {
      const box=hitBox(i);

      if (x>=box.left && x<box.left+box.span && y>=box.top && y<=box.bottom) return i;
    }

    return -1;
  }

  function fishHome(i) {
    const box=hitBox(i);
    const angle=[5,-6,3][i]*PI/180;
    const x=box.left+box.span/2;
    const y=box.bottom-box.size*.45;

    return {x:(x-sin(angle)*box.size*.45)*W/width,y:y*W/width,h:box.size*W/width,angle};
  }

  function swingFish(i,angle) {
    if (!settings.reducedMotion) swings[i]={at:clock,angle:angle*PI/180};
  }

  function hangingFish() {
    for (let i=0;i<3;i++) {
      if (toy && toy.i===i) continue;

      const home=fishHome(i);
      const swing=swings[i];
      const f=fishPose(home);
      f.i=i;
      f.home=home;

      if (swing) {
        const t=clock-swing.at;
        const angle=swing.angle*1.3*sin(t*14)*exp(-2.7*t);
        f.x-=sin(angle)*home.y;
        f.y*=cos(angle);
        f.angle+=angle;

        if (t>1.8 || settings.reducedMotion) swings[i]=null;
      }

      drawCord(pen,f);
      drawKoi(pen,f);
    }
  }

  function noticeFish(i) {
    if (toy?.i===i) return;

    swingFish(i,i===1 ? -5 : 5);

    if (phase!=='sit' || hold || nap.lids>.12 || toy) return;

    glance=fishHome(i);
    glance.at=clock;
    activity=clock;
    wake();
  }

  function putBack() {
    if (!toy) return;

    if (toy.clasp) {
      for (const hand of paws) hand.wrap=0;
    }

    toy=null;
  }

  function takeFish(i,drag=false) {
    if (toy?.i===i && !drag && toy.mode==='catch') return;

    const previous=toy?.i===i ? toy : null;
    putBack();
    swings[i]=null;
    const home=fishHome(i);
    const start=fishPose(previous ?? home);

    toy={i,home,start,x:start.x,y:start.y,angle:start.angle,h:start.h,
      mode:drag ? 'drag' : 'catch',tossed:previous?.mode==='drag',
      time:0,clasp:0,lift:0,lean:0,bat:0};
    glance=null;
    activity=clock;
    wake();
  }

  function fishPose({x,y,h,angle}) {
    return {x,y,h,angle};
  }

  function returnFish() {
    toy.start=fishPose(toy);
    toy.time=0;
    toy.mode='return';
  }

  // The pointer keeps its own position while the fish is between the paws.
  // A wider release radius lets small movements tug on the grip without
  // repeatedly breaking it at the edge of Sumi's reach.
  function dangleFish(f,dt) {
    const target=pull.target;
    const dx=(pull.x-cat.x)/scale-16*cat.dir;
    const dy=(pull.y-cat.y)/scale+68;
    const distance=hypot(dx/99,dy/80);

    if (f.grip && distance<1.46) return;

    if (f.grip) {
      f.grip=null;
      f.mode='drag';
      f.lift=0;
      f.clasp=0;
      f.lean=0;
      f.loose=fishPose(f);
      f.time=0;

      for (const hand of paws) hand.wrap=0;
    }

    if (f.loose) {
      f.time+=dt;
      const u=ease(f.time/(settings.reducedMotion ? .04 : .14));

      for (const key of ['x','y','h','angle']) f[key]=mix(f.loose[key],target[key],u);

      if (u<1) return;

      f.loose=null;
    }

    if (distance>1 || phase!=='sit' || waking || nap.lids>.01 || flight || hold) return;

    f.mode='catch';
    f.time=0;
    f.tossed=!pull.caught;
    f.start=target;
    f.grip={
      x:0,y:0,
      hands:paws.map(({x,y,lift,roll})=>({x,y,lift,roll}))
    };

    if (!host.clip(f.i)) showHint('');
  }

  function moveFish(dt) {
    const f=toy;
    activity=clock;

    if (pull?.target && f.i===pull.i) dangleFish(f,dt);

    if (f.mode==='drag') return;

    const {home,start}=f;

    if (f.mode==='return') {
      f.time+=dt;
      const u=clamp(f.time/(settings.reducedMotion ? .12 : .51));
      const travel=1-(1-u)**2;
      const arc=settings.reducedMotion ? 0 : sin(PI*travel);
      f.x=mix(start.x,home.x,travel);
      f.y=mix(start.y,home.y,travel)-min(51*scale,home.y*.49)*arc;
      f.angle=mix(start.angle,home.angle,travel)+.44*arc;
      f.h=mix(start.h,home.h,travel);
      f.clasp=max(0,f.clasp-dt*14);
      f.lift=max(0,f.lift-dt*3.2);
      f.lean*=exp(-12*dt);

      if (u===1) {
        putBack();
        swingFish(f.i,start.x>home.x ? 12 : -12);
      }

      return;
    }

    // Wait for a yawning kitten to sit up or a yarn catch to finish.
    if (phase!=='sit' || waking || nap.lids>.01 || flight || hold) return;

    const speed=f.grip && f.time<.57 ? 2.7 : 1;
    const step=dt*(settings.reducedMotion && f.time<.8 ? 5 : speed);
    f.time+=step;
    const cx=cat.x+16*cat.dir*scale;
    const side=start.x<cx ? -1 : 1;
    const t=f.time;
    const settle=ease((t-.44)/.39);
    const reach=clamp(abs(start.x-cx)/scale*.5,8,55)*(1-settle);
    const incoming=ease(t/.45);
    const hug=ease((t-.59)/.26)*(1-ease((t-1.07)/.34));
    const bob=settings.reducedMotion ? 0 : 1.5*sin(2.4*clock);
    const x=cx+side*reach*scale;
    const y=cat.y+(-66+21*settle-3*hug+bob)*scale;
    f.x=mix(start.x,x,incoming);
    f.y=mix(start.y,y,ease(t/.38));
    f.angle=mix(start.angle,-1.08-.28*settle+.06*hug,incoming);
    f.h=mix(start.h,(96+bob)*scale,incoming);
    f.lift=ease((t-.07)/.34);
    f.clasp=ease((t-.39)/.19);
    f.lean=side*cat.dir*reach/75*f.lift;

    if (f.grip) {
      const target=pull?.target;
      const dx=target ? (target.x-cx)/scale : 0;
      const dy=target ? (target.y-cat.y)/scale+58 : 0;
      const tug=ease((t-.22)/.48);

      f.grip.x=follow(f.grip.x,clamp(dx*.27,-32,32),16,dt);
      f.grip.y=follow(f.grip.y,clamp(dy*.23,-22,10),16,dt);
      f.x+=scale*f.grip.x*tug;
      f.y+=scale*f.grip.y*tug;
      f.angle+=tug*f.grip.x*.005;
      f.lean+=tug*f.grip.x*cat.dir/65;
    }

    pleasure=max(pleasure,.69*hug);

    if (f.tossed && t>=.57) {
      f.tossed=false;
      if (pull?.i===f.i) pull.caught=true;

      recordCatch(colors[f.i]+' koi');
    }

    if (t>=.81 && t-step<.81 && !settings.reducedMotion) heart(cat.dir);
    if (host.editing()===f.i || (f.grip && pull) || t<1.32) return;

    if (settings.reducedMotion) {
      returnFish();
      return;
    }

    f.bat+=dt;
    const push=ease((f.bat-.09)/.19);
    const dip=ease(f.bat/.085)*(1-push);
    f.x-=32*scale*push;
    f.y+=(9*dip-32*push)*scale;
    f.angle+=.33*push;
    f.lean=-cat.dir*.51*push;

    if (push===1) returnFish();
  }

  function cradleFish(f) {
    const side=f.start.x<cat.x+16*cat.dir*scale ? -1 : 1;
    const spread=mix(36,18,f.clasp);
    const center=clamp((f.x-cat.x)*cat.dir/scale,-47,79);
    const high=clamp((f.y-cat.y)/scale,-93,-32);

    for (const [i,hand] of paws.entries()) {
      const near=hand.side*cat.dir===side;
      const lift=near ? f.lift : ease((f.lift-.25)/.75);
      const along=hand.side*cat.dir;
      hand.lift=lift;
      hand.x=center+hand.side*spread+cat.dir*4*f.clasp;
      hand.y=high+16+3*f.clasp+along*(f.angle+PI/2)*12+(near ? 0 : 5*(1-f.clasp));
      hand.roll=hand.side*mix(2.35,.48,f.clasp)*lift;
      hand.wrap=f.clasp;

      // Start from the reaching paw, even if the fish arrived mid-swat.
      if (f.grip && f.mode==='catch' && f.time<.4) {
        const before=f.grip.hands[i];
        const u=ease(f.time/.4);
        const turn=hand.roll-before.roll;
        hand.x=mix(before.x,hand.x,u);
        hand.y=mix(before.y,hand.y,u);
        hand.lift=mix(before.lift,1,u);
        hand.roll=before.roll+atan2(sin(turn),cos(turn))*u;
      }
    }
  }

  function drawCord(c,f) {
    const anchor=f.home.x+sin(f.home.angle)*f.home.h*.45;
    const x=f.x+sin(f.angle)*f.h*.46,y=f.y-cos(f.angle)*f.h*.46;
    const path=new Path();
    path.moveTo(anchor,-1);
    path.bezierCurveTo(anchor,y*.4, mix(anchor,x,.47),y*.87,x,y);
    line(c,path,paperWhite,2.2*scale,.78);
    line(c,path,'#422c27',1.1*scale,.8);
  }

  function drawKoi(c,f) {
    c.save();
    c.translate(f.x,f.y);
    c.rotate(f.angle);
    c.scale(f.h/124,f.h/124);
    c.drawImage(atlas,[1170,2,246][f.i],[528,1028,1028][f.i],240,496,-30,-62,60,124);

    if (host.clip(f.i)) {
      c.translate(0,-58);
      c.rotate(-.3-f.angle*.64);
      const tag=new Path('M-4 -19H15V4H-4Z');
      fill(c,tag,'#fff9e7');
      line(c,tag,'#796854',1.2);
      spot(c,0,0,2,settings.red);
      line(c,new Path('M1 -12h9 M1 -7h7'),ink,1.4);
    }

    c.restore();
  }


  // The ink washes and fur were baked once at triple density from the
  // original drawing. These bounds preserve each joint's local origin.
  function wash(sx,sy,x,y,w,h) {
    return c=>c.drawImage(atlas,sx,sy,w*3,h*3,x,y,w,h);
  }

  const torso=wash(2,2,-106,-145,184,158);
  const head=wash(558,2,-92,-104,184,174);
  const ears=[-1,1].map(side=>({
    side,at:-1,strength:0,fur:wash(side<0 ? 1114 : 1328,2,12,-102,70,102)
  }));
  const hind=wash(2,528,-65,-69,91,86);
  const haunch=wash(279,528,-145,-132,205,143);
  const paw=wash(898,528,-23,-24,48,46);
  const pawFur=wash(1046,528,-20,-18,40,36);
  const knee=new Path('M-74 -32 C-73 -51 -56 -67 -39 -59 Q-22 -53 -27 -29 Q-28 -23 -33 -18 Q-17 -19 -12 -12');
  const hock=new Path('M-63 -16 Q-54 -13 -45 -17 M-33 -18 Q-34 -13 -40 -11');
  const scatter=count(76,()=>({x:rng()*330-154,y:1+rng()**3*14,r:rng()**2*1.28+.21,a:.10+rng()*.46}));
  const strokes=count(42,()=>({y:rng()*8.4,x:rng()*240-110,len:2+rng()**3*71,alpha:.06+rng()*.19}));
  const specks=count(39,()=>({a:rng()*tau,d:rng()**2*25+1,s:rng()**3*1.7+.2,k:rng()}));
  const twine=count(44,i=>({angle:[-.86,.42,1.43][i%3]+rng()*.25,k:(rng()-.5)*1.94,bend:rng()*.3+.35}));

  function flecks(c,x,y,rx,ry,seed) {
    for (const p of specks) {
      const a=p.a+seed;
      spot(c,x+cos(a)*(rx+p.d),y+sin(a)*(ry+p.d*.63),p.s,ink,p.k*.64);
    }
  }

  const pads=new Path('M-6 -5Q-6 -9 -2 -8Q0 -7 2 -8Q7 -9 6 -5Q6 -3 3 -1Q0 2 -3 -1Q-6 -3 -6 -5Z');
  const toes=new Path('M-5 11 Q-6.8 7 -4.3 3.8 M5 11 Q4 7 5.8 4.6');
  const outline=new Path('M-11.5 -9 Q-16 -3 -14.6 4.5 Q-13.4 12 -5 10.8 Q.1 14.7 5 10.9 Q11 12 14 6 Q16 1 12 -8');
  const toeLight=new Path('M-14.5 -.4 Q-15 4.5 -12.5 7.4 M-11 9.4 Q-9 10.7 -6.4 10 M-3.3 11.2 Q-.3 13 3 11.7 M7.3 10.8 Q12.1 10.1 13.2 6.1');
  function paintPaw(c,x,y,angle,lift) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    paw(c);
    const light=settings.pawLight/100;
    const raised=ease(lift);
    c.globalAlpha=light*(1-.68*raised);
    pawFur(c);
    c.globalAlpha=1;
    line(c,outline,'#060508',2.95,.78);
    line(c,outline,'#e3d9c9',1.12,.66+.16*raised);
    line(c,toeLight,paperWhite,1.32,.74-.42*raised);
    line(c,toes,light>.47 ? '#39333a' : paperWhite,1.35,.87*(1-raised));

    if (lift>.01) {
      c.globalAlpha=raised;
      line(c,pads,'#3b1c24',1.7,.82);
      fill(c,pads,'#eda99b');

      for (const i of [-1,0,1]) {
        spot(c,i*7,6-abs(i)*2,3.25,'#392027',.84,3.83);
        spot(c,i*7,6-abs(i)*2,2.65,'#f5b7aa',1,3.24);
      }
    }

    c.restore();
  }

  function limb(c,hand,low,airborne) {
    const {side,lift}=hand;
    const tuck=ease((nap.fold-(side>0 ? .23 : 0))/.77);
    const forward=side>0 ? rise.near : rise.far;
    const sx=mix(16+side*20+cat.lean*8+lift*side*6-13*tuck+rub.x*4,16+side*14,forward);
    const sy=mix(-68+low*.32+19*tuck,-42-10*rise.arch,forward);
    let reach=airborne*clamp(cat.vx*cat.dir/340,-1,1)*26;
    let drop=-airborne*14;

    if (flight && !settings.reducedMotion) {
      // The leading paw reaches the paper first. Once planted, each paw
      // stays at its landing point while the shoulders move past it.
      const u=flight.progress;
      const plant=side>0 ? .842 : .886;
      const extend=ease((u-.39)/(plant-.39));
      const ahead=clamp((flight.to-flight.from)*cat.dir/scale/170,0,1);
      const stretch=(18+ahead*37+side*6)*ease(u/.44);
      const remaining=(flight.to-cat.x)*cat.dir/scale;
      const contact=4*flight.height*plant*(1-plant)/scale;
      reach=mix(stretch,remaining,extend);
      drop=min((floorY-cat.y)/scale,mix(-11*sin(PI*clamp(u/.64)),contact,extend));
    }

    const arc=sin(PI*tuck);
    const baseX=16+side*16+reach+tuck*(25-side*2)+7*arc;
    const baseY=-10+drop-5*arc-tuck*(side>0 ? 1 : 4);
    const px=mix(mix(baseX,107+side*19,forward),hand.x,lift);
    const py=mix(mix(baseY,-13-side*2,forward)-5*sin(PI*forward),hand.y,lift);
    const dx=px-sx,dy=py-sy;
    const bend=lift*clamp((44-dy)/60);
    const fold=(1-lift)*(1-forward)*(4+cat.crouch*5+cat.land*10+13*tuck);
    const cx=sx+dx*.43+side*bend*(13-.43*min(0,dy))-fold;
    const cy=sy+dy*.53+lift*(12+abs(dx)*.29)+tuck*12*(1-forward)+forward*11;
    const path=new Path();
    path.moveTo(sx,sy);
    path.quadraticCurveTo(cx,cy,px,py);

    const wash=c.createLinearGradient(sx,sy,px,py);
    wash.addColorStop(0,'#100f12');
    wash.addColorStop(.28,'#1b191d');
    wash.addColorStop(.82,'#242225');
    wash.addColorStop(1,'#18171a');
    if (forward>0) spot(c,sx,sy,13.6,wash,forward);
    line(c,path,wash,20);

    // The upper leg rounds out at the elbow and narrows into the wrist.
    for (const edge of [-1,1]) {
      const thread=new Path();
      const fur=new Path(path);

      for (let i=0;i<=18;i++) {
        const t=1-i/18;
        const u=1-t;
        const angle=atan2((cy-sy)*u+(py-cy)*t,(cx-sx)*u+(px-cx)*t);
        const r=(13.7-4.2*t+1.12*sin(t*tau)+.47*noise(i+edge))*edge;
        const x=u*u*sx+2*t*u*cx+t*t*px-sin(angle)*r;
        const y=u*u*sy+2*t*u*cy+t*t*py+cos(angle)*r;
        fur.lineTo(x,y);

        if (i<2 || i>16) continue;
        if (i===2) thread.moveTo(x,y);
        else thread.lineTo(x,y);
      }

      fill(c,fur,wash);
      const rim=c.createLinearGradient(sx,sy,px,py);
      rim.addColorStop(0,'rgba(212,204,189,0.000)');
      rim.addColorStop(.54,'#d4ccbd');
      rim.addColorStop(1,'#ffefda');
      line(c,thread,rim,1.12,(edge===1 ? .52 : .31)+lift*.15);
    }

    for (let i=0;i<105;i++) {
      const t=noise(825+i);
      const u=1-t;
      const a=noise(42+i)*tau;
      const r=10+noise(68+i)*4.4;
      const x=u*u*sx+2*t*u*cx+t*t*px;
      const y=u*u*sy+2*t*u*cy+t*t*py;
      const pigment=i%8 ? ink : '#938b83';
      spot(c,x+cos(a)*r,y+sin(a)*r,.24+.76*noise(26+i),pigment,i%8 ? .43 : .12);
    }

    const curl=clamp(atan2(cx-px,py-cy),-1.25,1.25)*.73*clamp((floorY-cat.y)/(18*scale));
    const angle=hand.roll+mix(curl-.56*tuck+.06*side,-.8,forward)*(1-ease(lift*2));
    if (!hand.wrap) paintPaw(c,px,py,angle,lift);
  }

  function paintClasp(c) {
    c.save();
    c.translate(cat.x,cat.y);
    c.scale(scale*cat.dir,scale);

    for (const hand of paws) {
      if (!hand.wrap) continue;

      spot(c,hand.x,hand.y+1,16.3,'#350e1a',.34*hand.wrap,14);
      paintPaw(c,hand.x,hand.y,hand.roll,1-hand.wrap);
    }

    c.restore();
  }

  function swayTail(dt) {
    // Filter distance travelled, so a stationary grip settles and short
    // reversals still reach the tip between pointer events.
    const dx=(ball.x-swish.x)*cat.dir/scale;
    const dy=(ball.y-swish.y)/scale;
    swish.x=ball.x;
    swish.y=ball.y;
    const moving=phase==='held' || phase==='ready' || phase==='return';
    const decay=exp(-dt*11);
    const gain=moving && !settings.reducedMotion ? (1-decay)/dt : 0;
    swish.speed=min(800,swish.speed*decay+gain*hypot(dx,dy));
    swish.pull=clamp(swish.pull*decay+gain*(dx+.45*dy),-540,540);

    const interest=clamp((swish.speed-5)/420);
    swish.play=follow(swish.play,interest,interest>swish.play ? 12 : 3.3,dt);
    const pace=1.57+.17*sin(.83*clock)+.1*sin(1.49*clock+.45);
    swish.phase+=dt*(pace+2.32*swish.play)*(1-.55*nap.lids);

    const goal=.22*sin(swish.phase-1.28)+.28*swish.play*sin(2*swish.phase-.58)+swish.pull*.00063;
    swish.velocity+=dt*(310*(goal-swish.tip)-21*swish.velocity);
    swish.tip+=dt*swish.velocity;
  }

  // Bend each handle relative to its parent. Keeping the original spans
  // lets the curl lag behind the base without stretching the ink strokes.
  function tailJoint(parent,x,y,angle) {
    const dx=x-parent.u,dy=y-parent.v;
    const a=cos(angle),b=sin(angle);

    return {u:x,v:y,x:parent.x+a*dx-b*dy,y:parent.y+b*dx+a*dy};
  }

  function tail(c,tension,load,wag,trail,front=false) {
    const down=ease(nap.wrap/.69);
    const tuck=ease((nap.wrap-.24)/.47);
    const loop=ease((nap.wrap-.34)/.66);
    const sway=cat.lean*4;
    const lift=cat.crouch*26+nap.dip*19-load*52;
    const arch=rise.arch;
    // Let the stem follow a backward flick so the curl stays open.
    const outward=min(0,wag)**2;
    const tip=-128+sway+wag*26+10*outward+9*arch+7*(1-load)*(1-arch);
    const top=-118+lift-23*tension-24*load+wag*8-114*arch;
    const rootX=mix(-53-trail*16-37*arch,-103,tuck),rootY=mix(-19-trail*35-98*arch,-55,tuck);
    const stem=mix(-154-wag*8-24*outward-trail*16,-145+2*loop,tuck)-10*sin(PI*down);
    const bend=mix(-58+lift*.36-load*18-trail*8-124*arch,-31-3*loop,tuck);
    const twitch=settings.reducedMotion ? 0 : sin(clock*5.7)*sin(clock*.51)**16;
    const tipX=mix(mix(tip+wag*7,-221+sway*.4,trail),-105+101*loop+twitch*2,down);
    const tipY=mix(mix(top+7,-104-12*sin(swish.phase),trail),-37+19*loop-twitch*3,down);
    const ax=mix(-98-29*arch,-132,tuck),ay=mix(-8-42*trail-105*arch,-85,tuck);
    // Swing the tangent around the bend. This keeps the tail round as it
    // comes down from the upright pose and curves back toward the paws.
    const turn=-1.79-3.47*tuck;
    const rotating=sin(PI*tuck);
    const vx=cos(turn)*29,vy=sin(turn)*29;
    const bx=mix(mix(-145,-157,tuck),stem-vx,rotating);
    const by=mix(mix(-12-34*trail-122*arch,-56,tuck),bend-vy,rotating);
    const outX=mix(stem-9+26*down,stem+vx,rotating);
    const outY=mix(mix(mix(top+11,-75,trail),-7,tuck),bend+vy,rotating);

    const free=settings.reducedMotion ? 0 : (1-down)*(1-trail)*(1-load)*(1-arch)*(1-.78*nap.lids);
    const beat=swish.phase;
    const lower=.145*free*sin(beat);
    const upper=free*(.285+.067*swish.play)*sin(beat-.31-.19*swish.play);
    const curl=upper*.66+free*swish.tip*.44;
    const rootJoint={u:rootX,v:rootY,x:rootX,y:rootY};
    const base=tailJoint(rootJoint,ax,ay,.028*free*sin(beat+.51));
    const lowerBend=tailJoint(base,bx,by,.063*free*sin(beat+.27));
    const middle=tailJoint(lowerBend,stem,bend,lower);
    const upperBend=tailJoint(middle,outX,outY,lower);
    const crown=tailJoint(upperBend,mix(-162+wag*14-28*trail,-124+68*loop,down),
      mix(mix(top-24,-95,trail),-11,down),upper);
    const hook=tailJoint(crown,mix(mix(tip-9,-203,trail),-105+77*loop,down),
      mix(mix(top-12,-98,trail),-19,down),curl);
    const endBend=tailJoint(hook,mix(mix(tip+6,-215,trail),-96+82*loop,down),
      mix(mix(top-7,-99,trail),-24,down),curl);
    const end=tailJoint(endBend,tipX,tipY,curl+free*swish.tip*.79);

    function brush(dx,dy,u) {
      const p=new Path();

      if (front) p.moveTo(middle.x+dx,middle.y+dy);
      else {
        p.moveTo(rootX,rootY);
        p.bezierCurveTo(base.x,base.y+dy*.5,lowerBend.x+dx,lowerBend.y+dy,middle.x+dx,middle.y+dy);
      }

      p.bezierCurveTo(upperBend.x+dx,upperBend.y+dy,crown.x+dx*.6,crown.y+dy,hook.x+dx,hook.y+dy);
      p.quadraticCurveTo(endBend.x+dx,endBend.y+dy,end.x+dx*.86,end.y+dy*.84+u);

      return p;
    }

    const center=brush(0,0,0);
    if (front) {
      const rim=c.createLinearGradient(-135,-65,-135,-19);
      rim.addColorStop(0,'rgba(188,184,177,0.000)');
      rim.addColorStop(1,'rgba(188,184,177,0.518)');
      line(c,center,rim,23.8);
    }

    line(c,center,'#282729',20.5);
    line(c,center,'#101014',17.1);

    for (let i=0;i<39;i++) {
      const p=specks[i];
      line(c,brush(12*cos(p.a),12*sin(p.a),p.k*4),i%10 ? ink:'#dad2cd',.35+p.k*1.25,i%10 ? .34 : .09);
    }

    function fur(start,first,second,endPoint,from,to) {
      for (let i=from;i<to;i++) {
        const t=noise(1024+i);
        const f=1-t;
        const x=start.x*f**3+3*first.x*f*f*t+3*second.x*f*t*t+endPoint.x*t**3;
        const y=start.y*f**3+3*first.y*f*f*t+3*second.y*f*t*t+endPoint.y*t**3;
        const a=noise(1656+i)*tau;
        const r=9+noise(i*125)*6;
        spot(c,x+r*sin(a),y+r*cos(a),.3+noise(861+i)*1.12,ink,.23);
      }
    }

    if (!front) {
      fur(rootJoint,base,lowerBend,middle,0,190);
      fur(middle,upperBend,crown,hook,190,335);
    }

    for (const p of specks) {
      spot(c,end.x+cos(p.a)*(9+p.d*.25),end.y+sin(p.a)*(9+p.d*.25),p.s,ink,p.k*.8);
    }
  }

  function braceHindLegs(c,arch) {
    const plant=ease(arch/.29);

    for (const side of [1,-1]) {
      const x=mix(-40+side*13,-77+side*17,plant);
      const y=mix(-20,-11-(side>0 ? 3 : 0),plant);
      const kneeX=x+21*arch;
      const kneeY=-23-47*arch;
      const heelX=x-14*arch;
      const hipX=x-3;
      const hipY=-33-80*arch;
      const leg=new Path();
      leg.moveTo(hipX-24,hipY);
      leg.bezierCurveTo(hipX-23,kneeY-10,heelX-5,kneeY+9,heelX-10,-31);
      leg.quadraticCurveTo(heelX-9,-15,x-8,y);
      leg.lineTo(x+9,y);
      leg.bezierCurveTo(x+6,-27,kneeX+9,kneeY+24,kneeX+13,kneeY);
      leg.quadraticCurveTo(kneeX+19,hipY,hipX+18,hipY-4);
      leg.closePath();

      spot(c,x,1,17,ink,.12*arch,2);
      fill(c,leg,side>0 ? '#222024' : '#111014');
      for (const p of specks) {
        const px=heelX-9+cos(p.a)*p.d*.19;
        const py=-29-p.k*30+(1-arch)*16;
        spot(c,px,py,p.s*.71,ink,p.k*plant*.6);
      }

      const crease=new Path();
      crease.moveTo(x+7,y-5);
      crease.quadraticCurveTo(x+6,-33,kneeX+9,kneeY+10);
      line(c,crease,'#afa59d',1,.38*arch);
      c.save();
      c.translate(x,y);
      c.scale(.86,.85);
      paintPaw(c,0,0,-.41,0);
      c.restore();
    }
  }

  function hindPaws(c,u) {
    const stride=clamp((flight.to-flight.from)*cat.dir/(205*scale),.28,1);
    const lift=(floorY-cat.y)/scale;

    for (const side of [-1,1]) {
      const leg=u-side*.021;
      const reach=ease(leg/.305)*(1-ease((leg-.4)/.54));
      const bend=sin(PI*ease((leg-.16)/.66));
      const x=-54-(38+stride*28+side*12)*reach;
      const y=-11+min(lift,reach*(17-side*5)-27*ease((leg-.27)/.42));
      const heelX=x+7*reach-3*bend;
      const heelY=y-16-4*bend;
      const ankle=new Path();
      ankle.moveTo(-52,-28-26*reach);
      ankle.bezierCurveTo(-55-24*reach,-28-20*reach,heelX+13,heelY+2,heelX,heelY);
      ankle.quadraticCurveTo(heelX-6,y-10,x,y);
      line(c,ankle,'#232126',22);
      line(c,ankle,ink,19.5);
      c.save();
      c.translate(x,y);
      c.scale(.84,.84);
      paintPaw(c,0,0,(1.04+side*.09)*reach-.28*bend,0);
      c.restore();
    }
  }

  function eye(c,side,closing,focus,tx,ty) {
    c.save();
    c.translate(side*30,2);
    c.rotate(-side*.064);
    const radius=side===1 ? 14.8 : 15.3;
    const height=(1-closing)*(16.5+focus*1.6)+.3;
    const smile=closing*(6-11*nap.lids*(1-nap.yawn));
    const sleepy=nap.lids>.3 && nap.yawn<.5;
    const eyelid=sleepy ? ease((closing-.67)/.2) : ease((closing-.8)*6);

    if (eyelid<1) {
      c.save();
      c.globalAlpha=1-eyelid;
      const edge=new Path();
      edge.moveTo(-radius,0);
      edge.bezierCurveTo(-radius,-height*1.31-smile,radius,-height*1.28-smile,radius,0);
      edge.bezierCurveTo(radius,height*1.3-smile,-radius,height*1.3-smile,-radius,0);
      fill(c,edge,paperWhite);
      paintPath(c,edge,'clip');
      const dx=tx-side*10,dy=ty-2;
      const distance=hypot(dx,dy,36);
      const px=dx/distance*8.2,py=mix(dy/distance*7.8,-smile*.7,nap.lids*.74);
      spot(c,px,py,8.55+focus*1.05,'#151316',1,11.8);
      spot(c,px-2.5,py-4.2,2.75,'#fffdf9');
      spot(c,px+2.1,py-.8,.93,'#fffdf9',.86);
      c.restore();
    }

    if (eyelid>0) {
      const lid=new Path();
      lid.moveTo(-14,1);
      lid.quadraticCurveTo(-1,-smile*1.6,13,1);
      line(c,lid,paperWhite,2.4,eyelid);
    }

    c.restore();
  }

  function paintEars(c) {
    for (const ear of ears) {
      const {side,at,strength}=ear;
      const t=clock-at;
      const kick=ease(t/.078)*(1-ease((t-.078)/.132));
      const rebound=ease((t-.138)/.069)*(1-ease((t-.207)/.124));
      const flick=(kick-.22*rebound)*strength;
      const perk=.065*rub.warmth+.048*side*rub.x+.13*rise.bow+.06*rise.arch*nap.yawn;

      c.save();
      c.scale(side,1);
      c.translate(46,-37);
      c.rotate(perk+flick*.39);
      c.translate(-46,37+flick*2);
      ear.fur(c);

      const tw=sin(clock*2+side)*1.5+cat.crouch*4+flick*3;
      const triangle=new Path();
      triangle.moveTo(62,-76+tw);
      triangle.quadraticCurveTo(53,-61,41,-50);
      triangle.lineTo(64,-30);
      triangle.closePath();
      fill(c,triangle,'#c6958c',.4+.10*rub.warmth);

      for (let n=0;n<12;n++) {
        const p=new Path();
        const y=-50+n*1.55;
        p.moveTo(62,y);
        p.lineTo(48+noise(n)*15,y-13*noise(15+n));
        line(c,p,'#100f13',.32+noise(n+2)*2,.64);
      }

      c.restore();
    }
  }

  function paintHead(c,tension,blinkAmount,tx,ty) {
    const happy=max(pleasure,rub.warmth);
    const closed=clamp(blinkAmount+nap.lids+max(ease(pleasure*1.98),ease(rub.warmth*1.29)));
    const focus=clamp(tension+.25*cat.crouch+.56*aim.near);
    const shiftX=mix(cat.lookX*9,-7,nap.lids)*(1-.58*rub.warmth);
    const shiftY=mix(cat.lookY*5,4,nap.lids)-6*nap.yawn-2.4*rub.warmth;
    c.save();
    paintEars(c);
    head(c);
    flecks(c,0,-3,80,59,.83);

    c.translate(shiftX,shiftY);
    eye(c,-1,closed,focus,tx-shiftX,ty-shiftY);
    eye(c,1,closed,focus,tx-shiftX,ty-shiftY);
    fill(c,new Path('M-4.4 15Q0 13.5 4.5 15 Q3 19 0 19.6 Q-3 19 -4.4 15Z'),'#dfb4a6');

    if (nap.yawn>0) {
      c.save();
      c.translate(0,22);
      c.scale(.58+.42*nap.yawn,nap.yawn);
      const mouth=new Path('M-9 0 Q-1 -4 9 0 Q8 22 0 21 Q-8 21 -9 0Z');
      fill(c,mouth,'#5e2b33');
      paintPath(c,mouth,'clip');
      spot(c,0,18,7,'#e7978c',1,6);
      fill(c,new Path('M-9 0 L-6 6 L-5 0 M9 0 L6 6 L5 0'),paperWhite);
      c.restore();
    }

    for (const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      const grin=new Path();
      grin.moveTo(0,19);
      grin.quadraticCurveTo(3,25+closed*3,8+closed*3,20);
      line(c,grin,'#eee4d9',1.08,.87);

      for (let i=0;i<3;i++) {
        const p=new Path();
        const slope=(i-1)*14+cat.lookY*4;
        p.moveTo(26,21+4.8*i);
        p.quadraticCurveTo(59,20+4.5*i+slope*.5,96-(i===2?7:0),18+4*i+slope);
        line(c,p,ink,1.24,.86);
        c.save();
        const rim=new Path();
        rim.ellipse(-side*shiftX,-shiftY,74,52,0,0,tau);
        paintPath(c,rim,'clip');
        line(c,p,paperWhite,.9,.64);
        c.restore();
        spot(c,18+(i%2)*4,18+i*3,.78,'#dfcab9',.8);
      }

      if (happy>.01) {
        for (let k=0;k<3;k++) {
          const p=new Path();
          p.moveTo(37+k*4,20);
          p.lineTo(39+k*4,16);
          line(c,p,'#e28277',1.5,happy*.84);
        }
      }
      c.restore();
    }

    c.restore();
  }

  function collar(c,tilt) {
    const fold=nap.cheek;
    const center=mix(.55*tilt-.04-.078*rub.x,-1.19,fold);
    const span=.78+.14*fold;

    // Follow the curve of the jaw. The two ends disappear into the fur.
    function along(u,depth) {
      const t=center+u*span;
      const inset=17*ease((abs(u)-.55)/.45);
      const r=depth-inset;

      return {x:(77+r)*sin(t),y:(56+r)*cos(t)};
    }

    const ribbon=new Path();
    const seam=new Path();

    for (let i=0;i<=36;i++) {
      const u=i/18-1;
      const outer=along(u,10.6);
      const inner=along(u,7.6);
      ribbon.lineTo(outer.x,outer.y);
      seam.lineTo(inner.x,inner.y);
    }

    for (let i=36;i>=0;i--) {
      const inner=along(i/18-1,-10);
      ribbon.lineTo(inner.x,inner.y);
    }

    ribbon.closePath();
    const left=along(-1,4),right=along(1,4);
    const shade=c.createLinearGradient(left.x,left.y,right.x,right.y);
    shade.addColorStop(0,'#3c0514');
    shade.addColorStop(.36,settings.red);
    shade.addColorStop(.65,settings.red);
    shade.addColorStop(1,'#560b1f');
    line(c,ribbon,'#130d12',2.4,.8);
    fill(c,ribbon,shade);
    line(c,seam,'#ffac8c',.96,.48);

    const hook=along(.065,8);
    c.save();
    c.translate(hook.x,hook.y);
    c.rotate(-tilt+bell.angle);
    const ring=new Path();
    ring.ellipse(0,1.8,2.3,3.1,0,0,tau);
    line(c,ring,'#482615',2.8);
    line(c,ring,'#ebc078',1.45);
    spot(c,0,12,8.5,'#160e12',.66);
    const brass=c.createRadialGradient(-2.6,7.8,.85,0,11,8);
    brass.addColorStop(0,'#fff0ad');
    brass.addColorStop(.48,'#efb556');
    brass.addColorStop(.84,'#c18438');
    brass.addColorStop(1,'#8a5024');
    spot(c,0,11,8,brass);
    spot(c,-2.9,7.7,1.42,'#fff8ce');
    line(c,new Path('M-7.6 10.2Q0 8.5 7.6 10.2'),'#78411d',1);
    line(c,new Path('M-7.5 11.1Q0 9.5 7.5 11.1'),'#ffe3a1',.8,.83);
    spot(c,0,13.1,1.67,'#381f1b');
    line(c,new Path('M0 13.5v5'),'#381f1b',1.15);
    c.restore();
  }

  function paintCat() {
    const c=pen;
    // Turn to face the landing spot while the hind legs load up.
    const loading=phase==='ready' && !flight && cat.y===floorY && !settings.reducedMotion;
    const turning=phase==='return' && grip.out<0 && !settings.reducedMotion;
    let turn=turning ? 1-ease(abs(age-.315)/.18) : 0;

    if (loading && turnFirst) turn=1-ease(abs(age-.115)/.115);

    const u=flight?.progress ?? 0;
    const takeoff=flight && !settings.reducedMotion ? 1-ease(u/.27) : 0;
    const load=loading ? ease(age/.28) : takeoff;
    const beat=loading ? clamp((age-.115)/(windup-.115)) : 0;
    const wag=sin(tau*(2*beat+.12*beat*(1-beat)))*ease(beat/.19)*ease((1-beat)/.17);
    const trail=flight && !settings.reducedMotion ? sin(PI*u)**2 : 0;
    const airborne=clamp((floorY-cat.y)/(48*scale));
    const tense=clamp(airborne+cat.crouch);
    const low=cat.crouch*26+cat.land*18+nap.dip*19+nap.fold*22;
    const breath=settings.reducedMotion ? 0 : sin(clock*1.76);
    const inhale=(settings.reducedMotion ? 0 : mix(sin(clock*2.36)*2.8,breath*.93,nap.curl))*(1-tense);
    const nod=(cat.lookY*.097+.035*sin(clock*1.66))*(1-nap.lids)+pleasure*.12;
    c.save();
    const room=(cat.dir>0 ? cat.x : W-cat.x)/scale;
    const forwardRoom=W/scale-room;
    const shift=nap.curl*max(0,169-room)-rise.bow*max(0,170-forwardRoom);
    const origin=cat.x+cat.dir*scale*shift;
    c.translate(origin,cat.y);
    c.scale(scale*cat.dir,scale);

    for (const side of [-1,1]) {
      const extension=side===1 ? rise.near : rise.far;
      if (extension>0) spot(c,107+side*19,1,23,ink,.16*extension,2.9);
    }

    c.save();
    c.translate(turn*115,0);
    const tailFit=clamp((room-4)/(208-14*load+32*trail),.48,1);
    c.scale(mix(tailFit,1,max(nap.wrap,rise.arch)),1);
    tail(c,tense,load,wag,trail);
    c.restore();

    if (flight && !settings.reducedMotion) hindPaws(c,u);
    if (rise.arch>0) braceHindLegs(c,rise.arch);

    if (nap.curl>0) {
      c.save();
      c.translate(-18*rise.arch,-63*rise.arch);
      c.rotate(.24*rise.arch);
      c.scale(.5+.5*nap.curl,.55+(.45-.027*breath)*nap.curl);
      haunch(c);
      c.restore();
    }

    c.save();
    c.translate(17*turn+wag*3.3-12*trail-17*nap.curl,inhale*.6-12*trail-49*rise.arch);
    c.transform(1,0,-rub.x*.075,1,0,0);
    c.rotate(trail*.34+rise.arch*.43);
    c.scale(1+.085*cat.crouch+.12*airborne,1-low/208-airborne*.12-.19*nap.curl);
    torso(c);
    c.globalAlpha=1-rise.arch;
    hind(c);
    const rim=c.createLinearGradient(-74,-53,-31,-10);
    rim.addColorStop(0,'rgba(111,102,100,0.000)');
    rim.addColorStop(.52,'#988b82');
    rim.addColorStop(1,'rgba(64,62,66,0.000)');
    line(c,knee,rim,1.25,.65*(1-trail));
    line(c,hock,'#ada19a',.8,.34*(1-trail));
    c.restore();

    if (toy && !toy.clasp) {
      c.save();
      c.setTransform(pixelWidth/W,0,0,pixelHeight/H,0,0);
      drawCord(c,toy);
      c.restore();
    }

    c.save();
    c.translate(-16*turn,0);
    for (const hand of rise.near>0 ? stretchedPaws : paws) {
      if (hand.lift<.1) limb(c,hand,low,airborne);
    }
    c.restore();

    const awakeX=17*(1-turn)+cat.lean*8+cat.lookX*(5+7*aim.near)+load*13+trail*18+rub.x*18;
    const awakeY=-158+low*.85+airborne*16+cat.lookY*6-pleasure*4+11*load+rub.y*9-rub.warmth*3;
    const headX=mix(mix(awakeX,39,nap.cheek)+6*sin(nap.cheek*PI),58-5*nap.yawn,rise.bow);
    const headY=mix(mix(awakeY,-66,nap.cheek)+9*nap.dip*(1-nap.cheek),
      -95-11*nap.yawn,rise.bow)+inhale-12*nap.yawn;
    const tilt=nod*(1-turn)+.13*cat.lean+.21*nap.cheek-.092*nap.dip+.16*rub.x-.027*wag-.11*trail
      +rise.bow*(.10-.18*nap.yawn);
    const tx=aim.x-headX,ty=aim.y-headY;
    const width=1-.08*flip+.03*cat.land;
    const height=1-.06*cat.land+.04*airborne-.046*nap.cheek;
    facePose.x=origin+headX*scale*cat.dir;
    facePose.y=cat.y+headY*scale;
    facePose.angle=tilt;
    c.save();
    c.translate(headX,headY);
    c.rotate(tilt);
    c.scale(width,height);
    collar(c,tilt);
    c.restore();

    if (nap.wrap>.33) {
      c.save();
      c.globalAlpha=ease((nap.wrap-.33)/.43);
      tail(c,tense,load,wag,trail,true);
      c.restore();
    }

    c.save();
    c.translate(headX,headY);
    c.rotate(tilt);
    c.scale(width,height);
    paintHead(c,tense,blink,tx*cos(tilt)+ty*sin(tilt),ty*cos(tilt)-tx*sin(tilt));
    c.restore();

    c.translate(-16*turn,0);
    for (const hand of paws) {
      if (hand.lift>=.1) limb(c,hand,low,airborne);
    }

    c.restore();
  }

  function paintBall() {
    const c=pen;
    const r=radius();
    const press=compression.amount;
    const wall=compression.normal!==0;
    const wallGap=max(0,min(ball.x,W-ball.x)-r);
    const x=ball.x+compression.normal*press*r*exp(-wallGap/r);
    const y=ball.y+(wall ? 0 : press*r*exp(-max(0,floorY-ball.y-r)/r));
    const wide=1+.68*press,flat=1-press;
    drawString(c);
    c.save();
    c.translate(x,y);
    c.scale(scale*(wall ? flat : wide),scale*(wall ? wide : flat));
    c.rotate(ball.angle);
    spot(c,0,0,22.7,settings.red);
    c.save();
    const rim=new Path();
    rim.arc(0,0,22.15,0,tau);
    paintPath(c,rim,'clip');

    for (const {angle,k,bend} of twine) {
      c.save();
      c.rotate(angle);
      const p=new Path();
      p.moveTo(-25,k*26);
      p.quadraticCurveTo(3,k*27-21*bend,24,k*26+5);
      line(c,p,k>.3?'#6c0721':'#f8b5a5',1.05,.55);
      c.restore();
    }

    c.restore();

    for (let j=0;j<6;j++) {
      const p=new Path();
      p.ellipse(.4,-.2,22.2+noise(j),21+noise(j+2),j*.68,j,j+2.2);
      line(c,p,settings.red,.76,.7);
    }

    c.restore();
  }

  const strand=[];
  const links=26;
  const spacing=5.35;
  let stillFor=0;

  function layString() {
    strand.length=0;
    const side=ball.x>W/2 ? -1 : 1;
    const start=ball.y+.62*radius();
    const length=spacing*scale;
    stillFor=0;

    for (let i=0;i<=links;i++) {
      const t=i/links;
      const floor=floorY+scale*(1.8+3.45*sin(12*t-.8)-1.7*sin(20*t));
      const x=ball.x+side*length*i*.95;
      const y=mix(start,floor,ease(i/4));
      strand.push({x,y,px:x,py:y,vx:0,vy:0,floor});
    }
  }

  function constrainLink(a,b,length,pinned,stiffness) {
    const dx=b.x-a.x,dy=b.y-a.y;
    const distance=sqrt(dx*dx+dy*dy);

    if (distance<.0001) return;

    // Thread transmits tension but buckles under compression. A weak
    // short-range separation keeps adjacent folds from stacking up.
    const correction=distance>length ? 1-length/distance : .028*stiffness*min(0,1-.89*length/distance);
    const share=pinned ? 0 : .5;
    a.x+=dx*correction*share;
    a.y+=dy*correction*share;
    b.x-=dx*correction*(1-share);
    b.y-=dy*correction*(1-share);
  }

  function stringStep(dt) {
    if (dt<=0) return;

    const root=strand[0];
    const length=spacing*scale;
    const y=ball.y+.62*radius();
    const moved=hypot(ball.x-root.x,y-root.y);
    stillFor=ball.rest && moved<.01 ? stillFor+dt : 0;

    if (stillFor>1.65) return;

    // Spread abrupt pointer travel through the strand without injecting
    // an unbounded impulse at the first link.
    const dx=ball.x-root.x,dy=y-root.y;
    root.x=ball.x;
    root.y=y;
    const drag=exp(-dt*4.4);
    const shift=max(0,moved-2*length);

    // The ball can run over a slack strand. Let it fold under the ball
    // instead of shoving the loose end in front of a fast roll.
    const stiffness=1-.96*ease(moved/(dt*185*scale));
    const bend=.006+.017*stiffness;

    for (let i=1;i<=links;i++) {
      const p=strand[i];
      const carry=shift>0 ? max(0,1-i*length/shift) : 0;
      p.px=p.x+dx*carry;
      p.py=p.y+dy*carry;
      p.x=p.px+p.vx*drag*dt;
      p.y=p.py+(p.vy*drag+gravity()*.72*dt)*dt;
    }

    // Keep the yarn flexible under its own weight. Alternating the passes
    // lets slack travel up from the free end after each impact.
    for (let pass=0;pass<9;pass++) {
      for (let j=1;j<=links;j++) {
        const i=pass%2 ? links-j+1 : j;
        const p=strand[i];
        constrainLink(strand[i-1],p,length,i===1,stiffness);
        p.y=clamp(p.y,2,p.floor);
        p.x=clamp(p.x,2,W-2);
      }

      for (let i=1;i<links;i++) {
        const a=strand[i-1],p=strand[i],b=strand[i+1];
        p.x+=bend*(a.x+b.x-2*p.x);
        p.y+=bend*(a.y+b.y-2*p.y);
      }

      // A short fold has some width even after the strand goes slack.
      for (let i=3+pass%3;i<=links;i+=3) {
        const a=strand[i-3],b=strand[i];
        const dx=b.x-a.x,dy=b.y-a.y;
        const d=sqrt(dx*dx+dy*dy);

        if (d>=length*2.2 || d<.001) continue;

        const push=.072*stiffness*(length*2.2/d-1);

        if (i!==3) {
          a.x-=dx*push;
          a.y-=dy*push;
        }

        b.x+=dx*push;
        b.y+=dy*push;
      }
    }

    const friction=exp(-dt*25);

    for (let i=1;i<=links;i++) {
      const p=strand[i],a=strand[i-1];
      const distance=hypot(p.x-a.x,p.y-a.y);

      if (distance>length*1.045) {
        const factor=length*1.045/distance;
        p.x=mix(a.x,p.x,factor);
        p.y=mix(a.y,p.y,factor);
      }

      p.y=clamp(p.y,2,p.floor);
      p.x=clamp(p.x,2,W-2);
      p.vx=clamp((p.x-p.px)/dt,-930,930);
      p.vy=clamp((p.y-p.py)/dt,-930,930);

      if (p.y>=p.floor-.38*scale) {
        p.vx*=friction;
        p.vy=min(p.vy,0)*.32;
      }
    }
  }

  function drawString(c) {
    const path=new Path();
    const tip=strand[links];
    let cx=strand[0].x,cy=strand[0].y;
    path.moveTo(cx,cy);

    for (let i=1;i<links;i+=2) {
      const a=strand[i-1],p=strand[i],b=strand[i+1];
      const x=(a.x+2*p.x+b.x)/4,y=(a.y+2*p.y+b.y)/4;
      path.quadraticCurveTo(cx,cy,(cx+x)/2,(cy+y)/2);
      cx=x;
      cy=y;
    }

    path.quadraticCurveTo(cx,cy,tip.x,tip.y);
    line(c,path,settings.red,1.85*scale,.94);
    line(c,path,'#ff9c8d',.45*scale,.47);
    spot(c,tip.x,tip.y,1.16*scale,settings.red);
  }

  function resized(oldWidth,oldHeight) {
    const previous=floorY;
    scale=min(scale,H/401);
    floorY=H*.785;
    cat.x=ready ? cat.x*W/oldWidth : W*.43;
    cat.y=ready ? min(floorY,cat.y+floorY-previous) : floorY;
    if (flight) {
      flight.from*=W/oldWidth;
      flight.to*=W/oldWidth;
      flight.height*=H/oldHeight;
    }
    ball.x=ready ? ball.x*W/oldWidth : W*.735;
    ball.y=ball.rest ? floorY-radius() : ball.y*H/oldHeight;
    swish.x=ball.x;
    swish.y=ball.y;
    layString();
    ready=true;
  }

  function play(next) {
    phase=next;
    age=0;
    activity=clock;

    if (next==='held' || next==='ready' || next==='sit') {
      grip=null;
      for (const hand of paws) hand.wrap=0;
    }
  }

  function speckle(x,y,n,red=false) {
    if (settings.reducedMotion) return;

    for (let i=0;i<n;i++) {
      const speed=40+rng()*153;
      const a=rng()*PI;
      particles.push({x,y,vx:cos(a)*speed,vy:-sin(a)*speed,r:1+rng()**2*3.8,life:.26+rng()*.36,max:.62,red});
    }
  }

  function heart(side) {
    if (chirp>0) return;

    chirp=.76;
    const edge=cat.dir*side>0 ? W-facePose.x : facePose.x;
    const direction=cat.dir*side*(edge<147*scale ? -1 : 1);
    const x=facePose.x+direction*124*scale;
    particles.push({x,y:facePose.y-58*scale,vx:direction*8,vy:-47*scale,r:1,life:1.14,max:1.14,heart:true});
  }

  function petHead(point,distance=0) {
    activity=clock;
    const localX=(point.x-cat.x)*cat.dir/scale-17;
    const localY=(point.y-cat.y)/scale+155;
    rub.dx=clamp(localX/72,-1,1);
    rub.dy=clamp(localY/70,-1,1);
    rub.until=clock+(distance ? .12 : .34);
    rub.stroke+=distance/scale;

    if (phase==='sit' && clock-rub.flicked>.32 && (!distance || rub.stroke>39)) {
      const alternate=ears[0].strength===1 ? 1 : -1;
      const side=abs(rub.dx)>.14 ? Math.sign(rub.dx) : alternate;
      rub.stroke=0;
      rub.flicked=clock;

      for (const ear of ears) {
        const nearest=ear.side===side;
        ear.at=clock+(nearest ? .025 : .142);
        ear.strength=settings.reducedMotion ? 0 : (nearest ? 1 : .42);
      }

      heart(side);
    }

    wake();
  }

  function petMotion(dt) {
    const touching=hold?.kind==='pet' && hold.inside;
    const active=touching || clock<rub.until;
    const target=active && phase==='sit' ? 1 : 0;
    const previous=rub.x;
    const amount=settings.reducedMotion ? .26 : 1;
    rub.warmth=follow(rub.warmth,target,target ? 14 : 5.8,dt);
    rub.x=follow(rub.x,rub.dx*rub.warmth*amount,target ? 14 : 9,dt);
    rub.y=follow(rub.y,rub.dy*rub.warmth*amount,target ? 13 : 9,dt);

    if (touching) activity=clock;

    // The bell lags behind the neck when a stroke reverses.
    const drag=(rub.x-previous)/dt;
    const hang=clamp(.078*drag-.2*cat.lean,-.65,.65);
    bell.speed+=(145*(hang-bell.angle)-12*bell.speed)*dt;
    bell.angle+=bell.speed*dt;
  }

  function launchBall(vx,vy) {
    ball.rest=false;
    ball.grounded=false;
    ball.vx=vx;
    ball.vy=vy;
    ball.spin=vx/radius()*.52;

    const localX=(ball.x-cat.x)*cat.dir/scale;
    const localY=(ball.y-cat.y)/scale;
    const close=hypot(localX-16,localY+59)<54;

    if (waking || nap.lids>.3 || nap.wrap>.01) play('stir');
    else if (phase==='held' && close && cat.y===floorY && hypot(vx,vy)<155*scale) startCatch();
    else preparePounce();

    wake();
  }

  function throwTo(x,y) {
    const destination=clamp(x,65*scale,W-65*scale);
    const height=clamp(floorY-y,56*scale,173*scale);
    const vy=-sqrt(2*gravity()*height);
    launchBall(tossSpeed(destination,vy),vy);
  }

  function autoThrow() {
    if (hold || pull) return;

    putBack();
    throwTo(cat.x<W/2 ? W*.82 : W*.18,H*.28);
  }

  function inCat(p) {
    const dx=(p.x-cat.x)*cat.dir/scale,dy=(p.y-cat.y)/scale;
    const x=(p.x-facePose.x)*cat.dir/scale;
    const y=(p.y-facePose.y)/scale;
    const across=x*cos(facePose.angle)+y*sin(facePose.angle);
    const up=y*cos(facePose.angle)-x*sin(facePose.angle);
    const onEar=up<-37 && up>-100 && abs(across)>25 && abs(across)<84;
    const onBack=rise.arch>0 && hypot((dx+64)/82,(dy+60+64*rise.arch)/69)<1;
    const onPaws=rise.near>0 && dx>0 && dx<40+104*rise.near && dy>-37 && dy<5;

    return onEar || onBack || onPaws || hypot(across/84,up/68)<1
      || hypot((dx+16+39*nap.curl)/(83+12*nap.curl),(dy+60)/67)<1;
  }

  function watch(p) {
    gaze.x=p.x;
    gaze.y=p.y;
    gaze.active=true;
    activity=clock;
    wake();
  }

  // A single pass just draws Sumi's gaze. Reversing over the forehead pets it.
  function rubAcross(p) {
    const across=(p.x-facePose.x)/scale;
    const down=(p.y-facePose.y)/scale;

    if (phase!=='sit' || nap.lids>.12 || abs(across)>78 || down>30 || down< -80) {
      stroke.last=null;
      return;
    }

    if (!stroke.last || clock-stroke.at>.26) {
      stroke.direction=0;
      stroke.run=0;
      stroke.returning=false;
      stroke.last=p;
    }

    const dx=(p.x-stroke.last.x)/scale;
    const distance=hypot(p.x-stroke.last.x,p.y-stroke.last.y);
    stroke.at=clock;
    stroke.last=p;

    if (abs(dx)<.15) return;

    const direction=Math.sign(dx);
    if (direction!==stroke.direction) {
      stroke.returning=stroke.returning || stroke.run>32;
      stroke.direction=direction;
      stroke.run=0;
    }

    stroke.run+=abs(dx);
    if (stroke.returning && stroke.run>7) petHead(p,distance);
  }


  function pullString(xPos,yPos) {
    const dx=xPos-pull.startX,dy=yPos-pull.startY;
    const distance=hypot(dx,dy);

    if (distance<5 && !dragged) return;

    if (!dragged) {
      takeFish(pull.i,true);
      pull.origin=toy.start;
    }

    dragged=true;
    const p=project(xPos,yPos);
    const f=toy;
    const {h}=pull.origin;
    // Continue measuring a tug even when the fish reaches the floor.
    pull.x=p.x+pull.origin.x-pull.point.x;
    pull.y=p.y+pull.origin.y-pull.point.y;
    const x=clamp(pull.x,h*.2,W-h*.2);
    const y=clamp(pull.y,h*.5,floorY-h*.46);
    const angle=f.home.angle-.56*atan2(x-f.home.x,max(y,24));
    pull.target={x,y,h,angle};

    if (!f.grip && !f.loose) Object.assign(f,pull.target);

    watch(pull.target);
    const saved=Boolean(host.clip(pull.i));
    const ready=saved ? dy>=40 : distance>=16;

    if (ready===pull.ready) return;

    pull.ready=ready;

    if (saved) showHint(ready ? 'Release to copy' : 'Pull down to copy',ready);
    else if (!f.grip) showHint(ready ? 'Bring it closer' : 'Dangle the fish',ready);
  }

  function releaseString(cancelled) {
    const {i,ready,caught}=pull;
    pull=null;
    gaze.active=false;

    if (!dragged) {
      if (!cancelled) host.open(i);
      return;
    }

    showHint('');

    if (cancelled) {
      returnFish();
      return;
    }

    if (!toy.grip) {
      if (ready && !caught) takeFish(i);
      else returnFish();
    }

    if (ready && host.clip(i)) host.copy(i);
  }

  function press(x,y,timeStamp) {
    if (hold || pull) return;

    const i=fishAt(x,y);

    if (host.editing()>=0) {
      if (i>=0) host.open(i);
      else host.close();
      return;
    }

    const p=project(x,y);
    glance=null;
    showHint('');
    stroke.last=null;

    if (i>=0) {
      dragged=false;
      watch(p);
      pull={startX:x,startY:y,point:p,i,ready:null};
      return;
    }

    putBack();
    const ballHit=hypot(p.x-ball.x,p.y-ball.y)<max(34*scale,25*W/width);
    const kind=ballHit?'pick':inCat(p)?'pet':'throw';
    hold={kind,start:p,last:p,at:timeStamp,dragged:false,inside:true,vx:0,vy:0};
    watch(p);

    if (kind==='pet') petHead(p);
    if (kind==='pick') {
      ball.vx=ball.vy=ball.spin=0;
      ball.grounded=false;
      ball.rest=false;
      play('held');
    }
  }

  function move(x,y,timeStamp,mouse) {
    if (pull) {
      pullString(x,y);
      return;
    }

    const index=hold ? -1 : fishAt(x,y);

    if (hover!==index) {
      if (hover>=0) host.clearHover();
      hover=index;

      if (index>=0 && host.editing()<0 && toy?.i!==index) {
        noticeFish(index);
        const text=host.clip(index);
        showHint(text ? '↓ '+text.slice(0,100) : 'Drag to play');
      }
    }

    if (hover>=0) return;

    const p=project(x,y);
    if (hold || nap.lids<.12) watch(p);
    if (!hold && mouse) rubAcross(p);
    if (!hold) return;

    if (hold.kind==='pet') {
      hold.inside=inCat(p);
      if (hold.inside) petHead(p,hypot(p.x-hold.last.x,p.y-hold.last.y));
      hold.last=p;
      return;
    }

    if (hypot(p.x-hold.start.x,p.y-hold.start.y)>4) hold.dragged=true;

    if (hold.dragged) {
      const d=clamp((timeStamp-hold.at)/1000,.002,.12);
      hold.vx=follow(hold.vx,(p.x-hold.last.x)/d,27,d);
      hold.vy=follow(hold.vy,(p.y-hold.last.y)/d,27,d);
      hold.last=p;
      hold.at=timeStamp;
      if (phase!=='held') play('held');
      const previousX=ball.x;
      ball.x=clamp(p.x,radius(),W-radius());
      ball.y=clamp(p.y,radius(),floorY-radius());
      ball.rest=false;
      const contact=ease((ball.y+2*radius()-floorY)/radius());
      ball.angle+=(ball.x-previousX)*mix(.37,1,contact)/radius();
    }
  }

  function release(timeStamp) {
    if (pull) {
      releaseString(false);
      return;
    }

    if (!hold) return;

    const grabbed=hold;
    hold=null;
    gaze.active=false;

    if (grabbed.kind==='pet' && grabbed.inside) rub.until=max(rub.until,clock+.1);

    if (grabbed.dragged) {
      const slow=exp(-.012*(timeStamp-grabbed.at));
      launchBall(clamp(grabbed.vx*slow,-875,875),clamp(grabbed.vy*slow,-625,590));
    } else if (grabbed.kind==='pick') autoThrow();
    else if (grabbed.kind==='throw') throwTo(grabbed.start.x,grabbed.start.y);
  }

  function leave() {
    gaze.active=false;
    stroke.last=null;

    if (hover>=0 && !pull) host.clearHover();

    hover=-1;
    wake();
  }

  function cancel() {
    if (pull) releaseString(true);
    if (phase==='held') launchBall(0,0);

    hold=null;
    leave();
  }

  function startCatch() {
    const out=cat.x<W/2 ? cat.dir : -cat.dir;
    grip={
      x:(ball.x-cat.x)*cat.dir/scale,
      y:(ball.y-cat.y)/scale,
      angle:ball.angle,
      drift:clamp(ball.vx*cat.dir/scale*gatherTime/2,-10,10),
      rise:clamp(ball.vy/scale*gatherTime/2,-6,12),
      out,
      arms:paws.map(({x,y,lift,roll})=>({x,y,lift,roll}))
    };

    play('gather');
    ball.vx=ball.vy=ball.spin=0;
    ball.grounded=false;
    ball.rest=false;
  }

  function recordCatch(item) {
    fetches++;
    host.scored(fetches,item);
  }

  function gotIt() {
    play('caught');
    speckle(ball.x,ball.y+radius()*.45,7,true);
    recordCatch('yarn');
  }

  function finishStroke(hand) {
    const {out}=grip;
    const batting=hand.side===-out;
    const sweep=1-(1-clamp(age/.20))**2;
    const relax=batting ? ease((age-.125)/.19) : ease(age/.155);
    hand.lift=1-relax;
    hand.x=16+out*(batting ? -2+46*sweep : 28);
    hand.y=batting ? -47-17*sweep : -14;
    hand.roll=-out*(batting ? 1.59+.52*sweep : -.09)*(1-relax);
  }

  function batBack() {
    const direction=grip.out*cat.dir;
    const target=clamp(cat.x+direction*230*scale,50,W-50);
    ball.vy=-(settings.reducedMotion ? 120 : 239)*scale;
    ball.vx=tossSpeed(target,ball.vy);
    ball.spin=.52*ball.vx/radius();
    ball.grounded=false;
    ball.rest=false;
    speckle(ball.x-direction*radius(),ball.y+6*scale,8,true);
    play('return');
  }

  // The ball and the two wrists share a moving center until the batting stroke.
  function catchPose() {
    const gathering=phase==='gather';
    const t=gathering ? 0 : min(age,batTime);
    const settle=gathering ? clamp(age/gatherTime) : 1;
    const absorb=settle*(2-settle);
    const close=ease(t/.105);
    const scoop=ease((t-.045)/.315);
    const cuddle=ease((t-.21)/.16)*(1-ease((t-.68)/.16));
    const wind=ease((t-.8)/.205);
    const strike=ease((t-1.005)/.125);
    const {out}=grip;
    const x=mix(grip.x+grip.drift*absorb,16,scoop)+out*(12*wind+9*strike);
    const y=mix(min(-22,grip.y+grip.rise*absorb),-54,scoop)-5*sin(PI*scoop)
      -2*cuddle+9*wind-5*strike;

    ball.x=cat.x+cat.dir*scale*x;
    ball.y=cat.y+scale*y;
    ball.angle=grip.angle+cat.dir*(grip.drift*absorb/22-.68*scoop+out*(.26*wind+.33*strike));
    pleasure=max(pleasure,.75*cuddle);
    const room=(cat.dir===1 ? W-cat.x : cat.x)/scale;

    for (const [i,hand] of paws.entries()) {
      const {side}=hand;
      const support=side===out;
      const start=grip.arms[i];
      const reach=ease(settle);
      const spread=34-11*close-1.5*cuddle;
      const windX=support ? -16*wind : 23*(wind-strike);
      const windY=support ? 26*wind+5*strike : 10*wind-12*strike;
      // Scoop from above if there is no room beyond the yarn for the far paw.
      const arc=side===1 ? Math.acos(clamp((min(room-20,123)-x)/spread)) : 0;
      const wristX=x+side*(spread*cos(arc)+windX);
      const wristY=min(-11,y+5+windY-spread*sin(arc)-9*sin(PI*settle));
      const angle=side*(1.85+.2*close-(support ? 1.96 : .46)*wind)-arc;
      const rotation=atan2(sin(angle-start.roll),cos(angle-start.roll));

      hand.beat=0;
      hand.x=mix(start.x,wristX,reach);
      hand.y=mix(start.y,wristY,reach);
      hand.lift=mix(start.lift,1,reach);
      hand.roll=start.roll+rotation*reach;
      hand.wrap=close*(1-wind);
    }

    if (gathering && age>=gatherTime) gotIt();
    else if (t>=batTime) batBack();
  }

  function tossSpeed(target,vy) {
    const g=gravity();
    const impact=sqrt(vy*vy+2*g*max(0,floorY-radius()-ball.y));
    const airTime=(impact-vy)/g;

    // Leave room for the smaller hops and the roll beyond first contact.
    return (target-ball.x)/(airTime+.89*impact/g+.17);
  }

  function impactYarn(speed,normal) {
    const force=ease((speed/scale-48)/590);

    if (settings.reducedMotion || force<.015) return;

    compression.normal=normal;
    compression.amount=.043*force;
    compression.velocity=6.6*force;

    if (!normal && force>.48) speckle(ball.x,floorY,3,true);
  }

  function rollYarn(yarn,dt,impact) {
    const r=radius();
    const floor=floorY-r;
    const g=gravity();

    if (yarn.grounded) {
      // Static friction locks the yarn to the paper. Integrate the turn
      // from distance travelled so the last part of the roll cannot slide.
      const speed=abs(yarn.vx);
      const resistance=203*scale+1.45*speed;
      const time=min(dt,speed/resistance);
      const dx=Math.sign(yarn.vx)*(speed-.5*resistance*time)*time;
      yarn.x+=dx;
      yarn.y=floor;
      yarn.angle+=dx/r;
      yarn.vx=Math.sign(yarn.vx)*max(0,speed-resistance*time);
      yarn.spin=yarn.vx/r;

      if (abs(yarn.vx)<.5) {
        yarn.rest=true;
        yarn.vx=yarn.spin=0;
      }
    } else {
      const nextY=yarn.y+(yarn.vy+.5*g*dt)*dt;
      const lands=nextY>=floor && yarn.vy+g*dt>0;
      const speed=lands ? sqrt(yarn.vy*yarn.vy+2*g*max(0,floor-yarn.y)) : 0;
      const time=lands ? clamp((speed-yarn.vy)/g,0,dt) : dt;
      yarn.x+=yarn.vx*time;
      yarn.y=lands ? floor : nextY;
      yarn.angle+=yarn.spin*time;
      yarn.spin*=exp(-.38*time);
      yarn.vy+=g*time;

      if (yarn.y<r && yarn.vy<0) {
        yarn.y=r;
        yarn.vy*=-.47;
      }

      if (lands) {
        // Transfer sliding speed into spin. Lower impacts lose a larger
        // fraction of their energy in the soft winding.
        const rebound=speed*(.22+.19*ease(speed/(530*scale)));
        const slip=yarn.vx-r*yarn.spin;
        const drag=clamp(slip/3.5,-.3*speed,.3*speed);
        yarn.vx=(yarn.vx-drag)*.936;
        yarn.spin+=2.5*drag/r;
        yarn.grounded=rebound<35*scale;
        yarn.vy=yarn.grounded ? 0 : -rebound;

        if (yarn.grounded) {
          yarn.vx=(yarn.vx+.4*r*yarn.spin)/1.4;
          yarn.spin=yarn.vx/r;
        }

        const remaining=dt-time;
        yarn.x+=yarn.vx*remaining;
        yarn.angle+=yarn.spin*remaining;

        if (!yarn.grounded) {
          yarn.y+=(yarn.vy+.5*g*remaining)*remaining;
          yarn.vy+=g*remaining;
        }

        impact?.(speed,0);
      }
    }

    if (yarn.x<r || yarn.x>W-r) {
      const normal=yarn.x<r ? -1 : 1;
      const edge=normal<0 ? r : W-r;
      const excess=yarn.x-edge;
      yarn.x=edge-excess*.53;
      impact?.(abs(yarn.vx),normal);
      yarn.vx*=-.53;

      if (yarn.grounded) {
        yarn.angle-=1.53*excess/r;
        yarn.spin=yarn.vx/r;
      } else yarn.spin*=-.36;
    }
  }

  function ballPhysics(dt) {
    compression.velocity-=(1140*compression.amount+41*compression.velocity)*dt;
    compression.amount+=compression.velocity*dt;

    if (phase==='held' || phase==='gather' || phase==='caught' || ball.rest) return;

    rollYarn(ball,dt,impactYarn);
    if (ball.rest && phase==='return') play('sit');
  }

  function projectedX(horizon=2.5) {
    const yarn=Object.assign({},ball);

    for (let i=0;i<120*horizon && !yarn.rest;i++) rollYarn(yarn,1/120);

    return yarn.x;
  }

  function preparePounce() {
    play('ready');
    const gap=projectedX()-cat.x;
    pounceDir=abs(gap)<18*scale ? cat.dir : Math.sign(gap);
    turnFirst=pounceDir!==cat.dir;
  }

  function leap() {
    const landingX=projectedX(settings.reducedMotion ? .32 : .67);
    const margin=133*scale;
    const room=min(65*scale,abs(landingX-cat.x)*.42);
    const to=clamp(landingX-cat.dir*room,margin,W-margin);
    const length=to-cat.x;
    const height=settings.reducedMotion ? 5*scale : clamp(abs(length)*.145+21*scale,25*scale,56*scale);
    const duration=2*sqrt(2*height/(1320*scale));
    flight={from:cat.x,to,height,duration,progress:0};
    cat.vy=-4*height/duration;
    cat.vx=length/duration;
    speckle(cat.x-35*cat.dir*scale,floorY,8);
    play('jump');
  }

  function advanceFlight(dt) {
    // Pin both ends of the arc so the paws meet the floor at the same
    // position regardless of refresh rate.
    const u=min(1,flight.progress+dt/flight.duration);
    flight.progress=u;
    cat.x=mix(flight.from,flight.to,u);
    cat.y=floorY-4*flight.height*u*(1-u);
    cat.vy=(2*u-1)*4*flight.height/flight.duration;

    if (u<1) return;

    cat.sink=cat.vy/(15*scale);
    cat.vx=cat.vy=0;
    flight=null;

    if (phase==='jump') play('reach');
    else if (phase==='ready') preparePounce();
  }

  function face(direction) {
    if (cat.dir===direction) return;

    cat.dir=direction;
    cat.lookX*=-1;
    aim.x*=-1;
    flip=1;
  }

  function swat(hand,weight,dt) {
    const {side}=hand;
    const engaged=weight>.18;

    if (engaged) hand.beat+=dt;
    else hand.beat=0;

    const cycle=hand.beat%(side>0 ? 1.18 : 1.33);
    const tap=ease((cycle-.06)/.106)*(1-ease((cycle-.298)/.27));
    const stretch=settings.reducedMotion ? 1 : tap;
    const raise=weight*(.94+.06*stretch);
    hand.lift=follow(hand.lift,raise,raise>hand.lift ? 23 : 17,dt);

    if (!engaged && hand.lift<.003) {
      hand.lift=0;
      hand.roll=0;
      return;
    }

    const sx=16+side*25+cat.lean*8;
    const sy=-68+cat.crouch*8;
    const dx=aim.x-sx,dy=aim.y-sy;
    const cup=1-ease((abs(aim.x-16)-18)/47);
    const vx=dx-side*cup*26;
    const vy=dy-22-cup*16;
    const reach=42-15*stretch;
    const d=max(1,hypot(vx,vy));
    let x=aim.x-vx/d*reach;
    let y=min(-11,aim.y-vy/d*reach);
    const high=ease((-y-78)/52);

    // Lift along the cheek so a high swat leaves both eyes visible.
    x=16+side*max(side*(x-16),high*66);
    y=max(y,-117-17*stretch);
    const length=hypot(x-sx,y-sy);
    const extension=min(1,(79+24*stretch)/max(1,length));
    hand.x=follow(hand.x,sx+(x-sx)*extension,29,dt);
    hand.y=follow(hand.y,sy+(y-sy)*extension,29,dt);

    // Turn the toes toward the yarn along the shorter arc, including overhead.
    const px=mix(16+side*16,hand.x,hand.lift);
    const py=mix(-10,hand.y,hand.lift);
    const toward=engaged && hand.lift>.28 ? atan2(px-aim.x,aim.y-py) : 0;
    const turn=toward-hand.roll;
    hand.roll+=atan2(sin(turn),cos(turn))*(1-exp(-32*dt));
  }

  function trackYarn(dt) {
    if (glance && (phase!=='sit' || hold || clock-glance.at>1.1)) glance=null;

    const pointer=phase==='sit' && gaze.active && nap.lids<.12;
    const lure=phase==='sit' && !hold ? toy : null;
    const target=lure ?? glance ?? (pointer ? gaze : ball);
    const bx=mix(48,(target.x-cat.x)*cat.dir/scale,rise.focus);
    const by=mix(-91,(target.y-cat.y)/scale,rise.focus);
    const held=phase==='held' || lure?.mode==='drag';

    // Eyes lead. The head and shoulders take a little longer to turn.
    aim.x=follow(aim.x,bx,held ? 38 : 29,dt);
    aim.y=follow(aim.y,by,held ? 38 : 29,dt);
    const dx=aim.x-16,dy=aim.y+154;
    const sight=hypot(dx,dy,53);
    cat.lookX=follow(cat.lookX,dx/sight,12,dt);
    cat.lookY=follow(cat.lookY,dy/sight,12,dt);
    const separation=hypot(aim.x,(aim.y+93)*.84);
    const close=held && !waking ? (1-ease((separation-144)/52))*(1-ease(nap.fold*2)) : 0;
    aim.near=follow(aim.near,close,14,dt);
    let crouch=held ? (.33+aim.near*cat.lookY*.37)*rise.focus : 0;
    let lean=phase==='jump' ? clamp(cat.vx*cat.dir/560,-.6,1) : .7*aim.near*cat.lookX;

    if (lure?.lift) {
      lean=lure.lean;
      crouch=.23*lure.lift+.2*pleasure;
    }

    if (phase==='ready' && !flight && cat.y===floorY) {
      const load=ease(age/.24);
      const spring=ease((age-windup+.074)/.074);
      crouch=settings.reducedMotion ? .48 : load*(1.8+.2*ease((age-.4)/.11)-.98*spring);
      lean=load*(.54-.8*ease((age-.31)/.19)+.86*spring);
    }

    if (phase==='reach') lean=.66;

    if (phase==='gather' || phase==='caught') {
      const t=phase==='gather' ? 0 : age;
      const reach=1-ease(t/.32);
      crouch=.62*reach+.2*pleasure+.28*ease((t-.79)/.25);
      lean=clamp((aim.x-16)/60,-.85,.85)*reach+grip.out*.36*ease((t-.78)/.25);
    }

    cat.crouch=follow(cat.crouch,crouch,flight ? 23 : 17,dt);
    cat.lean=follow(cat.lean,lean,14,dt);

    if (phase==='gather' || phase==='caught') return;

    if (lure?.lift || (lure?.grip && lure.mode==='catch')) {
      cradleFish(lure);
      return;
    }

    const t=glance && !settings.reducedMotion ? clock-glance.at : 0;
    const pat=ease((t-.04)/.24)*(1-ease((t-.44)/.3));

    for (const hand of paws) {
      if (phase==='return' && age<.315) {
        finishStroke(hand);
        continue;
      }

      const sameSide=ease((hand.side*dx+47)/35);
      swat(hand,max(close,.73*pat)*sameSide,dt);
    }
  }

  function wakeStretch(t) {
    // Unroll the tail and let each front paw find the floor independently.
    nap.wrap=waking.wrap*(1-ease((t-.045)/.66));
    nap.cheek=waking.cheek*(1-ease(t/.62));
    nap.dip=waking.dip*(1-ease((t-.32)/.62));
    nap.fold=waking.fold*(1-ease((t-.57)/.52));
    rise.near=ease((t-.19)/.5)*(1-ease((t-1.38)/.54));
    rise.far=ease((t-.29)/.49)*(1-ease((t-1.27)/.5));

    // The hips rise behind the planted paws. The yawn peaks before the
    // weight shifts back to the haunches.
    rise.bow=ease((t-.09)/.48)*(1-ease((t-1.26)/.61));
    rise.arch=ease((t-.36)/.58)*(1-ease((t-1.17)/.56));
    nap.curl=waking.curl*(1-ease((t-1.17)/.62));
    const peek=ease(t/.27)*(1-ease((t-.34)/.33));
    nap.lids=(waking.lids-.39*peek)*(1-ease((t-1.58)/.42));
    nap.yawn=ease((t-.84)/.27)*(1-ease((t-1.21)/.29));
    rise.focus=ease((t-1.73)/.33);

    if (t>=2.06) waking=null;
  }

  function doze() {
    const t=phase==='sit' && !hold ? clock-activity-settings.sleepAfter : 0;

    if (t>0) {
      const first=ease((t-.4)/1.35)*(1-ease((t-1.82)/.71));
      const yawn=ease((t-2.96)/.76)*(1-ease((t-3.99)/.67));
      if (waking?.stretch) wakeStretch(2.06);

      waking=null;
      nap.yawn=settings.reducedMotion ? 0 : yawn;
      nap.dip=.72*first+.64*ease((t-4.02)/1.16);
      nap.lids=clamp(.44*ease(t/2.1)+.67*first+.62*yawn+.56*ease((t-4.5)/1.7));
      nap.fold=ease((t-4.26)/1.85);
      nap.curl=ease((t-4.5)/2.45);
      nap.cheek=ease((t-4.85)/2.18);
      nap.wrap=ease((t-4.36)/3.28);
      return;
    }

    if (!waking && nap.lids>0) {
      waking=Object.assign({},nap,{at:clock,stretch:nap.curl>.5 && !settings.reducedMotion && !pull && !toy});
      blink=0;
      blinkAt=clock+2.6;
    }

    if (!waking) return;

    if (waking.stretch) {
      wakeStretch(clock-waking.at);
      return;
    }

    // A light doze or reduced motion gets the shorter wake-up.
    const elapsed=(clock-waking.at)*(settings.reducedMotion ? 2.2 : 1);
    nap.lids=waking.lids*(1-ease(elapsed/.4));
    nap.dip=waking.dip*(1-ease(elapsed/.42));
    nap.yawn=waking.yawn*(1-ease(elapsed/.23));
    nap.cheek=waking.cheek*(1-ease((elapsed-.095)/.58));
    nap.curl=waking.curl*(1-ease((elapsed-.18)/.58));
    nap.fold=waking.fold*(1-ease((elapsed-.24)/.54));
    nap.wrap=waking.wrap*(1-ease((elapsed-.13)/.78));

    if (elapsed>=.91) waking=null;
  }

  function update(dt) {
    age+=dt;
    chirp=max(0,chirp-dt);
    petMotion(dt);
    pleasure=max(0,pleasure-dt*1.4);
    flip=max(0,flip-dt*6);
    doze();

    if (nap.lids<.12 && clock>=blinkAt) {
      blinkAt=clock+2.7+rng()*4.2;
      blink=1;
    }

    blink=max(0,blink-dt*6.2);
    cat.sink-=dt*(140*cat.land+21*cat.sink);
    cat.land=max(0,cat.land+dt*cat.sink);

    if (cat.land<.001 && abs(cat.sink)<.02) cat.land=cat.sink=0;

    ballPhysics(dt);

    if (phase==='stir' && !waking && nap.lids<.12) {
      const along=(ball.x-cat.x)*cat.dir/scale;

      if (along>=-24 && along<79 && ball.y>floorY-69*scale && abs(ball.vx)<145*scale) startCatch();
      else preparePounce();
    }

    if (flight) advanceFlight(dt);
    else if (cat.y<floorY || cat.vy!==0) {
      cat.vy+=1280*dt;
      cat.x=clamp(cat.x+cat.vx*dt,87*scale,W-87*scale);
      cat.y+=cat.vy*dt;

      if (cat.y>=floorY && cat.vy>0) {
        cat.y=floorY;
        cat.sink=cat.vy/(15*scale);
        cat.vx=cat.vy=0;
        if (phase==='ready') preparePounce();
      }
    }

    if (phase==='ready' && !flight && cat.y===floorY) {
      if (turnFirst && age>=.115) face(pounceDir);
      if (age>=(settings.reducedMotion ? .18 : windup)) leap();
    }

    if (phase==='reach' && age>.115) {
      const gap=(ball.x-cat.x)*cat.dir/scale;

      const rollingCloser=gap*ball.vx*cat.dir<0;

      if (gap>=-30 && gap<119 && ball.y>floorY-68*scale) startCatch();
      else if (age>.19 && (!rollingCloser || age>.55)) preparePounce();
    }

    if (phase==='gather' || phase==='caught') catchPose();

    if (phase==='return' && grip.out<0 && age>.315 && cat.vy===0 && (ball.x-cat.x)*cat.dir<0) {
      face(-cat.dir);
      cat.vy=-sqrt(2*1280*(settings.reducedMotion ? 1 : 12));
      const home=clamp(cat.x+cat.dir*43*scale,.36*W,.64*W);
      cat.vx=(home-cat.x)/(2*abs(cat.vy)/1280);
    }

    swayTail(dt);
    stringStep(dt);
    if (toy) moveFish(dt);
    trackYarn(dt);

    for (let i=particles.length-1;i>=0;i--) {
      const p=particles[i];
      p.life-=dt;
      if (p.life<=0) {particles.splice(i,1);continue}

      p.x+=p.vx*dt;
      p.y+=p.vy*dt;
      if (!p.heart) p.vy+=560*dt;
    }
  }

  function render() {
    const c=pen;

    const down=1-clamp((floorY-cat.y)/105);
    c.save();
    c.translate(cat.x,floorY+1);
    c.scale(scale*cat.dir,scale);

    for (const s of strokes) {
      const p=new Path();
      p.moveTo(s.x-26,s.y);
      p.lineTo(s.x+s.len-26,s.y-.4);
      line(c,p,ink,.68,s.alpha*down);
    }

    for (const s of scatter) spot(c,s.x-26,s.y,s.r,ink,s.a*down);
    c.restore();

    if ((flight || phase==='reach') && !settings.reducedMotion) {
      const grow=flight ? ease((flight.progress-.56)/.35) : 1-ease(age/.115);

      for (const side of [0,32]) {
        const x=(flight?.to ?? cat.x)+cat.dir*side*scale;
        spot(c,x,floorY+2,17*scale,ink,.12*grow,2.7*scale);
      }
    }

    const clearance=max(0,floorY-ball.y-radius());
    const proximity=exp(-clearance/(78*scale));
    spot(c,ball.x,floorY+2,scale*(32-11*proximity),ink,.11*proximity,scale*(5-2*proximity));
    spot(c,ball.x,floorY+1,scale*(13+26*compression.amount),ink,.13*proximity**7,1.65*scale);
    paintCat();
    paintBall();
    if (toy?.clasp) drawCord(c,toy);
    if (toy) drawKoi(c,toy);
    if (phase==='caught' || toy?.clasp) paintClasp(c);

    for (const p of particles) {
      const a=clamp(p.life/p.max);
      if (p.heart) {
        c.save();
        c.translate(p.x,p.y);
        const s=scale*(1+.2*sin(a*PI))*min(1,a*4);
        c.scale(s,s);
        c.rotate(-.18+sin(a*5)*.22);
        fill(c,new Path('M0 10C-4 6 -14 1 -9 -6 Q-5 -11 0 -5 Q5 -11 9 -6 C14 0 4 7 0 10Z'),settings.red,min(1,a*3));
        c.restore();
      } else {
        spot(c,p.x,p.y,p.r*a,p.red ? settings.red : ink,a);
      }
    }
  }


  return {
    resize,frame,delay,press,move,release,cancel,leave,fishAt,hitBox,
    bring:takeFish,toss:autoThrow,
    pet:()=>petHead({x:facePose.x+cat.dir*31*scale,y:facePose.y-49*scale}),
    left:()=>cat.x<W*.56,
    grabbing:()=>Boolean(hold?.dragged || (pull && dragged)),
    playable:(x,y)=>{
      const p=project(x,y);

      return fishAt(x,y)>=0 || hypot(p.x-ball.x,p.y-ball.y)<34;
    }
  };
}
