import {labels,sizes} from './campos.js';
import {t20,system} from './sistema.js';

const storageKey=system+'.homebrew.v1';
const schema={
  ameacas:'nd family size npc defense hp mp speed init perception fort ref will senses resist for des con int sab car attacks abilities spells',
  equipamentos:t20?'section kind group price slots damage crit reach damageType protection armorPenalty':
    'section kind group price weight damage crit reach damageType protection armorPenalty',
  tabelas:'code section',pericias:'attr training armor',condicoes:'effect penalty',
  deuses:'kind energy weapon symbol restrictions',regras:'section kind chapter',
  ...t20?{
    magias:'kind circle school execution reach target duration resistance',classes:'kind base initial gain mana skills proficiency',
    racas:'bonus traits',origens:'kind items benefits',poderes:'kind level prereq'
  }:{
    magias:'kind arcane divine school execution reach target duration resistance',classes:'kind base attr initial gain mana skills proficiency',
    racas:'bonus size speed traits',talentos:'kind level prereq'
  }
};
const names={...labels,nd:'Nível de desafio',mp:'PM',speed:'Deslocamento',init:'Iniciativa',perception:'Percepção',
  fort:'Fortitude',ref:'Reflexos',will:'Vontade',senses:'Sentidos',resist:'Resistências e imunidades',
  attacks:'Ataques',abilities:'Habilidades',spells:'Magias',target:'Alvo, área ou efeito',resistance:'Resistência',
  crit:'Crítico',damageType:'Tipo de dano',protection:'Bônus na Defesa',armorPenalty:'Penalidade de armadura',
  skills:'Perícias',proficiency:'Proficiências',traits:'Habilidades de raça',symbol:'Símbolo sagrado',
  restrictions:'Obrigações e restrições',admission:'Admissão',markText:'Efeito da marca',powers:'Poderes',
  for:'For',des:'Des',con:'Con',int:'Int',sab:'Sab',car:'Car',text:'Descrição',author:'Autor',collection:'Coleção',
  effect:'Grupo de efeito',training:'Exige treino',armor:'Penalidade de armadura',bonus:'Modificadores de atributos'};
const choices={
  nd:t20?['1/4','1/2',...Array.from({length:20},(_,i)=>String(i+1)),'S','S+']:['0','1/4','1/3','1/2',...Array.from({length:40},(_,i)=>String(i+1))],
  size:sizes,...t20&&{circle:['1','2','3','4','5']},
  attr:['For','Des','Con','Int','Sab','Car'],npc:['Não','Sim'],armor:['Não','Sim'],training:['Não','Sim']
};
const multiline=new Set('text attacks abilities spells benefits traits admission markText powers restrictions'.split(' '));
const pairs=new Set(['attacks','abilities','spells','powers']);
const fields=cat=>['name','collection','author',...schema[cat].split(' '),'text'];
const required=cat=>['name',...({ameacas:['nd','family','size','defense','hp'],magias:t20?['kind','circle','school','execution','reach','duration']:['kind'],
  pericias:['attr']}[cat]||[]),...(cat==='ameacas'?[]:['text'])];
const lines=t=>(t||'').split('\n').map(v=>v.trim()).filter(Boolean);
const parts=t=>lines(t).map(line=>{
  const sep=line.indexOf(':');
  return sep<0?[line,'']:[line.slice(0,sep).trim(),line.slice(sep+1).trim()];
});

export function validateBrew(input){
  if(!input||typeof input.cat!=='string'||!Object.hasOwn(schema,input.cat)||typeof input.id!=='string'||!/^hb-[a-z0-9-]{1,60}$/.test(input.id))throw Error('Categoria ou identificador inválido.');
  const brew={id:input.id,cat:input.cat};
  for(const k of fields(input.cat)){
    const v=input[k]??'';
    if(typeof v!=='string'||v.length>(multiline.has(k)?40000:240)||(v&&choices[k]&&!choices[k].includes(v)))
      throw Error('Valor inválido em '+names[k]+'.');
    brew[k]=v.trim();
    if(!brew[k]&&required(input.cat).includes(k))throw Error('Preencha o campo '+names[k]+'.');
  }
  if(brew.cat==='ameacas'&&(!/^\d+$/.test(brew.defense)||!/^\d+$/.test(brew.hp)))throw Error('Use números inteiros para defesa e PV.');
  return brew;
}
export function parseFile(raw){
  const data=JSON.parse(raw);
  if(data?.format!==system+'-tools/1'||!Array.isArray(data.entries)||!data.entries.length)throw Error('Selecione um arquivo de homebrew deste sistema.');
  return data.entries.map(validateBrew);
}
export function makeEntry(v){
  const e={...v,book:'hb',page:0,key:v.id,brew:true,kind:v.kind||'Homebrew'};
  const t=(name,value)=>value?name+'. '+value+'\n':'';
  switch(v.cat){
    case 'ameacas':
      e.kind='ND '+v.nd;
      e.monster={type:v.family+' '+v.size,nd:e.kind,npc:v.npc==='Sim',page:0,
        attributes:['for','des','con','int','sab','car'].map(k=>v[k]||(t20?'0':'')),
        attacks:parts(v.attacks),abilities:parts(v.abilities),spells:parts(v.spells),extras:v.text?[['Descrição',v.text]]:[]};
      for(const k of ['init','perception','fort','ref','will','mp','hp','defense','speed','resist','senses'])
        e.monster[k]=v[k]||(['init','perception','fort','ref','will'].includes(k)?'0':'');
      break;
    case 'equipamentos':
      e.stats=Object.fromEntries(Object.entries({'Grupo':v.group,'Preço':v.price,'Peso':v.weight,'Espaços':v.slots,Dano:v.damage,
        'Crítico':v.crit,Alcance:v.reach,Tipo:v.damageType,[t20?'Defesa':'CA']:v.protection,Penalidade:v.armorPenalty}).filter(([,s])=>s));break;
    case 'tabelas':{
      const rows=lines(v.text).filter(l=>l.startsWith('|')&&!/^\|[ |:-]+$/.test(l));
      if(rows.length>=2)e.matrix=rows.map(r=>r.split('|').slice(1,-1).map(c=>c.trim()));
      break;
    }
    case 'pericias':e.kind=v.attr;break;
    case 'talentos':
    case 'poderes':e.text+=v.prereq?'\nPré-requisito: '+v.prereq:'';break;
    case 'racas':e.text=t('Atributos',v.bonus)+v.text+'\n'+v.traits;delete e.traits;break;
    case 'classes':e.text=t('Perícias',v.skills)+t('Proficiências',v.proficiency)+v.text;break;
    case 'deuses':e.text=t('Símbolo sagrado',v.symbol)+t('Obrigações e restrições',v.restrictions)+v.text;break;
    case 'condicoes':e.text=t('Penalidade',v.penalty)+v.text;break;
    case 'origens':e.text=v.text+'\n'+t('Itens',v.items)+t('Benefícios',v.benefits);break;
  }
  return e;
}
function read(){
  const rows=JSON.parse(localStorage.getItem(storageKey)||'[]');
  if(!Array.isArray(rows))throw Error('Dados locais inválidos.');
  return rows.map(validateBrew);
}
// Copia só os campos editáveis. A fonte, a ilustração e a chave continuam no original.
export function templateFor(e){
  const v={cat:e.cat};
  for(const k of fields(e.cat))if(typeof e[k]==='string')v[k]=e[k];
  const m=e.monster,s=e.stats;
  if(m){
    for(const key of ['init','perception','fort','ref','will','senses','speed','resist','mp'])v[key]=m[key]||'';
    v.hp=(v.hp||'').replaceAll('.','');
    for(const [i,k] of ['for','des','con','int','sab','car'].entries())v[k]=m.attributes?.[i]||(t20?'0':'');
    for(const k of ['attacks','abilities','spells'])v[k]=(m[k]||[]).map(([name,body])=>name+': '+body).join('\n');
    v.text=(m.extras||[]).map(([name,body])=>name+': '+body).join('\n');
  }
  if(s&&e.cat==='equipamentos')Object.assign(v,{crit:s['Crítico'],reach:s.Alcance,damageType:s.Tipo,protection:s.CA||s.Defesa,armorPenalty:s.Penalidade});
  if(e.cat==='poderes')v.text=v.text.replace(/Pré-requisitos?:.*/i,'').trim();
  if(e.cat==='condicoes')v.penalty='';
  if(e.traits)v.traits=e.traits.join('\n');
  
  return v;
}
const newId=()=>'hb-'+crypto.randomUUID();
export function homebrew({cats,icon,esc,notify,entries}){
  let saved=[];
  try{saved=read();}catch{notify('Não foi possível carregar o homebrew local.');}
  const dialog=document.createElement('dialog');
  dialog.id='brew-editor';
  dialog.setAttribute('aria-label','Editor de homebrew');
  document.body.append(dialog);
  const file=document.createElement('input');
  file.type='file';file.accept='.json,application/json';
  function commit(rows,target){
    localStorage.setItem(storageKey,JSON.stringify(rows));
    history.replaceState(null,'','#'+target);
    location.reload();
  }
  const error=err=>{
    const message=err.name==='QuotaExceededError'?'Sem espaço neste navegador. Exporte uma cópia antes de remover registros.':err.message;
    if(dialog.open)dialog.querySelector('[role=alert]').textContent=message;
    else notify(message);
  };
  function editor(record,copy=false){
    const editing=record.id&&!copy;
    const values={...record};
    if(copy)values.name+=' (cópia)';
    const field=k=>{
      const req=required(values.cat).includes(k);
      const options=choices[k];
      const suggestions=[...new Set(entries.filter(e=>e.cat===values.cat).map(e=>e[k]).filter(Boolean))];
      const hint=pairs.has(k)?'Uma linha por entrada. Exemplo: Nome: descrição':'';
      const list=!options&&['kind','family','school','effect','energy','group','execution','reach','section','chapter','base'].includes(k)&&suggestions.length;
      const attr='name="'+k+'" '+(req?'required':'');
      const value=values[k]||'';
      const control=options?'<select '+attr+'>'+options.map(o=>'<option '+(o===value?'selected':'')+'>'+o+'</option>').join('')+'</select>':
        multiline.has(k)?'<textarea '+attr+' rows="'+(k==='text'?5:3)+'" maxlength="40000" placeholder="'+hint+'">'+esc(value)+'</textarea>':
        '<input '+attr+' maxlength="240" value="'+esc(value)+'" '+(list?'list="brew-'+k+'"':'')+'>'+
          (list?'<datalist id="brew-'+k+'">'+suggestions.map(s=>'<option value="'+esc(s)+'"></option>').join('')+'</datalist>':'');
      return '<label class="'+(multiline.has(k)||k==='name'?'wide':'')+'">'+names[k]+(req?' *':'')+control+'</label>';
    };
    function render(){
      dialog.innerHTML='<form><div class="brew-bar"><h2>'+(editing?'Editar':'Novo')+' homebrew</h2><button type="button" data-close aria-label="Fechar">'+icon('x')+'</button></div>'+
        '<div class="brew-fields"><label class="wide">Categoria<select name="cat" '+(editing?'disabled':'')+'>'+
        Object.entries(cats).map(([key,[name]])=>'<option value="'+key+'" '+(values.cat===key?'selected':'')+'>'+name+'</option>').join('')+
        '</select></label>'+fields(values.cat).map(field).join('')+'</div>'+
        '<div class="brew-bar"><small role="alert">Salvo neste navegador. Use Exportar para fazer uma cópia.</small>'+
        '<button type="button" data-close>Cancelar</button><button class="red">Salvar</button></div></form>';
      const form=dialog.querySelector('form');
      form.elements.cat.onchange=()=>{Object.assign(values,Object.fromEntries(new FormData(form)));render();};
      form.onsubmit=ev=>{
        ev.preventDefault();
        try{
          const updated=validateBrew({...Object.fromEntries(new FormData(form)),id:editing?record.id:newId(),cat:values.cat});
          const rows=read();
          if(editing&&JSON.stringify(rows.find(r=>r.id===record.id))!==JSON.stringify(record))throw Error('Este registro mudou em outra aba. Recarregue antes de editar.');
          commit([...rows.filter(r=>r.id!==updated.id),updated],updated.cat+'/'+updated.id);
        }catch(err){error(err);}
      };
    }
    render();dialog.showModal();
  }
  function download(rows){
    if(!rows.length)return notify('Não há homebrew para exportar.');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({format:system+'-tools/1',entries:rows},null,2)],{type:'application/json'}));
    a.download=system+'-homebrew.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  file.onchange=async()=>{
    const f=file.files[0];file.value='';
    if(!f)return;
    try{
      if(f.size>5000000)throw Error('Arquivo muito grande para o armazenamento local.');
      const additions=parseFile(await f.text()),rows=read();
      const seen=new Set(rows.map(r=>r.id));
      for(const item of additions){
        if(seen.has(item.id))item.id=newId();
        seen.add(item.id);
      }
      if(confirm('Importar '+additions.length+' registro(s) como cópias? Os existentes serão mantidos.'))commit(rows.concat(additions),'homebrew');
    }catch(err){error(err);}
  };
  document.addEventListener('click',ev=>{
    if(ev.target.closest('#brew-editor [data-close]'))dialog.close();
    const btn=ev.target.closest('[data-brew]');
    if(!btn)return;
    const item=saved.find(r=>r.id===btn.dataset.id);
    switch(btn.dataset.brew){
      case 'new':editor({cat:btn.dataset.cat||'ameacas'});break;
      case 'template':{
        const source=entries.find(e=>e.key===btn.dataset.id);
        if(!source)break;
        const model=templateFor(source);
        if(!model.text&&!source.monster)model.text=document.querySelector('#detail .entry-text')?.innerText||'';
        editor(model,true);
        break;
      }
      case 'edit':editor(item);break;
      case 'copy':editor(item,true);break;
      case 'export':download(item?[item]:saved);break;
      case 'import':file.click();break;
      case 'delete':
        if(confirm('Excluir “'+item.name+'” deste navegador?')){
          try{commit(read().filter(r=>r.id!==item.id),'homebrew');}catch(err){error(err);}
        }
    }
  });
  return saved.map(makeEntry);
}
