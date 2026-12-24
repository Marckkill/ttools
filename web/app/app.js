import {t20,system} from './sistema.js';
import {quickSearch,emptyList} from './interface.js';
import {createMesa} from './mesa.js';
import {createB,inBand} from './b.js';
import {renderCharacter} from './personagem-b.js';
import {homebrew} from './homebrew.js';
import {layout,columnsFor,prepare,fieldMatch,fieldSort,labels,ranges,searches} from './campos.js';
import {createMarkdown} from './markdown.js';
import {initRoller} from './roller.js';
import {createBuilder} from './encontros.js';

const $=id=>document.getElementById(id);
const icon=(name,size=18)=>`<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="../app/icons.svg#${name}"/></svg>`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const fmt=n=>n.toLocaleString('pt-BR');
const sort=(a,b)=>a.localeCompare(b,'pt-BR',{numeric:true,sensitivity:'base'});
const siteTitle=document.title;
const cats={
  ameacas:['Ameaças','skull'],magias:['Magias','sparkles'],equipamentos:['Itens','shield'],
  ...t20?{poderes:['Poderes','flame']}:{talentos:['Talentos','star']},
  classes:['Classes','swords'],racas:['Raças','users'],
  condicoes:['Condições','heart-pulse'],deuses:['Deuses','sun'],
  ...t20&&{origens:['Origens','compass']},
  pericias:['Perícias','footprints'],regras:['Regras','book-open'],tabelas:['Tabelas','scroll-text']
};
const categoryName={ameacas:'Ameaça',magias:'Magia',equipamentos:'Equipamento',poderes:'Poder',talentos:'Talento',classes:'Classe',
  racas:'Raça',condicoes:'Condição',deuses:'Divindade',origens:'Origem',pericias:'Perícia',regras:'Regra',tabelas:'Tabela'};
// Campos de cada categoria mostrados no verbete, na ordem. Os ausentes são pulados.
const factFields={magias:'arcane divine execution reach target duration resistance',classes:'base initial gain mana skills proficiency',
  racas:'bonus size speed',origens:'benefits items',pericias:'attr training armor',poderes:'level prereq action cost',
  talentos:'level prereq cost',condicoes:t20?'effect penalty':'',deuses:'energy weapon symbol',tabelas:'code',equipamentos:'spell'};
const sections={equipamentos:['Equipamento','Recompensas']};
const main=$('main');

// data/index.json lista os livros e os arquivos de verbetes e de relações.
async function load(){
  const get=async file=>{
    const r=await fetch('data/'+file,{signal:AbortSignal.timeout(30000)});
    if(!r.ok)throw Error(file+' · '+r.status);
    return r.json();
  };
  const {books,entries,relations=[]}=await get('index.json');
  const all=async files=>(await Promise.all(files.map(get))).flat();
  const [rows,links]=await Promise.all([all(entries),all(relations)]);
  return {books,links,rows:rows.filter(e=>Object.hasOwn(cats,e.cat))};
}
const {books,rows:entries,links}=await load().catch(error=>{
  main.innerHTML='<div class="blank-list" role="alert"><h2>Não foi possível abrir o compêndio</h2><p class="muted">'+esc(error.message)+'</p><div><button>Tentar novamente</button></div></div>';
  main.querySelector('button').onclick=()=>location.reload();
  throw error;
});

let noticeTimer;
const brews=homebrew({cats,icon,esc,notify,entries});
entries.push(...brews);
const byBook=Object.fromEntries(books.map(b=>[b.id,b]));
byBook.hb={name:'Homebrew',id:'hb',short:'HB',offset:0};
const favorites=new Set();
try{
  const saved=JSON.parse(localStorage.getItem(system+'.saved'));
  if(Array.isArray(saved))for(const key of saved)favorites.add(key);
}catch{notify('Não foi possível ler os favoritos deste navegador.')}

const edges=new Map();
function connect(from,to,label){
  if(!edges.has(from))edges.set(from,[]);
  edges.get(from).push([to,label]);
}
const inverse={'Requer':'Pré-requisito de','Perícia de classe':'Classe','Como a magia':'Variação','Variante de':'Variante','Usa':'Usado por',
  'Magia':'Item mágico','Concede':'Concedido por','Talento adicional':'Classe'};
for(const [from,to,type] of links){
  connect(from,to,type);
  connect(to,from,inverse[type]||'Relacionado');
}
const byId=new Map();
const gridText=rows=>{
  const line=r=>'| '+r.map(c=>String(c).replaceAll('|','\\|')).join(' | ')+' |';
  return [line(rows[0]),line(rows[0].map(()=>'---')),...rows.slice(1).map(line)].join('\n');
};
for(const e of entries){
  e.slug=norm(e.name);
  e.text??='';
  if(e.matrix&&!e.text)e.text=gridText(e.matrix);
  prepare(e,byBook[e.book]);
  byId.set(e.key,e);
  // As habilidades de classe também são encontradas na busca.
  e.headings=(e.abilities||[]).map(a=>a.name);
  e.aliases=[...e.headings,...(e.variants||[]).map(v=>v.name)].map(norm);
}
for(const key of favorites)if(!byId.has(key))favorites.delete(key);
entries.sort((a,b)=>sort(a.name,b.name));
const groups=Object.fromEntries(Object.keys(categoryName).map(k=>[k,entries.filter(e=>e.cat===k)]));
const source=e=>byBook[e.book].name;
const ref=e=>e.book==='hb'?['Homebrew',e.collection,e.author].filter(Boolean).join(' · '):`${source(e)} · p. ${e.page-(byBook[e.book].offset||0)}`;
const meta=e=>e.monster?[e.kind,e.monster.type,e.monster.npc?'NPC':''].filter(Boolean).join(' · '):
  e.circle?[e.kind,e.circle+'º círculo',e.school].filter(Boolean).join(' · '):
  e.cat==='magias'?[e.arcane&&'Arcana '+e.arcane,e.divine&&'Divina '+e.divine,e.school].filter(Boolean).join(' · '):
  [e.kind,e.base].filter(Boolean).join(' · ');
const btn=(action,i,label)=>`<button class="square" data-act="${action}" title="${label}" aria-label="${label}">${icon(i)}</button>`;
const save=e=>`<button class="square save ${favorites.has(e.key)?'saved':''}" aria-label="${favorites.has(e.key)?'Remover dos favoritos':'Adicionar aos favoritos'}" aria-pressed="${favorites.has(e.key)}" data-save="${esc(e.key)}" title="Favoritos">${icon('bookmark',19)}</button>`;
const field=(placeholder,value='',id='query')=>`<div class="field">${icon('search',22)}<input type="search" autocomplete="off" id="${id}" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(value)}"><kbd>/</kbd></div>`;
function select(key,title,values,selected){
  return `<select id="${key}" aria-label="${title}"><option value="">${title}</option>${values.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===selected?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
}
function matches(list,q){
  if(!q)return list;
  const rank=e=>e.slug===q?0:e.slug.startsWith(q)?1:e.slug.includes(q)?2:e.aliases?.includes(q)?3:4;
  return list.filter(e=>e.slug.includes(q)||e.aliases?.some(t=>t.includes(q))).sort((a,b)=>rank(a)-rank(b));
}

const markdown=createMarkdown({esc,rich,figure:()=>''});
const B=createB({t20,icon,esc,fmt});
const character=options=>renderCharacter({t20,main,icon,esc,norm,notify,groups,ref,detail,rich,plain,checkRoll,art:B.art,banner:B.banner,...options});
const mesa=createMesa({t20,main,icon,esc,ref,norm,groups,byId,detail,notify,cats,
  sheet:{roll:(x,label)=>x&&x!=='ND'?checkRoll(x,label):'—',open:(host,id)=>character({main:host,id,pane:true})}});
const tools=[['ficha','Fichas'],['escudo','Escudo'],['combate','Combate'],['encontros','Encontros'],['tesouro','Gerador de Loot'],['rolaveis','Tabelas roláveis'],
  ['atributos','Atributos'],['referencia','Referência'],['calculadora','Calculadora de ND']].filter(([key])=>['ficha','encontros'].includes(key)||mesa.has(key));
$('top-search').innerHTML=field('Buscar no compêndio');
$('top-nav').innerHTML='<h2>Ferramentas</h2>'+tools.map(([key,name])=>B.item(key,name)).join('');
$('rail-list').innerHTML='<div class="rail-section"><h2>Compêndio</h2>'+B.item('busca','Tudo',entries.length)+
  Object.keys(cats).filter(k=>groups[k].length).map(k=>B.item(k,cats[k][0],groups[k].length)).join('')+
  B.item('favoritos','Favoritos',favorites.size)+B.item('homebrew','Homebrew')+'</div>';
const remember=quickSearch({system,icon,norm,esc,cats,groups,entries,byId,ref,openReference,hideMenu,pages:mesa.tools,matches,favorites});
const builder=createBuilder({art:B.art,startCombat:mesa.start,main,monsters:groups.ameacas,byId,source,ref,icon,esc,field,select,matches,norm,sort,fmt,favorites,notify});
$('menu').innerHTML=icon('menu',24);

function notify(message){
  $('notice').hidden=false;
  $('notice').textContent=message;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2300);
}
function hideMenu(){
  if($('rail').classList.contains('open')&&$('rail').contains(document.activeElement))$('menu').focus();
  $('rail').classList.remove('open');
  $('veil').hidden=true;
  $('menu').setAttribute('aria-expanded','false');
}
$('menu').onclick=()=>{
  if(!$('veil').hidden)return hideMenu();
  $('rail').classList.add('open');
  $('veil').hidden=false;
  $('menu').setAttribute('aria-expanded','true');
  ($('rail').querySelector('a.current')||$('rail').querySelector('a')).focus();
};
$('rail').onclick=ev=>{if(ev.target.closest('a'))hideMenu()};
$('veil').onclick=hideMenu;
function navigation(page){
  for(const el of document.querySelectorAll('#top-nav a,.rail-section a')){
    const current=el.hash.slice(1)===page;
    el.classList.toggle('current',current);
    if(current)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
  }
}

// Referências cruzadas, indexadas pela palavra inicial. Nomes longos têm precedência sobre trechos deles.
const references=new Map();
const commonWords=new Set(['magias','ataques','tamanho','personagens','habilidades','teste','criaturas','classe','poderes','itens','arma','poder','tempo',
  'teste de resistencia','reflexos','fogo','sentidos','resistencias','ataque','pericias','equipamento','tesouro']);
for(const cat of ['condicoes','magias','talentos','poderes','pericias','ameacas','equipamentos','racas','classes','origens','deuses','regras']){
  for(const e of groups[cat]){
    if(e.slug.length<4||commonWords.has(e.slug))continue;
    const forms=new Set([e.slug]);
    if(cat==='condicoes'){
      if(e.slug.endsWith('o'))forms.add(e.slug.slice(0,-1)+'a');
      if(!['em chamas','sangrando'].includes(e.slug))
        for(const f of [...forms])forms.add(f.endsWith('l')?f.slice(0,-1)+'is':f+'s');
    }
    for(const form of forms){
      const start=form.match(/^[a-z0-9]+/)?.[0];
      if(!start)continue;
      if(!references.has(start))references.set(start,[]);
      references.get(start).push({form,e});
    }
  }
}
for(const list of references.values())list.sort((a,b)=>b.form.length-a.form.length);
function plain(t){
  return esc(t).replace(/\b(\d{1,2}d\d{1,3}(?:[+–-]\d{1,4}(?![\dd]))?)\b/gi,val=>
    '<button class="roll-text" data-roll="'+val.replace('–','-')+'" title="Rolar '+val+'">'+val+'</button>');
}
function rich(text,owner,prefer=''){
  text=String(text??'');
  const folded=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  let html='',cursor=0;
  // Texto decomposto muda de tamanho e as posições deixam de valer.
  if(folded.length!==text.length)return plain(text);
  for(const word of folded.matchAll(/[a-z0-9]+/g)){
    const i=word.index;
    if(i<cursor)continue;
    const found=references.get(word[0])?.filter(({form,e})=>{
      if(e===owner||e.slug===owner?.slug||!folded.startsWith(form,i)||/[a-z0-9]/.test(folded[i+form.length]||''))return false;
      if(e.cat==='condicoes')return true;
      if(!['magias','poderes','talentos'].includes(e.cat))return text[i]!==text[i].toLowerCase()||e.cat==='ameacas'&&form.includes(' ');
      if(prefer===e.cat&&i===0)return true;
      const explicit=/(?:magias?|talentos?|poder(?:es)?)\s+$/.test(folded.slice(0,i));
      return explicit||form.includes(' ')||text[i]!==text[i].toLowerCase();
    });
    if(!found?.length)continue;
    const {length}=found[0].form;
    let targets=found.filter(m=>m.form.length===length).map(m=>m.e);
    const narrow=test=>{const kept=targets.filter(test);if(kept.length)targets=kept};
    const prefix=folded.slice(0,i);
    const context=/magias?\s+$/.test(prefix)?'magias':/poder(?:es)?\s+$/.test(prefix)?'poderes':prefer;
    narrow(e=>e.cat===context);
    if(owner){narrow(e=>e.book===owner.book);narrow(e=>e.kind===owner.kind||e.kind===owner.name)}
    const first=targets[0];
    html+=plain(text.slice(cursor,i))+'<a class="xref x-'+first.cat+'" aria-description="'+esc(categoryName[first.cat]+' · '+first.name)+'" href="#'+first.cat+'/'+esc(first.key)+'" data-ref="'+esc(targets.map(x=>x.key).join(' '))+'">'+esc(text.slice(i,i+length))+'</a>';
    cursor=i+length;
  }
  return html+plain(text.slice(cursor));
}
function checkRoll(modifier,label){
  if(!modifier&&modifier!==0)return '—';
  const bonus=String(modifier).replace('–','-');
  if(/^\d+d\d+(?:[+-]\d+)?$/.test(bonus))return plain(bonus);
  if(!/^[+-]?\d+$/.test(bonus))return esc(modifier);
  const val=+bonus>0?'+'+Number(bonus):+bonus<0?'–'+Math.abs(+bonus):'0';
  const formula='1d20'+(+bonus===0?'':val.replace('–','-'));
  return '<button class="roll-text" data-roll="'+formula+'" data-check="'+esc(label)+'" title="Rolar '+esc(label)+' ('+formula+')">'+val+'</button>';
}

function monsterDetail(e,heading){
  const m=e.monster;
  const line=(name,value)=>value?'<div class="fact"><strong>'+name+'</strong> '+value+'</div>':'';
  // No t20 o atributo já é o modificador. No trpg é o valor, e o modificador sai dele.
  const attribute=(value,name)=>t20?checkRoll(value,name):'<b>'+esc(value||'—')+'</b>'+(/^\d+$/.test(value)?checkRoll(Math.floor((value-10)/2),name):'');
  const panel=(title,rows,prefer='')=>rows?.length?'<section><h3>'+title+'</h3>'+rows.map(([head,body=''])=>{
    const bullet=head==='•'||/^•\s/.test(head);
    head=head.replace(/^(?:•\s*|-\s+—\s+)/,'');
    const term=!head||head===title?'':title==='Informações adicionais'?esc(head):rich(head,e,prefer);
    let content=markdown.inline(body,e,bullet?prefer:'');
    if(title==='Ataques')content=content.replace(/(^|\s)([+–-]\d+)(?=\s*\(|\.$)/g,(_,space,n)=>space+checkRoll(n,'ataque'));
    return '<p'+(bullet?' class="bullet"':'')+'>'+(term?'<strong>'+term+'</strong> ':'')+content+'</p>';
  }).join('')+'</section>':'';
  const rated=/^ND /.test(m.nd),measured=m.attributes||m.defense||m.hp;
  const core=measured?'<div class="b-nums">'+
    [['ND',rated?m.nd.slice(3):''],[t20?'Defesa':'CA',m.defense],['PV',m.hp],['PM',m.mp]].filter(a=>a[1]).map(([n,v])=>'<div><small>'+n+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'+
    (m.attributes?'<div class="attributes">'+['For','Des','Con','Int','Sab','Car'].map((n,i)=>'<div><small>'+n+'</small>'+attribute(m.attributes[i],n)+'</div>').join('')+'</div>':'')+
    '<div class="checks">'+[['Iniciativa',m.init],['Percepção',m.perception],['Fortitude',m.fort],['Reflexos',m.ref],['Vontade',m.will]].map(([n,v])=>v?'<div><small>'+n+'</small>'+checkRoll(v,n)+'</div>':'').join('')+'</div>'+
    line('Deslocamento',rich(m.speed,e))+line('Sentidos',rich(m.senses,e))+line('Resistências',rich(m.resist,e))+line('PV',esc(m.hpRule||'')):'';
  const summary=[rated&&measured?'':m.nd,m.type,m.npc?'NPC':''].filter(Boolean).map(esc).join(' · ');
  return '<div class="monster"><h2>'+esc(e.name)+'</h2>'+(summary?'<p class="meta">'+summary+'</p>':'')+heading+core+
    panel('Ataques',m.attacks)+panel('Habilidades',m.abilities,'poderes')+
    line('PM arcanos',esc(m.arcaneMp||''))+line('PM divinos',esc(m.divineMp||''))+
    panel('Magias',m.spells,'magias')+panel('Informações adicionais',m.extras)+'</div>';
}
function related(e){
  const grouped=Map.groupBy((edges.get(e.key)||[]).filter(([id])=>byId.has(id)),pair=>pair[1]);
  return [...grouped].map(([type,rows])=>'<div class="relations"><strong>'+esc(type)+'</strong>'+rows.map(([key])=>{
    const r=byId.get(key);
    return '<a class="xref x-'+r.cat+'" href="#'+r.cat+'/'+esc(key)+'" data-ref="'+esc(key)+'">'+esc(r.name)+'</a>';
  }).join('')+'</div>').join('')+
    (e.cat==='classes'&&groups.poderes.some(p=>p.kind===e.name)?'<div class="related"><a class="outline" href="#poderes?kind='+encodeURIComponent(e.name)+'">Poderes de classe</a></div>':'');
}
// preview: dentro de outra tela, sem navegação. compact: sem ações nem tabelas longas.
function detail(e,preview=false,compact=false){
  const top=(compact&&!e.monster?'':B.banner(e))+(preview?'':`<button class="back" data-act="back">${icon('arrow-left')}${cats[e.cat][0]}</button><a class="eyebrow" href="#${e.cat}">${cats[e.cat][0]}</a>`);
  const model=e.brew?'':`<button class="square template" data-brew="template" data-id="${esc(e.key)}" title="Usar como modelo de homebrew" aria-label="Usar como modelo de homebrew">${icon('wand-sparkles',17)}</button>`;
  const bar=compact?'':`<div class="b-bar">${e.monster?`<button type="button" class="b-primary" data-fight="${esc(e.key)}">${icon('plus',16)}Combate</button>${builder.controls(e)}`:''}${preview?'':'<span></span>'+mesa.controls(e)+model+save(e)}</div>`;
  const heading='<span class="source">'+icon('book-open',17)+' '+esc(ref(e))+'</span>'+bar;
  const actions=e.brew&&!preview?'<div class="brew-actions">'+[['edit','Editar'],['copy','Duplicar'],['export','Exportar'],['delete','Excluir']].map(([a,t])=>'<button data-brew="'+a+'" data-id="'+esc(e.id)+'">'+t+'</button>').join('')+'</div>':'';
  if(e.monster)return top+actions+monsterDetail(e,heading)+(compact?'':(e.text?'<div class="body">'+markdown.render(e.text,e)+'</div>':'')+related(e));

  const paras=e.text.split('\n').filter(Boolean),facts=Object.entries(e.stats||{});
  if(/^Execução:/.test(paras[0]))for(const part of paras.shift().split(/;\s*(?=[A-ZÁ])/)){
    const [name,...value]=part.split(':');
    facts.push([name,value.join(':').trim()]);
  }else for(const key of (factFields[e.cat]||'').split(' '))
    // O homebrew já escreve parte dos campos no texto.
    if(e[key]&&!(e.brew&&e.text.includes(e[key])))facts.push([labels[key]||key,e[key]]);
  const tabular=/^\| /.test(e.text);
  const grade=!compact&&(byId.get(e.progression)?.text||(/^\|/.test(e.progression||'')?e.progression:''));
  const traits=Array.isArray(e.traits)?e.traits.map(t=>'- '+t).join('\n'):'';
  const variants=e.variants&&!compact?gridText([['Bônus','Preço','Tipo','d%'],...e.variants.map(v=>['+'+v.bonus,v.price,v.tier||'—',v.roll||'—'])]):'';
  const block=(text,table)=>text?'<div class="body'+(table?' src-text':'')+'">'+markdown.render(text,e,{prefer:table?'texto':''})+'</div>':'';
  return top+'<h2>'+esc(e.name)+'</h2><p class="meta">'+esc(meta(e))+'</p>'+(compact?'':heading)+actions+
    (facts.length?'<div class="stats">'+facts.map(([k,v])=>'<div><small>'+esc(k)+'</small>'+rich(v,e)+'</div>').join('')+'</div>':'')+
    (grade?'<details class="raw"><summary>Progressão por nível</summary>'+block(grade,true)+'</details>':'')+
    block(traits)+block(paras.join('\n'),tabular)+block((compact?e.blocks?.slice(0,2):e.blocks)?.join('\n\n')||'',true)+block(variants,true)+
    (compact||e.brew?'':related(e));
}

const refDialog=$('reference');
let refStack=[];
const peek=$('peek');
let anchor=null,peekTimer;
const referenceOptions=keys=>keys.split(' ').map(key=>byId.get(key)).filter(Boolean);
const choices=options=>options.map(r=>'<button class="ref-option" data-ref="'+esc(r.key)+'">'+esc(r.name)+'<small>'+esc(meta(r)+' · '+ref(r))+'</small></button>').join('');
function hidePeek(){
  clearTimeout(peekTimer);
  if(!anchor)return;
  anchor=null;
  if(peek.matches(':popover-open'))peek.hidePopover();
  peek.replaceChildren();
}
function showPeek(target,box){
  if(!target.isConnected)return;
  const options=referenceOptions(target.dataset.ref);
  if(!options.length)return;
  const e=options[0],multiple=options.length>1;
  // Um diálogo modal deixa os elementos fora dele inertes.
  (target.closest('dialog')||document.body).append(peek);
  peek.innerHTML='<div class="peek-top"><span class="eyebrow">'+(multiple?'Referências':categoryName[e.cat])+
    '</span><button data-ref="'+esc(target.dataset.ref)+'">Abrir '+icon('arrow-up-right',14)+'</button></div>'+
    '<div class="peek-body">'+(multiple?choices(options):detail(e,true,true)+'<small>'+esc(ref(e))+'</small>')+'</div>';
  peek.showPopover();
  const w=peek.offsetWidth,h=peek.offsetHeight,gap=8;
  const maxX=document.documentElement.clientWidth-w-gap;
  let left=box.left,top=box.bottom+gap;
  if(box.right+gap<=maxX){left=box.right+gap;top=box.top-28}
  else if(box.left-w-gap>=gap){left=box.left-w-gap;top=box.top-28}
  else if(box.top>innerHeight-box.bottom){
    peek.style.maxHeight=Math.min(h,box.top-2*gap)+'px';
    top=box.top-gap-peek.offsetHeight;
  }else peek.style.maxHeight=Math.min(h,innerHeight-box.bottom-2*gap)+'px';
  peek.style.left=Math.max(gap,Math.min(left,maxX))+'px';
  peek.style.top=Math.max(gap,Math.min(top,innerHeight-peek.offsetHeight-gap))+'px';
  peek.scrollTop=0;
}
function queuePeek(ev){
  if(!peek.showPopover||ev.pointerType==='touch')return;
  if(peek.contains(ev.target))return clearTimeout(peekTimer);
  const target=ev.target.closest('.xref[data-ref]');
  if(!target||ev.type==='focusin'&&!target.matches(':focus-visible'))return;
  if(target===anchor&&peek.matches(':popover-open'))return clearTimeout(peekTimer);
  hidePeek();
  anchor=target;
  peek.style.maxHeight='';
  const box=Array.from(target.getClientRects()).find(rect=>rect.top<=ev.clientY&&rect.bottom>=ev.clientY)||target.getBoundingClientRect();
  peekTimer=setTimeout(()=>showPeek(target,box),190);
}
function leavePeek(ev){
  if(!anchor||!anchor.contains(ev.target)&&!peek.contains(ev.target))return;
  if(anchor.contains(ev.relatedTarget)||peek.contains(ev.relatedTarget))return;
  clearTimeout(peekTimer);
  peekTimer=setTimeout(hidePeek,200);
}
document.addEventListener('pointerover',queuePeek);
document.addEventListener('pointerout',leavePeek);
document.addEventListener('focusin',queuePeek);
document.addEventListener('focusout',leavePeek);
document.addEventListener('scroll',ev=>{if(anchor&&!peek.contains(ev.target))hidePeek()},true);
for(const type of ['resize','blur','hashchange'])window.addEventListener(type,hidePeek);
document.addEventListener('keydown',ev=>{
  if(ev.key!=='Escape'||!anchor)return;
  if(peek.matches(':popover-open'))ev.preventDefault();
  hidePeek();
});
function openReference(keys,back=false){
  const options=referenceOptions(keys);
  if(!options.length)return;
  if(!back){
    if(refStack.length)refStack.at(-1).scroll=refDialog.scrollTop;
    refStack.push({keys,scroll:0});
  }
  const e=options[0];
  refDialog.innerHTML='<div class="ref-top">'+(refStack.length>1?btn('previous-ref','arrow-left','Referência anterior'):'')+
    '<div class="eyebrow">'+(options.length>1?'Escolha uma referência':categoryName[e.cat])+'</div>'+btn('close-ref','x','Fechar referência')+'</div>'+
    '<div class="ref-content">'+(options.length>1?choices(options):
      detail(e,true)+'<a class="outline" href="#'+e.cat+'/'+esc(e.key)+'">Ver no compêndio '+icon('arrow-right',16)+'</a>')+'</div>';
  if(!refDialog.open)refDialog.showModal();
  refDialog.querySelector('[data-act="close-ref"]').focus({preventScroll:true});
  refDialog.scrollTop=refStack.at(-1).scroll;
}
refDialog.onclose=()=>{hidePeek();refStack=[]};
const figure=$('illustration');
document.addEventListener('click',ev=>{
  const target=ev.target.closest('[data-ref]'),picture=ev.target.closest('[data-figure]');
  hidePeek();
  if(target&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey){
    ev.preventDefault();
    openReference(target.dataset.ref);
  }else if(picture){
    const e=byId.get(picture.dataset.figure);
    figure.innerHTML='<div class="ref-top"><span class="eyebrow">'+esc(e.name)+'</span>'+btn('close-figure','x','Fechar ilustração')+'</div><img src="'+esc(B.art(e).src)+'" alt="'+esc(e.name)+'">';
    figure.showModal();
  }else if(ev.target===figure||ev.target.closest('[data-act="close-figure"]'))figure.close();
  else if(ev.target.closest('[data-act="previous-ref"]')){
    refStack.pop();
    openReference(refStack.at(-1).keys,true);
  }else if(ev.target.closest('[data-act="close-ref"]')||ev.target===refDialog||ev.target.closest('#reference a[href]'))refDialog.close();
});

function listing(cat,id,params){
  const global=cat==='busca',fav=cat==='favoritos',custom=cat==='homebrew';
  const title=global?'Compêndio':fav?'Favoritos':custom?'Homebrew':cats[cat][0];
  const list=global?entries:fav?entries.filter(e=>favorites.has(e.key)):custom?brews:groups[cat];
  const specific=layout[cat],single=Object.keys(byBook).filter(id=>entries.some(e=>String(e.book)===id)).length<2;
  const fields=specific?specific[1].split(' '):['cat'];
  if(custom)fields.push('collection');else if(!single)fields.push('book');
  const controls=[];
  const filters=fields.map(k=>{
    const label=({book:'Fonte',cat:'Categoria',collection:'Coleção',kind:cat==='ameacas'?'ND':cat==='pericias'?'Atributo':'Tipo'})[k]||labels[k];
    const values=[...new Set(list.flatMap(e=>e[k]).filter(v=>v!==undefined&&v!==''&&v!==null))];
    if(values.length<2)return '';
    if(ranges.has(k)){
      controls.push(k+'Min',k+'Max');
      return `<fieldset><legend>${label}</legend>${['Min','Max'].map((suffix,i)=>{
        const key=k+suffix,hint=i?'Máx.':'Mín.';
        return `<input type="number" step="any" id="${key}" placeholder="${hint}" aria-label="${label} ${hint}" value="${esc(params.get(key)||'')}">`;
      }).join('')}</fieldset>`;
    }
    controls.push(k);
    if(searches.has(k))return `<input type="search" id="${k}" placeholder="${label}" aria-label="${label}" value="${esc(params.get(k)||'')}">`;
    const opts=values.map(v=>[v,k==='book'?byBook[v].name:k==='cat'?cats[v][0]:k==='circle'?v+'º círculo':v])
      .sort((a,b)=>fieldSort(k==='kind'&&cat==='ameacas'?'nd':k,a[1],b[1],sort));
    return select(k,label,opts,params.get(k));
  });
  const sourceCode=e=>byBook[e.book].short||source(e).split(' ').filter(s=>s.length>2).map(s=>s[0]).join('');
  const cell=(e,k)=>k==='source'?sourceCode(e):k==='category'?cats[e.cat][0]:k==='circle'?e.circle+'º':
    k==='page'?(e.brew?'—':String(e.page-(byBook[e.book].offset||0))):(e[k]||'—');
  const tabs=controls.includes('section')&&sections[cat]||[];
  main.innerHTML=`<div class="listing"${specific?'':' data-mixed'}>
    <section class="db-table" aria-label="Lista de registros">
      <div class="db-head">
        <div class="heading"><h1>${title}</h1><small id="count" aria-live="polite"></small>
        <div class="db-actions">
        ${custom?'<button data-brew="import">Importar</button><button data-brew="export">Exportar</button>':''}
        <button data-brew="new" data-cat="${specific?cat:''}" title="Criar homebrew">${icon('plus',15)}${custom?'Criar':'Homebrew'}</button>
        ${B.toggle(list)}</div></div>
        <div class="b-chips" role="group" aria-label="Filtros rápidos">
        ${tabs.map(s=>`<button type="button" data-section="${s}">${s}</button>`).join('')}${tabs.length?'<i></i>':''}
        ${B.chips(cat,list,fields.filter(k=>!tabs.length||k!=='section'),(k,v)=>k==='cat'?cats[v][0]:k==='circle'?v+'º':v)}
        <button type="button" id="open-filters" aria-controls="facets" aria-expanded="false">${icon('filter',15)}Filtros <span></span></button></div>
        <div id="facets" hidden>
          ${filters.join('')}<button data-act="reset" title="Limpar filtros">${icon('x',14)} Limpar</button></div>
      </div>
      <div class="results" id="results">
        <div id="records"><div id="columns"></div><div id="rows"></div></div>
      </div>
      <div class="db-foot" id="pager"></div>
    </section>
    <article id="detail" aria-label="Detalhes do registro"></article></div>`;
  const table=$('records');
  function applyColumns(columns){
    table.classList.add('special-grid');
    table.style.setProperty('--grid',columns.map(([k,w])=>k==='name'?`minmax(${w}px,1fr)`:w+'px').join(' '));
    table.style.setProperty('--minimum',(columns.reduce((s,[,w])=>s+w,0)+columns.length*7+56)+'px');
  }
  const query=$('query');
  query.placeholder=global?'Buscar no compêndio':'Buscar em '+title.toLowerCase();
  query.setAttribute('aria-label',query.placeholder);
  if(query.value.trim()!==(params.get('q')||''))query.value=params.get('q')||'';
  main.querySelector('.b-chips').addEventListener('click',ev=>{
    const chip=ev.target.closest('[data-chip]');
    if(!chip)return;
    const {chip:k,value}=chip.dataset,on=chip.getAttribute('aria-pressed')!=='true';
    if(k==='faixa'){if(on)params.set(k,value);else params.delete(k)}
    else $(k).value=on?value:'';
    draw(true);
  });
  main.querySelector('.db-actions').addEventListener('click',ev=>{
    const view=ev.target.closest('[data-view-as]');
    if(!view)return;
    B.setView(!!view.dataset.viewAs);
    for(const b of view.parentElement.children)b.setAttribute('aria-pressed',String(b===view));
    current='';params.delete('p');
    draw();
    $('results').scrollTop=0;
  });
  for(const tab of main.querySelectorAll('[data-section]'))tab.onclick=()=>{
    $('section').value=$('section').value===tab.dataset.section?'':tab.dataset.section;
    draw(true);
  };
  $('open-filters').onclick=()=>{
    $('facets').hidden=!$('facets').hidden;
    $('open-filters').setAttribute('aria-expanded',String(!$('facets').hidden));
  };
  let filtered=[],current=id,listScroll=0,width=B.span();
  window.onresize=()=>{
    if(width===B.span()||!table.isConnected)return;
    width=B.span();
    draw();
  };
  const pageSize=50;
  function headingHint(e,q){
    if(!q||e.slug.includes(q))return '';
    const name=e.headings.find(h=>norm(h)===q)||e.headings.find(h=>norm(h).includes(q));
    return name?'<small class="skill-hit">'+esc(name)+'</small>':'';
  }
  function show(e,push){
    main.classList.toggle('item-open',!!e&&push);
    if(e&&push)remember(e.key);
    $('detail').innerHTML=e?detail(e):'';
    $('detail').scrollTop=0;
    $('detail').classList.toggle('bestiary',!!e?.monster);
    for(const row of $('rows').querySelectorAll('[data-entry]')){
      const active=row.dataset.entry===e?.key;
      row.classList.toggle('active',active);
      row.firstElementChild.setAttribute('aria-current',String(active));
    }
  }
  const address=entry=>'#'+cat+(entry?'/'+entry:'')+(params.size?'?'+params:'');
  function draw(edit=false){
    if(edit){
      current='';
      params.delete('p');
      for(const k of ['q',...controls]){
        const v=$(k==='q'?'query':k).value.trim();
        if(v)params.set(k,v);else params.delete(k);
      }
    }
    const q=norm(params.get('q')||'');
    const columns=columnsFor(cat,params.get('section')).filter(([k])=>k==='name'||k==='category'||(k==='source'?!single:list.some(e=>e[k])));
    if(specific){
      // O que não cabe na largura sai da tabela e continua no registro.
      const space=$('results').clientWidth||innerWidth,need=()=>columns.reduce((s,[,w])=>s+w+7,120);
      while(columns.length>3&&need()>space)columns.splice(single?-1:-2,1);
      applyColumns(columns);
    }
    if(params.has('order')&&!columns.some(([k])=>k===params.get('order'))){
      params.delete('order');
      params.delete('dir');
    }
    const order=params.get('order'),reverse=params.get('dir')==='desc';
    const enabled=controls.filter(k=>params.get(k));
    $('open-filters').querySelector('span').textContent=enabled.length||'';
    for(const tab of main.querySelectorAll('[data-section]'))tab.setAttribute('aria-pressed',String(tab.dataset.section===params.get('section')));
    for(const chip of main.querySelectorAll('[data-chip]'))chip.setAttribute('aria-pressed',String(params.get(chip.dataset.chip)===chip.dataset.value));
    // Item com variantes entra na faixa de preço se alguma delas entrar.
    const accepts=e=>e.variants&&enabled.some(k=>/^price(Min|Max)$/.test(k))
      ?e.variants.some(v=>accepts({...e,variants:null,price:v.price}))
      :enabled.every(k=>fieldMatch(e,k,params.get(k),norm));
    filtered=matches(list.filter(accepts),q);
    if(params.has('faixa'))filtered=filtered.filter(e=>inBand(e,params.get('faixa')));
    if(columns.some(([key])=>key===order)){
      filtered.sort((a,b)=>{
        const x=cell(a,order),y=cell(b,order);
        if(x==='—'||y==='—')return Number(x==='—')-Number(y==='—');
        return (reverse?-1:1)*fieldSort(order,x,y,sort)||sort(a.name,b.name);
      });
    }
    const gallery=B.gallery(list)&&filtered.some(B.art),found=filtered.length;
    if(gallery)filtered=filtered.filter(B.art);
    table.classList.toggle('b-gallery',gallery);
    $('columns').hidden=gallery;
    $('columns').innerHTML=columns.map(([key])=>{
      const active=key===(order||(q?'':'name'));
      const arrow=active?(reverse?'chevron-down':'chevron-up'):'arrow-up-down';
      return `<button data-sort="${key}" class="${active?'sorted':''}" aria-label="Ordenar por ${labels[key]}">${labels[key]}${icon(arrow,13)}</button>`;
    }).join('');
    $('count').textContent=gallery?fmt(filtered.length)+' de '+fmt(found):fmt(filtered.length);
    const total=Math.max(1,Math.ceil(filtered.length/pageSize)),at=current?filtered.findIndex(e=>e.key===current):-1;
    const page=at>=0?1+Math.floor(at/pageSize):Math.max(1,Math.min(total,Math.floor(+params.get('p'))||1));
    const start=(page-1)*pageSize,end=Math.min(page*pageSize,filtered.length);
    if(page===1)params.delete('p');else params.set('p',page);
    if(edit)history.replaceState(null,'',address());
    $('rows').innerHTML=filtered.slice(start,end).map(e=>gallery?B.card(e,address(e.key),specific?(e.monster?e.kind+' · '+(e.family||''):e.kind||''):cats[e.cat][0]):`<div class="row" data-entry="${esc(e.key)}">
      <a href="${esc(address(e.key))}">
        <strong>${specific?'':`<i class="type-icon" data-cat="${e.cat}">${icon(cats[e.cat][1],16)}</i>`}${esc(e.name)}${headingHint(e,q)}</strong>
        ${columns.slice(1).map(([k])=>k==='source'?`<small title="${esc(ref(e))}">${esc(cell(e,k))}</small>`:
          `<span title="${esc(cell(e,k))}">${esc(cell(e,k))}</span>`).join('')}
      </a>${save(e)}</div>`).join('')||
      emptyList(icon,fav&&!list.length,custom&&!list.length);
    const box=table.closest('.listing');
    box.classList.toggle('no-matches',!filtered.length);
    box.classList.toggle('empty-collection',!list.length&&(fav||custom));
    const clear=$('clear-search');
    if(clear){
      if(q&&!global)clear.insertAdjacentHTML('afterend','<a href="#busca?q='+encodeURIComponent(params.get('q'))+'">Todo o compêndio</a>');
      clear.onclick=()=>{document.querySelector('[data-act=reset]').click();$('query').focus()};
    }
    const prev=page===1?'disabled':'',next=page===total?'disabled':'';
    $('pager').hidden=!filtered.length;
    $('pager').innerHTML=`<span>${fmt(start+1)}–${fmt(end)} de ${fmt(filtered.length)}</span>
      <button data-go="${page-1}" aria-label="Página anterior" ${prev}>${icon('chevron-left',16)}</button>
      <label><select id="page-choice" aria-label="Página">${Array.from({length:total},(_,i)=>`<option ${i+1===page?'selected':''}>${i+1}</option>`).join('')}</select> de ${total}</label>
      <button data-go="${page+1}" aria-label="Próxima página" ${next}>${icon('chevron-right',16)}</button>`;
    $('results').scrollTop=0;
    const chosen=filtered.find(e=>e.key===current);
    show(chosen||filtered[start],!!chosen);
    const row=chosen&&$('rows').querySelector('.active');
    if(row&&row.offsetTop+row.offsetHeight>$('results').clientHeight)$('results').scrollTop=Math.max(0,row.offsetTop-100);
  }
  $('columns').onclick=ev=>{
    const key=ev.target.closest('button')?.dataset.sort;
    if(!key)return;
    const old=$('columns').querySelector('.sorted')?.dataset.sort;
    if(key===old&&params.get('dir')!=='desc')params.set('dir','desc');else params.delete('dir');
    params.set('order',key);
    draw(true);
  };
  function go(page){
    current='';
    params.set('p',page);
    draw();
    history.replaceState(null,'',address());
    window.scrollTo(0,0);
  }
  $('pager').onclick=ev=>{
    const target=ev.target.closest('button[data-go]');
    if(target)go(target.dataset.go);
  };
  $('pager').onchange=ev=>go(ev.target.value);
  query.oninput=()=>draw(true);
  query.onkeydown=ev=>{
    if(ev.key!=='Enter')return;
    ev.preventDefault();
    query.blur();
    $('rows').querySelector('a')?.click();
  };
  $('facets').oninput=ev=>{if(ev.target.tagName!=='SELECT')draw(true)};
  $('facets').onchange=ev=>{if(ev.target.tagName==='SELECT')draw(true)};
  document.querySelector('[data-act=reset]').onclick=()=>{
    query.value='';
    params.delete('order');params.delete('dir');params.delete('faixa');
    for(const key of controls)$(key).value='';
    draw(true);
  };
  $('rows').onclick=ev=>{
    const a=ev.target.closest('a');
    if(!a?.parentNode.dataset.entry||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
    ev.preventDefault();
    current=a.parentNode.dataset.entry;
    listScroll=window.scrollY;
    history.pushState(null,'',a.getAttribute('href'));
    show(byId.get(current),true);
    if(innerWidth<=900)window.scrollTo(0,0);
  };
  main.onclick=ev=>{
    if(!ev.target.closest('[data-act=back]'))return;
    main.classList.remove('item-open');
    history.replaceState(null,'',address());
    window.scrollTo(0,listScroll);
  };
  draw();
}

function route(){
  if(refDialog.open)refDialog.close();
  const [path,query]=location.hash.slice(1).split('?');
  const [cat,id]=path.split('/');
  const params=new URLSearchParams(query);
  hideMenu();
  main.className='';
  main.onclick=null;
  window.scrollTo(0,0);
  // Fora das listas, digitar no topo abre a busca em todo o compêndio.
  const box=$('query');
  box.onkeydown=null;
  box.oninput=()=>{location.hash='busca?q='+encodeURIComponent(box.value.trim())};
  let page=cat;
  if(mesa.has(cat))mesa.render(cat,params);
  else if(cat==='encontros')builder.render();
  else if(cat==='ficha')character({id});
  else{
    if(!Object.hasOwn(cats,cat)&&!['favoritos','homebrew'].includes(cat))page='busca';
    listing(page,id,params);
  }
  if(!main.querySelector('.listing')){box.value='';box.placeholder='Buscar no compêndio'}
  navigation(page);
  document.title=(main.querySelector('h1')?.textContent||'Início')+' • '+siteTitle;
}
initRoller($('roller'),icon);
document.addEventListener('click',ev=>{
  const star=ev.target.closest('[data-save]');
  if(!star)return;
  const key=star.dataset.save,toggle=()=>favorites.has(key)?favorites.delete(key):favorites.add(key);
  toggle();
  try{localStorage.setItem(system+'.saved',JSON.stringify([...favorites]))}
  catch{toggle();return notify('Não foi possível salvar os favoritos neste navegador.')}
  $('rail').querySelector('[href="#favoritos"] small').textContent=fmt(favorites.size);
  notify(favorites.has(key)?'Adicionado aos favoritos':'Removido dos favoritos');
  if(location.hash.startsWith('#favoritos'))route();
  else for(const el of document.querySelectorAll('[data-save="'+CSS.escape(key)+'"]'))el.outerHTML=save(byId.get(key));
});
document.addEventListener('keydown',ev=>{
  if(document.querySelector('dialog[open]'))return;
  if(ev.key==='Tab'&&!$('veil').hidden){
    const tabs=[...$('rail').querySelectorAll('a,button')].filter(el=>el.getClientRects().length&&!el.disabled);
    if(ev.target===(ev.shiftKey?tabs[0]:tabs.at(-1))){
      ev.preventDefault();(ev.shiftKey?tabs.at(-1):tabs[0]).focus();
    }
  }
  if(ev.key==='Escape')hideMenu();
  if(ev.target.matches('input,select,textarea,[contenteditable]'))return;
  if(ev.key==='/'&&!main.classList.contains('item-open')){ev.preventDefault();$('query').focus()}
});
window.addEventListener('hashchange',route);
route();
