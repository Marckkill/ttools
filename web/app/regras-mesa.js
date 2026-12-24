// Build choices from the same catalog matrices that are shown in the compendium.
export const die=sides=>1+Math.floor(Math.random()*sides);
export const clean=s=>String(s??'').replace(/[−–]/g,'-').replaceAll('**','').trim();
export const number=s=>Number(clean(s).replaceAll('.','').match(/[-+]?\d+/)?.[0]||0);
export function matrices(e){
  if(e.matrix?.length)return [e.matrix];
  const out=[];
  for(const block of e.blocks||[e.text]){
    const lines=String(block).split('\n');
    const cells=line=>line.trim().slice(1,-1).split(/(?<!\\)\|/).map(v=>v.trim().replaceAll('\\|','|'));
    for(let i=1;i<lines.length;i++){
      if(!/^\s*\|\s*:?-{2}/.test(lines[i]))continue;
      const data=[cells(lines[i-1])];
      while(/^\s*\|.*\|\s*$/.test(lines[i+1]))data.push(cells(lines[++i]));
      if(data.length>1)out.push(data);
    }
  }
  return out;
}
const range=s=>{
  const m=clean(s).match(/^(\d+)(?:\s*(?:-|—|a)\s*(\d+))?%?$/);
  if(!m)return;
  return [+m[1]||100,+(m[2]||m[1])||100];
};
export function rollTables(entries){
  const tables=[];
  for(const entry of entries){
    const parts=matrices(entry);
    for(const part of parts){
      const [header,...data]=part;
      if(/d20.*mod.*posição/i.test(header[0])){
        const rows=data.map(([range,...other])=>[range.replace('2 ou menos','1-2').replace('29 ou mais','29-30'),...other]);
        tables.push(...rollTablesSimple(entry,[['d30',...header.slice(1)],...rows]).map(t=>({...t,sides:20,position:true})));
        continue;
      }
      if(header[0]==='Tipo de Criatura (1d6)'&&data.length===6){
        tables.push(...rollTablesSimple(entry,[['d6',...header],...data.map((r,i)=>[String(i+1),...r])]));
        continue;
      }
      tables.push(...rollTablesSimple(entry,part));
    }
  }
  return tables;
}
function rollTablesSimple(entry,[head,...rows]){
  const tables=[];
  const cols=head.map((s,i)=>{
    const dice=clean(s).match(/^(?:(\d*)d(%|\d+)|menor|médi[oa]|maior)$/i);
    if(!dice)return;
    return {i,count:+dice[1]||1,sides:dice[2]&&dice[2]!=='%'?+dice[2]:100,tier:!dice[2]};
  }).filter(Boolean);
  const levels=cols[0]?.i===1&&/^(ND|Nível)$/i.test(head[0]);
  const groups=new Map();
  let level='';
  for(const row of rows){
    if(levels&&row[0])level=clean(row[0]).replace('º','');
    if(!groups.has(level))groups.set(level,[]);
    groups.get(level).push(row);
  }
  for(const [level,group] of groups){
    const branches=new Map();
    for(const {i,sides,tier,count} of cols){
      const start=tier?cols.at(-1).i+1:i+1;
      const end=cols.find(c=>c.i>=start)?.i??head.length;
      const label=tier?head[i]:head[start];
      if(!label)continue;
      const k=label+sides;
      if(!branches.has(k))branches.set(k,{label,sides,count,level,head:head.slice(start,end),ranges:[]});
      const branch=branches.get(k);
      for(const row of group){
        const span=range(row[i]);
        if(span)branch.ranges.push({lo:span[0],hi:span[1],cells:row.slice(start,end).map(clean)});
      }
    }
    for(const b of branches.values()){
      b.ranges.sort((a,b)=>a.lo-b.lo);
      // Incomplete OCR must never change the probability distribution silently.
      if(!b.ranges.length||b.ranges.at(-1).hi!==b.sides*b.count||
        b.ranges.some(({lo,hi,cells},i)=>lo!==(b.ranges[i-1]?.hi??(b.count-1))+1||hi<lo||!cells.some(Boolean)))continue;
      tables.push({...b,entry});
    }
  }
  return tables;
}
export function draw(table,bonus=0,random=die){
  const dice=Array.from({length:table.count||1},()=>random(table.sides));
  const raw=dice.reduce((a,b)=>a+b,0);
  const value=Math.max(table.ranges[0].lo,Math.min(table.ranges.at(-1).hi,raw+bonus));
  const encounter=table.terrain&&raw===100?random(4):0;
  const row=table.ranges.find(r=>r.lo<=value&&value<=r.hi);
  return {...row,dice,raw,value,encounter,cells:encounter===1?['Rhandomm']:row.cells};
}
export const attributes=['Força','Destreza','Constituição','Inteligência','Sabedoria','Carisma'];
export const modifier=v=>Math.floor((v-10)/2);
export function points(t20){
  return t20?{initial:0,budget:10,min:-1,cost:[-1,0,1,2,4,7]}:
    {initial:10,budget:20,min:7,cost:[-4,-2,-1,0,1,2,3,4,6,8,11,14]};
}
export function abilityRoll(t20,mode,random=die){
  if(mode==='elite')return {values:[17,15,13,12,10,8],log:[]};
  const log=[],values=[];
  function roll(i){
    const dice=Array.from({length:mode==='d20'?1:mode==='2d6'?2:mode==='3d6'?3:4},()=>random(mode==='d20'?20:6));
    const drop=dice.length===4?Math.min(...dice):0;
    const sum=dice.reduce((a,b)=>a+b,mode==='2d6'?6:0)-drop;
    log.push(dice.join(' + ')+(drop?' − '+drop:mode==='2d6'?' + 6':'')+' = '+sum);
    values[i]=t20?Math.max(-2,modifier(sum)):sum;
  }
  for(let i=0;i<6;i++)roll(i);
  while(t20&&values.reduce((a,b)=>a+b,0)<6&&log.length<500)roll(values.indexOf(Math.min(...values)));
  return {values,log};
}

// Uma regra por variação da raça.
export function raceRules(e,t20){
  const fallback=e?.text?.match(/(?:[+−–-]\d (?:Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma)|Constituição \+4)[^.;\n]{0,112}/)?.[0]
    ?.replace(/ Onis .*/,'').replace('de Forca','Força').replace(/(Constituição|Destreza|Carisma) ([+−–-]\d)/g,'$2 $1');
  const rule=(t20?e?.text?.split('.')[0]||e?.bonus:e?.bonus||fallback)||'';
  return rule.replace(' (macho), ',' (macho); ').replace('atributo ou +1','atributo; +1')
    .replace('+1 no atributo da herança, +1 em dois atributos','+1 em três atributos (um deles o da herança)').split(';').map(v=>v.trim());
}
export function racialBonuses(text,t20){
  const line=clean(text).split(/;| \(macho\)/i)[0];
  const fixed=attributes.map(a=>{
    const word='\\b'+a.slice(0,3)+'(?:'+a.slice(3)+')?';
    const amount='([+-]\\d+)';
    return Number(line.match(new RegExp(t20?word+'\\s*'+amount:amount+'\\s*'+word,'i'))?.[1]||0);
  });
  const flex=line.match(/([+]\d+) em (três|dois|duas|outro|outra|um|uma) /i);
  const count=flex?({três:3,dois:2,duas:2}[flex[2].toLowerCase()]||1):0;
  const exclusions=line.split(/exceto/i)[1]?.split(')')[0]||'';
  const eligible=attributes.map((name,i)=>!new RegExp(name.slice(0,3),'i').test(exclusions)&&(!/outr[oa]/i.test(line)||!fixed[i]));
  return {fixed,count,amount:Number(flex?.[1]||0),eligible};
}
export function addSheet(data,t20,name,race,values){
  const record=t20?{Nome:name,Raca:race,nivel:'1'}:{1:name,2:race};
  values.forEach((v,i)=>{
    if(t20)record['mod'+attributes[i].slice(0,3)]=String(v);
    else{
      const field=[12,14,28,30,40,52][i];
      record[field]=String(v);
      record[field+1]=String(modifier(v));
    }
  });
  const key=t20?'records':'rows';
  const rows=[...(data[key]||[]),record];
  return {...data,[key]:rows,[t20?'active':'index']:rows.length-1};
}
// The T20 manual provides forward benchmarks, not an inverse formula.
// Minimize average distance in rows, giving each supplied statistic equal weight.
export function estimate(rows,stats){
  const tests=stats.flatMap((s,i)=>{
    if(s===''||s==null||!Number.isFinite(+s))return [];
    const differences=rows.map(row=>Math.abs(number(row[i+2])-Number(s)));
    const best=Math.min(...differences);
    const indexes=differences.flatMap((d,k)=>d===best?[k]:[]);
    return [{i,indexes}];
  });
  if(!tests.length)return;
  const scores=rows.map((_,i)=>tests.reduce((sum,t)=>sum+Math.min(...t.indexes.map(k=>(k-i)**2)),0));
  return {row:rows[scores.indexOf(Math.min(...scores))],tests};
}
export function classicND(level,kind){
  return Math.max(1,Math.round([level*.5,level*.8,+level+1,+level+2][kind]));
}
export function fighter(name,hp,mp,init,key='',bonus=0){
  return {name,hp,mp,max:hp,pool:mp,init,key,bonus,effects:[]};
}
// Número puro substitui; com sinal soma ou diminui do valor atual, sem a cura passar do máximo. Devolve [valor, foi conta].
export function adjust(text,now,top){
  const [,base,sum]=text.replace(/[\s.]/g,'').replace(/[−–]/g,'-').match(/^(\d+|-\d+(?=[+-]))?([+-]\d+)?$/)||[];
  if(!base&&!sum)return [now,true];
  const from=base?+base:now,total=from+Number(sum||0);
  return [sum&&top&&total>from?Math.max(from,Math.min(top,total)):total,!!sum];
}
export function advance(combat){
  if(!combat.list.length)return [];
  combat.turn++;
  if(combat.turn>=combat.list.length){combat.turn=0;combat.round++}
  const expired=[];
  for(const actor of combat.list){
    actor.effects=actor.effects.filter(effect=>{
      if(!effect.left||effect.anchor!==combat.list[combat.turn].id)return true;
      if(--effect.left)return true;
      expired.push(actor.name+' · '+effect.name);
      return false;
    });
  }
  return expired;
}
