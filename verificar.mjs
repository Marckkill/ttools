// Confere os dados dos dois sistemas e os caminhos citados pelo código. Uso: node verificar.mjs
import {readFileSync as read,existsSync as exists,readdirSync as list} from 'node:fs';
import {dirname,join} from 'node:path';

const root=join(import.meta.dirname,'web'),errors=[];
const json=file=>JSON.parse(read(join(root,file),'utf8'));
const cats=new Set('ameacas magias equipamentos poderes talentos classes racas condicoes deuses origens pericias regras tabelas'.split(' '));

for(const system of ['trpg','t20']){
  const data=system+'/data/',index=json(data+'index.json'),books=new Set(index.books.map(b=>b.id)),keys=new Set();
  const entries=index.entries.flatMap(file=>json(data+file).map(e=>({...e,file})));
  for(const e of entries){
    const at=`${data}${e.file} · ${e.key||e.name}`;
    if(!e.key||!e.name)errors.push(at+': falta key ou name');
    if(/\s/.test(e.key))errors.push(at+': key com espaço');
    if(keys.has(e.key))errors.push(at+': key repetida');
    keys.add(e.key);
    if(!cats.has(e.cat))errors.push(at+': cat desconhecida, '+e.cat);
    if(!books.has(e.book))errors.push(at+': book fora do index.json');
    if(e.cat==='ameacas'&&!e.monster)errors.push(at+': falta monster');
    if(e.image&&!exists(join(root,data,e.image)))errors.push(at+': imagem não encontrada');
    if(e.matrix?.some(row=>row.length!==e.matrix[0].length))errors.push(at+': linhas com número diferente de colunas');
  }
  for(const e of entries)if(e.progression&&!e.progression.startsWith('|')&&!keys.has(e.progression))errors.push(e.key+': progression não existe');
  for(const file of index.relations||[])for(const [from,to] of json(data+file))
    for(const key of [from,to])if(!keys.has(key))errors.push(`${data}${file}: ${key} não existe`);
  console.log(system,entries.length,'verbetes');
}
for(const dir of ['.','app','trpg','t20','licencas'])for(const name of list(join(root,dir)).filter(n=>/\.(js|html|css)$/.test(n))){
  const file=join(dir,name),text=read(join(root,file),'utf8');
  for(const [,a,b,c] of text.matchAll(/from\s*'(\.[^']+)'|(?:src|href)="([\w./-]+)"|url\(([\w./-]+)\)/g)){
    const path=join(root,dirname(file),a||b||c);
    if(!exists(path))errors.push(file+': '+(a||b||c)+' não existe');
  }
}
if(errors.length){console.error(errors.join('\n'));process.exit(1)}
console.log('Tudo certo');
