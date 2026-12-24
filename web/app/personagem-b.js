// Um card por personagem e a ficha em página única. Lê e grava.
import * as sheet from './ficha-t20.js';
import {creator,pick} from './criador.js';

const num=v=>Number(String(v??'').replace(/[−–]/g,'-').replace(/[^\d,.+-]/g,'').replace(',','.'))||0;
const seq=(start,n,step=1)=>Array.from({length:n},(_,i)=>start+i*step);
// [nome, treinada, total, especialidade]. Os números são as chaves do formato trpg-ficha/1.
const trpgSkills=[['Acrobacia',46,39],['Adestrar animais',78,48],['Atletismo',79,161],['Atuação',80,63,90],['Atuação',219,67,91],
  ['Cavalgar',81,70],['Conhecimento',82,97,98],['Conhecimento',83,104,100],['Cura',84,110],['Diplomacia',85,111],['Enganação',215,123],
  ['Furtividade',86,162],['Identificar magia',220,130],['Iniciativa',216,141],['Intimidação',193,164],['Intuição',221,165],
  ['Ladinagem',87,163],['Obter informação',222,177],['Ofício',212,181,194],['Ofício',223,197,196],['Percepção',214,199],
  ['Sobrevivência',88,226],['Outra',89,208,218],['Outra',192,209,238],['Outra',213,211,239]];
const t20Skills=['Acrobacia','Adestramento','Atletismo','Atuação','Cavalgar','Conhecimento','Cura','Diplomacia','Enganação','Fortitude',
  'Furtividade','Guerra','Iniciativa','Intimidação','Intuição','Investigação','Jogatina','Ladinagem','Luta','Misticismo','Nobreza',
  'Ofício','Ofício','Percepção','Pilotagem','Pontaria','Reflexos','Religião','Sobrevivência','Vontade'];
export const models={
  trpg:{store:'trpg.fichas.v1',rows:'rows',index:'index',name:1,race:2,job:3,
    head:[[2,'Raça'],[3,'Classe e nível'],[9,'Divindade']],
    numbers:[['CA',16],['Iniciativa',141,true],['Deslocamento',11],['Ação',22]],hp:['pvAtual',19],mp:[380,379],
    attributes:[['For',12],['Des',14],['Con',28],['Int',30],['Sab',40],['Car',52]].map(([n,k])=>[n,k+1,k]),
    saves:[['Fortitude',32],['Reflexos',42],['Vontade',54]],
    skills:trpgSkills.filter(s=>s[0]!=='Iniciativa').map(([name,trained,total,spec])=>({name,trained,total,spec})),
    attacks:[[124,120,119,118],[135,136,137,138],[145,146,147,148],[156,157,158,159],[171,172,173,174],[185,186,187,188]],
    weapon:[[121,122],[139,140],[149,77],[160,166],[175,176],[189,195]],armor:[[217,224,210,225],[234,235,237,236]],
    lists:[['Equipamento',seq(277,21,2)],['Talentos',seq(319,21)],['Habilidades',[...seq(247,30)]],
      ['Magias',[...seq(340,18),358,359,361,364,375,376,377,378]],['Notas',[382,...seq(388,11),400,401]]]},
  t20:{store:'t20.fichas.v1',rows:'records',index:'active',name:'Nome',race:'Raca',job:'Classe',
    head:[['Raca','Raça'],['Classe','Classe'],['nivel','Nível'],['Origem','Origem'],['Divindade','Divindade']],
    numbers:[['Defesa','defesa'],['Iniciativa','total13',true],['Deslocamento','deslocamento']],
    extra:[['defesa1','Armadura'],['defesa2','Escudo'],['defesaOutros','Outros']],
    hp:['vidaAtual','vidaMax'],mp:['manaAtual','manaMax'],
    attributes:['For','Des','Con','Int','Sab','Car'].map(n=>[n,'mod'+n]),
    saves:[['Fortitude','total10'],['Reflexos','total27'],['Vontade','total30']],
    skills:t20Skills.map((name,i)=>({name,trained:'treinado'+(i+1),total:'total'+(i+1),bonus:'outros'+(i+1),spec:{21:'oficio1',22:'oficio2'}[i]})),
    attacks:seq(1,5).map(i=>['ataque'+i,'tAtak'+i,'dano'+i,'critico'+i]),
    weapon:seq(1,5).map(i=>['alcance'+i,'tipo'+i]),armor:[['armadura1','defesa1','penalidade1'],['armadura2','defesa2','penalidade2']],
    lists:[['Equipamento',['item1','item2']],['Habilidades',['Habilidades de Raça e Origem','Habilidades de classe e poderes']],['Magias',['Magias']],['Notas',['Anotações']]]}
};

// As fichas nunca saem da lista nem mudam de ordem, então o número da ficha identifica a foto.
// Ficam fora do localStorage para não disputar espaço com as próprias fichas.
export const photos=(mode,act)=>new Promise((ok,fail)=>{
  const open=indexedDB.open('tt.fichas',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('fotos');
  open.onerror=()=>fail(open.error);
  open.onsuccess=()=>{
    const db=open.result,t=db.transaction('fotos',mode),r=act(t.objectStore('fotos'));
    t.oncomplete=()=>{db.close();ok(r.result)};
    t.onabort=()=>{db.close();fail(t.error)};
  };
});
// Desenhada em canvas: a política de segurança da página não aceita imagens blob:.
export function paint(canvas,photo){
  canvas.width=photo.width;canvas.height=photo.height;
  canvas.getContext('2d').drawImage(photo,0,0);
}
export async function shrink(file){
  const full=await createImageBitmap(file),k=Math.min(1,1400/Math.max(full.width,full.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(full.width*k));canvas.height=Math.max(1,Math.round(full.height*k));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#17161b';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(full,0,0,canvas.width,canvas.height);
  return new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error()),'image/jpeg',.86));
}

// Lê sempre do navegador e grava uma ficha por vez, porque a página e os painéis do Escudo mexem nas mesmas fichas.
export async function roster(t20){
  const m=models[t20?'t20':'trpg'];
  let clean=v=>v||{};
  if(t20){
    clean=sheet.sheetValues;
  }
  const read=()=>{
    const saved=JSON.parse(localStorage.getItem(m.store))||{[m.rows]:[{}],[m.index]:0};
    return {[m.rows]:saved[m.rows].map(clean),[m.index]:saved[m.index]};
  };
  function write(i,v,from,active){
    const all=read();
    all[m.rows][i]=v;
    if(active)all[m.index]=i;
    localStorage.setItem(m.store,JSON.stringify(all));
    document.dispatchEvent(new CustomEvent('tt-fichas',{detail:{i,from}}));
  }
  const sense=m.skills.find(s=>s.name==='Percepção').total;
  const list=()=>read()[m.rows].map((v,i)=>{
    const auto=t20?sheet.calculate(v):{},get=k=>String(auto[k]??v[k]??'').trim();
    return {i,name:get(m.name),hp:get(m.hp[0]),max:get(m.hp[1]),mp:get(m.mp[0]),pool:get(m.mp[1]),defense:get(m.numbers[0][1]),init:get(m.numbers[1][1]),sense:get(sense)};
  }).filter(h=>h.name);
  const set=(i,k,x)=>{const v=read()[m.rows][i];v[m[k][0]]=x;write(i,v,'grupo')};
  return {m,clean,read,write,list,set};
}

export async function renderCharacter({t20,id,pane,main,icon,esc,norm,notify,groups,ref,detail,rich,plain,checkRoll,banner,art}){
  main.innerHTML='<div class="b-sheet"></div>';
  const root=main.firstElementChild;
  let book,data;
  try{book=await roster(t20)}catch{root.textContent='Não foi possível carregar a ficha.';return}
  const {m,clean}=book;
  try{
    data=book.read();
    if(!data[m.rows].length)throw Error();
  }catch{root.textContent='Não foi possível recuperar as fichas locais.';return}
  const key=i=>(t20?'t20:':'trpg:')+i;
  const pictures=new Map();
  try{
    const wanted=data[m.rows].map((_,i)=>i).filter(i=>id===undefined||i===+id);
    for(const i of wanted){
      const blob=await photos('readonly',s=>s.get(key(i)));
      if(blob)pictures.set(i,await createImageBitmap(blob));
    }
  }catch{}
  if(!root.isConnected)return;
  const values=()=>data[m.rows][id];
  const maker=creator({t20,m,groups,calculate:sheet.calculate});
  const title=(v,i)=>String(v[m.name]||'').trim()||'Personagem '+(i+1);
  function save(i=+id){
    try{book.write(i,data[m.rows][i],'ficha',!pane)}
    catch{notify('Não foi possível salvar neste navegador.')}
  }
  // Procura pelo nome inteiro da raça e, na classe, pelo nome dentro do texto.
  function portrait(v){
    const race=norm(v[m.race]||''),job=' '+norm(v[m.job]||'').replace(/[^a-z]+/g,' ')+' ';
    return race&&groups.racas.find(e=>e.slug===race&&art(e))||groups.classes.find(e=>job.includes(' '+e.slug+' ')&&art(e));
  }
  if(!data[m.rows][id]){
    if(pane){root.textContent='Ficha indisponível';return}
    const blank=clean(),used=(v,i)=>pictures.has(i)||Object.entries(v).some(([k,x])=>x&&x!==blank[k]);
    const card=(v,i)=>{
      const auto=t20?sheet.calculate(v):{},get=k=>String(auto[k]??v[k]??'').trim(),entry=!pictures.has(i)&&portrait(v);
      const stat=(label,x)=>x&&`<div><small>${label}</small><b>${esc(x)}</b></div>`;
      const pool=([now,max],label)=>stat(label,[get(now),get(max)].filter(Boolean).join('/'));
      return `<a class="b-hero" href="#ficha/${i}">${pictures.has(i)?`<canvas data-photo="${i}"></canvas>`:entry?`<img src="${esc(art(entry).src)}" alt="" decoding="async">`:''}
        <h2>${esc(title(v,i))}</h2><p>${[m.race,m.job,t20&&'nivel'].map(k=>k&&get(k)&&(k==='nivel'?'nível ':'')+esc(get(k))).filter(Boolean).join(' · ')}</p>
        <div class="b-nums">${pool(m.hp,'PV')}${pool(m.mp,'PM')}${m.numbers.slice(0,2).map(([l,k,dice])=>stat(l,dice&&/^\d/.test(get(k))?'+'+get(k):get(k))).join('')}</div></a>`;
    };
    root.className='b-heroes';
    root.innerHTML=`<div class="b-bar"><h1>Fichas</h1><button type="button" class="b-primary">${icon('plus',16)}Nova ficha</button></div>
      <div class="b-party">${data[m.rows].map((v,i)=>used(v,i)?card(v,i):'').join('')}</div>`;
    for(const c of root.querySelectorAll('canvas'))paint(c,pictures.get(+c.dataset.photo));
    root.querySelector('button').onclick=()=>{
      // Reaproveita uma ficha em branco antes de criar outra.
      let free=data[m.rows].findIndex((v,i)=>!used(v,i));
      if(free<0)free=data[m.rows].push(clean())-1;
      save(free);
      location.hash='ficha/'+free;
    };
    return;
  }
  if(!pane&&data[m.index]!==+id)save();
  let editing=!pane&&!values()[m.name];
  const input=(k,label,attrs='')=>`<label><small>${label}</small><input name="${esc(k)}" value="${esc(values()[k]??'')}" autocomplete="off" ${attrs}></label>`;
  const from=(kind,html)=>`<div class="b-from">${html}<button type="button" data-from="${kind}" aria-label="${maker.catalog[kind][0]}" title="${maker.catalog[kind][0]}">${icon('search',16)}</button></div>`;
  const slots={[m.race]:'raca',[m.job]:'classe',Origem:'origem',[t20?'Divindade':9]:'deus'};
  const sources={Ataques:'arma',Equipamento:'item',Habilidades:'poder',Talentos:'talento',Magias:'magia'};
  function draw(){
    const v=values(),auto=t20?sheet.calculate(v):{},get=k=>String(auto[k]??v[k]??'').trim();
    const roll=(k,label)=>{const x=get(k);return x===''||x==='ND'?'<span>—</span>':checkRoll(x,label)};
    const live=k=>`<output data-auto="${k}">${esc(get(k)||'—')}</output>`;
    const step=(k,label,html)=>`<div class="b-step"><button type="button" data-step="${k}:-1" aria-label="Reduzir ${label}">−</button>${html}<button type="button" data-step="${k}:1" aria-label="Aumentar ${label}">+</button></div>`;
    const cell=(k,label)=>`<input name="${k}" inputmode="text" value="${esc(v[k]??'')}" aria-label="${label}" autocomplete="off">`;
    const section=(name,html)=>html?`<section><h2>${name}${editing&&sources[name]?`<button type="button" data-from="${sources[name]}" aria-label="${maker.catalog[sources[name]][0]}" title="${maker.catalog[sources[name]][0]}">${icon('plus',16)}</button><output data-due="${sources[name]}">${maker.due(v,sources[name])}</output>`:''}</h2>${html}</section>`:'';
    const photo=pictures.get(+id),entry=!photo&&portrait(v);
    const pool=([now,max],label)=>`<div class="b-pool b-${label.toLowerCase()}"><small>${label}</small>
      <button type="button" data-step="${now}:-1" aria-label="Reduzir ${label}">−</button>
      <input name="${now}" inputmode="numeric" value="${esc(v[now]??'')}" aria-label="${label} atuais">
      <span>/ ${editing?`<input name="${max}" inputmode="numeric" value="${esc(v[max]??'')}" aria-label="${label} máximos">`:esc(get(max)||'—')}</span>
      <button type="button" data-step="${now}:1" aria-label="Aumentar ${label}">+</button>
      <meter min="0" max="${Math.max(1,num(v[max]))}" low="${num(v[max])/3}" high="${num(v[max])/3}" optimum="${Math.max(1,num(v[max]))}" value="${Math.max(0,num(v[now]))}" aria-label="${label}"></meter></div>`;
    const attacks=m.attacks.filter((a,i)=>get(a[0])||editing&&(a.some(k=>get(k))||!i||get(m.attacks[i-1][0])));
    const skills=m.skills.filter(s=>editing||!s.spec||v[s.trained]===true||get(s.spec)||!['','ND'].includes(get(s.total))).map((s,i)=>({...s,i,label:s.name==='Outra'?get(s.spec)||s.name:s.name+(s.spec&&get(s.spec)?' · '+get(s.spec):'')}));
    const hero=JSON.stringify({sheet:+id,art:entry?art(entry).src:undefined,name:title(v,+id),hp:num(v[m.hp[0]]),max:num(v[m.hp[1]]),mp:num(v[m.mp[0]]),pool:num(v[m.mp[1]]),bonus:num(get(m.numbers[1][1]))});
    root.classList.toggle('b-editing',editing);
    root.innerHTML=`${photo?`<div class="b-art b-photo"><canvas role="img" aria-label="${esc(title(v,+id))}"></canvas></div>`:entry?banner(entry):''}
      <div class="b-bar"><a href="#ficha">${icon('arrow-left',16)}Fichas</a><span></span>
        ${editing?`<label>Foto<input type="file" accept="image/*"></label>${photo?'<button type="button" data-act="drop-photo">Remover foto</button>':''}`:
          `<button type="button" data-hero="${esc(hero)}">${icon('plus',16)}Combate</button>`}
        <button type="button" class="b-primary" data-act="edit-sheet">${editing?'Concluir':'Editar'}</button></div>
      ${editing?`<div class="b-edit">${input(m.name,'Nome')}${m.head.map(([k,l])=>(k==='nivel'?'<div><small>Nível</small>'+step('nivel','Nível',cell(k,l))+'</div>':slots[k]?from(slots[k],input(k,l)):input(k,l))+
        (k===m.job&&!t20?`<div><small>Nível</small>${step('nivel','Nível',`<output data-level>${maker.level(v)||'—'}</output>`)}</div>`:'')).join('')}</div>`:
        `<h1>${esc(title(v,+id))}</h1><p class="meta">${m.head.map(([k,l])=>get(k)&&(k==='nivel'?'nível ':'')+esc(get(k))).filter(Boolean).join(' · ')}</p>`}
      <div class="b-pools">${pool(m.hp,'PV')}${pool(m.mp,'PM')}</div>
      <div class="b-nums">${m.numbers.map(([l,k,dice])=>editing&&!(k in auto)?'<div>'+input(k,l)+'</div>':`<div><small>${l}</small><b>${editing?live(k):dice?roll(k,l):esc(get(k)||'—')}</b></div>`).join('')}
        ${editing?(m.extra||[]).map(([k,l])=>'<div>'+input(k,l)+'</div>').join(''):''}</div>
      ${editing?`<output class="b-points" data-points>${maker.spent(v)}</output>`:''}
      <div class="attributes">${m.attributes.map(([l,mod,score])=>editing?'<div><small>'+l+'</small>'+step(score||mod,l,cell(score||mod,l))+(score?input(mod,'Mod.'):'')+'</div>':
        `<div><small>${l}</small>${score?'<b>'+esc(get(score)||'—')+'</b>':''}${roll(mod,l)}</div>`).join('')}</div>
      <div class="b-cols"><div>
        ${section('Resistências','<div class="checks">'+m.saves.map(([l,k])=>'<div>'+(editing&&!(k in auto)?input(k,l):'<small>'+l+'</small>'+(editing?live(k):roll(k,l)))+'</div>').join('')+'</div>')}
        ${section('Ataques',attacks.map(a=>editing?'<div class="b-edit">'+a.map((k,i)=>input(k,['Arma','Ataque','Dano','Crítico'][i])).join('')+'</div>':
          `<div class="b-line"><b>${esc(get(a[0]))}</b>${get(a[1])?checkRoll(get(a[1]),get(a[0])):''}<span>${plain(get(a[2]))}</span><small>${esc(get(a[3]))}</small></div>`).join(''))}
        ${m.lists.map(([name,keys])=>section(name,editing?keys.map((k,i)=>t20?i&&k==='item2'&&!get(k)?'':`<textarea name="${esc(k)}" aria-label="${esc(k)}" placeholder="${name==='Habilidades'?['Raça e origem','Classe e poderes'][i]:''}" rows="5">${esc(v[k]??'')}</textarea>`:
          !get(k)&&k!==keys.find(x=>!get(x))?'':`<input name="${k}" value="${esc(v[k]??'')}" aria-label="${name} ${i+1}">`).join(''):
          keys.flatMap(k=>get(k).split('\n')).filter(Boolean).map(line=>'<p>'+rich(line,undefined,name==='Magias'?'magias':name==='Talentos'?'talentos':'poderes')+'</p>').join(''))).join('')}
      </div><div>${section('Perícias','<div class="b-skills">'+skills.map(s=>editing?
        `<div><label class="b-check"><input type="checkbox" name="${s.trained}" ${v[s.trained]===true?'checked':''}>${s.name}</label>${s.spec?`<input name="${s.spec}" value="${esc(v[s.spec]??'')}" aria-label="Especialidade de ${s.name}">`:''}<input name="${s.bonus||s.total}" value="${esc(v[s.bonus||s.total]??'')}" inputmode="numeric" aria-label="${s.bonus?'Outros bônus':'Total'} de ${s.name}" placeholder="${s.bonus?'Outros':'Total'}">${s.bonus?live(s.total):''}</div>`:
        `<div class="${v[s.trained]===true?'b-trained':''}"><span>${esc(s.label)}</span>${roll(s.total,s.label)}</div>`).join('')+'</div>')}</div></div>`;
    if(photo)paint(root.querySelector('.b-photo canvas'),photo);
  }
  // Números calculados que não são campos.
  function renew(){
    const v=values(),auto=t20?sheet.calculate(v):{};
    for(const x of root.querySelectorAll('[data-auto]'))x.value=String(auto[x.dataset.auto]??v[x.dataset.auto]??'')||'—';
    for(const x of root.querySelectorAll('[data-due]'))x.value=maker.due(v,x.dataset.due);
    for(const x of root.querySelectorAll('[data-level]'))x.value=maker.level(v)||'—';
    root.querySelector('[data-points]').value=maker.spent(v);
  }
  root.oninput=({target:el})=>{
    if(!el.name)return;
    values()[el.name]=el.type==='checkbox'?el.checked:el.value;
    const score=m.attributes.find(a=>a[2]==el.name);
    if(score&&/^\d+$/.test(el.value)){
      const mod=Math.floor((el.value-10)/2);
      root.querySelector(`[name="${score[1]}"]`).value=values()[score[1]]=(mod>0?'+':'')+mod;
    }
    const meter=el.closest('.b-pool')?.querySelector('meter');
    if(editing){
      maker.refresh(values(),el.name);
      for(const x of root.querySelectorAll('[name]'))if(x!==el&&x.type!=='checkbox'&&x.value!==String(values()[x.name]??''))x.value=values()[x.name]??'';
      renew();
    }
    if(meter){meter.max=Math.max(1,num(values()[(el.closest('.b-pv')?m.hp:m.mp)[1]]));if(!editing)meter.value=Math.max(0,num(el.value))}
    save();
  };
  root.onchange=async({target:el})=>{
    if(el.type==='file'){
      if(!el.files[0])return;
      let blob,photo;
      try{blob=await shrink(el.files[0]);photo=await createImageBitmap(blob)}catch{notify('Imagem inválida.');return}
      try{await photos('readwrite',s=>s.put(blob,key(+id)))}catch{notify('Não foi possível salvar neste navegador.');return}
      pictures.set(+id,photo);draw();
      return;
    }
    // A linha seguinte de cada lista aparece quando a última é preenchida.
    if(editing&&(m.attacks.some(a=>a[0]==el.name)||!t20&&m.lists.some(([,keys])=>keys.some(k=>k==el.name)))){
      const next=document.activeElement?.name;
      draw();
      if(next)root.querySelector(`[name="${next}"]`)?.focus();
    }
  };
  root.onclick=async ev=>{
    const el=ev.target.closest('[data-step],[data-act],[data-from]');
    if(!el)return;
    if(el.dataset.from){
      pick({kind:el.dataset.from,maker,values,host:main,icon,esc,norm,ref,detail,notify,changed(){save();draw()}});
      return;
    }
    if(el.dataset.step){
      const [key,step]=el.dataset.step.split(':');
      if(key==='nivel'){
        maker.climb(values(),+step);
        save();draw();
        root.querySelector(`[data-step="${el.dataset.step}"]`).focus();
        return;
      }
      const field=root.querySelector(`[name="${key}"]`);
      field.value=(!field.value&&m.attributes.some(a=>a[2]==key)?10:num(field.value))+ +step;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      return;
    }
    if(el.dataset.act==='drop-photo'){
      try{await photos('readwrite',s=>s.delete(key(+id)))}catch{notify('Não foi possível salvar neste navegador.');return}
      pictures.delete(+id);draw();
      return;
    }
    editing=!editing;
    draw();
    if(editing)root.querySelector(`[name="${m.name}"]`).focus();
  };
  draw();
}
