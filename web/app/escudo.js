import {advance,adjust,die,number,fighter} from './regras-mesa.js';
import {parseND,formatND,challenge,rewards} from './nd.js';
import {createBoard} from './tela.js';
import {photos,paint} from './personagem-b.js';

// Comum à página e aos painéis da grade, para que o combate seja um só.
const live={};

export function createScreen(ui){
  const {icon,action,portrait,t20,byId,groups,notify,esc,norm,ref,detail,button,link,field,select,options,read,save,$,current,redraw,pane}=ui;
  const basic='basico';
  const rules=[
    ['Ações por turno','Uma ação padrão e uma de movimento, duas de movimento ou uma completa. Ações livres e reações seguem suas próprias condições.','A Rodada de Combate',239,227],
    ['Manobras de combate','Agarrar, derrubar, desarmar, empurrar e quebrar usam ataques corpo a corpo opostos. '+(t20?'Use Luta mesmo se o defensor empunha uma arma de ataque à distância. No empate, vence o maior bônus. Se os bônus empatarem, repita.':'Aplique +4 por categoria acima de Médio ou −4 por categoria abaixo.'),t20?'Manobras de Combate':'Agarrado',240,227],
    ['Investida','Ação completa. Avance em linha reta entre 3m e o dobro do deslocamento e ataque corpo a corpo com +2. Até seu próximo turno, sofra −2 na '+(t20?'Defesa. Não é possível fazer investida em terreno difícil.':'CA.'),t20?'Investida':'Movimentação',241,228],
    ['Cobertura',t20?'Leve concede +5 na Defesa. Sob cobertura total o alvo não pode ser atacado.':'Um obstáculo que bloqueia o ataque, como uma árvore ou muralha, fornece +4 na CA.',t20?'Cobertura':'Condições Especiais',245,231],
    ['Descanso e recuperação',t20?'Após pelo menos 8 horas de sono, recupere PV e PM pelo nível. Ruim × ½, normal × 1, confortável × 2 e luxuoso × 3.':'Uma noite completa de descanso, com pelo menos 8 horas de sono, recupera 1 PV por nível de personagem.',t20?'Recuperando PV e PM':'Ferimentos e Morte',112,229],
    ['Testes e classes de dificuldade (CD)',(t20?'':'Muito fácil 0 · ')+'Fácil 5 · Média 10 · Difícil 15 · Desafiadora 20 · Formidável 25 · Heroica 30 · Quase impossível 40.',t20?'Dificuldades':'Testes de Perícia Estendidos',226,81]
  ].map(([name,text,target,pg,tr],i)=>({name,text,target,key:'quick-'+i,book:basic,page:t20?pg:tr}));
  const quickEntries=[...rules,...['regras','condicoes','pericias'].flatMap(k=>groups[k]||[])];
  const all=[...rules,...Array.from(new Set(byId.values())).filter(e=>e?.key&&!['trecho','aventuras','fontes'].includes(e.cat))];
  const monsters=(groups.ameacas||[]).filter(e=>e.monster&&(!e.collection||e.brew));
  const lookup=key=>byId.get(key)||rules.find(e=>e.key===key);
  const blank=()=>({name:'',round:1,turn:0,list:[],serial:0});
  live.combat??=read('combate',blank());
  let undo,expired=[],seen,foes;
  const c=()=>live.combat;
  function summary(e,showSource=true){
    const match=[...quickEntries,...groups.tabelas].find(v=>v.cat&&v.name===e.target&&v.book===basic)||quickEntries.find(v=>v.cat&&v.name===e.target);
    return '<p>'+esc(e.text)+'</p><div class="tt-source">'+(showSource?'<small>'+esc(ref(e))+'</small>':'')+(match?view(match):'')+'</div>';
  }
  function view(e){
    return `<button type="button" class="tt-btn" data-ref="${esc(e.key)}">${esc(e.name)}</button>`;
  }
  const card=e=>e.target?summary(e):'<div class="ref-content">'+detail(e,true,true)+'</div>';
  const filters=[['','Todos'],['quick','Mais usadas'],['regras','Regras'],['condicoes','Condições'],['pericias','Perícias']];
  const pinButton=(e,short)=>{
    const saved=live.board.has(e.key);
    const label=saved?'Fixado no escudo':'Fixar no escudo';
    return `<button type="button" class="tt-btn tt-pin ${short?'tt-icon':''}" title="${label}" aria-label="${label}" data-do="pin:${esc(e.key)}" ${saved?'disabled':''}>${icon(saved?'check':'shield',16)}${short?'':label}</button>`;
  };
  function quickList(q,cat){
    const query=norm(q);
    const set=cat?quickEntries.filter(e=>(e.cat||'quick')===cat):quickEntries;
    const sorted=set.filter(e=>norm(e.name).includes(query));
    if(query)sorted.push(...set.filter(e=>!sorted.includes(e)&&norm((e.blocks||[e.text]).join(' ')).includes(query)));
    const featured=sorted.filter(e=>e.target),records=sorted.filter(e=>!e.target);
    const shortcuts=featured.map(e=>`<section class="tt-box tt-short">
      <div class="tt-bar"><h3>${icon(['history','swords','footprints','shield','sun','dice-5'][+e.key.split('-')[1]],17)}${esc(e.name)}</h3>${pinButton(e,true)}</div>
      ${summary(e,false)}<small>${esc(ref(e))}</small></section>`).join('');
    const list=records.map(e=>`<details>
      <summary>${icon('chevron-right',15)}<b>${esc(e.name)}</b><small>${esc(ref(e))}</small></summary>
      <div class="tt-quick" data-quick="${esc(e.key)}"></div>
      ${pinButton(e,false)}</details>`).join('');
    if(!sorted.length)return '<div class="tt-empty"><h2>Nenhuma regra encontrada</h2><p>Tente outro termo ou grupo.</p></div>';
    return (shortcuts?'<div class="tt-shortcuts">'+shortcuts+'</div>':'')+
      (list?'<h2 class="tt-count">Verbetes <small>'+records.length+'</small></h2><div class="tt-box tt-list">'+list+'</div>':'');
  }
  function quick(){
    return `<div class="tt-search">
      <label class="tt-find">${icon('search',17)}<input name="quick" type="search" aria-label="Buscar regras" placeholder="Buscar regras, condições e perícias"></label>
      <div class="tt-groups" role="group" aria-label="Filtrar por grupo">
        ${filters.map(([key,label])=>`<button type="button" data-do="group:${key}" aria-pressed="${!key}">${label}</button>`).join('')}
      </div></div>
    <div id="quick-list">${quickList('','')}</div>`;
  }
  function pool(actor,i,key){
    const life=key==='hp',max=life?actor.max:actor.pool,label=life?'PV':'PM',value=actor[key];
    const sign=(s,title)=>`<button type="button" data-do="sign:${key}${i}:${s}" title="${title}" aria-label="${title} · ${esc(actor.name)}">${s}</button>`;
    return `<div class="tt-pool tt-${key}">${sign('−',life?'Dano':'Gastar PM')}<input inputmode="numeric" autocomplete="off" name="${key}${i}" value="${value}" aria-label="${label} de ${esc(actor.name)}">${sign('+',life?'Cura':'Recuperar PM')}<small>/ ${max||'—'}</small>
      <meter aria-label="${label} restantes" min="0" low="${max/3}" high="${max/3}" optimum="${Math.max(1,max)}" max="${Math.max(1,max)}" value="${Math.max(0,value)}"></meter></div>`;
  }
  // Fotos das fichas, relidas a cada entrada na página. O canvas fica vazio quando a ficha não tem foto.
  let faces=new Map();
  const fresh=()=>{faces=new Map()};
  function portraits(root){
    for(const el of root.querySelectorAll('canvas[data-sheet]')){
      const i=el.dataset.sheet;
      if(!faces.has(i))faces.set(i,photos('readonly',s=>s.get((t20?'t20:':'trpg:')+i)).then(b=>b&&createImageBitmap(b)).catch(()=>{}).then(p=>(faces.set(i,p),p)));
      const face=faces.get(i);
      if(face instanceof Promise)face.then(p=>p&&el.isConnected&&paint(el,p));else if(face)paint(el,face);
    }
  }
  // Nomes repetidos levam a fonte para continuar únicos na lista de sugestões.
  const label=e=>monsters.filter(m=>m.name===e.name).length>1?e.name+' · '+ref(e):e.name;
  const suggestions=()=>foes??=options(monsters.map(e=>[label(e),e.kind]));
  function difficulty(state){
    const rows=state.list.map(a=>byId.get(a.key)).filter(e=>e?.monster).map(e=>({nd:parseND(e.kind),count:1}));
    if(!rows.length)return '';
    const {nd,high}=challenge(rows);
    if(nd==null)return '';
    let party={};
    try{party=JSON.parse(localStorage.getItem((t20?'t20':'trpg')+'.encontros.v1'))?.draft||{}}catch{}
    const xp=rewards(rows,party.level||1,party.players||4).xp;
    return '<span>ND '+formatND(nd)+(high>nd?'–'+formatND(high):'')+'</span>'+(xp?'<span>'+xp.toLocaleString('pt-BR')+' XP</span>':'');
  }
  function row(actor,i){
    const state=c(),entry=byId.get(actor.key),name=esc(actor.name);
    const effects=actor.effects.map((effect,j)=>button('end:'+i+':'+j,effect.name+(effect.left?' · '+effect.left+'r':'')+' ×')).join('');
    const src=entry?.image?'data/'+entry.image:actor.art;
    return `<div class="b-actor ${i===state.turn?'b-turn':''} ${actor.max&&actor.hp<=0?'b-down':''}" ${i===state.turn?'aria-current="true"':''}>
      ${src?`<img class="b-face" src="${esc(src)}" alt="" decoding="async">`:''}${actor.sheet===undefined?'':`<canvas class="b-face" data-sheet="${+actor.sheet}" width="1" height="1"></canvas>`}
      <input type="number" name="init${i}" value="${actor.init}" aria-label="Iniciativa de ${name}">
      <button type="button" class="b-who" ${pane?entry?`data-ref="${esc(entry.key)}"`:'':`data-do="see:${i}" aria-pressed="${i===(seen??state.turn)}"`}><b>${name}</b><small>${entry?(t20?'Defesa ':'CA ')+esc(entry.monster?.defense||'—'):'Personagem'}</small></button>
      ${pool(actor,i,'hp')}
      ${action('effect:'+i,'Efeito','plus')}${action('drop:'+i,'Remover '+actor.name,'x')}
      ${actor.pool?pool(actor,i,'mp'):''}
      <form id="effect${i}" hidden class="tt-row">${field('condition','Condição','','list="effects" required')}
        ${field('duration','Rodadas',1,'type="number" min="0" required')}<button class="tt-btn">Aplicar</button></form>
      ${effects?'<div class="tt-row tt-effects">'+effects+'</div>':''}</div>`;
  }
  function combat(){
    const state=c(),total=state.list.length,actor=state.list[seen??state.turn],entry=byId.get(actor?.key);
    return `<div class="b-fight"><section>
      <div class="b-fight-head"><h2>${esc(state.name||'Combate')}</h2>${difficulty(state)}<i></i>
        ${total?button('reroll','Rolar iniciativa','dice-5')+button('clear','Limpar'):''}</div>
      <form id="add" class="b-add"><input name="who" list="foes" placeholder="Adicionar" aria-label="Ameaça ou personagem" autocomplete="off" required maxlength="140">
        <input name="initiative" type="number" placeholder="Iniciativa" aria-label="Iniciativa">
        <button class="tt-btn tt-icon" title="Adicionar" aria-label="Adicionar">${icon('plus',18)}</button></form>
      <datalist id="foes">${suggestions()}</datalist><datalist id="effects">${options(groups.condicoes.map(e=>e.name))}</datalist>
      ${total?`<div class="b-order">${state.list.map(row).join('')}</div>
      ${expired.length?'<p role="status" class="b-ended">Terminou · '+esc(expired.join(', '))+'</p>':''}
      <div class="b-round"><b>Rodada ${state.round}</b><i></i>${undo?action('undo','Voltar um turno','history'):''}${button('next','Próximo turno','arrow-right',true)}</div>`:
      `<div class="b-none">${link('encontros','Encontros','swords')}</div>`}</section>
      ${actor&&!pane?`<article class="b-record">${entry?detail(entry,true):'<h2>'+esc(actor.name)+'</h2>'}</article>`:''}</div>`;
  }
  function insert(actor){
    actor.id=++c().serial;
    c().list.push(actor);
  }
  function addMonster(e,suffix=''){
    const m=e.monster,b=number(m.init);
    insert(fighter(e.name+suffix,number(m.hp),number(m.mp),die(20)+b,e.key,b));
  }
  function sort(){
    const state=c(),current=state.list[state.turn];
    state.list.sort((a,b)=>b.init-a.init||b.bonus-a.bonus);
    state.turn=state.started?Math.max(0,state.list.indexOf(current)):0;
  }
  function badge(){
    const el=document.getElementById('fight-count');
    if(el)el.textContent=c().list.length||'';
  }
  function persist(){
    save('combate',c());badge();
    document.dispatchEvent(new CustomEvent('tt-combate',{detail:api}));
  }
  badge();
  // Entrada pelo registro da ameaça ou pela ficha, sem sair da página.
  if(!pane)document.addEventListener('click',ev=>{
    const el=ev.target.closest('[data-fight],[data-hero]');
    if(!el)return;
    const e=byId.get(el.dataset.fight),hero=el.dataset.hero&&JSON.parse(el.dataset.hero);
    if(e){
      const same=c().list.filter(a=>a.key===e.key).length;
      addMonster(e,same?' '+(same+1):'');
    }else insert(fighter(hero.name,hero.max,hero.pool,die(20)+hero.bonus,'',hero.bonus));
    const added=c().list.at(-1);
    if(hero)Object.assign(added,{hp:hero.hp,mp:hero.mp,sheet:hero.sheet,art:hero.art});
    sort();undo=null;expired=[];seen=undefined;persist();
    notify(added.name+' no combate');
  });
  function start(rows,name){
    if(!rows.length)return notify('Inclua uma ameaça no encontro.');
    if(c().list.length&&!confirm('Substituir o combate em andamento por este encontro?'))return;
    live.combat=blank();undo=null;expired=[];seen=undefined;c().name=name;
    for(const {count,e} of rows)for(let i=0;i<count;i++)addMonster(e,count>1?' '+(i+1):'');
    sort();persist();location.hash='combate';
  }
  function act(cmd,arg,j,event){
    const i=+arg;
    if(cmd==='group'){
      for(const btn of $('.tt-groups').children)btn.setAttribute('aria-pressed',String(btn.dataset.do===cmd+':'+arg));
      $('#quick-list').innerHTML=quickList(current('quick'),arg);return;
    }
    if(cmd==='pin'){
      live.board.pin(arg);
      const btn=event.target.closest('.tt-pin');
      if(btn)btn.outerHTML=pinButton(lookup(arg),btn.classList.contains('tt-icon'));
      return;
    }
    if(cmd==='sign'){
      const el=$('[name="'+arg+'"]');
      el.value=j;el.focus();el.setSelectionRange(1,1);
      el.onblur=()=>{if(el.value===j)change(el)};
      return;
    }
    const state=c(),actor=state.list[i];
    if(cmd==='see'){
      seen=i;redraw();
      if(innerWidth<=900)$('.b-record')?.scrollIntoView({block:'start'});
      return;
    }
    if(['next','undo','drop','clear','reroll'].includes(cmd))seen=undefined;
    if(cmd==='undo'&&!undo){redraw();return}
    if(cmd==='effect'){
      const form=$('#effect'+i);form.hidden=!form.hidden;
      if(!form.hidden)form.elements.condition.focus();return;
    }
    if(cmd==='next'){
      undo=structuredClone(state);state.started=true;
      expired=advance(state);
    }else if(cmd==='undo'){live.combat=undo;undo=null;expired=[]}
    else{
      undo=null;expired=[];
      if(cmd==='clear'&&confirm('Encerrar o combate e limpar participantes?'))live.combat=blank();
      if(cmd==='reroll'){for(const a of state.list)a.init=die(20)+(a.bonus||0);sort()}
      if(cmd==='drop'){
        state.list.splice(i,1);
        if(i<state.turn)state.turn--;
        if(state.turn>=state.list.length){state.turn=0;state.round++}
        for(const other of state.list)for(const effect of other.effects)
          if(effect.anchor===actor.id)effect.anchor=state.list[state.turn].id;
        if(!state.list.length)live.combat=blank();
      }
      if(cmd==='end')actor.effects.splice(+j,1);
    }
    persist();redraw();
    if(cmd==='next'||cmd==='undo'){
      $('.b-turn')?.scrollIntoView({block:'nearest'});
    }
  }
  function input(el){
    const {name,value}=el;
    if(name==='quick')$('#quick-list').innerHTML=quickList(value,$('.tt-groups [aria-pressed=true]').dataset.do.split(':')[1]);
    const match=name?.match(/^(hp|mp|init)(\d+)$/);
    if(match&&(match[1]==='init'||/^\d+$/.test(value)))put(el,match[1],match[2],Number(value));
  }
  function put(el,prop,i,n){
    const actor=c().list[i],meter=el.parentElement.querySelector('meter');
    actor[prop]=n;
    if(prop!=='init')meter.value=Math.max(0,n);
    if(prop==='hp')el.closest('.b-actor').classList.toggle('b-down',!!actor.max&&n<=0);
    undo=null;$('[data-do="undo"]')?.remove();persist();
  }
  function change(el){
    const [,prop,i]=el.name?.match(/^(hp|mp)(\d+)$/)||[];
    if(prop){
      const actor=c().list[i],key=prop==='hp'?'max':'pool',top=actor[key],[total,sum]=adjust(el.value,actor[prop],top);
      put(el,prop,i,prop==='mp'?Math.max(0,total):total);
      el.value=actor[prop];
      if(!top&&!sum&&total>0){
        actor[key]=total;
        el.parentElement.querySelector('small').textContent='/ '+total;
        el.parentElement.querySelector('meter').max=total;
        persist();
      }
    }
    if(/^init\d+$/.test(el.name)){sort();seen=undefined;persist();redraw()}
  }
  function submit(form){
    if(form.id==='add'){
      const name=current('who').trim(),e=monsters.find(m=>norm(label(m))===norm(name));
      if(!name)return;
      if(e)addMonster(e);else insert(fighter(name,0,0,die(20)));
      if(current('initiative')!=='')c().list.at(-1).init=+current('initiative');
      sort();seen=undefined;
    }
    if(form.id.startsWith('effect')){
      const i=+form.id.slice(6),name=form.elements.condition.value.trim();
      if(!name)return;
      c().list[i].effects.push({name,left:+form.elements.duration.value,anchor:c().list[c().turn].id});
    }
    undo=null;persist();redraw();
    if(form.id==='add')$('[name=who]').focus();
  }
  function toggle(el){
    const slot=el.open&&el.querySelector('[data-quick]');
    if(slot&&!slot.children.length)slot.innerHTML=card(lookup(slot.dataset.quick));
  }
  // O combate mudou em outro lugar da tela.
  const sync=()=>{undo=null;expired=[];seen=undefined};
  if(!pane)live.board=createBoard({...ui,all,lookup,card});
  const api={act,combat,portraits,fresh,quick,start,input,change,submit,toggle,sync,board:live.board.open,note:live.board.note,pin:live.board.pin};
  return api;
}
