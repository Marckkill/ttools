// Panorama estático desenhado na resolução do visor, sem imagens externas.
function landscape(){
  const canvas=document.querySelector('#valley');
  const c=canvas.getContext('2d',{alpha:false});
  const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2,2800/w);
  canvas.width=w*dpr;canvas.height=h*dpr;c.scale(dpr,dpr);
  let seed=377923;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const fill=(color,x=0,y=0,a=w,b=h)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
  function fade(stops,y=0,end=h){
    const grad=c.createLinearGradient(0,y,0,end);
    stops.forEach(([p,t])=>grad.addColorStop(p,t));return grad;
  }
  function glow(x,y,rx,ry,color){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const grad=c.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,color);grad.addColorStop(1,'transparent');
    fill(grad,-1,-1,2,2);c.restore();
  }
  function shape(color,points){
    c.fillStyle=color;
    c.beginPath();
    points.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill();
  }
  fill('#111215');
  const mobile=w<=540;
  const horizon=mobile ? .85 : .76;
  glow(.11*w,horizon*h,.42*w,.33*h,'#b34d4540');
  glow(.89*w,horizon*h,.42*w,.33*h,'#3b7cbd4d');
  for(let i=0;i<w*h/3400;i++){
    const x=random()*w,y=random()*.74*h,r=Math.pow(random(),5)*1.26+.22;
    c.globalAlpha=random()*.46+.09;
    if(r>1.46){
      glow(x,y,r*8,r*8,'#e2be7a50');
      fill('#ffdc9e',x-.3,y-r*3,.6,6*r);fill('#ffdc9e',x-2*r,y-.3,r*4,.6);
    }
    fill(random()>.46?'#ffe4ae':'#ccdaff',x-r/2,y-r/2,r,r);
  }
  c.globalAlpha=1;
  // Cristas irregulares e faces de rocha iluminadas pelo céu.
  function ridge(points,color,light,rough){
    const line=[];
    function split(x,y,a,b,scale){
      if(a-x<3){line.push([x,y]);return;}
      const mid=(x+a)/2,z=(y+b)/2+(random()-.5)*scale;
      split(x,y,mid,z,scale*.59);split(mid,z,a,b,scale*.59);
    }
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[a,b]=points[i];
      split(x*w,y*h,a*w,b*h,Math.min((a-x)*w,rough*h));
    }
    line.push([w,points.at(-1)[1]*h]);
    shape(color,[[0,h],...line,[w,h]]);
    c.save();c.clip();
    for(let i=2;i<line.length;i++){
      const [x,y]=line[i],d=x<w/2?1:-1;
      if((y-line[i-2][1])*d<0)continue;
      const len=h*(.01+random()*.14);
      c.globalAlpha=random()*.09;
      shape(light,[[x,y],[x+d*random()*12,y-3],[x+d*len*.42,y+len],[x+d*len*.13,y+len*.54]]);
    }
    c.restore();
  }
  const dy=mobile ? .33 : .23;
  for(const [i,peaks] of [
    [[0,.42],[.08,.32],[.13,.46],[.2,.39],[.25,.52],[.34,.43],[.47,.66],[.57,.6],[.66,.46],[.72,.53],[.8,.38],[.86,.5],[.94,.34],[1,.43]],
    [[0,.36],[.1,.55],[.16,.48],[.27,.62],[.29,.55],[.45,.72],[.61,.69],[.7,.6],[.76,.52],[.87,.63],[.94,.46],[1,.38]]
  ].entries()){
    ridge(peaks.map(([x,y])=>[x,y+dy]),i?'#141b29b0':'#25283990','#8694b3',.1);
  }
  glow(.16*w,horizon*h,.25*w,.22*h,'#ff86632c');
  glow(.84*w,horizon*h,.25*w,.22*h,'#80bbff3b');
  // Torres, ameias, janelas, muralhas e bandeiras.
  function fortress(x,y,scale,right){
    c.save();c.translate(x,y);c.scale(right?-scale:scale,scale);
    const shadow='#0d101e',face=right?'#1e3151':'#332331',edge=right?'#486c99':'#8b4c43';
    const lamp=right?'#a0d8ff':'#ffb571';
    function tower(left,base,width,height,roof,flag=false){
      const top=base-height,mid=left+width/2;
      fill(shadow,left,top,width,height);
      fill(face,left+width*.68,top,width*.32,height);
      fill(edge,left+width-1,top,1,height);
      fill(shadow,left-2,top-3,width+4,7);
      fill(face,left+width*.67,top-2,width*.33+2,5);
      fill(shadow,left-1,top+11,width+2,3);
      if(roof){
        const z=top-roof;
        shape(shadow,[[left-5,top-3],[mid,z],[left+width+5,top-3]]);
        shape(face,[[mid+width*.17,top-3],[mid,z],[left+width+5,top-3]]);
        fill(shadow,mid-.7,z-11,1.4,16);
        if(flag){
          fill(shadow,mid-.7,z-24,1.4,26);
          shape(right?'#3677ae':'#9c3436',[[mid,z-24],[mid-14,z-21],[mid-30,z-22],[mid-20,z-17],[mid-28,z-12],[mid-13,z-13],[mid,z-16]]);
        }
      }else{
        for(let k=0;k<width+3;k+=6)fill(shadow,left-2+k,top-8,3,6);
      }
      for(let b=top+19;b<base-4;b+=15){
        for(let a=left+4;a<left+width-2;a+=7){
          const lit=random()<.26;
          if(lit)glow(a,b+2,7,9,right?'#66baff55':'#fa853855');
          fill(lit?lamp:'#080d1a',a,b,1.8,5);
        }
      }
    }
    for(let i=0;i<10;i++)tower(-84+i*15,24,15,40+random()*45,random()>.42?20+random()*26:0);
    tower(-45,0,37,115,right?55:0);
    tower(-24,0,25,147,right?77:49,true);
    tower(6,0,21,98,48);
    tower(-56,0,16,88,39);
    tower(-28,4,46,74,0);
    tower(-18,7,22,52,25);
    tower(29,4,16,74,right?42:0);
    tower(-70,7,18,54,0);
    tower(55,13,17,41,26);
    for(let i=-88;i<86;i+=9)fill(shadow,i,-14+Math.abs(i)*.17,10,36);
    c.restore();
  }
  const scale=Math.min(w/1510,h/1030);
  // Em telas estreitas as torres ficam abaixo das opções de sistema.
  const ground=mobile ? .86 : .78;
  fortress(w*.134,ground*h,scale,false);
  fortress(w*.866,ground*h,scale,true);
  ridge([[0,.52],[.055,.59],[.09,.571],[.145,.569],[.19,.572],[.208,.58],[.22,.66],[.25,.675],[.26,.72],[.47,.867],[.64,.81],[.72,.73],[.782,.66],[.793,.578],[.81,.574],[.9,.57],[.95,.61],[1,.55]].map(([x,y])=>[x,y+ground-.58]),
    fade([[0,'#101321'],[1,'#192135']],ground*h,h),'#415373',.036);
  glow(.11*w,.86*h,.32*w,.2*h,'#81373822');
  glow(.89*w,.86*h,.32*w,.22*h,'#3569b42a');
  function pine(x,y,size,color){
    fill(color,x-size*.014,y-size,size*.028,size*1.04);
    for(let j=0;j<11;j++){
      const a=(j+1)/11,b=y-size+a*size*.82,d=(a+.23)*size*.15;
      shape(color,[[x,b-size*.15],[x-d,b+.03*size],[x-d*.45,b],[x,b+.02*size],[x+d,b+.04*size]]);
    }
  }
  for(let layer=0;layer<3;layer++){
    const color=['#0e1524','#0b101d','#060a12'][layer];
    for(let x=0;x<w+6;x+=2+layer){
      const t=Math.abs(x/w-.5)*2;
      const y=(1.015+.047*layer-(mobile ? .10:.135)*t**2+.035*Math.sin(x/w*16+layer*2))*h;
      fill(color,x,y,4+layer,h);
      pine(x,y,h*(.018+random()**3*(.035+layer*.027))*(.22+t),color);
    }
  }
  glow(.5*w,.55*h,.39*w,.60*h,'#111215ef');
  fill(fade([[0,'#11121520'],[.6,'#11121535'],[1,'#06070a66']]));
}
let resize;
window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(landscape,120);});
landscape();

