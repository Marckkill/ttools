const challenge=value=>{
  const [a,b=1]=String(value).replace(/^ND /,'').split('/');
  return a/b||0;
};
export const sizes=['Mínimo','Minúsculo','Pequeno','Médio','Grande','Enorme','Descomunal','Colossal','Variável'];
export const labels={
  arcane:'Arcana',divine:'Divina',weight:'Peso',speed:'Deslocamento',cost:'Custo',proficiency:'Talentos adicionais',symbol:'Símbolo sagrado',skills:'Perícias de classe',target:'Alvo ou área',resistance:'Resistência',code:'Número',
  name:'Nome',source:'Fonte',category:'Categoria',nd:'ND',family:'Tipo',size:'Tamanho',defense:'CA',hp:'PV',npc:'NPC',hasArt:'Ilustração',
  school:'Descritor',circle:'Círculo',execution:'Execução',reach:'Alcance',duration:'Duração',kind:'Tipo',base:'Classe base',
  price:'Preço',slots:'Espaços',damage:'Dano',group:'Grupo',training:'Treinada',armor:'Armadura',attr:'Atributo',
  initial:'PV iniciais',gain:'PV/nível',mana:'PM',bonus:'Atributos',positive:'Bônus',prereq:'Pré-requisitos',
  needs:'Pré-requisito',level:'Nível mín.',energy:'Energia',weapon:'Arma preferida',effect:'Efeito',penalty:'Penalidade',
  section:'Seção',page:'Pág.',benefits:'Benefícios',items:'Itens',chapter:'Capítulo'
};
// As larguras mínimas mantêm as colunas legíveis no modo compacto.
export const layout={
  ameacas:['nd:43 family:89 size:81 defense:62 hp:50','kind nd family size defense hp npc hasArt'],
  magias:['arcane:67 divine:60 school:112 execution:108 reach:86 duration:110','arcane divine school execution reach duration'],
  equipamentos:['kind:112 price:82 weight:70 damage:77 group:110','section kind group price weight damage'],
  talentos:['kind:123 level:83 prereq:210','kind level needs prereq'],
  tabelas:['code:74 section:165 page:53','section'],
  pericias:['attr:86 training:88 armor:95','kind training armor'],
  classes:['kind:103 base:101 attr:110 initial:91 gain:80 mana:115 proficiency:172','kind base attr initial gain mana'],
  racas:['bonus:225 size:87 speed:112','positive kind size speed'],
  deuses:['kind:156 weapon:138','kind weapon'],
  condicoes:['effect:235','effect penalty'],
  regras:['kind:105 chapter:162 page:60','section kind chapter']
};
export const ranges=new Set(['nd','defense','hp','price','initial','gain','level','slots','weight']);
export const searches=new Set(['mana','prereq','benefits','items','penalty']);
export function numberOf(value){
  const m=String(value).replace(/^T\$\s*/,'').match(/^[+]?([\d.]+(?:,\d+)?)/);
  return m?Number(m[1].replaceAll('.','').replace(',','.')):NaN;
}
export function fieldMatch(e,k,value,norm){
  if(!value)return true;
  const name=k.slice(0,-3);
  if(ranges.has(name)&&/Min$|Max$/.test(k)){
    const n=name==='nd'&&e[name]?challenge(e[name]):numberOf(e[name]);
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
  e.text||='';
  e.kind||='';
  e.section||=b?.chapters?.find(c=>c.start<=e.page&&e.page<=c.end)?.title;
  if(e.monster){
    const m=e.monster;
    e.hasArt=yes(e.image);
    e.nd=e.kind.replace(/^ND /,'');
    e.defense=m.defense;e.hp=m.hp;e.npc=yes(m.npc);
    e.family||='';e.size||='';
  }
  if(e.cat==='racas'){
    e.positive=attrs.filter(a=>new RegExp('[+]\\d+ '+a,'i').test(e.bonus));
    if(/à escolha/i.test(e.bonus))e.positive.push('À escolha');
  }
  if(e.cat==='regras')e.chapter=e.kind;
  if(e.cat==='magias')e.school=e.school||'';
  if(e.cat==='poderes'||e.cat==='talentos')e.needs=yes(e.prereq);
}
export function columnsFor(cat,section){
  if(cat==='equipamentos'&&section==='Recompensas')return [['name',145],['kind',143],['price',90],['page',55],['source',66]];
  const def=layout[cat];
  return def?[['name',145],...def[0].split(' ').map(pair=>{
    const [k,w]=pair.split(':');return [k,+w];
  }),['source',66]]:[['name',145],['category',96],['source',65]];
}
