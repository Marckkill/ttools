import {t20} from './sistema.js';
import {rollTables,draw} from './regras-mesa.js';
import {lootTables,treasure} from './tesouro.js';
import {createScreen} from './escudo.js';
import {createCharacterTools} from './personagem.js';

// A calculadora usa regras do trpg.
const toolPages=[
  ['escudo','Escudo do Mestre','shield','Escudo'],['combate','Combate','sword'],['tesouro','Tesouros','crown'],
  ['atributos','Atributos','dice-5'],['referencia','Referência rápida','book-open','Referência','Regras'],
  ['calculadora','Calculadora de ND','arrow-up-down','Calcular ND','ND'],['rolaveis','Tabelas roláveis','list','Tabelas']
].filter(([key])=>!t20||key!=='calculadora');
let cached;
export function createMesa(args){
  const {main,icon,esc,ref,norm,groups,byId,detail,notify,pane}=args;
  const system=t20?'t20':'trpg';
  const tableEntries=groups.tabelas||[];
  const tables=cached??=rollTables(tableEntries);
  const loot=lootTables(tables,t20);
  const rollable=new Set(tables.map(t=>t.entry.key));
  const cite=e=>'<small>'+esc(ref(e))+'</small>';
  const button=(action,label,symbol='',primary=false)=>`<button type="button" class="tt-btn${primary?' tt-primary':''}" data-do="${esc(action)}">${symbol?icon(symbol,16):''}${esc(label)}</button>`;
  const link=(to,label,symbol='')=>`<a class="tt-btn" href="#${esc(to)}">${symbol?icon(symbol,16):''}${esc(label)}</a>`;
  const options=(list,value)=>list.map(o=>{
    const [v,label]=Array.isArray(o)?o:[o,o];
    return `<option value="${esc(v)}" ${String(value)===String(v)?'selected':''}>${esc(label)}</option>`;
  }).join('');
  const field=(name,title,value='',attrs='')=>`<label>${esc(title)}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const select=(name,title,choices,value)=>`<label>${esc(title)}<select name="${name}">${options(choices,value)}</select></label>`;
  const key=name=>system+'.mesa.'+name+'.v1';
  function read(name,initial){
    try{return JSON.parse(localStorage.getItem(key(name)))??initial}catch{return initial}
  }
  function save(name,data){
    try{localStorage.setItem(key(name),JSON.stringify(data));return true}
    catch{notify('Não foi possível salvar neste navegador.');return false}
  }
  let page,root;
  const $=sel=>root.querySelector(sel);
  const current=name=>$('[name="'+name+'"]')?.value||'';
  const getPages=cat=>toolPages.find(p=>p[0]===cat);
  function portrait(e){
    const file=e?.image;
    if(!file||!/^[\w./-]+$/.test(file))return icon(e?'skull':'users',19);
    return `<img loading="lazy" alt="" src="data/${esc(file)}">`;
  }
  function action(cmd,title,symbol){
    return `<button type="button" class="tt-btn tt-icon" data-do="${esc(cmd)}" title="${esc(title)}" aria-label="${esc(title)}">${icon(symbol,16)}</button>`;
  }
  function redraw(){
    const [,title]=getPages(page);
    root.dataset.page=page;root.dataset.system=system;
    const work=$('.tt-work'), active=document.activeElement;
    const key=work.contains(active)&&(active.dataset.do||active.name);
    const selector=key&&(active.dataset.do?'[data-do="':'[name="')+CSS.escape(key)+'"]';
    const index=selector?[...work.querySelectorAll(selector)].indexOf(active):-1;
    work.innerHTML=`<div class="tt-header"><h1>${title}</h1></div>`+pages[page]();
    if(page==='combate')screen.portraits(work);
    if(index>=0)work.querySelectorAll(selector)[index]?.focus({preventScroll:true});
    const selected=$('.tt-results [aria-pressed=true]');
    if(selected&&selected.offsetTop>selected.parentElement.clientHeight-selected.offsetHeight)
      selected.parentElement.scrollTop=selected.offsetTop-10;
  }
  const tool=(host,name)=>{
    const own=createMesa({...args,main:host,pane:true}),open=()=>own.render(name,new URLSearchParams());
    open();
    return open;
  };
  const shared={...args,tool,action,portrait,t20,system,icon,esc,ref,norm,groups,byId,notify,detail,button,link,options,field,select,read,save,$,current,redraw,cite};
  const screen=createScreen(shared);
  const player=createCharacterTools(shared);
  let nd='1',mode='Padrão',history=read('tesouros',[]);
  let table,branch,filter='',result,adjustment=0;
  const chest=`<svg class="tt-chest" aria-hidden="true" viewBox="0 0 180 115" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
    <g opacity=".38"><circle cx="90" cy="60" r="50" stroke-dasharray="2 6"/><path d="M18 98h144M30 104h56m16 0h38M90 2v10M37 18l8 8m98-8-8 8"/></g>
    <path d="M31 44v12m-6-6h12m109-11v18m-9-9h18M55 10v10m-5-5h10M120 5v13m-6-6h12" />
    <path d="M46 57V46q0-18 19-18h50q19 0 19 18v11zM49 62h82v33H49z" fill="var(--tt-wash)"/>
    <path d="M46 49h88M49 82h82M57 57V45q0-17 14-17M123 57V45q0-17-14-17M58 62v33m8-33v33m48-33v33m8-33v33M65 40h50"/>
    <path d="M80 53h20v15L90 76 80 68z" fill="var(--panel)"/><circle cx="90" cy="61" r="2"/><path d="M90 63v4"/>
    <g fill="var(--panel)"><rect x="24" y="90" width="23" height="5" rx="2"/><rect x="28" y="85" width="23" height="5" rx="2"/><circle cx="135" cy="84" r="11"/><circle cx="135" cy="84" r="7"/><rect x="143" y="90" width="16" height="5" rx="2"/></g></svg>`;
  const dice=b=>(b.count>1?b.count:'')+'d'+b.sides;
  function displayLoot(g,i){
    const choice=g.options?.length?g.options.map((line,j)=>button('choose:'+i+':'+j,line)).join(''):'';
    const empty=g.what==='—';
    return `<section class="tt-prize${empty?' is-empty':''}">
      <div class="tt-bar"><h3>${icon(['Itens','Equipamento'].includes(g.title)?'backpack':'crown',18)}${esc(g.title)} ${g.copies>1?'× '+g.copies:''}</h3>
      <span class="tt-chip">d100 · ${g.roll}</span></div>
      ${empty?'<p class="tt-dim">Nada nesta rolagem.</p>':'<small>'+esc(g.what)+'</small>'}
      ${choice?'<p>Escolha um resultado</p><div class="tt-stack">'+choice+'</div>':''}
      ${g.lines.map(s=>'<p class="tt-reward">'+esc(s)+'</p>').join('')}
      ${g.trace.length?'<details><summary>Ver rolagens</summary>'+g.trace.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>':''}</section>`;
  }
  function showTreasure(){
    const primary=loot.filter(b=>b.entry.name.startsWith('Tesouro por Nível'));
    const levels=[...new Set(primary.map(t=>t.level))];
    const last=history[0],source=primary.find(b=>b.level===nd).entry;
    return `<div class="tt-split">
      <section class="tt-box tt-form"><h2>${icon('backpack',18)}Recompensa</h2>
        ${select('nd','Nível de desafio',levels,nd)}
        ${select('mode','Quantidade',t20?['Padrão','Metade','Dobro','Nenhum']:['Padrão','Dobro','Triplo','Nenhum'],mode)}
        ${button('loot','Gerar tesouro','dice-5',true)}
        <p class="tt-dim">${t20?'Metade reduz apenas o dinheiro. Dobro faz duas rolagens por coluna.':'Dobro e triplo multiplicam as quantidades sorteadas.'}</p>
        <div class="tt-source">${link('rolaveis?key='+source.key+'&nd='+nd,'Ver tabela','list')}${cite(source)}</div>
      </section><div class="tt-stack">
      ${last?`<section class="tt-box"><div class="tt-bar"><div><small class="tt-label">Último tesouro</small><h2>ND ${esc(last.nd)} · ${esc(last.mode)}</h2></div>
        <div class="tt-row">${action('copy-loot','Copiar tesouro','scroll-text')}${button('loot-pin','Salvar no escudo','shield')}</div></div>
        <div aria-live="polite" class="tt-grid">${last.groups.map(displayLoot).join('')||'<p>Sem tesouro.</p>'}</div></section>
        ${history.length>1?'<section class="tt-box tt-history"><h2>'+icon('history',18)+'Histórico</h2>'+history.slice(1).map((h,i)=>'<details><summary>ND '+esc(h.nd)+' · '+esc(h.mode)+' <small>'+esc(h.time)+'</small></summary><div class="tt-grid">'+(h.groups.map((g,j)=>displayLoot(g,j+'-'+(i+1))).join('')||'Sem tesouro.')+'</div></details>').join('')+'</section>':''}`:
      `<div class="tt-box tt-empty">${chest}<h2>O que o grupo encontrou?</h2><p>Escolha o ND da criatura e gere o tesouro para ver as moedas, os itens e as rolagens.</p></div>`}
      </div></div>`;
  }
  const choices=()=>[...new Set(tables.filter(b=>norm(b.entry.name+' '+b.label).includes(norm(filter))).map(t=>t.entry))];
  const branches=()=>tables.filter(b=>b.entry===table);
  function showTables(){
    const matches=choices(),cols=branches();
    return `<div class="tt-split tt-tables"><section class="tt-box tt-form">
      <h2>${icon('list',18)}Escolher tabela <small>${matches.length}</small></h2>
      <label class="tt-find">${icon('search',16)}<input name="filter" aria-label="Filtrar tabelas" type="search" placeholder="Buscar tabela ou coluna" value="${esc(filter)}"></label>
      ${matches.length?`<div class="tt-results" role="group" aria-label="Tabelas encontradas">
        ${matches.map((e,i)=>`<button type="button" data-do="pick:${i}" aria-pressed="${e===table}"><b>${esc(e.name)}</b>${cite(e)}</button>`).join('')}
      </div>`:''}
      ${cols.length>1?select('branch','Coluna',cols.map((b,i)=>[i,(b.level?'ND '+b.level+' · ':'')+b.label]),cols.indexOf(branch)):''}
      ${branch?.terrain?select('adjustment','Patamar',[[0,'Iniciante'],[30,'Veterano +30'],[70,'Campeão +70'],[110,'Lenda +110']],adjustment):branch?.position?field('adjustment','Mod. de posição',adjustment,'type="number"'):''}
      ${branch?button('roll','Rolar '+dice(branch),'dice-5',true):''}</section>
      ${branch?`<section class="tt-box"><div class="tt-bar"><div><h2>${esc(table.name)}</h2>${cite(table)}</div>${link('tabelas/'+table.key,'Ver verbete','book-open')}</div>
      ${result?`<div class="tt-out" role="status"><span class="tt-chip">${dice(branch)} · ${result.dice.join(' + ')}${adjustment?' '+(adjustment>0?'+':'−')+' '+Math.abs(adjustment):''}${adjustment||branch.count>1?' → '+result.value:''}${result.encounter?' · d4 → '+result.encounter:''}</span><strong>${esc(result.cells.join(' · '))}</strong></div>`:''}
      <div class="tt-scroll"><table><thead><tr><th>${dice(branch)}</th>${branch.head.map(s=>'<th>'+esc(s)+'</th>').join('')}</tr></thead>
      <tbody>${branch.ranges.map(r=>`<tr class="${r.lo===result?.lo?'tt-active':''}"><td>${branch.terrain&&r.lo===201?'201+':branch.position&&r.lo===1?'≤ 2':branch.position&&r.lo===29?'≥ 29':r.lo+(r.lo===r.hi?'':'–'+r.hi)}</td>${r.cells.map(c=>'<td>'+esc(c)+'</td>').join('')}</tr>`).join('')}</tbody></table></div></section>`:'<section class="tt-box tt-empty"><h2>Nenhuma tabela encontrada</h2><p>Tente outro nome ou procure por uma coluna.</p><button class="tt-btn" data-do="reset-filter">Limpar busca</button></section>'}</div>`;
  }
  const pages={combate:screen.combat,referencia:screen.quick,
    atributos:player.attributes,calculadora:player.calculator,tesouro:showTreasure,rolaveis:showTables};
  function render(cat,params){
    page=cat;history=read('tesouros',[]);screen.fresh();
    if(cat==='escudo')return screen.board(main);
    main.className='tt-main';
    main.innerHTML=`<div class="tt-mesa">
      <div class="tt-tabs" role="navigation" aria-label="Ferramentas">
        ${toolPages.map(([key,label,symbol,short,narrow])=>`<a href="#${key}" title="${label}" aria-label="${label}" ${key===page?'aria-current="page"':''}>${icon(symbol,17)}<span class="tt-long">${label}</span><span class="tt-short-name">${short||label}</span>${narrow?'<span class="tt-narrow">'+narrow+'</span>':''}</a>`).join('')}
      </div><div class="tt-work"></div></div>`;
    root=main.firstElementChild;
    player.clearSwap();
    if(page==='rolaveis'){
      filter='';result=null;adjustment=0;
      branch=tables.find(b=>b.entry.key===params.get('key')&&(!params.has('nd')||b.level===params.get('nd')))||tables.find(b=>b.entry.name==='Itens Diversos')||tables[0];
      table=branch?.entry;
    }
    if(page==='tesouro'&&loot.some(b=>b.level===params.get('nd')))nd=params.get('nd');
    root.addEventListener('toggle',e=>screen.toggle(e.target),true);
    root.onclick=event=>{
      const action=event.target.closest('[data-do]')?.dataset.do;
      if(!action)return;
      const [cmd,arg,idx]=action.split(':');
      if(cmd==='reset-filter'){
        const input=$('[name=filter]');
        input.value='';
        input.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      if(cmd==='pick'){
        const y=$('.tt-results').scrollTop;
        table=choices()[+arg];branch=branches()[0];result=null;adjustment=0;
        redraw();$('.tt-results').scrollTop=y;
        $('.tt-results [aria-pressed=true]').focus({preventScroll:true});
        return;
      }
      if(cmd==='roll'){adjustment=Number(current('adjustment'));result=draw(branch,adjustment);redraw();
        const scroller=$('.tt-scroll'),hit=$('tr.tt-active');
        if(hit)scroller.scrollTop=hit.offsetTop-(scroller.clientHeight-hit.offsetHeight)/2;
        return}
      if(cmd==='loot'){
        try{
          const groups=treasure(loot,t20,nd,mode);
          history=[{groups,nd,mode,time:new Date().toLocaleString('pt-BR')},...read('tesouros',[])].slice(0,10);
          save('tesouros',history);redraw();
        }catch(err){notify(err.message)}
        return;
      }
      if(cmd==='choose'){
        const [i,h]=arg.split('-'),g=history[h||0].groups[i];
        g.lines=[g.options[idx]];g.options=[];save('tesouros',history);redraw();return;
      }
      if(cmd==='loot-pin'||cmd==='copy-loot'){
        const h=history[0];
        if(h.groups.some(g=>g.options?.length))return notify('Escolha o resultado de cada rolagem 2D.');
        const title='Tesouro · ND '+h.nd+' · '+h.mode;
        const items=h.groups.flatMap(g=>g.lines.map(line=>(g.copies>1?g.copies+' × ':'')+line)).join('\n')||'Sem tesouro';
        if(cmd==='copy-loot'){
          if(!navigator.clipboard)return notify('O navegador bloqueou a cópia.');
          navigator.clipboard.writeText(title+'\n'+items).then(()=>notify('Tesouro copiado.')).catch(()=>notify('O navegador bloqueou a cópia.'));
          return;
        }
        return screen.note(title,items);
      }
      if(['atributos','calculadora'].includes(page))player.act(cmd,arg);
      else screen.act(cmd,arg,idx,event);
    };
    root.onchange=({target:el})=>{
      const {name,value}=el;
      if(name==='nd'){nd=value;redraw()}
      if(name==='mode')mode=value;
      if(name==='branch'){branch=branches()[+value];result=null;adjustment=0;redraw()}
      if(name==='adjustment'&&result){adjustment=Number(value);result=null;redraw()}
      player.change(el);screen.change(el);
    };
    root.oninput=({target:el})=>{
      if(el.name==='filter'){
        filter=el.value;table=choices()[0];branch=branches()[0];result=null;adjustment=0;
        const pos=el.selectionStart;redraw();
        const input=$('[name=filter]');input.focus();input.setSelectionRange(pos,pos);
      }
      screen.input(el);player.input(el);
    };
    root.onkeydown=e=>{
      if(page==='atributos'&&e.key==='Escape')player.act('cancel-swap');
      const tab=e.target.closest('.tt-tabs a'),row=e.target.closest('.tt-results button');
      if(!tab&&!row)return;
      const horizontal=tab&&getComputedStyle(tab.parentElement).flexDirection!=='column';
      const list=[...(tab||row).parentElement.children];
      const i=list.indexOf(tab||row);
      const next={Home:0,End:list.length-1,[horizontal?'ArrowRight':'ArrowDown']:(i+1)%list.length,[horizontal?'ArrowLeft':'ArrowUp']:(i+list.length-1)%list.length};
      if(!Object.hasOwn(next,e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      list[next[e.key]].focus();
    };
    root.onsubmit=e=>{e.preventDefault();screen.submit(e.target)};
    redraw();
  }
  function controls(e){
    return (rollable.has(e.key)?link('rolaveis?key='+e.key,'Rolar tabela','dice-5'):'')+
      `<button class="square" data-pin="${esc(e.key)}" title="Fixar no escudo" aria-label="Fixar no escudo">${icon('shield',16)}</button>`;
  }
  document.addEventListener('tt-combate',ev=>{
    if(ev.detail===screen||page!=='combate')return;
    screen.sync();redraw();
  });
  if(!pane)main.addEventListener('click',ev=>{
    const key=ev.target.closest('[data-pin]')?.dataset.pin;
    if(key)screen.pin(key);
  });
  return {tools:toolPages,has:cat=>!!getPages(cat),render,start:screen.start,controls};
}
