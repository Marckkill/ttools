import {die,draw,number} from './regras-mesa.js';

export function lootTables(all,t20){
  return all.filter(t=>t.entry.page>=(t20?334:247));
}
function quantity(expr,random){
  const [,n,d,add,factor]=expr.replaceAll('.','').match(/^(\d+)(?:d(\d+))?(?:\+(\d+))?(?:x(\d+))?/i)||[];
  const rolled=d?Array.from({length:+n},()=>random(+d)).reduce((a,b)=>a+b,0):+n;
  return (rolled+Number(add||0))*Number(factor||1);
}
const fmt=n=>n.toLocaleString('pt-BR');
const tiers=['Menor','Médio','Maior'];
const accessories=['Acessórios Menores','Acessórios Médios','Acessórios Maiores'];
export function treasure(tables,t20,level,mode='Padrão',random=die){
  const primary=tables.filter(b=>b.level===String(level)&&b.entry.name.startsWith('Tesouro por Nível'));
  if(mode==='Nenhum')return [];
  if(primary.length!==2)throw Error('ND sem duas colunas completas.');
  const times=t20&&mode==='Dobro'?2:1;
  const groups=[];
  for(let i=0;i<times;i++)for(const b of primary){
    const roll=draw(b,0,random),what=roll.cells[0],lines=[];
    const group={title:b.label,what,roll:roll.raw,lines,trace:[],copies:!t20?({Dobro:2,Triplo:3}[mode]||1):1};
    groups.push(group);
    if(what==='—')continue;
    const bonus=what.includes('+%')?20:0;
    const half=mode==='Metade'&&b===primary[0];
    const pick=(name,label,extra=0)=>{
      const tab=tables.find(t=>t.entry.name===name&&(!label||t.label===label));
      if(!tab)throw Error('Falta a tabela '+name+' '+(label||''));
      const result=draw(tab,extra,random);
      group.trace.push(name+' · '+(label?label+' · ':'')+result.raw+(extra?' + '+extra+' → '+result.value:''));
      return result.cells;
    };
    const count=()=>quantity(what,random);
    if(/\sP[OCPL]\b|\sT\$/.test(what)){
      lines.push(fmt(count()/(half?2:1))+' '+what.split(' ').at(-1));
      continue;
    }
    const tier=/menor/i.test(what)?0:/médi/i.test(what)?1:2;
    if(/riqueza|gema|obras? de arte/.test(what)){
      const n=count();
      for(let j=0;j<n;j++){
        const [expr,example]=t20?pick('Riquezas',['Menor','Média','Maior'][tier],bonus):pick(what.includes('gema')?'Gemas':'Obras de arte');
        const val=quantity(expr,random)/(half?2:1);
        lines.push(fmt(val)+(t20?' T$':' PO')+' · '+example.split(';')[0].replace(/\s*\([\d/]+\)\.?$/,''));
      }
    }else if(/diverso/i.test(what))lines.push(pick('Itens Diversos')[0]);
    else if(t20&&/poç/.test(what)){
      const n=count();
      for(let j=0;j<n;j++)lines.push(pick('Poções',null,bonus).join(' · '));
    }else if(t20)t20Equipment(group,pick,tier,random);
    else classicEquipment(group,pick,tier,random);
  }
  return groups;
}
function t20Equipment(group,pick,tier,random){
  const magic=group.what.startsWith('Mágico');
  const kinds=['Arma','Armadura',magic?'Acessório':'Esotérico'];
  const kindsByDie=magic?[0,0,1,2,2,2]:[0,0,0,1,1,2];
  const rolls=Array.from({length:group.what.includes('2D')?2:1},()=>random(6));
  group.trace.push('Tipo · '+rolls.join(' ou '));
  // Keep both candidates in the saved history until the GM chooses one.
  group.options=[...new Set(rolls.map(r=>kindsByDie[r-1]))].map(kind=>{
    if(kind===2&&magic)return pick(accessories[tier]).join(' · ');
    const base=pick('Equipamento',kinds[kind])[0],extras=[];
    let slots=magic?tier+1:number(group.what);
    for(let attempt=0;slots>0&&attempt<60;attempt++){
      let effect=magic?pick(kind?'Armaduras & Escudos Mágicos':'Armas Mágicas')[0]:
        pick('Itens Superiores',['Armas','Armaduras/Escudos','Esotéricos'][kind])[0];
      if(effect.includes('específic'))return pick(kind?'Armaduras & Escudos Específicos':'Armas Específicas').join(' · ');
      const cost=effect.includes('¹')?2:1;
      if(cost>slots||extras.includes(effect))continue;
      if(effect.includes('²')){
        if(extras.some(v=>v.includes('Material especial')))continue;
        effect='Material especial ('+['adamante','gelo eterno','mitral'][random(3)-1]+')';
      }
      extras.push(effect);
      slots-=cost;
    }
    if(slots)extras.push('Escolher na mesa × '+slots);
    return [base,...extras].join(' · ').replaceAll('¹',' (2 melhorias)');
  });
  if(group.options.length===1)group.lines.push(group.options.pop());
}
function classicEquipment(group,pick,tier,random){
  const {lines,what}=group, magic=what.includes('mágico'),grade=tiers[tier];
  const kind=magic?pick('Tipo de item mágico',grade)[0]:what.startsWith('Armadura')?'Armaduras e Escudos':'Armas';
  if(kind==='Acessórios')return lines.push(pick(accessories[tier]).join(' · '));
  if(kind==='Pergaminhos'){
    const [type,price]=pick(kind,grade);
    const name='Pergaminhos '+(type.includes('arcana')?'Arcanos':'Divinos')+' de '+number(type)+'º nível';
    let spell;
    for(let j=0;j<30;j++){
      spell=pick(name)[0];
      if(!spell.includes('Sem faixa'))break;
    }
    return lines.push(type+' · '+spell+' · '+price);
  }
  if(!['Armas','Armaduras e Escudos'].includes(kind))return lines.push(kind+' · '+pick(kind,grade).join(' · '));
  const weapon=kind==='Armas';
  let base=pick(kind)[0];
  if(base.startsWith('Munição'))base=pick('Munição')[0];
  const size=random(100),parts=[base,size<=30?'Pequeno':size<=90?'Médio':'Tamanho à escolha'];
  if(what.includes('obra-prima'))parts.push('Obra-prima');
  if(what.includes('material especial'))parts.push(pick('Materiais Especiais')[0]);
  if(magic){
    const shield=base.startsWith('Escudo');
    const ranged=/Arco|Azagaia|Besta|Chicote de arremesso|Funda|Mosquete|Pistola|Shuriken|Rede|x50/.test(base);
    const power=weapon?ranged?'À distância':'Corpo a corpo':shield?'Escudo':'Armadura';
    for(let j=0;j<24;j++){
      const [result]=pick(weapon?'Armas Mágicas':'Armaduras e Escudos Mágicos',grade);
      if(result.includes('específic')){
        const special=pick(weapon?'Armas Específicas':shield?'Escudos Específicos':'Armaduras Específicas',grade);
        parts[0]=special.join(' · ');
        break;
      }
      if(!result.startsWith('Poder')){parts.push(result);break}
      const effect=pick('Poder especial · '+power,grade).join(' ');
      if(!parts.includes(effect))parts.push(effect);
    }
  }
  lines.push(parts.join(' · '));
}
