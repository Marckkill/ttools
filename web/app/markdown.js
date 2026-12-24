// Subconjunto de Markdown do compêndio. O texto passa exclusivamente por
// esc ou rich. A única origem permitida para imagens é o catálogo de figuras.
const heading=/^(#{1,6})\s+(.+)$/;
const bullet=/^(?:[-•●▪*+]|\d+[.)])\s+(.+)$/;
const section=/^(?:Traços (?:Raciais|de Raça)|Habilidades (?:de Classe|de Raça|Raciais)|Características de Classe|Pré-Requisitos|Lista de Habilidades de Forma Selvagem|Estatísticas de objetos animados|Tabela \d+(?:[.-]\d+)+: .{1,100})$/i;
const label=/^(?:(?:Pré[- ]?requisitos?|Requisitos?|Benefícios?|Especial|Normal|Efeitos?|Custo(?: de XP)?|Componente material|Material|Materiais|Aprimoramento|Truque|Execução|Duração|Teste de Resistência|Alcance|Alvo|Área|Nível|Tempo de Execução|Pontos de Vida|Pontos de Mana|Equipamento|Deslocamento|Ataques? (?:Corpo.a.Corpo|à Distância)|Iniciativa|Sentidos|Classe de Armadura|Resistências|Tesouro|Perícias e Talentos|Habilidades|População|Renascidos|Tendência|Proficiências|Perícias|Devotos|Devoção|Longevidade|Itens|Personalidade|Aparência|Relações|Religião|Terras(?: d[ao]s? [A-ZÀ-Ý][-A-Za-zÀ-ÿ]+)?|Nomes|Aventuras|Idiomas?|Divindade|Poderes Concedidos|Arma Preferida)[.:]|[+−–-]\d+ PM(?: [^:]{1,35})?:)(?=\s|$)/i;
const cells=line=>line.replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(t=>t.trim().replaceAll('\\|','|'));
const separator=line=>line.includes('|')&&cells(line).every(s=>/^:?-{3,}:?$/.test(s));
const ends=/[.!?…:;”»)\]]$/;

function linesFor(input,e){
  const out=[];
  const structured=Array.isArray(input);
  const raw=(structured?input:[input]).flatMap(t=>{
    t=t.replaceAll('\r','').replaceAll('\uFEFF','');
    if(!e.brew){
      // Não romper linhas de tabelas ou marcações de ênfase.
      if(!t.startsWith('|')){
        t=t.replace(/Pré-\n-requisito/gi,'Pré-requisito')
          .replace(/\bBeneficio:/g,'Benefício:')
          .replace(/\bPrérequisito(s?):/g,'Pré-requisito$1:')
          .replace(/([.!?]) +(?=(?:Pré-requisitos?|Benefícios?|Normal|Especial|Componente [Mm]aterial|Custo(?: de XP)?|População|Renascidos): )/g,'$1\n');
        if(e.cat==='racas')t=t.replace(/([.!?]) +(?=(?:Personalidade|Aparência|Relações|Tendência|Religião|Idioma[s]?|Nomes|Aventuras|Terras d[ao]s? [A-ZÀ-Ý][\p{L}-]+)\. )/gu,'$1\n');
      }
    }
    return t.split('\n');
  });
  let mark='';
  for(const part of raw){
    let s=part.trim();
    if(!s){out.push('');continue;}
    if(/^[•●▪]$/.test(s)){mark='• ';continue;}
    if(mark){if(!heading.test(s))s=mark+s;mark='';}
    s=s.replace(/^\*\*•\s+/,'• **');
    if(/^[•●▪\s]+$/.test(s))continue;
    if(s.includes('\n')){out.push(...s.split('\n'));continue;}
    if(!e.brew&&s.startsWith('• '))s=s.replace(/^• ([+−–-]) (\d)/,'• $1$2');
    const previous=out.at(-1);
    // Fragmentos de linha trazidos da composição em colunas do PDF.
    if(!e.brew&&previous&&!ends.test(previous)&&!heading.test(previous)&&!section.test(previous)
       &&!previous.startsWith('|')&&!previous.startsWith('![')&&!previous.endsWith('**')&&!/^\*\*(?:Região|Divindades?)\.\*\*/.test(previous)
       &&!structured&&(/^[a-záàâãéêíóôõúç]/.test(s)||/^(?:RPG p\.?\s*\d+|[–−-]\d+ PM\b|\(dano )/.test(s))&&!label.test(s)
       &&!['ameacas','npcs','pericias','classes'].includes(e.cat)){
      out[out.length-1]+=' '+s;
    }else out.push(s);
  }
  return out;
}

export function createMarkdown({esc,rich,figure}){
  function inline(text,e,prefer,lead=true){
    let prefix='';
    if(lead&&!text.startsWith('**')){
      let key=label.exec(text)?.[0];
      if(!key&&(e.cat==='pericias'||e.cat==='racas')&&!e.brew){
        // Ações de perícia e nomes de habilidades raciais, com ou sem CD.
        const tag=/^([A-ZÀ-Ý][\p{L} ’'+-]{1,46}(?: \([^)]{1,80}\))?[.:])\s+(?=\S)/u.exec(text)?.[1];
        if(tag&&!/^(?:Você|Um |Uma |Os |As |Além |Por |Esse |Esta |Se |Seu |Sua |Quando |Para |Como |Todo )/.test(tag))key=tag;
      }
      if(key){prefix='<strong>'+esc(key)+'</strong>';text=text.slice(key.length);}
    }
    const pieces=text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|(?<![\p{L}\d*])\*(?!\s)[^*\n]+?(?<!\s)\*(?![\p{L}\d*])|(?<![\p{L}\d_])_[^_\n]+_(?![\p{L}\d_])|\x60[^\x60\n]+\x60)/gu);
    return prefix+pieces.map((s,i)=>{
      if(!s)return '';
      if(i%2===0)return rich(s,e,prefer);
      if(s.startsWith('\x60'))return '<code>'+esc(s.slice(1,-1))+'</code>';
      const bold=s[0]===s[1],tag=bold?'strong':'em',n=bold?2:1;
      const inner=s.slice(n,-n);
      return '<'+tag+'>'+(bold&&label.test(inner)?esc(inner):rich(inner,e,prefer))+'</'+tag+'>';
    }).join('');
  }

  function render(input,e,{prefer='',allowImages=false}={}){
    const lines=linesFor(input,e),html=[];
    const fmt=(t,lead=true)=>inline(t,e,prefer,lead);
    for(let i=0;i<lines.length;i++){
      const s=lines[i];
      if(!s)continue;
      if(s.includes('|')&&separator(lines[i+1]||'')){
        const columns=cells(s);
        const head=columns.map(t=>'<th scope="col">'+esc(t.replace(/\*\*([^*]+)\*\*/g,'$1'))+'</th>').join('');
        let rows='';
        i++;
        while(i+1<lines.length&&lines[i+1].includes('|')&&!(lines[i+2]&&separator(lines[i+2]))){
          const row=cells(lines[++i]);
          if(row[0].startsWith('**')&&row.slice(1).every(t=>!t)){
            rows+='<tr class="row-group"><th colspan="'+columns.length+'">'+esc(row[0].replaceAll('**',''))+'</th></tr>';
          }else{
            rows+='<tr>'+row.map(v=>'<td>'+fmt(v,false)+'</td>').join('')+'</tr>';
          }
        }
        html.push('<div class="src-table"><table><thead><tr>'+head+'</tr></thead><tbody>'+rows+'</tbody></table></div>');
        continue;
      }
      const h=heading.exec(s);
      if(h||section.test(s)){
        const tag=h&&h[1].length>=4?'h4':'h3';
        html.push('<'+tag+'>'+esc((h?h[2]:s).replace(/\*\*([^*]+)\*\*/g,'$1'))+'</'+tag+'>');
        continue;
      }
      if(allowImages&&/^!\[[^\]]*\]\(figuras\/[\w-]+\.(?:webp|jpg|png)\)$/.test(s)){
        html.push(figure(s,e));continue;
      }
      if(bullet.test(s)){
        const ordered=/^\d/.test(s),tag=ordered?'ol':'ul';
        const start=ordered?' start="'+parseInt(s,10)+'"':'';
        let list='';
        do{
          let item=bullet.exec(lines[i])[1];
          if(!e.brew&&['classes','distincoes','racas'].includes(e.cat)){
            item=item.replace(/^([A-ZÀ-Ý][\p{L}-]*(?: (?:d[aeo]s?|e|[A-ZÀ-Ý][\p{L}-]*)){0,6}[.:])\s/u,'**$1** ');
          }
          list+='<li>'+fmt(item)+'</li>';
          if(!bullet.test(lines[i+1]||'')||ordered!==/^\d/.test(lines[i+1]))break;
          i++;
        }while(i<lines.length);
        html.push('<'+tag+start+'>'+list+'</'+tag+'>');
        continue;
      }
      if(/^>\s/.test(s))html.push('<blockquote>'+fmt(s.slice(2))+'</blockquote>');
      else if(/^(-{3,}|\*{3,})$/.test(s))html.push('<hr>');
      else html.push('<p>'+fmt(s)+'</p>');
    }
    return html.join('');
  }
  return {render,inline};
}
