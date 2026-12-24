// Adapted from 5etools RollerUtil (MIT, licencas/5etools.txt).
import {t20,system} from './sistema.js';
export class RollerUtil {
  static randomise(max, min = 1) {
    if (max <= min) return min;
    return this._getRandomCryptoRoll(min, max + 1);
  }
	static _getRandomCryptoRoll (min, max) {
		if (isNaN(min) || isNaN(max)) throw new Error(`Invalid min/max!`);

		const range = max - min;
		const bytesNeeded = Math.ceil(Math.log2(range) / 8);
		const randomBytes = new Uint8Array(bytesNeeded);
		const maximumRange = (2 ** 8) ** bytesNeeded;
		const extendedRange = Math.floor(maximumRange / range) * range;
		let i;
		let randomInteger;
		while (true) {
			window.crypto.getRandomValues(randomBytes);
			randomInteger = 0;
			for (i = 0; i < bytesNeeded; i++) {
				randomInteger <<= 8;
				randomInteger += randomBytes[i];
			}
			if (randomInteger < extendedRange) {
				randomInteger %= range;
				return min + randomInteger;
			}
		}
	}
}

// O sorteio ocorre uma vez só. A animação recebe apenas os resultados.
export function rollFormula(input,random=sides=>RollerUtil.randomise(sides)){
  const formula=input.toLowerCase().replace(/\s/g,'').replace(/[–−]/g,'-');
  if(formula.length>50||!/^[+-]?(?:\d{0,2}d[1-9]\d{0,2}|\d{1,5})(?:[+-](?:\d{0,2}d[1-9]\d{0,2}|\d{1,5}))*$/.test(formula)||/(^|[+-])0+d/.test(formula))return null;
  let total=0;
  const terms=[],dice=[];
  for(const [,op,val] of formula.matchAll(/([+-]?)(\d*d\d+|\d+)/g)){
    const [n,sides]=val.split('d').map(Number);
    let value=n,term=String(n);
    if(sides){
      const results=Array.from({length:n||1},()=>random(sides));
      for(const face of results)dice.push({sides,face});
      term='['+results.join(', ')+']';
      value=results.reduce((a,b)=>a+b,0);
    }
    total+=op==='-'?-value:value;
    terms.push((op==='-'?'− ':op==='+'?'+ ':'')+term);
  }
  return {formula,total,dice,detail:terms.join(' ')};
}

// Geometria dos sólidos. A face sorteada define a base de repouso, com
// o eixo Z voltado para quem olha e os algarismos na posição de leitura.
const tau=2*Math.PI;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const scale=(a,k)=>a.map(x=>x*k);
const minus=(a,b)=>a.map((x,i)=>x-b[i]);
const unit=a=>scale(a,1/Math.hypot(...a));
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const center=points=>[0,1,2].map(i=>points.reduce((s,p)=>s+p[i],0)/points.length);
const project=(point,axes)=>axes.map(axis=>dot(axis,point));
function hull(vertices){
  const planes=new Map();
  for(let i=0;i<vertices.length;i++)for(let j=i+1;j<vertices.length;j++)for(let k=j+1;k<vertices.length;k++){
    const a=vertices[i],v=cross(minus(vertices[j],a),minus(vertices[k],a));
    if(Math.hypot(...v)<1e-6)continue;
    const n=unit(dot(v,a)<0?scale(v,-1):v),distance=dot(n,a);
    if(vertices.some(p=>dot(p,n)>distance+1e-6))continue;
    const ids=vertices.map((p,i)=>Math.abs(dot(p,n)-distance)<1e-6?i:-1).filter(i=>i>=0);
    if(planes.has(ids.join()))continue;
    const key=ids.join(),c=center(ids.map(i=>vertices[i]));
    const top=ids.length===4?ids.reduce((a,b)=>dot(vertices[a],vertices[a])>dot(vertices[b],vertices[b])?a:b):ids[0];
    let y=unit(minus(vertices[top],c)),x=cross(y,n);
    const angle=i=>Math.atan2(dot(vertices[i],y),dot(vertices[i],x));
    ids.sort((a,b)=>angle(a)-angle(b));
    const points=ids.map(i=>vertices[i]);
    if(ids.length===4&&vertices.length===8){
      x=unit(minus(points[1],points[0]));
      y=cross(n,x);
    }
    const radius=Math.min(...points.map((p,i)=>Math.hypot(...cross(minus(c,p),unit(minus(points[(i+1)%points.length],p))))));
    planes.set(key,{n,distance,c,points,axes:[x,y,n],radius});
  }
  return [...planes.values()];
}
const models=new Map();
const standard=[4,6,8,10,12,20,100];
export function solid(sides){
  if(models.has(sides))return models.get(sides);
  const points=[],phi=(1+Math.sqrt(5))/2;
  if(sides===10||sides===12){
    // Duais do antiprisma pentagonal e do icosaedro.
    const dual=sides===12?solid(20):hull(Array.from({length:10},(_,i)=>[Math.cos(i*tau/10),Math.sin(i*tau/10),i%2?.55:-.55]));
    for(const f of dual)points.push(scale(f.n,1/f.distance));
  }else{
    for(const a of [-1,1])for(const b of [-1,1]){
      if(sides===4)points.push([a,b,a*b]);
      if(sides===6)points.push([a,b,1],[a,b,-1]);
      if(sides===8&&b===1)points.push([a,0,0],[0,a,0],[0,0,a]);
      if(sides===20)points.push([0,a,b*phi],[a,b*phi,0],[b*phi,0,a]);
    }
  }
  const size=Math.max(...points.map(p=>Math.hypot(...p)));
  const faces=hull(points.map(p=>scale(p,1/size)));
  // Faces opostas somam N + 1 nos sólidos com simetria central.
  let value=1;
  for(const f of faces){
    if(f.value)continue;
    f.value=value++;
    const opposite=faces.find(g=>dot(f.n,g.n)<-.9999);
    if(opposite)opposite.value=sides+1-f.value;
  }
  models.set(sides,faces);
  return faces;
}

export function displayDice(dice){
  const pieces=[];
  for(const {sides,face} of dice){
    if(sides===100){
      pieces.push({sides:10,face:Math.floor(face%100/10)+1,tens:true},{sides:10,face:face%10+1,units:true});
    }else if(standard.includes(sides))pieces.push({sides,face});
    else pieces.push({sides:20,face:20,custom:face});
  }
  return pieces;
}

function rotate([x,y,z],a,b,c){
  const sy=y*Math.cos(a)-z*Math.sin(a),sz=y*Math.sin(a)+z*Math.cos(a);
  const sx=x*Math.cos(b)+sz*Math.sin(b);
  return [sx*Math.cos(c)-sy*Math.sin(c),sx*Math.sin(c)+sy*Math.cos(c),sz*Math.cos(b)-x*Math.sin(b)];
}
function polygon(ctx,points){
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();
}
function gradient(ctx,x,y,xx,yy,colors){
  const g=ctx.createLinearGradient(x,y,xx,yy);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
// Limita a caixa do número pelas arestas da face projetada, inclusive durante o giro.
export function fitNumber(points,[cx,cy],[ux,uy],[vx,vy],width,height){
  let factor=Math.min(1.16/height,1.62/width);
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],[x2,y2]=points[(i+1)%points.length];
    const nx=y2-y,ny=x-x2;
    const distance=Math.abs((x-cx)*nx+(y-cy)*ny);
    const span=width*Math.abs(nx*ux+ny*uy)+height*Math.abs(nx*vx+ny*vy);
    if(span>0)factor=Math.min(factor,2*.89*distance/span);
  }
  return factor;
}
function paintNumber(ctx,label,inner,origin,u,v){
  const [cx,cy]=origin;
  const area=Math.abs(u[0]*v[1]-u[1]*v[0]);
  // Nas faces quase de perfil, evita reduzir os algarismos a riscos.
  if(area<9||area<.18*(u[0]**2+u[1]**2+v[0]**2+v[1]**2))return;
  ctx.save();
  // Medir em tamanho grande evita arredondar a fonte para um ou dois pixels.
  ctx.font='750 100px Inter, Arial, sans-serif';
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const m=ctx.measureText(label);
  const mark=label==='6'||label==='9';
  const width=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
  const height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent+(mark?12:0);
  const k=fitNumber(inner,origin,u,v,width+4,height+4);
  const x=m.actualBoundingBoxLeft-width/2,y=m.actualBoundingBoxAscent-height/2;
  ctx.clip();
  ctx.transform(u[0]*k,u[1]*k,v[0]*k,v[1]*k,cx,cy);
  ctx.lineWidth=4;ctx.strokeStyle=t20?'#440e17':'#031e48';ctx.fillStyle='#fff1c0';
  ctx.strokeText(label,x,y);ctx.fillText(label,x,y);
  if(mark)ctx.fillRect(-15,height/2-6,30,6);
  ctx.restore();
}
function paintDie(ctx,die,r,a,b,c){
  const faces=solid(die.sides),front=faces.find(f=>f.value===die.face);
  const orient=p=>rotate(project(p,front.axes),a,b,c);
  const screen=([x,y,z])=>[r*x/(1.18-z*.30),-r*y/(1.18-z*.30)];
  ctx.save();
  ctx.lineJoin='round';
  const gold=gradient(ctx,-r,-r,r,r,['#a26128','#ffebad','#aa6233','#fff6cc','#b46125']);
  for(const f of faces){
    const normal=orient(f.n);
    if(normal[2]<=f.distance*.30/1.18)continue;
    const pts=f.points.map(p=>screen(orient(p))),[cx,cy]=screen(orient(f.c));
    const light=dot(normal,[-.46,.63,.62]);
    const tone=(t20?[['#ffae89','#f22635','#9c0c24'],['#ff464b','#c00e30','#620921'],['#ca172d','#71102b','#370a20'],['#73102a','#360a1d','#17081b']]:
      [['#a4ebff','#268aff','#06459f'],['#439dff','#0d5fc7','#052c66'],['#115cc2','#083276','#06183c'],['#082f73','#061841','#060e25']])[light>.82?0:light>.5?1:light>.16?2:3];
    polygon(ctx,pts);
    ctx.fillStyle=gradient(ctx,cx-r*.32,cy-r*.44,cx+r*.29,cy+r*.34,tone);
    ctx.fill();
    ctx.strokeStyle=t20?'#390f19':'#092044';ctx.lineWidth=r*.038;ctx.stroke();
    ctx.strokeStyle=gold;ctx.lineWidth=r*.019;ctx.stroke();
    // Facetas menores no bisel do rubi, com filetes internos em ouro.
    const inset=k=>pts.map(([x,y])=>[cx+(x-cx)*k,cy+(y-cy)*k]);
    const inner=inset(.83);
    for(let i=0;i<pts.length;i++){
      const j=(i+1)%pts.length;
      polygon(ctx,[pts[i],pts[j],inner[j],inner[i]]);
      ctx.fillStyle=(pts[i][1]+pts[j][1])/2<cy?'#fff2c435':t20?'#26031977':'#03163977';
      ctx.fill();
    }
    polygon(ctx,inner);
    ctx.strokeStyle='#ffd5919c';ctx.lineWidth=r*.007;ctx.stroke();
    if(die.custom&&f!==front)continue;
    const label=String(die.custom??(die.tens?(f.value-1)+'0':die.units?f.value-1:f.value));
    const basis=(axis,len)=>minus(screen(orient(minus(f.c,scale(axis,-len)))),[cx,cy]);
    paintNumber(ctx,label,inner,[cx,cy],basis(f.axes[0],f.radius),basis(f.axes[1],-f.radius));
  }
  ctx.restore();
}

// Projeta os sólidos no tamanho real da janelinha.
function draw(canvas,pieces,progress){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  const ratio=Math.max(2,Math.min(devicePixelRatio||1,3));
  if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  if(!pieces.length)return;
  const count=pieces.length,cols=count<4?count:Math.ceil(count/2);
  const rows=Math.ceil(count/cols);
  const r=Math.min(height*.48/rows,width*.46/cols);
  pieces.forEach((die,i)=>{
    const row=Math.floor(i/cols),inRow=Math.min(count-row*cols,cols);
    const t=Math.max(0,(progress-.035*i)/(1-.035*i));
    const spin=(1-t)**1.8,side=i%2?-1:1;
    const wobble=Math.sin(t*Math.PI*5)*t**4;
    const x=width/2+(i%cols-(inRow-1)/2)*r*2.1;
    const y=height/2+(row-(rows-1)/2)*r*2.05;
    ctx.save();
    ctx.translate(x,y-r*.18*Math.abs(Math.sin(t*tau))*(1-t));
    const tilt=die.sides===6?.32:0;
    paintDie(ctx,die,r*(1-.18*spin+.06*wobble),tau*spin*(1.7+i*.15)+.2*wobble-tilt,
      side*(1.24*tau*spin-.13*wobble+tilt),side*.48*tau*spin);
    ctx.restore();
  });
}

// As amostras CC0 estão no fim do módulo para tocar também com o servidor offline.
function sounds(){
  let context,source,request=0,previous=-1;
  const decoded=[];
  function stop(){request++;source?.stop();source=null;}
  async function play(d4){
    stop();
    const id=request;
    try{
      context??=new AudioContext();
      if(context.state==='suspended')await context.resume();
      let n=d4?3:Math.floor(Math.random()*3);
      if(n===previous&&n!==3)n=(n+1)%3;
      previous=n;
      decoded[n]??=context.decodeAudioData(Uint8Array.from(atob(samples[n]),c=>c.charCodeAt(0)).buffer);
      const clip=await decoded[n];
      if(id!==request)return;
      source=context.createBufferSource();
      const volume=context.createGain();
      volume.gain.value=.63;
      source.buffer=clip;
      source.connect(volume).connect(context.destination);
      source.start();
    }catch{/* O navegador pode bloquear a reprodução de áudio. */}
  }
  return {play,stop};
}

export function initRoller(dialog,icon){
  const $=id=>dialog.querySelector('#'+id);
  const soundIcon=on=>`<svg class="icon" width="17" height="17" viewBox="0 0 24 24"><path d="M11 4 5 9H2v6h3l6 5Z"/><path d="${on?'M15 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6'}"/></svg>`;
  const control=(id,title,svg)=>`<button class="square" id="${id}" aria-label="${title}" title="${title}">${svg}</button>`;
  dialog.setAttribute('aria-labelledby','dice-title');
  dialog.innerHTML=`<div class="dice-head">
      <h2 id="dice-title">Rolar dados</h2>
      ${control("dice-log","Histórico",icon("history",16))}
      ${control("dice-audio","Som",soundIcon(true))}
      ${control("dice-close","Fechar",icon("x",18))}
    </div>
    <div id="dice-play">
      <button id="dice-stage" aria-label="Rolar dados"><canvas aria-hidden="true"></canvas></button>
      <div id="dice-out" aria-live="polite" aria-atomic="true"><span></span><strong></strong></div>
      <div id="dice-tools">
        <div class="quick">${standard.map(n=>`<button data-die="${n}" aria-label="Rolar d${n}">d${n}</button>`).join("")}</div>
        <form id="roll"><input id="formula" aria-label="Fórmula dos dados" maxlength="50" autocomplete="off" spellcheck="false" value="1d20" placeholder="2d6 + 3"><button class="red">Rolar</button></form>
        <p id="error" role="alert"></p>
      </div>
    </div>
    <div id="log" hidden></div>`;
  const canvas=dialog.querySelector('canvas'),audio=sounds(),log=$('log');
  const stage=$('dice-stage'),formula=$('formula'),out=$('dice-out');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,pending=null,pieces=[],enabled=true;
  try{enabled=localStorage.getItem(system+'.dice-muted')!=='1';}catch{/* Preferência apenas nesta aba. */}
  function updateSound(){
    $('dice-audio').setAttribute('aria-pressed',String(enabled));
    $('dice-audio').title=enabled?'Silenciar':'Ativar som';
    $('dice-audio').innerHTML=soundIcon(enabled);
  }
  function result(math,total=''){
    out.firstElementChild.textContent=math;
    out.lastElementChild.textContent=total;
    out.firstElementChild.title=math;
  }
  function finish(){
    cancelAnimationFrame(frame);
    if(!pending)return;
    const {detail,total,dice,formula:expression}=pending;
    pending=null;
    draw(canvas,pieces,1);
    stage.setAttribute('aria-label','Rolar novamente');
    const simple=dice.length===1&&/^1?d\d+$/.test(expression);
    const math=detail.replace(/\[([\d, ]+)\]/g,(_,v)=>v.includes(',')?'('+v.replaceAll(', ',' + ')+')':v);
    result(simple?'':(math.length>22?expression:math)+' =',total);
    out.firstElementChild.title=detail;
    const row=document.createElement('div');
    const info=document.createElement('span'),value=document.createElement('strong'),breakdown=document.createElement('small');
    info.textContent=expression;
    breakdown.textContent=detail;value.textContent=total;
    info.append(breakdown);row.append(info,value);log.prepend(row);
    if(log.children.length>25)log.lastChild.remove();
  }
  function ready(){
    $('error').textContent='';
    $('dice-title').textContent='Rolar dados';
    stage.setAttribute('aria-label','Rolar dados');
    const match=formula.value.trim().match(/^\d{0,2}d(\d{1,3})/i);
    const sides=match&&standard.includes(+match[1])?+match[1]:20;
    pieces=displayDice([{sides,face:sides}]);
    draw(canvas,pieces,1);
    result('Clique no dado para rolar');
  }
  function roll(label=''){
    finish();
    $('error').textContent='';
    const rolled=rollFormula(formula.value);
    if(!rolled){
      $('error').textContent='Use 1d20 + 5 ou 2d6 + 1d8.';
      return;
    }
    $('dice-title').textContent=[label,rolled.formula].filter(Boolean).join(' · ');
    pieces=[];
    for(const die of rolled.dice){
      const group=displayDice([die]);
      if(pieces.length+group.length>6)break;
      pieces.push(...group);
    }
    pending=rolled;
    if(enabled&&pieces.length)audio.play(rolled.dice[0].sides===4);
    if(reduced.matches||!pieces.length){finish();return;}
    result('Rolando…');
    stage.setAttribute('aria-label','Pular animação');
    const start=performance.now();
    function tick(now){
      const t=Math.min(1,Math.max(0,now-start)/800);
      if(t===1){finish();return;}
      draw(canvas,pieces,t);
      frame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  function history(show){
    finish();
    log.hidden=!show;
    $('dice-play').hidden=show;
    $('dice-log').setAttribute('aria-pressed',String(show));
    if(show)log.scrollTop=0;
    else draw(canvas,pieces,1);
  }
  updateSound();
  $('dice-log').onclick=()=>history(log.hidden);
  $('dice-audio').onclick=()=>{
    enabled=!enabled;
    if(!enabled)audio.stop();
    try{localStorage.setItem(system+'.dice-muted',enabled?'0':'1');}catch{/* Preferência apenas nesta aba. */}
    updateSound();
  };
  stage.onclick=()=>pending?finish():roll();
  $('dice-close').onclick=()=>dialog.close();
  $('roll').onsubmit=ev=>{ev.preventDefault();roll();};
  formula.oninput=()=>{finish();ready();};
  dialog.onclose=()=>{if(!dialog.open){finish();audio.stop();}};
  if(window.ResizeObserver)new ResizeObserver(()=>{if(dialog.open&&!pending)draw(canvas,pieces,1);}).observe(canvas);
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&dialog.open){ev.preventDefault();dialog.close();}
  });
  document.addEventListener('click',ev=>{
    const target=ev.target.closest('#dice,[data-roll],[data-die]');
    if(!target){
      if(dialog.open&&(ev.target===dialog||!dialog.contains(ev.target)))dialog.close();
      return;
    }
    if(!dialog.open){
      if(target.closest('dialog:modal'))dialog.showModal();
      else dialog.show();
    }
    history(false);
    if(!target.dataset.die)$('dice-tools').hidden=!!target.dataset.roll;
    if(target.dataset.roll||target.dataset.die){
      formula.value=target.dataset.roll||'1d'+target.dataset.die;
      roll(target.dataset.check);
    }else ready();
  });
}

// MP3 CC0, aunrea (Freesound). Ver dice-LICENSE.txt.
const samples=[
  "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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+2DEh4PAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+2DEh4PAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+2LEhwPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+2DEh4PAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+2DEh4PAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+2LEhwPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV"
];
