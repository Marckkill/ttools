// Leva verbetes do compêndio para a ficha. O que cada escolha preencheu fica anotado em v.compendio,
// para trocar de raça ou classe sem deixar sobras e para acompanhar o nível.
import {attributes,racialBonuses,raceRules,modifier,points} from './regras-mesa.js';

const bare=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
const int=v=>Number(String(v??'').replace(/[−–]/g,'-').replace(',','.'))||0;
const signed=n=>n>0?'+'+n:String(n);
const body=e=>[e.text,e.classStats,...(e.blocks||[])].filter(t=>typeof t==='string').join('\n');
// Vírgulas dentro de parênteses não separam itens.
const pieces=text=>text.split(/,\s*(?![^(]*\))/).map(s=>s.trim().replace(/(?<!\.)\.$/,'')).filter(s=>s&&!/^[—–-]$/.test(s));
const sizes=['Minúsculo','Pequeno','Médio','Grande','Enorme','Colossal'];
// Ficha do sistema trpg. Total da perícia: [graduações, modificador, outros, atributo, penalidade de armadura, só treinada].
const tests={39:[37,47,38,1,36],48:[49,50,51,5,0,1],161:[59,61,62,0,58],63:[64,65,66,5],67:[68,60,69,5],70:[71,72,96,1],97:[74,75,99,3,0,1],
  104:[105,106,107,3,0,1],110:[112,113,114,4],111:[115,116,117,5],123:[125,126,127,5],162:[76,131,129,1,128],130:[132,133,134,3,0,1],
  141:[142,143,144,1],164:[150,151,152,5],165:[153,154,155,4],163:[167,168,169,1,170,1],177:[178,179,180,5],181:[182,183,184,3],
  197:[190,191,198,3],199:[200,201,202,4],226:[206,207,227,4]};
// Tamanho: [CA e ataque, Furtividade].
const bulk={minimo:[2,8],pequeno:[1,4],grande:[-1,-4],enorme:[-2,-8],descomunal:[-4,-12],colossal:[-8,-16]};
const small=/^(d[aeo]s?|e|o|a|em|n[ao]|com|como|mas|não|sem|por|para)$/i;
// Texto de homebrew em que a habilidade abre o parágrafo sem marcação.
const heading=line=>{
  const name=line.match(/^\*\*(.+?)\.?\*\*/)?.[1]||line.match(/^([A-ZÀ-Ú][^.,]{2,45})\. \S/)?.[1];
  return name&&!/^(longevidade|devot|devoç)/i.test(name)&&name.replace(/\(.*?\)/g,'').split(/\s+/).every(w=>!w||small.test(w)||/^[^a-zà-ú]/.test(w))?name:'';
};

export function raceAbilities(e,t20,rule=''){
  const text=e.traits?.join('\n')||body(e);
  if(t20){
    const variant=rule.match(/\(([^)]+)\)$/)?.[1];
    const names=e.traits||text.split(/\n#{2,}/)[0].split('\n').slice(e.blocks?.length?0:1).map(heading).filter(Boolean);
    const others=raceRules(e,true).map(r=>r.match(/\(([^)]+)\)$/)?.[1]).filter(x=>x&&x!==variant);
    return names.filter(n=>!others.some(x=>n.includes('('+x+')')));
  }
  if(e.traits)return e.traits;
  return [...new Set((text.split(/Traços Raciais/i)[1]||text).split('\n').filter(l=>/^(?:[•-]\s|\*\*)/.test(l)).slice(1)
    .map(l=>l.replace(/^[•-]\s*/,'').replace(/\*\*/g,'').split(/[.:](?:\s|$)/)[0].trim()).filter(l=>l&&!/^(tamanho|deslocamento)/i.test(l)))];
}
// Habilidades até o nível: a versão mais nova de cada uma, sem os poderes que o jogador escolhe à parte.
export function classAbilities(rows,level){
  const got=new Map();
  for(const [n,text] of rows){
    if(parseInt(n)>level)continue;
    for(const name of pieces(text||'')){
      const plain=name.replace(/^\d+º\s*/,''),key=bare(plain.replace(/\s*(?:[(+–-]\s*\S*\d|\d).*$/,''))||bare(plain);
      if(!/^poder d[eo]/i.test(name))got.set(key,name);
    }
  }
  return [...got.values()];
}
export function classRules(e,base,t20,names){
  const own=body(e),root=base?body(base):'',find=re=>own.match(re)||root.match(re);
  const listed=text=>names.map(n=>[bare(text).indexOf(bare(n)),n]).filter(([at])=>at>=0).sort((a,b)=>a[0]-b[0]).map(([,n])=>n);
  const ready=e.rules||base?.rules;
  if(t20&&ready)return ready;
  if(!t20){
    const mana=find(/pontos de magia[^.]*igual a (\d+) \+ (?:seu )?modificador de (\S+?)\.\s*Cada vez[^.]*recebe (\d+) PM/i);
    const options=listed(e.skills||'').length>1?listed(e.skills):listed(base?.skills||'');
    return {hp:[+(e.initial||base?.initial)||0,+(e.gain||base?.gain)||0],mana:ready?.mana||mana&&{first:+mana[1],attr:attributes.indexOf(mana[2]),gain:+mana[3]},
      fixed:[],either:[],count:ready?.trained||+(find(/Treinadas\s*(\d+) \+/i)?.[1]||0),options};
  }
  const hp=find(/com (\d+) pontos de\s+vida[^.]*?ganha (\d+) PV/i),mana=find(/Mana\.\**\s*(\d+) PM por\s+nível/i);
  const [,set='',count=0,options='']=find(/Per[ií]cias\.\**\s*([^.]*?),?\s+mais\s+(\d+)\s+a\s+sua\s+escolha\s+entre\s+([^.]*)/i)||[];
  const parts=set.split(/,|\se\s/).map(p=>[p,listed(p)]);
  return {hp:hp?[+hp[1],+hp[2]]:[0,0],mana:mana&&{gain:+mana[1]},fixed:parts.filter(([p])=>!/\sou\s/.test(p)).flatMap(([,n])=>n),
    either:parts.filter(([p])=>/\sou\s/.test(p)).map(([,n])=>n),count:+count,options:listed(options)};
}
export function originRules(e,names){
  if(e.rules)return e.rules;
  const text=e.text||'',gift=text.match(/Benefícios?\.\s*([^\n]*)/)?.[1]||'';
  const [,skills,powers]=gift.match(/^(.*?) \(perícias?\);\s*(.*?)(?: \(poder(?:es)?\)|,?\s*$)/)||[];
  const items=pieces(text.match(/Itens?\.\s*([^\n]*)/)?.[1]||'');
  if(skills)return {skills:pieces(skills),powers:pieces(powers),items,fixed:[],gift:''};
  const trained=gift.match(new RegExp('treinad[oa]s? em ((?:(?:,\\s*|\\s+e\\s+)?(?:'+names.join('|')+')(?: \\([^)]*\\))?)+)'))?.[1]||'';
  return {skills:[],powers:[],items,fixed:trained?trained.split(/,\s*|\s+e\s+/).filter(Boolean):[],gift};
}

export function creator({t20,m,groups,calculate}){
  const all=['racas','classes','origens','deuses','tabelas'].flatMap(c=>groups[c]||[]);
  const entry=key=>all.find(e=>e.key===key);
  const base=e=>e.base&&groups.classes.find(c=>c.name===e.base&&c!==e);
  const trainable=[...m.skills,...t20?[]:[{name:'Iniciativa',trained:216,total:141}]];
  const names=[...new Set(trainable.map(s=>s.name))].filter(n=>n!=='Outra');
  const field={raca:m.race,classe:m.job,origem:'Origem',deus:t20?'Divindade':9};
  const score=t20?attributes.map(a=>'mod'+a.slice(0,3)):[12,14,28,30,40,52];
  const at=Object.fromEntries(m.lists);
  const spots=t20?{raca:['Habilidades de Raça e Origem'],origem:['Habilidades de Raça e Origem'],classe:['Habilidades de classe e poderes'],
    poder:['Habilidades de classe e poderes'],magia:['Magias'],item:['item1','item2']}:
    {raca:[247,249,252,255,258,262,265,268,271,274],classe:[259,250,253,256,260,263,266,269,272,275,248,251,254,257,261,264,267,270,273,276],
      item:at.Equipamento,talento:at.Talentos,magia:at.Magias};
  spots.poder??=spots.classe;
  const circles=t20?null:[0,1,2,3,4,5].map(i=>[340,341,342].map(k=>k+3*i)).concat([[358,359],[361,364],[375,376],[377,378]]);
  const notes=v=>{try{return JSON.parse(v.compendio)||{}}catch{return {}}};
  const keep=(v,n)=>{v.compendio=JSON.stringify(n)};
  const mod=(v,i)=>t20?int(v[score[i]]):v[score[i]+1]?int(v[score[i]+1]):v[score[i]]?modifier(int(v[score[i]])):0;
  const level=v=>t20?int(v.nivel):+(String(v[m.job]||'').match(/\d+/)?.[0]||0);

  const lines=(v,k)=>t20?String(v[k]||'').split('\n'):[String(v[k]||'')];
  const has=(v,keys,text)=>keys.some(k=>lines(v,k).includes(text));
  function swap(v,keys,text,next){
    const k=keys.find(k=>lines(v,k).includes(text));
    if(k===undefined)return false;
    v[k]=lines(v,k).flatMap(l=>l!==text?[l]:next?[next]:[]).join('\n');
    return true;
  }
  function put(v,keys,text){
    if(t20){v[keys[0]]=[v[keys[0]],text].filter(Boolean).join('\n');return true}
    const k=keys.find(k=>!v[k]);
    if(k===undefined)return false;
    v[k]=text;return true;
  }
  function rewrite(v,keys,old,now){
    // Linhas que o jogador já reescreveu ou apagou ficam como estão.
    if(old.length&&!old.some(x=>has(v,keys,x)))return now;
    const gone=old.filter(x=>!now.includes(x));
    for(const x of now.filter(x=>!old.includes(x))){
      let done=false;
      while(!done&&gone.length)done=swap(v,keys,gone.shift(),x);
      if(!done)put(v,keys,x);
    }
    for(const x of gone)swap(v,keys,x);
    return now;
  }
  function shift(v,mods,dir){
    mods?.forEach((n,i)=>{
      if(!n)return;
      const total=(v[score[i]]?int(v[score[i]]):t20?0:10)+dir*n;
      v[score[i]]=String(total);
      if(!t20)v[score[i]+1]=signed(modifier(total));
    });
  }
  function train(v,name){
    const plain=name.replace(/ \(.*/,''),spec=name.match(/\((.*)\)/)?.[1];
    const same=trainable.filter(s=>bare(s.name)===bare(plain)),free=same.find(s=>!v[s.trained]);
    if(!free||same.length>1&&!spec&&free!==same[0])return [];
    v[free.trained]=true;
    if(spec&&free.spec&&!v[free.spec]){v[free.spec]=spec;return [free.trained,free.spec]}
    return [free.trained];
  }
  function undo(v,slot,n=notes(v)){
    const old=n[slot];
    if(!old)return;
    shift(v,old.mods,-1);
    for(const k of old.trained||[])v[k]=typeof v[k]==='boolean'?false:'';
    for(const [k,x,blank] of old.set||[])if(v[k]===x)v[k]=blank;
    for(const x of old.lines||[])swap(v,spots[slot],x);
    for(const x of old.items||[])swap(v,spots.item,x);
    delete n[slot];
    keep(v,n);
  }
  function progress(e){
    if(t20)return String(e.progression||base(e)?.progression||'').split('\n').slice(2).map(l=>l.split('|').slice(1,3).map(s=>s.trim()));
    const [head,...rows]=(entry(e.progression)||entry(base(e)?.progression))?.matrix||[[]];
    const i=head.findIndex(h=>/habil/i.test(h));
    return i<0?[]:rows.map(r=>[r[0],r[i]]);
  }
  const wanted=(v,e)=>{
    const got=classAbilities(progress(e),level(v)||1);
    return t20?got.length?[e.name+': '+got.join(', ')]:[]:got;
  };

  // O que o jogador ainda precisa decidir depois de escolher o verbete.
  function choices(v,slot,e,rule){
    if(slot==='raca'){
      const r=racialBonuses(rule,t20);
      return r.count?[{id:'attrs',name:'Atributos '+signed(r.amount),count:r.count,options:attributes.filter((_,i)=>r.eligible[i])}]:[];
    }
    if(slot==='classe'){
      const r=classRules(e,base(e),t20,names),bonus=Math.max(0,mod(v,3)),count=r.count+(t20?0:bonus);
      return [...r.either.map(options=>({id:'skills',name:'Perícia',count:1,options})),
        ...count&&r.options.length?[{id:'skills',name:'Perícias',count,options:r.options}]:[],
        ...t20&&bonus?[{id:'skills',name:'Inteligência',count:bonus,options:names.filter(x=>!r.fixed.includes(x))}]:[]];
    }
    if(slot==='origem'){
      const r=originRules(e,names);
      return r.skills.length?[{id:'gifts',name:'Benefícios',count:2,options:[...r.skills,...r.powers]}]:[];
    }
    return [];
  }
  // Devolve o que não coube.
  function take(v,slot,e,{rule='',attrs=[],skills=[],gifts=[]}={}){
    undo(v,slot);
    const n=notes(v),mine=n[slot]={key:e.key,rule,trained:[],set:[],lines:[],items:[]},missed=[];
    const set=(k,x,blank='')=>{if(x&&(!v[k]||v[k]===blank)){v[k]=x;mine.set.push([k,x,blank])}};
    const write=(keys,into,list)=>list.forEach(x=>put(v,keys,x)?into.push(x):missed.push(x));
    let learn=skills;
    if(slot==='classe'){
      const lv=level(v)||1;
      v[m.job]=t20?e.name:e.name+' '+lv;
      if(t20)v.nivel=String(lv);
      learn=[...classRules(e,base(e),t20,names).fixed,...skills];
      write(spots.classe,mine.lines,wanted(v,e));
    }else v[field[slot]]=slot==='deus'?e.name.split(',')[0]:e.name;
    if(slot==='raca'){
      const r=racialBonuses(rule,t20),text=body(e).split(/\n#{2,}/)[0],got=raceAbilities(e,t20,rule);
      mine.mods=r.fixed.map((x,i)=>x+(attrs.includes(attributes[i])?r.amount:0));
      shift(v,mine.mods,1);
      if(t20){
        set('deslocamento',e.rules?.speed||(text.match(/deslocamento é (\d+)m/)?.[1]||9)+'m');
        const size=sizes.indexOf(e.rules?.size||text.match(/tamanho é (\S+?)[\s.,;]/)?.[1])+1;
        if(size)set('modTamanho',String(size),'3');
      }else if(rule){
        // Sem indicação no livro, a raça é Média e anda 9m; as Pequenas, 6m.
        set(10,e.size||'Médio');
        set(11,(e.speed||text.match(/deslocamento(?: básico)?(?: de)? (\d+ ?m)/i)?.[1]||(e.size==='Pequeno'?'6m':'9m')).replace(' ',''));
      }
      write(spots.raca,mine.lines,t20?got.length?[e.name+': '+got.join(e.traits?' · ':', ')]:[]:got);
    }
    if(slot==='origem'){
      const r=originRules(e,names),powers=gifts.filter(x=>r.powers.includes(x));
      learn=r.fixed.concat(gifts.filter(x=>!r.powers.includes(x)));
      write(spots.origem,mine.lines,powers.length?[e.name+': '+powers.join(', ')]:r.gift&&!r.powers.length?[e.name+': '+r.gift]:[]);
      write(spots.item,mine.items,r.items.map(x=>x[0].toUpperCase()+x.slice(1)));
    }
    for(const x of learn)mine.trained.push(...train(v,x));
    keep(v,n);
    refresh(v);
    return missed;
  }
  // O bônus base de ataque fica na segunda coluna da tabela da classe.
  const prowess=(v,e)=>int(((entry(e.progression)||entry(base(e)?.progression))?.matrix?.[level(v)]?.[1]||'').match(/\d+/)?.[0]);
  // PV, PM, ataques e os totais do trpg acompanham nível e atributos enquanto o jogador não escrever outro valor.
  function refresh(v,typing){
    const n=notes(v),derived=!t20&&level(v)>0&&String(v[m.job]).match(/\d+/g).length===1;
    if(!n.classe&&!n.armas&&!derived)return;
    const expected={},auto=n.auto||={};
    // O valor que vale na conta: o do jogador, se ele escreveu um, ou o calculado.
    const use=(k,x)=>{
      const now=String(v[k]??'');
      expected[k]=typeof x==='number'&&k!==16?signed(x):x;
      return k===Number(typing)||now&&now!==auto[k]?int(now):x;
    };
    const job=n.classe&&entry(n.classe.key),race=n.raca&&entry(n.raca.key);
    if(job&&String(v[m.job]||'').includes(job.name)&&level(v)>0){
      const r=classRules(job,base(job),t20,names),lv=level(v),con=mod(v,2),extra=t20&&race?body(race).split(/\n#{2,}/)[0]:'',gift=race?.rules||{};
      if(r.hp[0]&&r.hp[1]){
        const bonus=gift.hp?[0,...gift.hp]:extra.match(/\+(\d+) pontos de vida\s+no 1º nível e\s+\+(\d+)\s+por\s+nível/);
        expected[m.hp[1]]=r.hp[0]+con+(lv-1)*Math.max(1,r.hp[1]+con)+(bonus?+bonus[1]+(lv-1)*bonus[2]:0)+(/soma sua Força em seu total de pontos de vida/.test(extra)?mod(v,0):0);
      }
      if(r.mana&&t20)expected[m.mp[1]]=lv*(r.mana.gain+ +(gift.mana||extra.match(/\+(\d+) pontos? de mana\s+por\s+nível/)?.[1]||0));
      if(r.mana&&!t20){
        const [head,...rows]=entry(job.progression)?.matrix||[[]],i=head.findIndex(h=>/magias/i.test(h));
        const start=i<0?1:parseInt(rows.find(x=>x[i])?.[0])||1;
        if(lv>=start)expected[m.mp[1]]=Math.max(0,r.mana.first+mod(v,r.mana.attr)+(lv-start)*r.mana.gain);
      }
      for(const [now,max] of [m.hp,m.mp])if(max in expected)expected[now]=expected[max];
      n.classe.lines=rewrite(v,spots.classe,n.classe.lines,wanted(v,job));
    }
    let hit;
    if(derived){
      const lv=level(v),half=Math.floor(lv/2),[size,hide]=bulk[bare(v[10])]||[0,0],limit=[225,236].map(k=>v[k]).filter(Boolean).map(int);
      const load=-Math.abs(int(v[210]))-Math.abs(int(v[237]));
      use(16,10+use(18,half)+use(20,Math.min(mod(v,1),...limit))+use(21,int(v[224]))+use(23,int(v[235]))+use(24,size)+int(v[25])+int(v[26]));
      for(const [total,level,own,other,i] of [[32,33,34,35,2],[42,43,44,45,1],[54,55,56,57,4]])use(total,use(level,half)+use(own,mod(v,i))+int(v[other]));
      if(job)hit=[[73,93,94,92,95,0],[101,108,102,103,109,1]].map(([total,own,ability,bulky,other,i])=>
        use(total,use(own,prowess(v,job))+use(ability,mod(v,i))+use(bulky,size)+int(v[other])));
      for(const s of trainable.filter(s=>s.total in tests)){
        const [grade,ability,other,i,weight,only]=tests[s.total],first=trainable.find(x=>x.name===s.name)===s;
        const on=v[s.trained]===true||!only&&(first||v[s.spec]);
        const sum=use(grade,on?v[s.trained]===true?lv+3:half:'')+use(ability,on?mod(v,i):'')+(weight&&use(weight,on&&load||'')||0);
        use(s.total,on?+sum+int(v[other])+(s.name==='Furtividade'?hide:0):'');
      }
    }
    for(const [i,arm] of Object.entries(n.armas||{})){
      const [name,attack,damage]=m.attacks[i-1];
      if(v[name]!==arm.name){delete n.armas[i];continue}
      if(t20||hit)expected[attack]=signed(t20?calculate(v)['total'+(arm.near?19:26)]:hit[+!arm.near]);
      expected[damage]=arm.damage+(arm.near&&mod(v,0)?signed(mod(v,0)):'');
    }
    for(const [k,x] of Object.entries(expected)){
      const now=String(v[k]??''),next=String(x);
      if(k!==String(typing)&&(!now||now===auto[k]))v[k]=next;
      auto[k]=next;
    }
    keep(v,n);
  }

  function equip(v,e){
    const s=e.stats||{},n=notes(v),kind=e.kind||'';
    let fits;
    if(t20)fits=put(v,spots.item,e.name);
    else{
      const k=spots.item.find(k=>!v[k]);
      fits=k!==undefined;
      if(fits){v[k]=e.name;v[k+1]=(e.weight||s.Peso||'').replace(/^—$/,'')}
    }
    if(s.Dano){
      const i=m.attacks.findIndex(a=>!v[a[0]]);
      if(i<0)return fits;
      const [name,,damage,crit]=m.attacks[i],[reach,type]=m.weapon[i],clean=x=>!x||x==='—'?'':x;
      v[name]=e.name;v[damage]=clean(s.Dano);v[crit]=clean(s['Crítico']);v[reach]=clean(s.Alcance||s['Distância']);v[type]=clean(s.Tipo);
      // No trpg, armas de corpo a corpo que podem ser arremessadas também têm distância.
      const near=t20?/corpo a corpo/i.test(s.Grupo)||!/dist[âa]ncia|fogo/i.test(s.Grupo)&&!clean(s.Alcance):
        !(parseInt(v[reach])>=9)&&!/shuriken|granada|fogo|ácido|água|rede|boleadeira|ovo|pó |sopro/i.test(e.name);
      (n.armas||={})[i+1]={name:e.name,near,damage:v[damage]};
      v[damage]='';
      keep(v,n);refresh(v);
    }else if(s.Defesa||s.CA){
      const shield=/escudo/i.test(e.name+(s.Grupo||''));
      const [name,bonus,penalty,dex]=m.armor[+shield];
      if(v[name]||v[bonus])return fits;
      v[name]=e.name;v[bonus]=(s.Defesa||s.CA).replace(/^\+/,'');v[penalty]=s.Penalidade||'';
      if(dex)v[dex]=s['Des máx.']||'';
      if(t20&&!shield)v.checkPesada=/pesada/i.test(s.Grupo);
      refresh(v);
    }
    return fits;
  }
  const circle=e=>t20?+e.circle:+(e.arcane||e.divine||0);
  function add(v,kind,e){
    if(kind==='item')return equip(v,e);
    if(kind!=='magia'||t20)return put(v,spots[kind],e.name);
    // Cada nível tem poucas linhas na folha; cheias, elas recebem mais de uma magia.
    const keys=circles[circle(e)]||spots.magia;
    if(!put(v,keys,e.name)){
      const k=keys.reduce((a,b)=>v[a].length<=v[b].length?a:b);
      v[k]+=', '+e.name;
    }
    return true;
  }
  function drop(v,kind,e){
    if(kind in field){undo(v,kind);v[field[kind]]='';return}
    if(swap(v,spots[kind],e.name))return;
    const k=spots[kind].find(k=>pieces(String(v[k]||'')).includes(e.name));
    if(k!==undefined)v[k]=pieces(v[k]).filter(x=>x!==e.name).join(', ');
  }
  const holds=(v,kind,e,rule='')=>kind in field?v[field[kind]]&&notes(v)[kind]?.key===e.key&&notes(v)[kind].rule===rule:
    kind!=='item'&&spots[kind].some(k=>lines(v,k).includes(e.name)||!t20&&pieces(String(v[k]||'')).includes(e.name));

  function climb(v,step){
    const next=Math.max(1,Math.min(20,level(v)+step)),text=String(v[m.job]||'');
    if(t20)v.nivel=String(next);
    else v[m.job]=/\d/.test(text)?text.replace(/\d+/,next):(text+' '+next).trim();
    refresh(v);
  }
  // Pontos gastos na compra de atributos, sem os bônus da raça.
  function spent(v){
    const {initial,budget,min,cost}=points(t20),mods=notes(v).raca?.mods||[];
    if(!score.some(k=>v[k]))return '';
    const total=score.reduce((sum,k,i)=>sum+cost[(v[k]?int(v[k])-(mods[i]||0):initial)-min],0);
    return isNaN(total)||total>budget&&level(v)>1?'':total+'/'+budget;
  }
  // Escolhas que o nível já deu e ainda não estão na ficha.
  function due(v,kind){
    const lv=level(v),n=notes(v);
    let have=0,total=0;
    if(kind==='talento'){have=at.Talentos.filter(k=>v[k]).length;total=Math.ceil(lv/2)}
    if(kind==='poder'&&t20&&n.classe&&entry(n.classe.key)){
      total=progress(entry(n.classe.key)).filter(([x])=>parseInt(x)<=lv).flatMap(([,text])=>pieces(text||'')).filter(x=>/^poder d[eo]/i.test(x)).length;
      const known=new Set(groups.poderes.map(e=>e.name));
      have=lines(v,spots.poder[0]).filter(x=>known.has(x)).length;
    }
    return have<total?have+'/'+total:'';
  }
  // Pré-requisitos que dá para conferir na ficha. Os outros ficam por conta do texto.
  const needs=new Map(),known=new Set(['poderes','talentos'].flatMap(c=>groups[c]||[]).map(e=>bare(e.name)));
  function lacks(v,e){
    if(!needs.has(e))needs.set(e,e.prereq||body(e).match(/Pré-?requisitos?\.?:?\**:?\s*([^\n]*?)(?:\.\s|\.?$|\n)/im)?.[1]||'');
    const text=needs.get(e),list=pieces(text),lv=level(v),job=bare(v[m.job]),n=notes(v);
    const god=v[field.deus],faith=e.deity||text.match(/devot[oa] d[eoa]s? (.*)/i)?.[1]||'';
    const gods=(groups.deuses||[]).map(d=>d.name.split(',')[0]).filter(d=>bare(faith).includes(bare(d)));
    const owned=bare(m.lists.flatMap(([,keys])=>keys.map(k=>v[k]||'')).join(' '));
    const skilled=x=>trainable.some(s=>v[s.trained]===true&&bare(s.name)===bare(x.replace(/\(.*/,'')));
    const short=list.filter(x=>{
      let r;
      if(r=x.match(/^(For|Des|Con|Int|Sab|Car)[a-zç]*\s+\+?(\d+)$/i)){
        const i=attributes.findIndex(a=>a.startsWith(r[1]));
        return i>=0&&(v[score[i]]?int(v[score[i]]):t20?0:10)<+r[2];
      }
      if(r=x.match(/^(?:(\S+)(?: de)? )?(\d+)[ºª°] nível(?: de (\S+))?$/i)){
        const who=bare(r[1]||r[3]);
        return lv<+r[2]||!!who&&who!=='personagem'&&!job.includes(who);
      }
      if(r=x.match(/^bônus base de ataque \+(\d+)$/i)){
        const mine=n.classe&&entry(n.classe.key);
        return !!mine&&prowess(v,mine)<+r[1];
      }
      if(r=x.match(/^treinad[oa]s? em (.+)$/i)){
        const other=list.some((y,i)=>i>list.indexOf(x)&&names.some(s=>bare(y).startsWith(bare(s))));
        return !other&&!r[1].split(' ou ').some(a=>a.split(' e ').every(skilled));
      }
      return !/ ou /.test(text)&&known.has(bare(x))&&!owned.includes(bare(x));
    });
    if(gods.length&&!gods.some(d=>bare(god).includes(bare(d))))short.push('devoto de '+gods.join(' ou '));
    return short;
  }

  const by=k=>e=>e[k]?[e[k]]:[];
  const spellLevels=e=>t20?[e.circle+'º círculo']:[...new Set([e.arcane,e.divine].filter(Boolean))].map(n=>'Nível '+n);
  const price=e=>[e.stats?.Dano,e.stats?.Defesa||e.stats?.CA,e.stats?.['Preço']||e.price].filter(x=>x&&x!=='—').join(' · ');
  const catalog={
    raca:['Raças',()=>groups.racas,by('kind')],classe:['Classes',()=>groups.classes,by('kind'),e=>[e.kind,e.base].filter(Boolean).join(' · ')],
    origem:['Origens',()=>groups.origens,by('kind')],deus:['Deuses',()=>groups.deuses,by('kind')],
    arma:['Armas',()=>groups.equipamentos.filter(e=>e.stats?.Dano),e=>[e.stats.Grupo||e.section].filter(Boolean),price],
    item:['Itens',()=>groups.equipamentos.filter(e=>e.kind!=='Regra de recompensa'),by('kind'),price],
    magia:['Magias',()=>groups.magias,spellLevels,e=>t20?[e.kind+' '+e.circle,e.school].join(' · '):
      [e.arcane&&'Arcana '+e.arcane,e.divine&&'Divina '+e.divine].filter(Boolean).join(' · ')],
    poder:t20?['Poderes',()=>groups.poderes,by('kind')]:['Habilidades',()=>groups.poderes||[],by('kind')],
    talento:['Talentos',()=>groups.talentos,by('kind')]
  };
  return {choices,take,refresh,add,drop,holds,catalog,level,climb,spent,due,lacks,rules:e=>raceRules(e,t20)};
}

// Janela única para tudo: lista com busca, o texto do verbete e, quando há, as decisões.
export function pick({kind,maker,values,host,icon,esc,norm,ref,detail,notify,changed}){
  const [title,list,kinds,info=e=>e.kind]=maker.catalog[kind],single=['raca','classe','origem','deus'].includes(kind);
  const what=kind==='arma'?'item':kind;
  const rows=list().flatMap(e=>{
    const rules=kind==='raca'?maker.rules(e):[''];
    return rules.map(rule=>({e,rule,name:e.name+(rules.length>1?' '+(rule.match(/\([^)]+\)$/)?.[0]||''):''),
      find:norm(e.name),kinds:kinds(e),note:[rule||info(e),ref(e)].filter(Boolean).join(' · ')}));
  });
  const options=[...new Set(rows.flatMap(r=>r.kinds))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
  const own=kind==='poder'&&options.includes(values().Classe)?values().Classe:'';
  const dialog=document.createElement('dialog');
  dialog.className='b-pick b-take';dialog.setAttribute('aria-label',title);
  dialog.innerHTML=`<header><label>${icon('search',18)}<input type="search" placeholder="${title}" aria-label="Buscar em ${title}" autocomplete="off" autofocus></label>
    ${options.length>1?`<select aria-label="Tipo"><option value="">Todos</option>${options.map(o=>`<option ${o===own?'selected':''}>${esc(o)}</option>`).join('')}</select>`:''}
    <button type="button" data-shut aria-label="Fechar">${icon('x',18)}</button></header><div class="b-options"></div><div class="b-decide" hidden></div>`;
  const [box,decide]=dialog.querySelectorAll(':scope>div'),search=dialog.querySelector('input'),filter=dialog.querySelector('select');
  const mark=r=>{const on=maker.holds(values(),what,r.e,r.rule);return `<button type="button" data-take aria-pressed="${!!on}" aria-label="${on?'Remover':'Adicionar'} ${esc(r.name)}">${icon(on?'check':'plus',18)}</button>`};
  function show(){
    const q=norm(search.value.trim()),only=filter?.value;
    const hits=rows.map((r,i)=>[r.find.indexOf(q),r,i]).filter(([at,r])=>at>=0&&(!only||r.kinds.includes(only)));
    for(const [,r] of hits)r.lacks=['poder','talento'].includes(kind)?maker.lacks(values(),r.e):[];
    // O que já dá para pegar vem primeiro.
    hits.sort((a,b)=>q&&!!a[0]-!!b[0]||!!a[1].lacks.length-!!b[1].lacks.length);
    box.innerHTML=hits.map(([,r,i])=>`<div data-i="${i}" ${r.lacks.length?'class="b-lacks"':''}><button type="button" class="b-hit-row" aria-expanded="false"><b>${esc(r.name)}</b><small>${r.lacks.length?'Requer '+esc(r.lacks.join(', ')):esc(r.note)}</small></button>${mark(r)}</div>`).join('')||'<p class="muted">Nenhum resultado</p>';
    box.scrollTop=0;
  }
  function commit(r,picks={}){
    const missed=single?maker.take(values(),kind,r.e,{rule:r.rule,...picks}):maker.add(values(),what,r.e)?[]:[r.name];
    changed();
    notify(missed.length?'Sem espaço na ficha: '+missed.slice(0,3).join(', ')+(missed.length>3?' e mais '+(missed.length-3):''):r.name+' na ficha');
    if(single)dialog.close();
  }
  function ask(r,groups){
    box.hidden=true;decide.hidden=false;dialog.querySelector('header').hidden=true;
    decide.innerHTML=`<h2>${esc(r.name)}</h2>${groups.map((g,i)=>`<fieldset data-g="${i}"><legend>${esc(g.name)} <output>0/${g.count}</output></legend>
      ${g.options.map(o=>`<label><input type="checkbox" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</fieldset>`).join('')}
      <div class="b-bar"><button type="button" data-back>Voltar</button><button type="button" class="b-primary" data-done>Adicionar</button></div>`;
    decide.onchange=({target})=>{
      const set=target.closest('fieldset'),g=groups[set.dataset.g],on=[...set.querySelectorAll(':checked')];
      // Com uma vaga só, a nova escolha substitui a anterior.
      if(on.length>g.count)(g.count===1?on.find(x=>x!==target):target).checked=false;
      const n=set.querySelectorAll(':checked').length;
      set.querySelector('output').textContent=n+'/'+g.count;
      for(const f of decide.querySelectorAll('fieldset')){
        const {count}=groups[f.dataset.g],full=count>1&&f.querySelectorAll(':checked').length>=count;
        for(const x of f.querySelectorAll('input'))x.disabled=!x.checked&&(full||[...decide.querySelectorAll(':checked')].some(y=>y.value===x.value));
      }
    };
    decide.onclick=ev=>{
      if(ev.target.closest('[data-back]')){decide.hidden=true;box.hidden=false;dialog.querySelector('header').hidden=false}
      if(!ev.target.closest('[data-done]'))return;
      const picks={};
      groups.forEach((g,i)=>(picks[g.id]||=[]).push(...[...decide.querySelectorAll(`[data-g="${i}"] :checked`)].map(x=>x.value)));
      commit(r,picks);
    };
    decide.querySelector('input').focus();
  }
  search.oninput=show;
  if(filter)filter.onchange=show;
  search.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();if(search.value.trim())box.querySelector('[data-take]')?.click()}};
  box.onclick=ev=>{
    const row=ev.target.closest('[data-i]'),r=rows[row?.dataset.i];
    if(!r)return;
    if(ev.target.closest('[data-take]')){
      if(maker.holds(values(),what,r.e,r.rule)){maker.drop(values(),what,r.e);changed()}
      else{
        const groups=single?maker.choices(values(),kind,r.e,r.rule):[];
        if(groups.length)return ask(r,groups);
        commit(r);
      }
      if(dialog.open){row.lastElementChild.outerHTML=mark(r);row.lastElementChild.focus()}
      return;
    }
    const head=ev.target.closest('.b-hit-row');
    if(!head)return;
    const open=head.getAttribute('aria-expanded')==='true';
    head.setAttribute('aria-expanded',!open);
    if(open)row.querySelector('.b-read').remove();
    else head.insertAdjacentHTML('afterend',`<div class="b-read">${detail(r.e,true,true)}</div>`);
  };
  dialog.onclick=ev=>{if(ev.target===dialog||ev.target.closest('[data-shut]'))dialog.close()};
  dialog.onclose=()=>dialog.remove();
  host.append(dialog);
  show();
  dialog.showModal();
}
