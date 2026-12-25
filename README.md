<div align="center">

<img src="web/app/tt.svg" width="104" alt="">

# TTools

**Compêndio, fichas e escudo do mestre para RPG de mesa, no seu próprio servidor.**

[![Código MIT](https://img.shields.io/badge/c%C3%B3digo-MIT-e5b978?style=flat-square&labelColor=18191d)](LICENSE)
[![Dados OGL 1.0a](https://img.shields.io/badge/dados-OGL%201.0a-e5b978?style=flat-square&labelColor=18191d)](web/licencas/OGL.txt)
[![Sem build](https://img.shields.io/badge/build-nenhum-8dc7ff?style=flat-square&labelColor=18191d)](docs/codigo.md)
[![Sem dependências](https://img.shields.io/badge/depend%C3%AAncias-0-ff8680?style=flat-square&labelColor=18191d)](docs/codigo.md)

**[Testar no navegador](https://marckkill.github.io/ttools/)** · [Começar](#começar) · [Hospedar](docs/hospedagem.md) · [Dados](docs/dados.md) · [Código](docs/codigo.md) · [Licenças](#licenças)

<img src="docs/img/compendio.webp" width="100%" alt="Compêndio aberto em uma ameaça, com lista, filtros e estatísticas">

</div>

O TTools reúne dois sistemas de regras abertas em português: **T20**, em vermelho, e **TRPG**, em azul. É um site estático. Não tem conta, banco de dados, rastreador nem servidor de aplicação, e tudo o que você cria fica no seu navegador.

## O que tem

| | |
| --- | --- |
| **Compêndio** | 2.792 verbetes com busca, filtros, favoritos e referências cruzadas |
| **Fichas** | Raça, classe, origem, equipamento e poderes direto do compêndio, com PV, defesa, ataques e perícias calculados |
| **Escudo** | Grade de painéis com abas: combate, dados, notas, listas, cronômetro, imagens e verbetes |
| **Combate** | Iniciativa, turnos, dano, cura e pontos de mana |
| **Encontros** | Nível de desafio, XP, sorteio e ajuste automático ao grupo |
| **Tesouro e tabelas** | Gerador de loot e tabelas roláveis |
| **Homebrew** | Crie, importe e exporte seus próprios verbetes em JSON |

<table>
<tr>
<td width="50%"><img src="docs/img/ficha.webp" alt="Ficha de personagem em edição"><p align="center">Ficha</p></td>
<td width="50%"><img src="docs/img/escolha.webp" alt="Janela de escolha de poderes, com os que ainda não podem ser pegos em cinza"><p align="center">Poderes com pré-requisitos conferidos</p></td>
</tr>
<tr>
<td><img src="docs/img/escudo.webp" alt="Escudo do mestre com painéis de combate, dados e notas"><p align="center">Escudo do mestre</p></td>
<td><img src="docs/img/inicio.webp" alt="Tela inicial com os dois sistemas"><p align="center">Início</p></td>
</tr>
</table>

## Testar

O site está no ar em **https://marckkill.github.io/ttools/**, com os mesmos dados deste repositório.

## Começar

```sh
git clone https://github.com/Marckkill/ttools.git
cd ttools
```

Com Docker:

```sh
docker compose up -d --build
```

Abra `http://localhost:8080`.

Sem Docker, qualquer servidor de arquivos serve:

```sh
python -m http.server 8080 --directory web
```

Abrir o `index.html` com dois cliques não funciona, porque o navegador bloqueia módulos fora de um servidor.

## Hospedar

O [tutorial completo](docs/hospedagem.md) vai do zero ao site no ar:

- [Na rede de casa](docs/hospedagem.md#na-rede-de-casa), para a mesa abrir no celular
- [Em um servidor com domínio](docs/hospedagem.md#com-domínio-e-https), com HTTPS automático
- [Sem abrir portas](docs/hospedagem.md#sem-abrir-portas), com Cloudflare Tunnel
- [No GitHub Pages](docs/hospedagem.md#no-github-pages), de graça e sem servidor

## Seus dados

Fichas, combates, encontros, favoritos e homebrew ficam no `localStorage` do navegador. Eles não saem do aparelho e não passam de um navegador para outro. Limpar os dados do site apaga tudo.

## Contribuir

Correções de regras e de código são bem-vindas. Antes de abrir um pull request, rode:

```sh
node verificar.mjs
```

Os dados levam só mecânica: números, listas, tabelas e efeitos resumidos com palavras próprias. Não envie parágrafos copiados de livros, nomes de cenário nem ilustrações. O formato está em [docs/dados.md](docs/dados.md).

## Licenças

- **Código**: [MIT](LICENSE).
- **Dados** em `web/trpg/data` e `web/t20/data`: Open Game Content sob a [Open Game License 1.0a](web/licencas/OGL.txt), com a lista de fontes na seção 15. Quem redistribui os dados precisa levar a licença junto.
- **Terceiros**: rolador de dados adaptado do 5etools (MIT), ícones Lucide (ISC), sons em CC0 e fontes sob a SIL OFL. Os textos estão em [web/licencas](web/licencas).

Projeto de fã, independente, sem vínculo com as editoras dos jogos.
