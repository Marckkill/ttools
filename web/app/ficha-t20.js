// Campos e contas da ficha do t20. Os nomes dos campos são o formato salvo no navegador.
const skills=['Acrobacia','Adestramento','Atletismo','Atuação','Cavalgar','Conhecimento','Cura','Diplomacia','Enganação','Fortitude','Furtividade','Guerra','Iniciativa','Intimidação','Intuição','Investigação','Jogatina','Ladinagem','Luta','Misticismo','Nobreza','Ofício 1','Ofício 2','Percepção','Pilotagem','Pontaria','Reflexos','Religião','Sobrevivência','Vontade'];
const trainedOnly=new Set([2,6,12,17,18,20,21,22,23,25,28]);
const attributes=['modFor','modDes','modCon','modInt','modSab','modCar'];
// Atributo de cada perícia, na ordem de skills, como índice de attributes.
const ability=[1,5,0,5,1,3,4,5,5,2,1,3,1,5,4,3,5,1,0,3,3,3,3,4,1,1,1,4,4,4];
const range=n=>Array.from({length:n},(_,i)=>i+1);
const texts=['Nome','Jogador','Raca','Origem','Classe','nivel','Divindade',...attributes,'vidaMax','vidaAtual','manaMax','manaAtual',
  'Pontos de Experiencia','deslocamento','caracteristicas','defesa1','defesa2','defesaOutros','attLimit','penalidadeDeArmadura',
  'armadura1','armadura2','penalidade1','penalidade2','item1','item2','cargaAtual','oficio1','oficio2','Descrição','Magias',
  'Habilidades de Raça e Origem','Habilidades de classe e poderes','Anotações','Historico','Atualização',
  ...range(skills.length).map(i=>'outros'+i),...range(5).flatMap(i=>['ataque','tAtak','dano','critico','tipo','alcance'].map(k=>k+i))];
const checks=['checkPesada',...range(skills.length).map(i=>'treinado'+i)];
const selects={modDef:'modDes',modSelectMagia:'modCar',modTamanho:'3',...Object.fromEntries(ability.map((a,i)=>['modSelect'+i,attributes[a]]))};

export function calculate(values){
  const n=k=>Number(String(values[k]??'').replace('−','-').replace('–','-').replace(',','.'))||0;
  const level=n('nivel'), half=Math.floor(level/2), str=n('modFor');
  const size=[5,2,0,-2,-5,-10][n('modTamanho')-1]??0;
  const def=n(values.modDef), magic=n(values.modSelectMagia);
  const load=10+str*(str>0?2:1);
  const bonus=values.checkPesada?Math.max(0,Math.min(def,n('attLimit'))):def;
  const result={metadeDoNivel:half,defesa:10+bonus+n('defesa1')+n('defesa2')+n('defesaOutros'),
    cargaMaxima:load,levantar:load*2,tFurtividade:size,manobras:-size,
    modificadorMagia:magic,Resistencia:10+half+magic};
  const penalty=Math.abs(n('penalidade1'))+Math.abs(n('penalidade2'))+Math.abs(n('penalidadeDeArmadura'));
  for(let i=1;i<=skills.length;i++){
    const trained=values['treinado'+i], train=trained?(level>=15?6:level>=7?4:2):0;
    result['treino'+(i-1)]=train;
    result['total'+i]=!trained&&trainedOnly.has(i)?'ND':
      half+train+n(values['modSelect'+(i-1)])+n('outros'+i)+(i===11?size:0)-([1,11,18].includes(i)?penalty:0);
  }
  return result;
}

// Só passam os campos conhecidos, com o tipo certo.
export function sheetValues(raw={}){
  raw||={};
  const result={};
  for(const k of texts)result[k]=typeof raw[k]==='string'?raw[k]:'';
  for(const k of checks)result[k]=raw[k]===true;
  for(const [k,initial] of Object.entries(selects))
    result[k]=(k==='modTamanho'?/^[1-6]$/.test(raw[k]):attributes.includes(raw[k]))?raw[k]:initial;
  if(typeof raw.compendio==='string')result.compendio=raw.compendio;
  return result;
}
