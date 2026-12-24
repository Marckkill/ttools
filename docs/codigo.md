# Código

JavaScript em módulos nativos, CSS e HTML. Não há build, framework nem pacote para instalar. Editou, recarregou.

```
web/
  index.html          início
  trpg/  t20/         página e dados de cada sistema
  app/                código e estilo dos dois
  licencas/
docs/
verificar.mjs         conferência dos dados e dos caminhos
Dockerfile Caddyfile compose.yaml compose.https.yaml
```

As duas páginas carregam o mesmo `app/app.js`. O sistema vem do atributo `data-sys` do `<html>`, lido em `app/sistema.js`. As diferenças ficam em pares de arquivos (`campos-trpg.js` e `campos-t20.js`, `nd-trpg.js` e `nd-t20.js`) ou em condições com `t20`.

| Arquivo | Papel |
| --- | --- |
| `app.js` | Carga dos dados, rotas, listas, verbetes, prévias e favoritos |
| `b.js` | Barra lateral, filtros rápidos, galeria e divisória |
| `interface.js` | Busca rápida (Ctrl K) |
| `campos.js` | Colunas, filtros e ordenação de cada categoria |
| `markdown.js` | Markdown dos verbetes. Todo texto é escapado antes de virar HTML |
| `personagem-b.js` | Fichas |
| `criador.js` | Regras do criador: leva verbetes para a ficha e recalcula |
| `ficha-t20.js` | Campos e contas da ficha do t20 |
| `personagem.js` | Atributos e calculadora de ND |
| `mesa.js` | Ferramentas do mestre e tabelas roláveis |
| `escudo.js` | Combate e referência rápida |
| `tela.js` | Grade de painéis do escudo |
| `encontros.js` | Montador de encontros |
| `nd.js` | Nível de desafio e XP |
| `tesouro.js` | Gerador de loot |
| `regras-mesa.js` | Leitura das tabelas, atributos e iniciativa |
| `homebrew.js` | Editor, importação e exportação |
| `roller.js` | Dados |

## Rotas

Tudo depois do `#`: `#magias`, `#magias/<chave>`, `#busca?q=fogo`, `#ficha/0`, `#escudo`, `#combate`. Os filtros entram no endereço, então dá para compartilhar uma lista filtrada.

## Armazenamento

As chaves do `localStorage` começam com o sistema, como `t20.saved` e `trpg.homebrew.v1`. O que muda a forma dos dados salvos precisa ler o formato antigo.

## Nova ferramenta

1. Acrescente a linha em `toolPages` e a função em `pages`, no `mesa.js`.
2. Acrescente o nome na lista `tools`, no `app.js`.
3. Para usá-la também como painel do escudo, acrescente em `tools`, no `tela.js`.

## Navegadores

Versões atuais de Chrome, Edge, Firefox e Safari.
