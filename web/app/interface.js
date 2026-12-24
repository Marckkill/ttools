// Consulta sem sair do combate ou perder a posição na ficha.
export function quickSearch({system,icon,norm,esc,cats,groups,entries,byId,ref,openReference,hideMenu,pages,matches,favorites}){
  const rail=document.getElementById('rail');
  const shortcut=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';
  document.getElementById('nav').insertAdjacentHTML('afterend',`<button id="open-quick" aria-label="Busca rápida" title="Busca rápida" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k">${icon('search',16)}Busca rápida<kbd>${shortcut}</kbd></button>`);
  const dialog=document.createElement('dialog');
  dialog.id='quick';
  dialog.setAttribute('aria-label','Busca rápida');
  dialog.innerHTML=`<div class="quick-field">${icon('search',21)}
    <input autofocus type="text" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="quick-options" aria-autocomplete="list" aria-label="Buscar no compêndio e nas ferramentas" placeholder="Buscar registros e ferramentas…">
    <button aria-label="Fechar busca">${icon('x')}</button></div>
    <div id="quick-options" role="listbox" aria-label="Resultados"></div>
    <div class="quick-foot"><span role="status"></span><span>↑ ↓ Navegar　↵ Abrir　Esc Fechar</span></div>`;
  document.body.append(dialog);
  const input=dialog.querySelector('input'), list=dialog.querySelector('#quick-options');
  const storage=system+'.recentes';
  let items=[],selected=0,recent=[];
  try{
    const data=JSON.parse(localStorage.getItem(storage));
    if(Array.isArray(data))recent=data.filter(k=>byId.has(k)).slice(0,5);
  }catch{}
  function remember(key){
    recent=[key,...recent.filter(k=>k!==key)].slice(0,5);
    try{localStorage.setItem(storage,JSON.stringify(recent))}catch{}
  }
  const destinations=[
    ['busca','Compêndio','library'],['favoritos','Favoritos','bookmark'],['homebrew','Homebrew','wand-sparkles'],
    ['ficha','Ficha de personagem','feather'],['encontros','Encontros','swords'],...pages,
    ...Object.entries(cats).filter(([key])=>groups[key]?.length).map(([key,v])=>[key,...v])
  ].map(([route,name,symbol])=>({route,name,symbol,slug:norm(name)}));
  function highlight(index){
    if(!items.length)return;
    list.children[selected]?.setAttribute('aria-selected','false');
    selected=(index+items.length)%items.length;
    const option=list.children[selected];
    input.setAttribute('aria-activedescendant',option.id);
    option.setAttribute('aria-selected','true');
    option.scrollIntoView({block:'nearest'});
  }
  function draw(){
    const q=norm(input.value);
    const saved=[...favorites].filter(k=>byId.has(k)&&!recent.includes(k)).slice(-5).reverse();
    items=q?matches([...destinations,...entries],q).slice(0,40)
      :[...recent.map(k=>byId.get(k)),...saved.map(k=>byId.get(k)),...destinations.slice(0,5+pages.length)];
    input.removeAttribute('aria-activedescendant');
    list.innerHTML=items.map((e,i)=>{
      const [label,symbol]=e.route?[cats[e.route]?'Categoria':'Atalho',e.symbol]:cats[e.cat];
      const meta=e.route?label:label+' · '+ref(e);
      const mark=e.route?'arrow-right':favorites.has(e.key)?'bookmark':!q?'history':'eye';
      return `<div id="quick-${i}" role="option" aria-selected="false" data-index="${i}">
        ${icon(symbol)}<div><strong>${esc(e.name)}</strong><small>${esc(meta)}</small></div>${icon(mark,16)}</div>`;
    }).join('')||'<p>Nenhum resultado. Tente outro nome.</p>';
    dialog.querySelector('[role=status]').textContent=q?(items.length===40?'Primeiros 40 resultados':items.length===1?'1 resultado':items.length+' resultados'):[recent.length?'Recentes':'',saved.length?'Favoritos':'','Atalhos'].filter(Boolean).join(' · ');
    list.scrollTop=0;
    highlight(0);
  }
  function choose(i){
    const e=items[i];
    if(!e)return;
    dialog.close();
    if(e.route)location.hash=e.route;
    else{remember(e.key);openReference(e.key)}
  }
  function open(){
    if(document.querySelector('dialog[open]'))return;
    if(rail.classList.contains('open')){hideMenu();document.getElementById('menu').focus()}
    input.value='';
    dialog.showModal();
    draw();
    input.focus();
  }
  document.getElementById('open-quick').onclick=open;
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    const row=e.target.closest('[data-index]');
    if(row)choose(+row.dataset.index);
    else if(e.target===dialog)dialog.close();
  };
  input.oninput=draw;
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();choose(selected)}
    if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();highlight(selected+(e.key==='ArrowUp'?-1:1))}
  };
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();
      if(dialog.open)input.select();else open();
    }
  });
  window.addEventListener('hashchange',()=>dialog.close());
  return remember;
}

export function emptyList(icon,favorites,custom){
  const [symbol,title,text,action]=favorites?
    ['bookmark','Seus favoritos ficam aqui','Use o marcador ao lado de um registro para encontrá-lo aqui depois.','<a href="#busca">Explorar compêndio '+icon('arrow-right',16)+'</a>']:
    custom?['wand-sparkles','Crie sua coleção','Adicione um registro próprio ou importe uma coleção de homebrew.',
      '<button data-brew="new" data-cat="">'+icon('plus',16)+'Criar registro</button><button data-brew="import">Importar</button>']:
    ['search','Nenhum registro encontrado','Tente outro nome ou remova alguns filtros.','<button id="clear-search">'+icon('x',16)+'Limpar busca e filtros</button>'];
  return `<div class="blank-list">${icon(symbol,32)}<h2>${title}</h2><p class="muted">${text}</p><div>${action}</div></div>`;
}

