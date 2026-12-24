import {attributes as names,points,modifier,abilityRoll,racialBonuses,raceRules,addSheet,matrices,estimate,classicND,number} from './regras-mesa.js';

export function createCharacterTools(ui){
  const {icon,portrait,t20,system,groups,byId,esc,notify,button,select,field,ref,cite,link,read,save,$,redraw}=ui;
  const p=points(t20),blank=v=>Array(6).fill(v);
  const costTable=groups.tabelas.find(e=>e.name==='Atributos');
  if(t20&&costTable){
    const rates=matrices(costTable)[0]?.slice(2);
    if(rates?.length===6)p.cost=rates.map(row=>number(row[1]));
  }
  const a=read('atributos',{name:'',mode:'points',race:'',base:blank(p.initial),bonus:blank(0),flex:[],log:[]});
  const races=groups.racas.slice().sort((x,y)=>x.name.localeCompare(y.name,'pt-BR'));
  const race=()=>byId.get(a.race);
  const variants=()=>raceRules(race(),t20);
  const rule=()=>variants()[a.variant||0]||'';
  const racial=()=>racialBonuses(rule(),t20);
  const sign=n=>n>0?'+'+n:String(n);
  const total=i=>+a.base[i]+Number(a.bonus[i])+(a.flex.includes(i)?racial().amount:0);
  const balance=()=>p.budget-a.base.reduce((sum,x)=>sum+(p.cost[x-p.min]??Infinity),0);
  const styles=[['points','Compra por pontos'],['4d6','4d6 · descartar o menor'],
    ...t20?[]:[['3d6','3d6'],['2d6','2d6 + 6'],['d20','1d20'],['elite','Conjunto de elite']],['manual','Manual']];
  let swapping=null;
  function clearSwap(){swapping=null}
  function stepper(i,choices){
    const name=names[i],value=a.base[i],cost=p.cost[value-p.min];
    const step=(dir,verb,sign,disabled)=>`<button type="button" data-do="${dir}:${i}" aria-label="${verb} ${name}" ${disabled?'disabled':''}>${icon(sign,14)}</button>`;
    return `<div class="tt-step">
      ${step('lower','Diminuir','minus',value<=p.min)}
      <label>${name}<select name="base${i}">${ui.options(choices,value)}</select><span aria-hidden="true">${value}</span></label>
      ${step('raise','Aumentar','plus',value>=p.min+p.cost.length-1)}
      <small>${cost} pt</small></div>`;
  }
  function attributes(){
    const buy=a.mode==='points',rolling=!buy&&a.mode!=='manual';
    const mods=racial(),remaining=mods.count-a.flex.length;
    const reroll=!t20&&rolling&&(a.base.reduce((v,x)=>v+modifier(x),0)<=0||Math.max(...a.base)<=13);
    const pointOptions=p.cost.map((cost,i)=>[i+p.min,(i+p.min)+' ('+cost+' pt)']);
    return `<div class="tt-split tt-build"><section class="tt-box tt-form"><h2>${icon('feather',18)}Personagem</h2>
      ${field('heroName','Nome',a.name,'placeholder="Ex. Lyra" maxlength="90"')}
      ${select('race','Raça',[['','Sem ajustes'],...races.map(e=>[e.key,e.name+' · '+ref(e)])],a.race)}
      ${variants().length>1?select('variant','Variação',variants().map((s,i)=>[i,s]),a.variant):''}
      ${select('method','Método',styles,a.mode)}
      ${buy?`<div class="tt-budget ${balance()<0?'tt-error':''}"><div class="tt-bar"><span>Pontos livres</span><strong>${balance()} / ${p.budget}</strong></div>
        <meter min="0" max="${p.budget}" value="${Math.max(0,Math.min(balance(),p.budget))}"></meter></div>`:rolling?button('generate',a.mode==='elite'?'Restaurar conjunto':'Rolar atributos','dice-5',true):''}
      ${race()?'<div class="tt-racial">'+link('racas/'+a.race,race().name,'book-open')+'<p>'+esc(rule()||'Confira o verbete e ajuste os bônus manualmente.')+'</p></div>':''}
      ${mods.count?`<div class="tt-tip" role="status">${icon(remaining?'sparkles':'check',16)}<span>${remaining?'Distribua mais '+remaining+' bônus de +'+mods.amount+' na coluna Raça.':'Bônus de raça distribuídos.'}</span></div>`:''}
      ${reroll?'<p>Você pode rolar novamente. A soma dos modificadores é 0 ou menos, ou o maior valor é 13 ou menos.</p>':''}
      </section>
      <div class="tt-stack"><section class="tt-box">
      <div class="tt-bar"><h2>${icon('dice-5',18)}Distribuição</h2>${button('reset-base','Reiniciar','history')}</div>
      <div class="tt-attrs ${swapping!==null?'tt-swapping':''}">
      <div><strong>Atributo</strong><strong>Base</strong><strong>Raça</strong><strong>Total</strong><strong>Trocar</strong></div>
      ${names.map((name,i)=>`<div class="${swapping===i?'tt-picked':''}">
        <b title="${name}">${icon(['sword','footprints','heart-pulse','book-open','eye','sparkles'][i],17)}<span>${name}</span><abbr>${name.slice(0,3).toUpperCase()}</abbr></b>
        ${buy?stepper(i,pointOptions):rolling?'<span class="tt-score">'+a.base[i]+'</span>':field('base'+i,name,a.base[i],'type="number"')}
        <div class="tt-bonus">${field('bonus'+i,'Ajuste de '+name,a.bonus[i],'type="number"')}
        ${mods.count&&mods.eligible[i]?`<label class="tt-flex" title="Bônus livre em ${name}"><input type="checkbox" aria-label="Bônus livre em ${name}" name="flex${i}" ${a.flex.includes(i)?'checked':remaining<=0?'disabled':''}><span>+${mods.amount}</span></label>`:''}</div>
        <strong id="total${i}">${score(i)}</strong>
        <button class="tt-btn tt-swap" type="button" aria-pressed="${swapping===i}" data-do="swap:${i}" aria-label="Trocar valor de ${name}" title="${swapping===i?'Cancelar troca':'Trocar valor de '+name}">${icon(swapping===i?'x':'arrow-up-down',16)}</button>
      </div>`).join('')}</div>
      ${swapping!==null?`<div class="tt-tip" role="status">${icon('arrow-up-down',17)}<span>Escolha outro atributo para trocar com ${names[swapping]}.</span>${button('cancel-swap','Cancelar')}</div>`:''}
      <div class="tt-commit">${link('ficha','Minhas fichas','feather')}${button('sheet','Criar ficha','plus',true)}</div>
      </section>
      ${a.log.length?'<details class="tt-box"><summary>Ver rolagens ('+a.log.length+')</summary><div class="tt-fields">'+a.log.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div></details>':''}
      </div></div>`;
  }
  function score(i){return t20?sign(total(i)):total(i)+' ('+sign(modifier(total(i)))+')'}
  function roll(){
    const {values,log}=abilityRoll(t20,a.mode);
    a.base=values;a.log=log;
  }
  function reset(){
    a.base=blank(p.initial);a.log=[];
    if(!['manual','points'].includes(a.mode))roll();
  }
  const params=groups.tabelas.filter(e=>e.name.startsWith('Parâmetros de Criaturas —')).sort((a,b)=>a.page-b.page);
  const calc=read('nd',{kind:t20?0:1,level:5,stats:t20?['','','','','','','','']:['','']});
  const labels=t20?['Ataque','Dano médio','Defesa','Resistência forte','Resistência média','Resistência fraca','PV','CD do efeito']:['PV','Classe de Armadura'];
  const kinds=t20?params.map((e,i)=>[i,e.name.split('— ')[1]]):['Poucas ou nenhuma','Típicas','Muitas ou poderosas (+1)','Excepcionais (+2)'].map((s,i)=>[i,s]);
  const calcFields=()=>labels.map((s,i)=>field('stat'+i,s,calc.stats[i],'type="number" placeholder="—"')).join('');
  function calculator(){
    return `<div class="tt-split tt-calc"><section class="tt-box tt-form"><h2>${icon('skull',19)}Perfil da criatura</h2>
      ${select('profile',t20?'Função':'Habilidades especiais',kinds,calc.kind)}
      ${t20?'':field('level','Nível da criatura',calc.level,'type="number" min="1"')}
      <div class="tt-fields">${calcFields()}</div>
      ${button('clear-nd','Limpar valores','history')}</section>
      <div class="tt-stack"><section id="estimate" class="tt-box" aria-live="polite">${report()}</section>
      <div class="tt-foot"><small>Estimativa para uma criatura. Considere efeitos especiais e a composição do grupo.</small>${link('encontros','Montar encontro','swords')}</div></div></div>`;
  }
  function rating(value,summary){
    return `<div class="tt-rating"><em>${esc(value)}</em><div><h2>ND estimado</h2><p>${esc(summary)}</p></div></div>`;
  }
  function report(){
    if(!t20){
      if(calc.level<1)return 'Informe um nível positivo.';
      const nd=classicND(+calc.level,calc.kind);
      const examples=groups.ameacas.filter(e=>e.monster&&Number(e.nd)===nd&&number(e.monster.hp)>0);
      const distance=e=>calc.stats.reduce((sum,v,i)=>sum+(v===''?0:Math.abs(number(i?e.monster.defense:e.monster.hp)-v)/Math.max(1,Math.abs(v))),0);
      examples.sort((a,b)=>distance(a)-distance(b));
      return `${rating(nd,'Nível '+calc.level+' '+['× 50%','× 80%','+ 1','+ 2'][calc.kind]+', arredondado ao inteiro mais próximo, mínimo 1.')}
        <h3>Comparação com o bestiário</h3>
        <p class="tt-dim">PV e CA ordenam as criaturas do mesmo ND por semelhança.</p>
        <div class="tt-examples">${examples.slice(0,5).map(e=>`<a href="#${esc(e.cat)}/${esc(e.key)}"><span class="tt-face">${portrait(e)}</span><b>${esc(e.name)}</b><span>${esc(e.monster.hp)} PV</span><span>CA ${esc(e.monster.defense)}</span>${icon('arrow-up-right',14)}</a>`).join('')||'Nenhuma criatura desse ND no bestiário.'}</div>
        <small>Manual de Criação de Monstros · p. 9</small>`;
    }
    const entry=params[calc.kind];
    if(!entry)return 'Tabela de parâmetros indisponível.';
    const [, ...rows]=matrices(entry)[0],guess=estimate(rows,calc.stats);
    return `${rating(guess?.row[1]||'—',guess?'Cada valor informado tem o mesmo peso na comparação com a tabela de '+kinds[calc.kind][1].toLowerCase()+'.':'Preencha uma ou mais estatísticas para comparar a criatura com os parâmetros de '+kinds[calc.kind][1].toLowerCase()+'.')}
      ${guess?`<table><thead><tr><th>Estatística</th><th>ND mais próximo</th><th>Base ND ${guess.row[1]}</th></tr></thead><tbody>
      ${guess.tests.map(({i,indexes})=>'<tr><td>'+labels[i]+'</td><td>'+indexes.map(k=>esc(rows[k][1])).join(' / ')+'</td><td>'+esc(guess.row[i+2])+'</td></tr>').join('')}</tbody></table>`:`<div class="tt-wait">${icon('shield',42)}<h3>Aguardando estatísticas</h3><p>Comece pelo ataque, a Defesa ou os PV.</p></div>`}
      <p class="tt-source">${link('tabelas/'+entry.key,'Ver parâmetros','book-open')} ${cite(entry)}</p>`;
  }
  function input(el){
    const {name,value}=el;
    if(name==='heroName'){a.name=value;save('atributos',a)}
    if(name==='level'||/^stat\d$/.test(name)){
      if(name==='level')calc.level=value;else calc.stats[+name.at(-1)]=value;
      save('nd',calc);$('#estimate').innerHTML=report();
    }
    if(el.type==='number'&&/^(base|bonus)\d$/.test(name)){
      const i=+name.at(-1);
      a[name.slice(0,-1)][i]=Number(value);$('#total'+i).textContent=score(i);save('atributos',a);
    }
  }
  function change(el){
    const {name,value}=el,i=+name.at(-1);
    if(name==='profile'){calc.kind=+value;save('nd',calc);redraw();return}
    if(name==='method'){a.mode=value;reset()}
    else if(name==='race'||name==='variant'){
      if(name==='race'){a.race=value;a.variant=0}else a.variant=+value;
      a.bonus=racial().fixed;a.flex=[];
    }
    else if(/^base\d$/.test(name)&&el.tagName==='SELECT')a.base[i]=+value;
    else if(/^flex\d$/.test(name))a.flex=el.checked?[...a.flex,i]:a.flex.filter(v=>v!==i);
    else return;
    clearSwap();save('atributos',a);redraw();
  }
  function act(cmd,arg){
    const i=Number(arg);
    if(cmd==='cancel-swap'&&swapping===null)return;
    if(cmd==='swap'){
      if(swapping===null)swapping=i;
      else{
        [a.base[i],a.base[swapping]]=[a.base[swapping],a.base[i]];
        clearSwap();
      }
    }else clearSwap();
    if(cmd==='lower'||cmd==='raise'){
      const next=a.base[i]+(cmd==='lower'?-1:1);
      if(a.mode!=='points'||p.cost[next-p.min]===undefined)return;
      a.base[i]=next;
    }
    if(cmd==='clear-nd'){calc.stats.fill('');calc.level=5;save('nd',calc);redraw();return}
    if(cmd==='generate')roll();
    if(cmd==='reset-base')reset();
    if(cmd==='sheet'){
      if(a.mode==='points'&&balance()<0)return notify('O custo excede os pontos disponíveis.');
      if(a.flex.length<racial().count)return notify('Escolha os bônus de raça restantes.');
      try{
        const key=system+'.fichas.v1';
        const data=JSON.parse(localStorage.getItem(key)||'{}');
        localStorage.setItem(key,JSON.stringify(addSheet(data,t20,a.name.trim()||'Novo personagem',race()?.name||'',names.map((_,i)=>total(i)))));
        location.hash='ficha';
      }catch{notify('Erro ao salvar. As fichas anteriores foram preservadas.')}
      return;
    }
    save('atributos',a);redraw();
    if(['lower','raise','swap'].includes(cmd))$('[data-do="'+cmd+':'+i+'"]')?.focus({preventScroll:true});
  }
  return {clearSwap,attributes,calculator,input,change,act};
}
