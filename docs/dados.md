# Dados

Cada sistema tem a sua pasta: `web/trpg/data` e `web/t20/data`. O arquivo `index.json` diz o que carregar.

```json
{
  "books": [{"id": "basico", "name": "Livro Básico", "offset": 6}],
  "entries": ["racas.json", "classes.json"],
  "relations": ["relacoes.json"]
}
```

| Campo | Conteúdo |
| --- | --- |
| `books` | Fontes. `offset` é a diferença entre a página do PDF e a impressa. `short` é a sigla usada nas listas |
| `entries` | Arquivos de verbetes, cada um com uma lista |
| `relations` | Opcional. Arquivos com `[chave de origem, chave de destino, tipo]` |

Para juntar outro material, crie um arquivo, acrescente a fonte em `books` e o nome dele em `entries`. Com mais de uma fonte, o filtro e a coluna **Fonte** aparecem sozinhos.

## Verbete

```json
{
  "key": "talentos-basico-105-agil",
  "book": "basico",
  "cat": "talentos",
  "page": 105,
  "name": "Ágil",
  "kind": "Perícia",
  "prereq": "Des 15."
}
```

Todo verbete tem `key`, `book`, `cat`, `page` e `name`. A chave não se repete e não tem espaços; ela aparece no endereço e nas fichas salvas, então evite mudar uma que já foi publicada.

Campos aceitos em qualquer categoria:

| Campo | Conteúdo |
| --- | --- |
| `kind` | Tipo, usado nos filtros rápidos |
| `text` | Texto em Markdown simples: negrito, itálico, listas, títulos e tabelas |
| `image` | Imagem do verbete, relativa à pasta `data`. Exemplo: `img/ogro.webp` |

## Categorias

| `cat` | Sistema | Campos próprios |
| --- | --- | --- |
| `ameacas` | os dois | `monster` |
| `magias` | trpg | `arcane`, `divine`, `school`, `execution`, `reach`, `duration`, `target`, `resistance` |
| `magias` | t20 | `circle`, `school`, e o `text` começa com `Execução: …; Alcance: …; Duração: …` |
| `equipamentos` | os dois | `stats`, um objeto com rótulo e valor, e `section` |
| `classes` | os dois | `initial`, `gain`, `mana`, `skills`, `proficiency`, `rules`, `progression` |
| `racas` | os dois | `bonus`, `traits`, `size`, `speed`, `rules` |
| `origens` | t20 | `benefits`, `items`, `rules` |
| `poderes` | t20 | `prereq`, `level`, `cost`, `action`. Em poderes de classe, `kind` é o nome da classe |
| `talentos` | trpg | `prereq`, `level`, `cost` |
| `pericias` | os dois | `kind` com o atributo, `training`, `armor` |
| `condicoes` | os dois | `effect`. No t20, também `penalty` |
| `tabelas` | os dois | `matrix`, com o cabeçalho na primeira linha, ou `blocks`, com tabelas em Markdown |
| `deuses`, `regras` | os dois | Vazias nos dados abertos, prontas para uso |

### `monster`

```json
{
  "nd": "ND 2", "type": "Animal Médio", "npc": false,
  "attributes": ["2", "3", "2", "-4", "1", "-2"],
  "defense": "16", "hp": "30", "mp": "", "speed": "12m",
  "init": "+5", "perception": "+4", "fort": "+6", "ref": "+7", "will": "+2",
  "senses": "faro", "resist": "",
  "attacks": [["Corpo a Corpo", "Mordida +8 (1d6+4)."]],
  "abilities": [["Bote", ""]],
  "spells": [], "extras": [["Tesouro", "Nenhum."]]
}
```

Os atributos seguem a ordem Força, Destreza, Constituição, Inteligência, Sabedoria e Carisma. No t20 são modificadores; no trpg, valores.

### `rules`

É o que o criador de fichas usa para calcular.

| Onde | Campos |
| --- | --- |
| Classe no t20 | `hp` (inicial, por nível), `mana.gain`, `fixed` (perícias treinadas), `either` (grupos de escolha), `count` e `options` |
| Classe no trpg | `trained`, `mana.first`, `mana.gain` e `mana.attr`, o índice do atributo |
| Raça no t20 | `speed`, `size`, `mana` por nível e `hp` (1º nível, níveis seguintes) |
| Origem no t20 | `skills`, `powers`, `items`, `fixed`, `gift` |

`progression` é a tabela de níveis: no trpg, a chave de um verbete de `tabelas`; no t20, a própria tabela em Markdown.

## Tabelas roláveis

Uma tabela vira rolável quando o cabeçalho de uma coluna é um dado, como `d%`, `d20` ou `2d6`, e as linhas trazem os intervalos: `01-15`, `16-40`.

## Conferir

```sh
node verificar.mjs
```

O script aponta chaves repetidas, campos que faltam, tabelas tortas e referências quebradas.

## O que pode entrar

Os dados deste repositório seguem a [Open Game License 1.0a](../web/licencas/OGL.txt). Entram números, listas, tabelas e efeitos resumidos. Não entram textos descritivos copiados, nomes de cenário, de divindades ou de personagens, nem ilustrações. Conteúdo de outra fonte aberta precisa do aviso de direitos dela na seção 15 da licença.
