// Peças da interface B, comuns aos dois sistemas.
const bands=[['até 1',0,1],['2–4',2,4],['5–9',5,9],['10+',10,Infinity]];
export function level(nd){
  const s=String(nd??'').replace(/^ND /,'');
  if(/^S/.test(s))return 99;
  const m=s.match(/^(\d+)(?:\/(\d+))?/);
  return m?m[1]/(m[2]||1):null;
}
export function inBand(e,name){
  const band=bands.find(b=>b[0]===name);
  if(!band)return true;
  const n=level(e.nd);
  return n!=null&&n>=band[1]&&n<=band[2];
}
// Filtros à vista. Os demais ficam em Filtros.
const chipFields={ameacas:['family'],magias:['circle','kind','school'],equipamentos:['group','kind'],talentos:['kind'],
  poderes:['kind','base'],classes:['kind'],racas:['kind'],origens:['kind'],deuses:['kind'],condicoes:['effect'],
  pericias:['kind'],favoritos:['cat'],homebrew:['cat']};

// Ícones da barra lateral. Os desenhados aqui não têm símbolo próprio em icons.svg.
const symbols={ficha:'feather',escudo:'shield',tesouro:'crown',busca:'library',ameacas:'skull',magias:'sparkles',equipamentos:'backpack',
  poderes:'flame',talentos:'star',combate:'swords',rolaveis:'list',atributos:'dice-5',referencia:'book-marked',racas:'users',condicoes:'heart-pulse',deuses:'sun',
  origens:'compass',pericias:'footprints',regras:'book-open',tabelas:'scroll-text',favoritos:'bookmark',homebrew:'wand-sparkles'};
const drawn={encontros:'<path d="M5 22V3M5 4h14l-3.5 4.5L19 13H5"/>',classes:'<circle cx="12" cy="15" r="6"/><path d="M8.2 10.3 4 3h5l3 5.5L15 3h5l-4.2 7.3"/>',
  calculadora:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M8 19h4M16 15v4"/>'};

export function createB({t20,icon,esc,fmt}){
  const store=(t20?'t20':'trpg')+'.galeria';
  let wanted=false;
  try{wanted=localStorage.getItem(store)==='1'}catch{}
  // A imagem de um verbete é o campo image, relativo à pasta data do sistema.
  const art=e=>/^[\w./-]+$/.test(e.image||'')?{src:'data/'+e.image,open:'data-figure="'+esc(e.key)+'"'}:null;
  function banner(e){
    const a=art(e);
    if(!a)return '';
    const alt='Ilustração de '+esc(e.name);
    return `<button type="button" class="b-art" ${a.open} aria-label="Ampliar ${alt}"><img src="${esc(a.src)}" alt="${alt}" decoding="async"></button>`;
  }
  const grid='<svg class="icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>';
  const counts={combate:'<small id="fight-count"></small>',encontros:'<small id="enc-count" hidden></small>'};
  const item=(key,name,count)=>`<a href="#${key}" title="${name}">${drawn[key]?`<svg class="icon" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">${drawn[key]}</svg>`:icon(symbols[key],17)}<span>${name}</span>${count===undefined?counts[key]||'':'<small>'+fmt(count)+'</small>'}</a>`;
  // Com pouca arte a galeria esconderia quase tudo.
  const illustrated=list=>list.filter(art).length>=Math.max(1,list.length*.2);
  const toggle=list=>!illustrated(list)?'':`<div class="b-view" role="group" aria-label="Exibição">
    <button type="button" data-view-as="" title="Lista" aria-label="Lista" aria-pressed="${!wanted}">${icon('list',18)}</button>
    <button type="button" data-view-as="1" title="Galeria" aria-label="Galeria" aria-pressed="${wanted}">${grid}</button></div>`;
  function setView(on){
    wanted=on;
    try{localStorage.setItem(store,on?'1':'')}catch{}
  }
  const card=(e,href,sub)=>`<div class="b-card" data-entry="${esc(e.key)}"><a href="${esc(href)}">
    <img src="${esc(art(e).src)}" alt="" loading="lazy" decoding="async"><strong>${esc(e.name)}</strong><small>${esc(sub)}</small></a></div>`;
  function chips(cat,list,fields,label){
    const out=cat==='ameacas'?bands.map(([name])=>chip('faixa',name,'ND '+name)):[];
    for(const k of chipFields[cat]||['cat']){
      if(!fields.includes(k))continue;
      const counts=new Map();
      for(const e of list)for(const v of [e[k]].flat())if(v&&v!=='—')counts.set(v,(counts.get(v)||0)+1);
      if(counts.size<2)continue;
      const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,7).map(c=>c[0]);
      if(k==='circle')top.sort();
      if(out.length)out.push('<i></i>');
      out.push(...top.map(v=>chip(k,v,label(k,v))));
    }
    return out.join('');
  }
  const chip=(k,v,text)=>`<button type="button" data-chip="${k}" data-value="${esc(v)}" aria-pressed="false">${esc(text)}</button>`;
  // Recolher a barra lateral.
  const slim=document.getElementById('b-slim');
  function fold(on){
    document.documentElement.classList.toggle('b-slim',on);
    slim.title=on?'Expandir':'Recolher';
    slim.setAttribute('aria-label',slim.title+' barra lateral');
    slim.setAttribute('aria-expanded',!on);
  }
  slim.innerHTML=icon('panel-left',18);
  try{fold(localStorage.getItem('tt.lateral')==='1')}catch{fold(false)}
  slim.onclick=()=>{
    const on=!document.documentElement.classList.contains('b-slim');
    fold(on);
    try{localStorage.setItem('tt.lateral',on?'1':'')}catch{}
    window.dispatchEvent(new Event('resize'));
  };
  // Linha entre a lista e o registro: arrastar, setas do teclado ou dois cliques para voltar ao padrão.
  const root=document.documentElement,split=document.createElement('div');
  split.id='b-split';split.tabIndex=0;
  split.setAttribute('role','separator');
  split.setAttribute('aria-orientation','vertical');
  split.setAttribute('aria-label','Largura do registro');
  const span=()=>innerWidth+root.className+root.style.getPropertyValue('--side-set');
  const now=()=>Math.round(document.getElementById('detail').getBoundingClientRect().width);
  function setSide(px){
    if(px)root.style.setProperty('--side-set',Math.round(px)+'px');else root.style.removeProperty('--side-set');
  }
  function keep(){
    const set=root.style.getPropertyValue('--side-set')&&now();
    // Guarda a largura que coube, não a pedida.
    setSide(set);
    try{set?localStorage.setItem('tt.registro',set):localStorage.removeItem('tt.registro')}catch{}
    window.dispatchEvent(new Event('resize'));
  }
  try{setSide(+localStorage.getItem('tt.registro'))}catch{}
  split.onpointerdown=ev=>{
    if(ev.button)return;
    const from=ev.clientX,width=now();
    split.setPointerCapture(ev.pointerId);
    split.onpointermove=e=>setSide(width+from-e.clientX);
    split.onlostpointercapture=()=>{
      split.onpointermove=split.onlostpointercapture=null;
      if(now()!==width)keep();
    };
  };
  split.ondblclick=()=>{setSide(0);keep()};
  split.onkeydown=ev=>{
    const step={ArrowLeft:20,ArrowRight:-20}[ev.key];
    if(step){ev.preventDefault();setSide(now()+step);keep()}
  };
  document.body.append(split);
  return {item,span,art,banner,toggle,setView,gallery:list=>wanted&&illustrated(list),card,chips};
}
