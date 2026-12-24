/* A média considera cada exemplar.
 * Para quantidades entre duas duplicações, exiba os dois limites. */
export function parseND(value){
  const s=String(value).replace(/^ND\s*/,'').trim();
  if(!/^\d+(?:\/[1-9]\d*)?$/.test(s))return null;
  const [n,d=1]=s.split('/');
  return Number(n)/Number(d);
}
export function formatND(n){
  if(n==null)return '—';
  return ({[1/3]:'1/3',0.5:'1/2',0.25:'1/4'})[n]??n.toLocaleString('pt-BR',{maximumFractionDigits:2});
}
export function challenge(items){
  const count=items.reduce((a,r)=>a+r.count,0);
  if(!count||items.some(r=>r.nd==null))return {nd:null,steps:[]};
  const mean=items.reduce((a,r)=>a+r.count*r.nd,0)/count;
  const doubles=Math.log2(count);
  const low=mean+2*Math.floor(doubles),high=mean+2*Math.ceil(doubles);
  const steps=['Média dos NDs de '+count+' criaturas = '+formatND(mean)+'.'];
  if(low===high)steps.push('Duplicações completas × 2 = +'+2*doubles+'.');
  else steps.push('A quantidade fica entre duas duplicações. A fonte não fornece um valor exato para a quantidade intermediária.');
  return {nd:low,high,steps};
}
export function rewards(items,level,players){
  if(items.some(r=>r.nd==null))return {xp:null,each:null};
  const xp=items.reduce((sum,r)=>sum+(level-r.nd>=5?0:r.nd*300*r.count),0);
  return {xp,each:xp/players};
}
export function formations(pool,target){
  const result=[];
  for(const count of [1,2,4,8]){
    const options=pool.filter(e=>parseND(e.kind)===target-2*Math.log2(count));
    if(options.length)result.push([{options,count}]);
  }
  return result;
}
export function tune(items,target){
  for(let i=0;i<items.length;i++){
    for(let count=1;count<=10;count++){
      const {nd,high}=challenge(items.map((e,j)=>j===i?{...e,count}:e));
      if(nd===target&&nd===high)return {i,count};
    }
  }
  return null;
}
