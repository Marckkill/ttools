import {t20,system} from './sistema.js';
import {challenge,formatND,parseND,rewards,formations,tune} from './nd.js';

const STORE=system+'.encontros.v1';
const unit=t20?'ND':'NE';
const $=id=>document.getElementById(id);
const fresh=()=>({name:'',players:4,level:1,adjust:0,unified:false,items:[]});
const countOf=draft=>draft.items.reduce((n,r)=>n+r.count,0);
const targetOf=draft=>Math.max(1,draft.level+draft.adjust);
const pick=items=>items[Math.floor(Math.random()*items.length)];
const sequence=n=>Array.from({length:n},(_,i)=>i+1);
const valid=(value,min,max,fallback)=>Number.isInteger(value)&&value>=min&&value<=max?value:fallback;

export function createBuilder({art,startCombat,main,monsters,byId,source,ref,icon,esc,field,select,matches,norm,sort,fmt,favorites,notify}){
  function restore(obj){
    const result=fresh();
    if(!obj||!Array.isArray(obj.items))return result;
    result.name=String(obj.name||'').slice(0,80);
    result.level=valid(obj.level,1,20,1);
    result.players=valid(obj.players,1,20,4);
    result.adjust=valid(obj.adjust,-5,5,0);
    result.unified=t20&&obj.unified===true;
    for(const row of obj.items){
      if(!byId.get(row?.key)?.monster||result.items.some(r=>r.key===row.key))continue;
      result.items.push({key:row.key,count:valid(row.count,1,999,1),manual:valid(row.manual,1,20,null)});
    }
    return result;
  }
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(STORE)||'{}');
      return {draft:restore(data.draft),saved:(data.saved||[]).map(restore)};
    }catch{return {draft:fresh(),saved:[]};}
  }
  let {draft,saved}=read();
  let undo=null, pool=[], proposed=null;
  const dialog=document.createElement('dialog');
  dialog.id='enc-dialog';
  dialog.setAttribute('aria-labelledby','enc-title');
  document.body.append(dialog);
  const inBuilder=()=>$('encounter')!==null;
  const rows=()=>draft.items.map(row=>{
    const e=byId.get(row.key);
    return {...row,e,nd:parseND(e.kind)??row.manual};
  });
  const button=(action,label,symbol,style='')=>`<button type="button" class="enc-btn ${style}" data-enc="${action}">${icon(symbol,16)}${label}</button>`;
  const actionIcon=(action,label,symbol,key='')=>`<button type="button" class="square" title="${esc(label)}" aria-label="${esc(label)}" data-enc="${action}" data-key="${key}">${icon(symbol)}</button>`;
  const numeric=(id,title,values,current)=>`<label>${title}${select(id,title,values.map(n=>[n,n>0&&id==='enc-adjust'?'+'+n:String(n)]),String(current))}</label>`;
  function updateBadge(){
    const count=countOf(draft);
    $('enc-count').hidden=!count;
    $('enc-count').textContent=count;
    for(const box of document.querySelectorAll('[data-enc-controls]')){
      box.innerHTML=controlContents(box.dataset.encControls);
    }
  }
  function controlContents(key){
    const row=draft.items.find(r=>r.key===key);
    if(!row)return `<button class="enc-add" data-enc="add" data-key="${key}">${icon('plus',16)}Adicionar ao encontro</button>`;
    return `${actionIcon('minus','Retirar uma ameaça','minus',key)}<a href="#encontros" title="Abrir montador de encontros">${icon('swords',16)}Encontro · ${row.count}</a>${actionIcon('add','Adicionar mais uma ameaça','plus',key)}`;
  }
  function controls(e){
    return `<div class="enc-controls" data-enc-controls="${e.key}">${controlContents(e.key)}</div>`;
  }
  function persist(){
    try{localStorage.setItem(STORE,JSON.stringify({draft,saved}));}
    catch{notify('O armazenamento local está indisponível. Alterações apenas nesta aba.');}
  }
  function change(fn,reset=false){
    undo=structuredClone(draft);
    fn();
    persist();
    updateBadge();
    if(inBuilder()){
      if(reset)render();
      else refresh();
    }
  }
  function setCount(key,count){
    if(!byId.get(key)?.monster)return;
    if(!Number.isInteger(count)||count>999||count<0){
      notify('Use uma quantidade de 0 a 999.');
      if(inBuilder())refresh();
      return;
    }
    change(()=>{
      const row=draft.items.find(r=>r.key===key);
      if(!count)draft.items=draft.items.filter(r=>r.key!==key);
      else if(row)row.count=count;
      else draft.items.push({key,count,manual:null});
    });
    if(!inBuilder())notify(`${byId.get(key).name} · ${count} no encontro`);
  }
  function cardLink(e){
    return `<a class="enc-creature" href="#ameacas/${e.key}">
      <span class="enc-thumb">${art(e)?`<img src="${esc(art(e).src)}" alt="" loading="lazy">`:icon('skull',22)}</span>
      <span><strong>${esc(e.name)}</strong><small>${esc(e.kind)} · ${esc(e.family)} · ${esc(source(e))}</small></span></a>`;
  }
  function renderPool(){
    const q=norm($('enc-query').value),kind=$('enc-kind').value,family=$('enc-family').value,book=$('enc-book').value;
    pool=matches(monsters.filter(e=>(!kind||e.kind===kind)&&(!family||e.family===family)&&(!book||String(e.book)===book)&&(!$('enc-favs').checked||favorites.has(e.key))),q);
    $('enc-total').textContent=pool.length;
    $('enc-pool').innerHTML=pool.map(e=>`<div class="enc-row">${cardLink(e)}${actionIcon('add','Adicionar '+e.name,'plus',e.key)}</div>`).join('')||'<p class="enc-hint">Nenhuma ameaça com esses filtros.</p>';
    $('enc-pool').scrollTop=0;
    markSelected();
  }
  function markSelected(){
    const selected=new Map(draft.items.map(r=>[r.key,r.count]));
    for(const button of $('enc-pool').querySelectorAll('[data-key]')){
      const qty=selected.get(button.dataset.key);
      button.parentElement.classList.toggle('in-encounter',!!qty);
      let badge=button.parentElement.querySelector('.enc-quantity');
      if(!qty){badge?.remove();continue}
      if(!badge){
        badge=document.createElement('span');
        badge.className='enc-quantity';
        button.before(badge);
      }
      badge.textContent='×'+qty;
    }
  }
  function rosterRow({key,count,e,manual}){
    const title=esc(e.name);
    const special=parseND(e.kind)==null;
    return `<div class="enc-member"><div class="enc-row">
      ${cardLink(e)}
      <div class="enc-step">${actionIcon('minus','Diminuir '+e.name,'minus',key)}
        <input type="number" min="0" max="999" aria-label="Quantidade de ${title}" data-count="${key}" value="${count}">
        ${actionIcon('add','Aumentar '+e.name,'plus',key)}</div>
      ${actionIcon('remove','Remover '+e.name,'trash-2',key)}</div>
      ${special?`<label class="enc-manual">ND manual para ${title}
        <select data-manual="${key}"><option value="">Sem estimativa</option>${sequence(20).map(n=>`<option value="${n}" ${n===manual?'selected':''}>${n}</option>`).join('')}</select></label>`:''}
      </div>`;
  }
  function refresh(){
    const items=rows(),count=countOf(draft),target=targetOf(draft);
    const {nd,high=nd,steps}=challenge(items);
    const {xp,each}=rewards(items,draft.level,draft.players,draft.unified);
    const delta=nd==null?null:high<target?high-target:nd>target?nd-target:0;
    const label=!count?'Sem ameaças':nd==null?'ND indefinido':delta===0?nd===high?'No alvo':'Alvo dentro da faixa':delta<0?'Abaixo do alvo':'Acima do alvo';
    const notes=[];
    if(draft.players!==4)notes.push(`O ND pressupõe quatro personagens. Considere ${draft.players<4?'reduzir':'aumentar'} o alvo em Ajuste. A quantidade altera a divisão de XP.`);
    if(count>10)notes.push('Mais de dez inimigos podem tornar as rodadas lentas.');
    if(count&&nd==null)notes.push('Há ND especial ou ausente. Defina um ND manual na lista para estimar o encontro e a XP.');
    if(items.some(r=>r.manual))notes.push('A estimativa inclui ND manual.');
    if(!draft.unified&&items.some(r=>r.nd!=null&&draft.level-r.nd>=5))notes.push('Ameaças 5 ou mais pontos abaixo do nível do grupo não rendem XP.');
    $('enc-result').innerHTML=`<div class="enc-summary">
      <div><small>${unit} do encontro</small><b>${formatND(nd)}${high!=null&&high!==nd?'–'+formatND(high):''}</b></div>
      <div><small>${unit} alvo</small><b>${target}</b></div>
      <div><small>XP total</small><b>${xp==null?'—':fmt(xp)}</b></div>
      <div><small>XP por personagem</small><b>${each==null?'—':fmt(each)}</b></div>
      </div><div class="enc-progress"><i style="width:${Math.min(100,100*(nd||0)/target)}%"></i></div>
      <div class="enc-compare"><strong class="${delta>0?'over':delta===0?'matched':''}">${label}</strong>
      <span>${count} ${count===1?'ameaça':'ameaças'}</span></div>
      ${notes.map(text=>`<p class="enc-hint">${text}</p>`).join('')}`;
    $('enc-steps').innerHTML=`${steps.length?`<ul>${steps.map(s=>`<li>${s}</li>`).join('')}</ul>`:''}`;
    $('enc-roster').innerHTML=items.map(rosterRow).join('')||`<div class="enc-empty">${icon('swords',32)}<h3>Escolha a primeira ameaça</h3><p>Use o botão + da lista ou adicione uma ameaça pela ficha.</p>
      <div class="enc-pick">${button('browse','Escolher ameaças','search')}${button('generate','Sortear encontro','dice-5')}</div></div>`;
    $('enc-undo').disabled=!undo;
    $('enc-adjust-btn').disabled=!count||nd==null||nd===target;
    $('enc-copy').disabled=!count;
    $('enc-clear').disabled=!count;
    $('enc-mobile-count').textContent=$('enc-result').querySelector('.enc-compare span')?.textContent||count;
    markSelected();
  }
  function render(){
    const distinct=k=>[...new Set(monsters.map(e=>e[k]))];
    const kinds=distinct('kind').sort((a,b)=>(parseND(a)??99)-(parseND(b)??99)||sort(a,b));
    const opts=list=>list.map(n=>[n,n]);
    const bookList=distinct('book').map(id=>[id,source({book:id})]).sort((a,b)=>sort(a[1],b[1]));
    main.innerHTML=`<div id="encounter" class="page wrap">
      <div class="enc-toolbar"><h1>Montador de encontros</h1><div class="enc-tools">
        ${button('export','Exportar','arrow-up-right')}${button('new','Novo','plus') }${button('saved','Salvos','bookmark')}${button('save','Salvar','check','red')}</div></div>
      <div class="enc-columns">
        <div class="enc-planner">
          <section class="enc-panel enc-party">
            <div class="enc-title"><h2>${icon('users',21)}Grupo</h2><small>Referência de 4 personagens</small></div>
            <div class="enc-fields">
              ${numeric('enc-players','Personagens',sequence(20),draft.players)}
              ${numeric('enc-level','Nível do grupo',sequence(20),draft.level)}
              ${numeric('enc-adjust','Ajuste',sequence(11).map(n=>n-6),draft.adjust)}
              ${t20?`<label>XP de vitória${select('enc-xp','Modo de XP',[['individual','Por ameaça'],['total','Por encontro']],draft.unified?'total':'individual')}</label>`:''}
            </div>
            <div id="enc-result" aria-live="polite"></div>
            <details><summary>Como foi calculado</summary><div id="enc-steps"></div></details>
          </section>
          <section class="enc-panel enc-lineup">
            <div class="enc-title"><input id="enc-name" maxlength="80" placeholder="Encontro sem nome" aria-label="Nome do encontro" value="${esc(draft.name)}">
              <button id="enc-undo" class="square" data-enc="undo" title="Desfazer" aria-label="Desfazer">${icon('history')}</button>
              <button id="enc-clear" class="square" data-enc="clear" title="Limpar ameaças" aria-label="Limpar ameaças">${icon('trash-2')}</button></div>
            <div id="enc-roster"></div>
            <div class="enc-tools enc-foot">
              ${button('generate','Sortear','dice-5')}
              <button id="enc-adjust-btn" class="enc-btn" data-enc="tune">${icon('wand-sparkles',16)}Ajustar ao alvo</button>
              <button class="enc-btn red" data-enc="start">${icon('sword',16)}Iniciar combate</button>
              <button id="enc-copy" class="enc-btn" data-enc="copy">${icon('scroll-text',16)}Copiar</button>
            </div>
          </section>
        </div>
        <section class="enc-panel enc-catalog">
          <div class="enc-title"><h2>${icon('skull',21)}Ameaças <small id="enc-total"></small></h2><a class="accent" href="#ameacas">Bestiário ${icon('arrow-right',15)}</a></div>
          ${field('Buscar ameaça…','','enc-query')}
          <div class="enc-filters">${select('enc-kind','ND',opts(kinds))}${select('enc-family','Tipo',opts(distinct('family').sort(sort)))}${select('enc-book','Fonte',bookList)}</div>
          <div class="enc-options"><label><input type="checkbox" id="enc-favs"> Só favoritos</label><button data-enc="reset">Limpar filtros</button></div>
          <div id="enc-pool"></div>
          <button class="enc-return" data-enc="roster">${icon('chevron-up',16)}Ver encontro<span id="enc-mobile-count"></span></button>
        </section>
      </div>
    </div>`;
    // A opção vazia dos filtros não faz sentido nos campos obrigatórios.
    for(const el of main.querySelectorAll('.enc-fields select')){
      el.options[0].remove();
      el.onchange=()=>change(()=>{
        draft.players=+$('enc-players').value;
        draft.level=+$('enc-level').value;
        draft.adjust=+$('enc-adjust').value;
        draft.unified=$('enc-xp')?.value==='total';
      });
    }
    $('enc-name').oninput=ev=>{draft.name=ev.target.value;persist();};
    $('enc-query').oninput=renderPool;
    for(const id of ['enc-kind','enc-family','enc-book','enc-favs'])$(id).onchange=renderPool;
    $('enc-roster').onchange=ev=>{
      const el=ev.target;
      if(el.dataset.count)setCount(el.dataset.count,el.valueAsNumber);
      if(el.dataset.manual)change(()=>{draft.items.find(r=>r.key===el.dataset.manual).manual=Number(el.value)||null;});
    };
    renderPool();
    refresh();
  }
  function show(title,html){
    dialog.innerHTML=`<div class="enc-title"><h2 id="enc-title">${title}</h2>${actionIcon('dismiss','Fechar','x')}</div>${html}`;
    if(!dialog.open)dialog.showModal();
  }
  function savedList(){
    show('Encontros salvos',saved.length?saved.map((s,i)=>`<div class="enc-row">
      <button class="enc-load" data-enc="load" data-index="${i}"><strong>${esc(s.name)}</strong>
      <small>${countOf(s)} ameaças · ${s.players} personagens · nível ${s.level}</small></button>
      ${actionIcon('delete','Excluir '+s.name,'trash-2',i)}</div>`).join(''):'<p>Nenhum encontro salvo neste navegador.</p>');
  }
  function suggest(){
    const target=targetOf(draft), choices=formations(pool,target);
    if(!choices.length){
      show('Nenhuma combinação encontrada',`<p>O sorteio usa as ameaças filtradas, em até ${t20?'dois grupos':'um grupo'}. Tente ampliar os filtros ou mudar o alvo.</p>`);
      return;
    }
    const group=pick(choices);
    proposed=group.map(({options,count})=>({key:pick(options).key,count,manual:null}));
    show(`Sugestão · ${unit} ${target}`,`<p>O sorteio usa os filtros da lista. Aplicar substitui as ameaças atuais.</p>
      ${proposed.map(({key,count})=>`<div class="enc-row">${cardLink(byId.get(key))}<b>× ${count}</b></div>`).join('')}
      <div class="enc-tools">${button('generate','Sortear de novo','dice-5')}${button('apply','Usar encontro','check','red')}</div>`);
  }
  function saveDraft(){
    const name=draft.name.trim()||'Encontro '+(saved.length+1);
    show('Salvar encontro',`<form id="enc-save-form"><label>Nome do encontro<input id="enc-save-name" required maxlength="80" value="${esc(name)}"></label>
      <p id="enc-save-note"></p><button type="submit" class="red">Salvar</button></form>`);
    const input=$('enc-save-name');
    const update=()=>{
      const duplicate=saved.some(s=>s.name===input.value.trim());
      $('enc-save-note').textContent=duplicate?'Já existe um encontro com esse nome. Salvar substituirá a versão anterior.':'O encontro ficará salvo neste navegador.';
      $('enc-save-form').querySelector('[type=submit]').textContent=duplicate?'Substituir':'Salvar';
    };
    input.oninput=update;
    input.select();
    update();
    $('enc-save-form').onsubmit=ev=>{
      ev.preventDefault();
      if(!input.value.trim())return input.focus();
      draft.name=input.value.trim();
      saved=[structuredClone(draft),...saved.filter(s=>s.name!==draft.name)];
      $('enc-name').value=draft.name;
      dialog.close();
      notify('Encontro salvo.');
      persist();
    };
  }
  async function copy(){
    const items=rows(),{nd,high=nd}=challenge(items),{xp,each}=rewards(items,draft.level,draft.players,draft.unified);
    const lines=[`${draft.name||'Encontro'} · ${unit} ${formatND(nd)}${high!=null&&nd!==high?"–"+formatND(high):""}`,
      `${draft.players} personagens de nível ${draft.level} · alvo ${targetOf(draft)}`,
      ...items.map(r=>`${r.count} × ${r.e.name} (${r.e.kind}${r.manual?', estimado '+r.manual:''}) — ${ref({...r.e,page:r.e.monster.page})}`),
      xp==null?'XP indefinida':`${fmt(xp)} XP · ${fmt(each)} por personagem`].join('\n');
    try{await navigator.clipboard.writeText(lines);notify('Resumo copiado.');}
    catch{show('Resumo do encontro',`<textarea readonly rows="8">${esc(lines)}</textarea>`);dialog.querySelector('textarea').select();}
  }
  function handle(ev){
    const control=ev.target.closest('[data-enc]');
    if(!control)return;
    const {enc,key,index}=control.dataset;
    const count=draft.items.find(r=>r.key===key)?.count||0;
    if(enc==='browse'){
      main.querySelector('.enc-catalog').scrollIntoView({block:'start'});
      $('enc-query').focus({preventScroll:true});
    }
    if(enc==='roster'){
      $('enc-result').scrollIntoView({block:'start'});
      $('enc-name').focus({preventScroll:true});
    }
    if(enc==='add')setCount(key,count+1);
    if(enc==='minus')setCount(key,count-1);
    if(enc==='remove')setCount(key,0);
    if(enc==='dismiss')dialog.close();
    if(enc==='reset'){
      for(const id of ['enc-query','enc-kind','enc-family','enc-book'])$(id).value='';
      $('enc-favs').checked=false;
      renderPool();
    }
    if(enc==='new')change(()=>{draft={...draft,items:[],name:''};},true);
    if(enc==='clear')change(()=>{draft.items=[];});
    if(enc==='undo'&&undo){
      draft=undo;
      undo=null;
      persist();
      updateBadge();
      render();
    }
    if(enc==='generate')suggest();
    if(enc==='apply'){
      dialog.close();
      change(()=>{draft.items=proposed;});
    }
    if(enc==='tune'){
      const adjustment=tune(rows(),targetOf(draft));
      if(!adjustment)return notify('Não foi possível atingir o alvo alterando uma única quantidade entre 1 e 10.');
      change(()=>{draft.items[adjustment.i].count=adjustment.count;});
      notify('Quantidade ajustada. Você pode desfazer.');
    }
    if(enc==='start')startCombat(rows(),draft.name);
    if(enc==='save')saveDraft();
    if(enc==='export'){
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify({...draft,items:rows().map(r=>({key:r.key,count:r.count,nd:r.nd,name:r.e.name,source:ref(r.e)}))},null,2)],{type:'application/json'}));
      a.download='encontro-'+system+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }
    if(enc==='saved')savedList();
    if(enc==='load'){
      dialog.close();
      change(()=>{draft=structuredClone(saved[+index]);},true);
    }
    if(enc==='delete'){
      show('Excluir encontro?',`<p>${esc(saved[+key].name)}</p><div class="enc-tools">${button('saved','Cancelar','arrow-left')}
        <button class="red" data-enc="confirm" data-index="${key}">Excluir</button></div>`);
    }
    if(enc==='confirm'){
      saved.splice(+index,1);
      persist();
      savedList();
    }
    if(enc==='copy')copy();
  }
  document.addEventListener('click',handle);
  window.addEventListener('storage',ev=>{
    if(ev.key!==STORE)return;
    ({draft,saved}=read());
    undo=null;
    updateBadge();
    if(inBuilder()){
      dialog.close();
      render();
    }
  });
  window.addEventListener('hashchange',()=>dialog.close());
  dialog.onclick=ev=>{if(ev.target===dialog)dialog.close();};
  updateBadge();
  return {controls,render};
}
