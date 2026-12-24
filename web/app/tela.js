// Escudo do Mestre: grade de painéis. Cada painel ocupa um retângulo de células e guarda um ou mais conteúdos em abas.
import {roster,photos,paint,shrink} from './personagem-b.js';
import {t20 as modern} from './sistema.js';

const limit=6;
const tools={combate:['Combate','swords'],tesouro:['Gerador de Loot','crown'],rolaveis:['Tabelas roláveis','list'],
  referencia:['Referência','book-open'],...!modern&&{calculadora:['Calculadora de ND','arrow-up-down']},atributos:['Atributos','sparkles']};
const extras={dados:['Dados','dice-5'],grupo:['Grupo','users'],nota:['Nota','feather'],lista:['Lista','check'],
  contador:['Contador','plus'],tempo:['Cronômetro','history'],imagem:['Imagem','map']};
const named=['nota','lista','contador','tempo','imagem'];
const draws={grip:'<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3"/>',
  full:'<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'};
const drawn=name=>`<svg class="icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">${draws[name]}</svg>`;
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const inside=(r,cols,rows)=>r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=cols&&r.y+r.h<=rows;
const spot=(panels,cols,rows)=>{
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const r={x,y,w:1,h:1};
    if(!panels.some(p=>overlap(p,r)))return r;
  }
};
// Encaixa os painéis em outra grade: quem já cabe fica no lugar, o resto encolhe ou muda de célula. Sem espaço, devolve nada.
export function refit(panels,cols,rows){
  const done=[];
  for(const p of [...panels].sort((a,b)=>inside(b,cols,rows)-inside(a,cols,rows))){
    const x=Math.min(p.x,cols-1),y=Math.min(p.y,rows-1);
    const cut={x,y,w:Math.min(p.w,cols-x),h:Math.min(p.h,rows-y)};
    const r=done.some(d=>overlap(d,cut))?spot(done,cols,rows):cut;
    if(!r)return;
    done.push({...p,...r});
  }
  return panels.map((_,i)=>done.find(d=>d.items===panels[i].items));
}

export function createBoard(ui){
  const {icon,esc,norm,ref,notify,read,save,all,lookup,card,tool,sheet,t20,cats}=ui;
  const only=(t,more)=>({x:0,y:0,w:1,h:1,on:0,items:[{t,...more}]});
  function first(){
    const base={cols:3,rows:2,panels:[{...only('combate'),h:2},{...only('dados'),x:1},{...only('nota',{title:'Notas',body:''}),x:2}]};
    // Os painéis do Escudo antigo entram depois dos três primeiros.
    for(const old of read('escudo',[]))add(old.key?{t:'verbete',key:old.key}:{t:'nota',title:old.title,body:old.body},null,base);
    return base;
  }
  function add(item,cell,to=state){
    let r=cell||spot(to.panels,to.cols,to.rows);
    if(!r)r={x:0,y:to.rows++,w:1,h:1};
    to.panels.push({x:r.x,y:r.y,w:1,h:1,on:0,items:[item]});
  }
  let state=read('tela',null),root,grid,dialog,target;
  if(!Array.isArray(state?.panels))state=first();
  const bodies=new WeakMap(),clocks=new WeakMap();
  const items=()=>state.panels.flatMap(p=>p.items);
  const keep=()=>save('tela',state);
  const free=(r,skip)=>inside(r,state.cols,state.rows)&&!state.panels.some(p=>p!==skip&&overlap(p,r));
  const face=item=>{
    if(item.t==='verbete'){const e=lookup(item.key);return [e?.name||'Verbete indisponível',e?.monster?'skull':cats[e?.cat]?.[1]||'book-open']}
    if(item.t==='ficha')return [item.title||'Ficha','feather'];
    const [name,symbol]=tools[item.t]||extras[item.t]||['Painel','x'];
    return [item.title||name,symbol];
  };
  const area=r=>`--x:${r.x+1};--y:${r.y+1};--w:${r.w};--h:${r.h};order:${r.y*100+r.x}`;

  /* Conteúdos */
  const rowsOf={
    lista:(r,i)=>`<div><input type="checkbox" data-row="${i}:done" ${r.done?'checked':''} aria-label="Feito"><input data-row="${i}:name" value="${esc(r.name)}" aria-label="Item ${i+1}"><button type="button" data-cut="${i}" aria-label="Remover">${icon('x',14)}</button></div>`,
    contador:(r,i)=>`<div><input data-row="${i}:name" value="${esc(r.name)}" aria-label="Nome"><button type="button" data-step="${i}:-1" aria-label="Diminuir">−</button><input class="b-count" type="number" data-row="${i}:n" value="${r.n}" aria-label="Valor"><button type="button" data-step="${i}:1" aria-label="Aumentar">+</button><button type="button" data-cut="${i}" aria-label="Remover">${icon('x',14)}</button></div>`
  };
  function rows(item,el){
    item.rows??=[{name:'',n:0}];
    const show=focus=>{
      el.innerHTML=`<div class="b-rows ${item.t==='lista'?'b-checks':''}">${item.rows.map(rowsOf[item.t]).join('')}<button type="button" data-more>${icon('plus',15)}Adicionar</button></div>`;
      if(focus!==undefined)el.querySelector(`[data-row="${focus}:name"]`)?.focus();
    };
    const more=()=>{item.rows.push({name:'',n:0});keep();show(item.rows.length-1)};
    el.oninput=({target:f})=>{
      const [i,k]=f.dataset.row.split(':');
      item.rows[i][k]=k==='done'?f.checked:k==='n'?Number(f.value)||0:f.value;keep();
    };
    el.onkeydown=ev=>{if(ev.key==='Enter'&&ev.target.dataset.row?.endsWith(':name')){ev.preventDefault();more()}};
    el.onclick=ev=>{
      const b=ev.target.closest('button');
      if(!b)return;
      if('more' in b.dataset)return more();
      if(b.dataset.cut){item.rows.splice(b.dataset.cut,1);keep();return show()}
      const [i,d]=b.dataset.step.split(':');
      item.rows[i].n+=+d;el.querySelector(`[data-row="${i}:n"]`).value=item.rows[i].n;keep();
    };
    show();
  }
  function die(n){
    const paths={4:'M25 3 48 43H2Z M25 3V28L2 43M25 28 48 43',6:'M5 12 21 4H45V37L31 46H5Z M5 12H31V46M31 12 45 4',
      8:'M25 2 47 25 25 48 3 25Z M3 25 25 14 47 25 25 36Z M25 2V14M25 36V48',
      10:'M25 2 48 20 43 34 25 48 7 34 2 20Z M25 2 12 25 25 36 38 25Z M2 20 12 25 7 34M48 20 38 25 43 34M25 36V48',
      12:'M25 2 39 7 48 20 46 34 34 46 16 46 4 34 2 20 11 7Z M25 11 40 22 34 37H16L10 22Z M25 2V11M2 20 10 22M40 22 48 20M16 37V46M34 37V46',
      20:'M25 2 46 14V37L25 48 4 37V14Z M4 14 25 9 46 14 41 34 25 48 9 34Z M9 34 25 9 41 34Z M4 37 9 34M41 34 46 37M25 2V9'};
    return `<button type="button" class="tt-die" data-roll="1d${n}" title="Rolar 1d${n}"><svg viewBox="0 0 50 50" aria-hidden="true"><path d="${paths[n]||paths[10]}"/></svg>d${n}</button>`;
  }
  function dice(item,el){
    const formula=item.formula||'2d6+3';
    el.innerHTML=`<div class="tt-dice-row">${[4,6,8,10,12,20,100].map(die).join('')}</div>
      <form class="b-formula"><input value="${esc(formula)}" aria-label="Fórmula" autocomplete="off" pattern="\\s*\\d{0,3}d\\d{1,4}(\\s*[+\\-]\\s*\\d{1,4})*\\s*" required><button type="button" class="b-primary" data-roll="${esc(formula)}">Rolar</button><button type="button" class="b-plain" data-open-dice title="Rolador" aria-label="Rolador">${icon('dice-5',17)}</button></form>`;
    const [box,go]=el.querySelector('form').elements;
    box.oninput=()=>{go.disabled=!box.validity.valid;if(go.disabled)return;item.formula=go.dataset.roll=box.value.replace(/\s/g,'');keep()};
    el.querySelector('form').onsubmit=ev=>{ev.preventDefault();go.click()};
    // Depois deste clique, que por ser fora do rolador o fecharia.
    el.querySelector('[data-open-dice]').onclick=()=>setTimeout(()=>document.getElementById('dice').click());
  }
  function clock(item,el){
    clearInterval(clocks.get(item));
    item.past??=0;
    const spent=()=>item.past+(item.start?Date.now()-item.start:0);
    el.innerHTML=`<div class="b-clock"><output></output><label>Minutos<input type="number" min="0" max="999" value="${item.limit||''}" placeholder="—"></label>
      <div><button type="button" class="b-primary" data-run></button><button type="button" class="b-plain" data-zero>Zerar</button></div></div>`;
    const out=el.querySelector('output'),run=el.querySelector('[data-run]');
    const show=()=>{
      const goal=(item.limit||0)*60000;
      if(goal&&item.start&&spent()>=goal){item.past=goal;item.start=null;keep();notify((item.title||'Cronômetro')+' terminou.')}
      const s=goal?Math.ceil(Math.max(0,goal-spent())/1000):Math.floor(spent()/1000),two=n=>String(n).padStart(2,'0');
      out.textContent=(s>=3600?Math.floor(s/3600)+':':'')+two(Math.floor(s/60)%60)+':'+two(s%60);
      run.textContent=item.start?'Pausar':'Iniciar';
    };
    run.onclick=()=>{
      if(item.start){item.past=spent();item.start=null}
      else{if(item.limit&&item.past>=item.limit*60000)item.past=0;item.start=Date.now()}
      keep();show();
    };
    el.querySelector('[data-zero]').onclick=()=>{item.past=0;item.start=null;keep();show()};
    el.querySelector('input').oninput=ev=>{item.limit=Math.max(0,Number(ev.target.value)||0);keep();show()};
    clocks.set(item,setInterval(show,500));
    show();
  }
  async function picture(item,el){
    item.id??=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    let photo;
    try{const blob=await photos('readonly',s=>s.get('tela:'+item.id));if(blob)photo=await createImageBitmap(blob)}catch{}
    el.innerHTML=(photo?`<canvas role="img" aria-label="${esc(face(item)[0])}"></canvas>`:'')+`<label class="b-plain">${photo?'Trocar':'Escolher imagem'}<input type="file" accept="image/*"></label>`;
    if(photo)paint(el.querySelector('canvas'),photo);
    el.querySelector('input').onchange=async ev=>{
      const file=ev.target.files[0];
      if(!file)return;
      let blob;
      try{blob=await shrink(file)}catch{return notify('Imagem inválida.')}
      try{await photos('readwrite',s=>s.put(blob,'tela:'+item.id))}catch{return notify('Não foi possível salvar neste navegador.')}
      picture(item,el);
    };
  }
  async function party(el){
    let book;
    try{book=await roster(t20)}catch{el.textContent='Não foi possível recuperar as fichas locais.';return}
    const show=()=>{
      const list=book.list();
      el.innerHTML=list.length?`<table class="b-party-table"><thead><tr><th>Nome</th><th>PV</th><th>PM</th><th>${t20?'Defesa':'CA'}</th><th>Inic.</th><th>Perc.</th></tr></thead><tbody>${list.map(h=>`<tr>
        <th><a href="#ficha/${h.i}">${esc(h.name)}</a></th>${[['hp',h.max],['mp',h.pool]].map(([k,top])=>`<td><input inputmode="numeric" data-hero-field="${h.i}:${k}" value="${esc(h[k])}" aria-label="${k==='hp'?'PV':'PM'} de ${esc(h.name)}"><small>/${esc(top||'—')}</small></td>`).join('')}
        <td>${esc(h.defense||'—')}</td><td>${sheet.roll(h.init,'Iniciativa')}</td><td>${sheet.roll(h.sense,'Percepção')}</td></tr>`).join('')}</tbody></table>`:
        '<a class="b-plain" href="#ficha">Fichas</a>';
    };
    el.onchange=({target:f})=>{
      const [i,k]=f.dataset.heroField.split(':');
      try{book.set(+i,k,f.value)}catch{notify('Não foi possível salvar neste navegador.')}
    };
    show();
  }
  function fill(item){
    const el=document.createElement('div');
    el.className='b-pane-body b-is-'+item.t;
    bodies.set(item,el);
    const e=item.t==='verbete'&&lookup(item.key);
    if(item.t==='verbete')el.innerHTML=e?card(e):'<p class="muted">Verbete indisponível</p>';
    else if(tools[item.t]){
      const host=document.createElement('div');
      el.append(host);
      el.again=tool(host,item.t);
    }else if(item.t==='ficha'){
      const host=document.createElement('div');
      el.append(host);
      sheet.open(host,item.i);
    }else if(item.t==='nota'){
      el.innerHTML=`<textarea aria-label="Nota">${esc(item.body||'')}</textarea>`;
      el.firstChild.oninput=ev=>{item.body=ev.target.value;keep()};
    }else if(rowsOf[item.t])rows(item,el);
    else if(item.t==='dados')dice(item,el);
    else if(item.t==='tempo')clock(item,el);
    else if(item.t==='imagem')picture(item,el);
    else if(item.t==='grupo')party(el);
    return el;
  }

  /* Grade */
  function shell(p,n){
    const item=p.items[p.on],[title]=face(item),e=item.t==='verbete'&&lookup(item.key),lock=state.lock;
    const page=tools[item.t]?item.t:item.t==='ficha'?'ficha/'+item.i:item.t==='grupo'?'ficha':e?.cat?e.cat+'/'+e.key:'';
    const tab=(it,j)=>{
      const [name,symbol]=face(it),on=j===p.on;
      if(on&&named.includes(it.t)&&!lock)return `<label class="b-tab b-on">${icon(symbol,14)}<input value="${esc(name)}" data-name aria-label="Título" maxlength="60"></label>`;
      return p.items.length>1?`<button type="button" class="b-tab ${on?'b-on':''}" data-p="tab:${j}" aria-pressed="${on}" title="${esc(name)}">${icon(symbol,14)}<span>${esc(name)}</span></button>`:`<b class="b-tab b-on" title="${esc(name)}">${icon(symbol,14)}<span>${esc(name)}</span></b>`;
    };
    const act=(cmd,label,svg)=>`<button type="button" data-p="${cmd}" title="${label}" aria-label="${label}">${svg}</button>`;
    return `<section class="b-pane" data-n="${n}" style="${area(p)}" aria-label="${esc(title)}"><header>
      ${lock?'':`<button type="button" class="b-grip" title="Mover" aria-label="Mover ${esc(title)}">${drawn('grip')}</button>`}
      <div class="b-tabs">${p.items.map(tab).join('')}</div>
      ${e?.monster?`<button type="button" data-fight="${esc(e.key)}" title="Combate" aria-label="Combate">${icon('swords',15)}</button>`:''}
      ${page?`<a href="#${esc(page)}" title="Abrir" aria-label="Abrir">${icon('arrow-up-right',15)}</a>`:''}
      ${lock?'':act('more','Nova aba',icon('plus',15))+act('close','Fechar',icon('x',15))}</header>
      ${lock?'':`<button type="button" class="b-size" title="Redimensionar" aria-label="Redimensionar ${esc(title)}"></button>`}</section>`;
  }
  function draw(){
    const scrolls=[...grid.querySelectorAll('.b-pane-body')].map(el=>[el,el.scrollTop]);
    let html=state.panels.map(shell).join('');
    if(!state.lock)for(let y=0;y<state.rows;y++)for(let x=0;x<state.cols;x++){
      const r={x,y,w:1,h:1};
      if(free(r))html+=`<button type="button" class="b-cell" data-p="cell:${x}:${y}" style="${area(r)}" title="Adicionar" aria-label="Adicionar na coluna ${x+1}, linha ${y+1}">${icon('plus',22)}</button>`;
    }
    grid.style.setProperty('--cols',state.cols);grid.style.setProperty('--rows',state.rows);
    grid.innerHTML=html;
    state.panels.forEach((p,n)=>{
      const item=p.items[p.on];
      grid.children[n].querySelector('header').after(bodies.get(item)||fill(item));
    });
    for(const [el,y] of scrolls)if(el.isConnected)el.scrollTop=y;
    for(const k of ['cols','rows']){
      const el=root.querySelector(`[name=${k}]`);
      el.innerHTML=Array.from({length:Math.max(limit,state[k])},(_,i)=>`<option ${i+1===state[k]?'selected':''}>${i+1}</option>`).join('');
      el.disabled=!!state.lock;
    }
    root.querySelector('[data-p=lock]').setAttribute('aria-pressed',!!state.lock);
    for(const cmd of ['add','clear'])root.querySelector(`[data-p=${cmd}]`).disabled=!!state.lock;
  }
  const commit=()=>{keep();if(grid?.isConnected)draw()};
  function drop(item){
    clearInterval(clocks.get(item));
    if(item.t==='imagem'&&item.id)photos('readwrite',s=>s.delete('tela:'+item.id)).catch(()=>{});
  }
  const written=item=>item.body||item.rows?.some(r=>r.name);
  // Vai para o retângulo pedido se estiver livre; se houver outro painel ali, os dois trocam de lugar.
  function landing(p,r){
    if(free(r,p))return {r};
    const other=state.panels.find(q=>q!==p&&overlap(q,{...r,w:1,h:1}));
    return other&&{r:other,other};
  }
  function move(p,r){
    const to=landing(p,r);
    if(!to)return;
    const {x,y,w,h}=p,at={x:to.r.x,y:to.r.y,w:to.r.w,h:to.r.h};
    if(to.other)Object.assign(to.other,{x,y,w,h});
    Object.assign(p,at);
    commit();
  }
  function press(ev){
    const pane=ev.target.closest('.b-pane'),size=ev.target.closest('.b-size'),p=state.panels[pane?.dataset.n];
    if(!p||state.lock||ev.button||!ev.target.closest('.b-pane>header,.b-size')||ev.target.closest('a,input,button:not(.b-grip,.b-size)'))return;
    if(getComputedStyle(pane).position==='static')return;
    const box=grid.getBoundingClientRect(),dx=box.width/state.cols,dy=box.height/state.rows;
    const cell=e=>[Math.floor((e.clientX-grid.getBoundingClientRect().left)/dx),Math.floor((e.clientY-grid.getBoundingClientRect().top)/dy)];
    const [gx,gy]=cell(ev),ghost=document.createElement('i');
    const fit=(v,top)=>Math.max(0,Math.min(top,v));
    let next=null,last={x:p.x,y:p.y,w:p.w,h:p.h},started=false;
    ghost.className='b-ghost';
    const step=e=>{
      if(!started&&Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<5)return;
      if(!started){started=true;grid.append(ghost);pane.classList.add('b-moving')}
      const [cx,cy]=cell(e);
      if(size){
        const r={x:p.x,y:p.y,w:Math.max(1,cx-p.x+1),h:Math.max(1,cy-p.y+1)};
        // Só cresce sobre células livres.
        const w=Math.min(r.w,state.cols-p.x),h=Math.min(r.h,state.rows-p.y);
        next=last=[{...r,w,h},{...r,w},{...r,w:last.w,h},{...r,w,h:last.h}].find(q=>free(q,p))||last;
      }else{
        next={x:fit(p.x+cx-gx,state.cols-p.w),y:fit(p.y+cy-gy,state.rows-p.h),w:p.w,h:p.h};
        if(!free(next,p))next={...next,x:fit(cx,state.cols-1),y:fit(cy,state.rows-1)};
        last=landing(p,next)?.r||p;
      }
      ghost.style.cssText=area(last);
    };
    const end=e=>{
      removeEventListener('pointermove',step);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);
      ghost.remove();pane.classList.remove('b-moving');
      if(!next||e.type==='pointercancel')return;
      if(size){Object.assign(p,{w:next.w,h:next.h});commit()}else move(p,next);
    };
    addEventListener('pointermove',step);addEventListener('pointerup',end);addEventListener('pointercancel',end);
  }
  function keys(ev){
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key],handle=ev.target.closest('.b-grip,.b-size');
    if(!d||!handle)return;
    ev.preventDefault();
    const n=handle.closest('.b-pane').dataset.n,p=state.panels[n],grip=handle.matches('.b-grip');
    if(grip){
      const r={x:p.x+d[0],y:p.y+d[1],w:p.w,h:p.h};
      // Para trocar de lugar, olha a célula vizinha à borda do painel.
      move(p,free(r,p)?r:{...r,x:d[0]>0?p.x+p.w:r.x,y:d[1]>0?p.y+p.h:r.y});
    }else{
      const r={x:p.x,y:p.y,w:p.w+d[0],h:p.h+d[1]};
      if(free(r,p)){Object.assign(p,r);commit()}
    }
    grid.querySelector(`[data-n="${n}"] ${grip?'.b-grip':'.b-size'}`).focus();
  }

  /* Adicionar */
  async function choose(to){
    target=to;
    let heroes=[];
    try{heroes=(await roster(t20)).list()}catch{}
    const tile=(value,[name,symbol])=>`<button type="button" data-pick="${esc(JSON.stringify(value))}">${icon(symbol,18)}<span>${esc(name)}</span></button>`;
    const group=(name,html)=>html&&`<h3>${name}</h3><div class="b-tiles">${html}</div>`;
    const menu=group('Ferramentas',Object.entries({...tools,...extras}).map(([t,v])=>tile({t},v)).join(''))+
      group('Fichas',heroes.map(h=>tile({t:'ficha',i:h.i,title:h.name},[h.name,'feather'])).join(''));
    dialog.innerHTML=`<header><label>${icon('search',18)}<input type="search" placeholder="Buscar no compêndio" aria-label="Buscar no compêndio" autocomplete="off" autofocus></label>
      <button type="button" data-shut aria-label="Fechar">${icon('x',18)}</button></header><div>${menu}</div>`;
    const list=dialog.lastElementChild;
    dialog.querySelector('input').oninput=ev=>{
      const q=norm(ev.target.value);
      if(!q){list.innerHTML=menu;return}
      const hits=all.map(e=>[norm(e.name).indexOf(q),e]).filter(([at])=>at>=0).sort((a,b)=>!!a[0]-!!b[0]||a[1].name.length-b[1].name.length).slice(0,60);
      list.innerHTML=hits.map(([,e])=>`<button type="button" class="b-hit-row" data-pick="${esc(JSON.stringify({t:'verbete',key:e.key}))}"><b>${esc(e.name)}</b><small>${esc((cats[e.cat]?.[0]||'Regra')+' · '+ref(e))}</small></button>`).join('')||'<p class="muted">Nenhum resultado</p>';
    };
    dialog.onkeydown=ev=>{
      if(ev.key==='Enter'&&ev.target.matches('input')){ev.preventDefault();if(ev.target.value.trim())list.querySelector('[data-pick]')?.click()}
    };
    dialog.onclick=ev=>{
      const b=ev.target.closest('[data-pick]');
      if(ev.target===dialog||ev.target.closest('[data-shut]'))dialog.close();
      if(!b)return;
      const item=JSON.parse(b.dataset.pick);
      if(target?.panel){target.panel.items.push(item);target.panel.on=target.panel.items.length-1}
      else add(item,target?.cell);
      dialog.close();commit();
      (bodies.get(item)?.closest('.b-pane'))?.scrollIntoView({block:'nearest'});
    };
    dialog.showModal();
  }
  function click(ev){
    const el=ev.target.closest('[data-p]');
    if(!el)return;
    const [cmd,a,b]=el.dataset.p.split(':'),p=state.panels[el.closest('.b-pane')?.dataset.n];
    if(cmd==='add')choose();
    if(cmd==='cell')choose({cell:{x:+a,y:+b}});
    if(cmd==='more')choose({panel:p});
    if(cmd==='tab'){p.on=+a;commit()}
    if(cmd==='lock'){state.lock=!state.lock;commit()}
    if(cmd==='full')document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>notify('O navegador bloqueou a tela cheia.'));
    if(cmd==='clear'&&confirm('Remover todos os painéis?')){items().forEach(drop);state.panels=[];commit()}
    if(cmd==='close'){
      const item=p.items[p.on];
      if(written(item)&&!confirm('Excluir '+face(item)[0]+'?'))return;
      drop(item);p.items.splice(p.on,1);p.on=Math.max(0,p.on-1);
      if(!p.items.length)state.panels.splice(state.panels.indexOf(p),1);
      commit();
    }
  }
  function open(main){
    main.className='b-escudo';
    main.innerHTML=`<div class="b-board"><div class="b-bar"><h1>Escudo</h1><span></span>
      <label>Colunas<select name="cols"></select></label><label>Linhas<select name="rows"></select></label>
      <button type="button" class="b-plain" data-p="add">${icon('plus',16)}Adicionar</button>
      <button type="button" class="b-plain" data-p="lock" title="Bloquear" aria-label="Bloquear">${drawn('lock')}</button>
      <button type="button" class="b-plain" data-p="full" title="Tela cheia" aria-label="Tela cheia">${drawn('full')}</button>
      <button type="button" class="b-plain" data-p="clear" title="Limpar" aria-label="Limpar">${icon('trash-2',16)}</button></div>
      <div class="b-grid"></div><dialog class="b-pick" aria-label="Adicionar"></dialog></div>`;
    root=main.firstElementChild;grid=root.querySelector('.b-grid');dialog=root.querySelector('dialog');
    root.onclick=click;grid.onpointerdown=press;grid.onkeydown=keys;
    root.oninput=({target:el})=>{
      if(!('name' in el.dataset))return;
      const p=state.panels[el.closest('.b-pane').dataset.n];
      p.items[p.on].title=el.value;keep();
    };
    root.onchange=({target:el})=>{
      if(!el.matches('.b-bar select'))return;
      const cols=el.name==='cols'?+el.value:state.cols,rows=el.name==='rows'?+el.value:state.rows,panels=refit(state.panels,cols,rows);
      if(panels)Object.assign(state,{cols,rows,panels});
      else notify('Os painéis não cabem nessa grade.');
      commit();
    };
    // O que também muda em outras páginas volta atualizado.
    for(const item of items()){
      if(['ficha','grupo'].includes(item.t))bodies.delete(item);
      if(item.t==='tesouro')bodies.get(item)?.again();
    }
    draw();
  }
  document.addEventListener('tt-fichas',({detail:{i,from}})=>{
    let stale=false;
    for(const item of items()){
      if(from==='grupo'?item.t==='ficha'&&item.i===i:item.t==='grupo'){bodies.delete(item);stale=true}
    }
    if(stale&&grid?.isConnected)draw();
  });
  return {open,has:key=>items().some(it=>it.key===key),
    pin(key){
      if(!lookup(key))return;
      if(items().some(it=>it.key===key))return notify('Já está no escudo.');
      add({t:'verbete',key});commit();notify('Fixado no escudo.');
    },
    note(title,body){add({t:'nota',title,body});commit();notify('Nota salva no escudo.')}};
}
