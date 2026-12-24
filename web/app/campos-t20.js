const challenge=value=>{
  const [a,b=1]=String(value).replace(/^ND /,'').split('/');
  return a/b||0;
};
export const sizes=['Minúsculo','Pequeno','Médio','Grande','Enorme','Colossal','Variável'];
export const labels={
  code:'Número',symbol:'Símbolo sagrado',skills:'Perícias',proficiency:'Proficiências',cost:'Custo',action:'Ação',target:'Alvo ou área',resistance:'Resistência',
  name:'Nome',source:'Fonte',category:'Categoria',nd:'ND',family:'Tipo',size:'Tamanho',defense:'Defesa',hp:'PV',npc:'NPC',
  school:'Escola',circle:'Círculo',execution:'Execução',reach:'Alcance',duration:'Duração',kind:'Tipo',base:'Classe base',
  price:'Preço',slots:'Espaços',damage:'Dano',group:'Grupo',training:'Treinada',armor:'Armadura',attr:'Atributo',
  initial:'PV iniciais',gain:'PV/nível',mana:'PM/nível',bonus:'Atributos',positive:'Bônus',prereq:'Pré-requisitos',
  needs:'Pré-requisito',level:'Nível mín.',energy:'Energia',weapon:'Arma preferida',effect:'Efeito',penalty:'Penalidade',
  section:'Seção',page:'Pág.',benefits:'Benefícios',items:'Itens',chapter:'Capítulo'
};
// As larguras mínimas mantêm as colunas legíveis no modo compacto.
export const layout={
  ameacas:['nd:43 family:89 size:81 defense:62 hp:50','kind family size defense hp npc'],
  magias:['circle:70 kind:74 school:102 execution:84 reach:66','circle kind school execution reach duration'],
  equipamentos:['kind:118 group:110 price:86 slots:74 damage:64','section kind group price slots damage'],
  tabelas:['code:74 section:165 page:53','section'],
  pericias:['attr:86 training:88 armor:95','kind training armor'],
  classes:['kind:103 base:101 initial:91 gain:80 mana:82','kind base initial gain mana'],
  racas:['bonus:265','positive kind'],
  poderes:['kind:112 level:86 prereq:195','kind level needs'],
  origens:['kind:92 benefits:180 items:130','kind benefits items'],
  deuses:['kind:106 energy:93 weapon:138','kind energy weapon'],
  condicoes:['effect:113 penalty:213','effect penalty'],
  regras:['kind:105 chapter:162 page:60','section kind chapter']
};
export const ranges=new Set(['defense','hp','price','initial','gain','mana','level','slots']);
export const searches=new Set(['benefits','items','penalty']);
export function numberOf(value){
  const m=String(value).replace(/^T\$\s*/,'').match(/^[+]?([\d.]+(?:,\d+)?)/);
  return m?Number(m[1].replaceAll('.','').replace(',','.')):NaN;
}
export function fieldMatch(e,k,value,norm){
  if(!value)return true;
  const name=k.slice(0,-3);
  if(ranges.has(name)&&/Min$|Max$/.test(k)){
    const n=numberOf(e[name]);
    return k.endsWith('Min')?n>=+value:n<=+value;
  }
  if(searches.has(k))return norm(String(e[k]||'')).includes(norm(value));
  if(Array.isArray(e[k]))return e[k].includes(value);
  return String(e[k]??'')===value;
}
export function fieldSort(key,a,b,sort){
  if(key==='nd')return challenge(a)-challenge(b);
  if(key==='size')return sizes.indexOf(a)-sizes.indexOf(b);
  if(ranges.has(key)||key==='page'){
    const x=numberOf(a),y=numberOf(b);
    if(Number.isFinite(x)&&Number.isFinite(y))return x-y;
  }
  return sort(a,b);
}
const attrs=['For','Des','Con','Int','Sab','Car'];
const yes=v=>v?'Sim':'Não';
export function prepare(e,b){
  const text=e.text||'',first=text.split('\n')[0],s=e.stats||{};
  const chapter=b?.chapters?.find(c=>c.start<=e.page&&e.page<=c.end)?.title;
  const section=chapter?.replace(/^(Capítulo \d+|Introdução): /,'');
  switch(e.cat){
    case 'ameacas':{
      const m=e.monster;
      if(!e.brew){
        // O tipo traz a família no começo e o tamanho no fim.
        e.family=m.type.split(' ')[0];
        e.size=m.type.split(' ').pop().replace('Média','Médio').replace('Pequena','Pequeno').replace('Minúscula','Minúsculo');
      }
      e.nd=e.kind.replace(/^ND /,'');
      e.defense=m.defense?.split(' ')[0];
      e.hp=m.hp;
      e.npc=yes(m.npc);
      break;
    }
    case 'classes':{
      const t=e.classStats||text;
      e.initial??=t.match(/começa com (\d+)/i)?.[1];
      e.gain??=t.match(/ganha (\d+) PV/i)?.[1];
      e.mana??=t.match(/Pontos de Mana\. (\d+)/i)?.[1];
      break;
    }
    case 'magias':
      for(const [key,label]of [['execution','Execução'],['reach','Alcance'],['duration','Duração']]){
        e[key]??=first.split(label+': ')[1]?.split(';')[0].replace(/\.$/,'');
      }
      break;
    case 'equipamentos':
      e.section||='Equipamento';
      Object.assign(e,{price:s['Preço'],slots:s['Espaços'],damage:s.Dano,group:s.Grupo});
      break;
    case 'pericias':
      e.attr=e.kind;e.training??=yes(first.includes('Treinada'));e.armor??=yes(first.includes('Armadura'));break;
    case 'condicoes':
      e.effect??=text.match(/ (Medo|Movimento|Mental|Sentidos|Metabolismo|Veneno|Cansaço|Metamorfose)\.$/)?.[1]||'Sem grupo';
      e.penalty??=text.split('. ')[0];break;
    case 'poderes':
      e.prereq||=text.match(/Pré-requisitos?:\s*(.+)/i)?.[1];
      e.needs=yes(e.prereq);e.level||=e.prereq?.match(/(\d+)º nível/)?.[1];break;
    case 'origens':
      e.benefits||=text.match(/Benefícios?\. (.*)/)?.[1];e.items||=text.match(/Itens\. (.*)/)?.[1];break;
    case 'racas':
      e.bonus||=first.split('. ')[0].replace(/\.$/,'');
      e.positive=attrs.filter(a=>new RegExp('\\b'+a+'\\S* \\+','i').test(e.bonus));
      if(/em (?:três|um|dois) atributos?/i.test(e.bonus))e.positive.push('À escolha');
      break;
    case 'regras':e.chapter||=section;e.section||='Outras regras';break;
  }
}
export function columnsFor(cat,section){
  if(cat==='equipamentos'&&section==='Recompensas')return [['name',145],['kind',143],['price',90],['page',55],['source',66]];
  const def=layout[cat];
  return def?[['name',145],...def[0].split(' ').map(pair=>{
    const [k,w]=pair.split(':');return [k,+w];
  }),['source',66]]:[['name',145],['category',96],['source',65]];
}
