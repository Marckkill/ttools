export function parseND(value){
  const raw=String(value).replace(/^ND /,'').replace(/\*$/,'');
  if(raw==='1/4')return .25;
  if(raw==='1/2')return .5;
  return /^\d+$/.test(raw)&&+raw>0?Number(raw):null;
}
export function formatND(value){
  if(value==null)return '—';
  const n=Math.floor(value);
  return [String(n), (n?n+' ':'')+'¼', (n?n+' ':'')+'½', (n?n+' ':'')+'¾'][Math.round((value-n)*4)];
}
export function challenge(rows){
  const steps=[];
  if(!rows.length||rows.some(r=>r.nd==null))return {nd:null,steps};
  let groups=rows.map(({nd,count})=>({nd,count}));
  while(true){
    const counts=new Map();
    for(const {nd,count} of groups)counts.set(nd,(counts.get(nd)||0)+count);
    if([...counts.values()].every(n=>n===1))break;
    groups=[];
    for(const [nd,n] of counts){
      // Para quantidades entre duas duplicações, separar o maior bloco
      // completo e combinar o restante como outro grupo.
      let left=n;
      while(left){
        const size=nd<1?left:2**Math.floor(Math.log2(left));
        const combined=nd<1?nd*size:nd+2*Math.log2(size);
        groups.push({nd:combined,count:1});
        if(n>1)steps.push(`${size} × ND ${formatND(nd)} → ND ${formatND(combined)}`);
        left-=size;
      }
    }
  }
  const [base,...others]=groups.map(g=>g.nd).sort((a,b)=>b-a);
  if(!others.length)return {nd:base,steps};
  steps.push(`ND base ${formatND(base)}`);
  let total=base;
  for(const value of others){
    const delta=base-value;
    const bonus=delta<=1 ? 1 : delta<=2 ? 0.5 : delta<4 ? 0.25 : 0;
    total+=bonus;
    steps.push(`ND ${formatND(value)} → ${bonus?'+'+formatND(bonus):'não soma'}`);
  }
  if(!Number.isInteger(total))steps.push(`${formatND(total)} → ${Math.floor(total)} (arredondamento para baixo)`);
  return {nd:Math.floor(total),steps};
}
export function rewards(rows,level,players,unified=false){
  if(rows.some(r=>r.nd==null))return {xp:null,each:null};
  const eligible=nd=>level-nd<5?nd*1000:0;
  const xp=unified&&rows.length?eligible(challenge(rows).nd):rows.reduce((sum,r)=>sum+eligible(r.nd)*r.count,0);
  return {xp,each:Math.floor(xp/players)};
}

// Só sugerir formações que passam pelo cálculo normal de ND.
export function formations(pool,target){
  const choices=[], buckets=new Map();
  for(const creature of pool){
    const nd=parseND(creature.kind);
    if(nd==null||nd>target)continue;
    if(!buckets.has(nd))buckets.set(nd,[]);
    buckets.get(nd).push(creature);
  }
  function tryGroup(rows){
    if(challenge(rows).nd===target)choices.push(rows.map(({nd,count})=>({options:buckets.get(nd),count})));
  }
  for(const nd of buckets.keys()){
    for(const count of [1,2,4,8])tryGroup([{nd,count}]);
    for(const lower of buckets.keys()){
      if(lower>=nd)continue;
      for(const count of [1,2,4]){
        const supporting=challenge([{nd:lower,count}]).nd;
        if(supporting>=nd||nd-supporting>=4)continue;
        tryGroup([{nd,count:1},{nd:lower,count}]);
      }
    }
  }
  return choices;
}

// Menor alteração em uma linha que atinge o alvo, sem excluir ameaças.
export function tune(rows,target){
  if(rows.some(r=>r.nd==null)||challenge(rows).nd===target)return null;
  let result=null;
  for(const [i,r] of rows.entries()){
    for(let count=1;count<=10;count++){
      const distance=Math.abs(count-r.count);
      if(!distance||result&&distance>=result.distance)continue;
      const attempt=rows.slice();
      attempt[i]={...r,count};
      if(challenge(attempt).nd===target)result={i,count,distance};
    }
  }
  return result;
}
