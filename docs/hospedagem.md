# Hospedagem

O site inteiro está na pasta `web`. Hospedar o TTools é servir essa pasta.

| Caminho | Bom para | Precisa de |
| --- | --- | --- |
| [Teste rápido](#teste-rápido) | Ver funcionando | Python |
| [Na rede de casa](#na-rede-de-casa) | Jogar com a mesa na mesma rede | Um computador ligado, Docker |
| [Com domínio e HTTPS](#com-domínio-e-https) | Site público | VPS, domínio, Docker |
| [Sem abrir portas](#sem-abrir-portas) | Site público a partir de casa | Domínio na Cloudflare, Docker |
| [No GitHub Pages](#no-github-pages) | Site público sem servidor | Conta no GitHub |
| [Servidor web próprio](#servidor-web-próprio) | Quem já tem nginx | nginx |

Baixe o projeto primeiro:

```sh
git clone https://github.com/Marckkill/ttools.git
cd ttools
```

## Teste rápido

```sh
python -m http.server 8080 --directory web
```

Abra `http://localhost:8080`. No Linux e no macOS o comando pode ser `python3`. Esse servidor é para teste; para deixar no ar, use um dos caminhos abaixo.

## Na rede de casa

1. Instale o [Docker](https://docs.docker.com/get-docker/).
2. Dentro da pasta do projeto, suba o contêiner:

   ```sh
   docker compose up -d --build
   ```

3. Abra `http://localhost:8080` no próprio computador.
4. Descubra o endereço dele na rede com `ipconfig` no Windows ou `hostname -I` no Linux.
5. Nos outros aparelhos, abra esse endereço com a porta. Exemplo: `http://192.168.0.10:8080`.

Se os outros aparelhos não abrirem, libere a porta 8080 no firewall do computador.

Para trocar a porta, crie um arquivo `.env` na pasta do projeto e suba de novo:

```ini
PORTA=3000
```

O contêiner volta sozinho quando o Docker reinicia.

## Com domínio e HTTPS

O [Caddy](https://caddyserver.com) que vem no contêiner emite e renova o certificado.

1. Contrate uma VPS. A menor de qualquer provedor basta: são arquivos estáticos.
2. No painel do domínio, crie um registro `A` com o IP da VPS. Exemplo: `rpg.exemplo.com` → `203.0.113.10`.
3. Libere as portas 80 e 443 no firewall da VPS.
4. Na VPS, instale o Docker e baixe o projeto.
5. Crie o arquivo `.env`:

   ```ini
   DOMINIO=rpg.exemplo.com
   ```

6. Suba com o arquivo de HTTPS:

   ```sh
   docker compose -f compose.https.yaml up -d --build
   ```

7. Abra `https://rpg.exemplo.com`.

Se o certificado não sair, confira se o domínio já aponta para a VPS e leia o motivo no registro:

```sh
docker compose -f compose.https.yaml logs ttools
```

## Sem abrir portas

O Cloudflare Tunnel publica um computador de casa sem IP fixo e sem mexer no roteador.

1. Suba o site como em [Na rede de casa](#na-rede-de-casa).
2. No painel Zero Trust da Cloudflare, crie um túnel em **Networks → Tunnels** e copie o token.
3. Guarde o token no arquivo `.env`:

   ```ini
   TUNNEL_TOKEN=cole-aqui
   ```

4. Crie um `compose.override.yaml` ao lado do `compose.yaml`:

   ```yaml
   services:
     tunel:
       image: cloudflare/cloudflared:latest
       command: tunnel --no-autoupdate run
       restart: unless-stopped
       environment:
         TUNNEL_TOKEN: ${TUNNEL_TOKEN}
   ```

5. Suba de novo com `docker compose up -d`.
6. No túnel, adicione um endereço público com o seu domínio e o serviço `http://ttools:80`.

O `.env` já está no `.gitignore`. Não publique o token.

## No GitHub Pages

1. Faça um fork deste repositório.
2. No fork, abra **Settings → Pages** e escolha **GitHub Actions** em **Source**.
3. Abra **Actions**, ative os fluxos, escolha **Pages** e clique em **Run workflow**.
4. O endereço aparece no fim da execução. Exemplo: `https://seu-usuario.github.io/ttools/`.

Todos os caminhos do site são relativos, então ele funciona dentro de uma subpasta.

## Servidor web próprio

Copie a pasta `web` para o servidor e aponte a raiz para ela:

```nginx
server {
    listen 80;
    server_name rpg.exemplo.com;
    root /var/www/ttools;
    index index.html;

    types {
        text/html              html;
        text/css               css;
        text/javascript        js;
        application/json       json;
        image/svg+xml          svg;
        image/webp             webp;
        font/woff2             woff2;
        text/plain             txt;
    }
    charset utf-8;
    gzip on;
    gzip_types text/css text/javascript application/json image/svg+xml;
    add_header Cache-Control "no-cache";
}
```

## Atualizar

```sh
git pull
docker compose up -d --build
```

Com domínio, use `docker compose -f compose.https.yaml up -d --build`. As fichas não são afetadas, porque ficam no navegador de cada pessoa.

O navegador só reconhece as fichas no mesmo endereço em que foram criadas. Trocar de domínio, de porta ou de `http` para `https` abre o site sem elas.

## Parar

```sh
docker compose down
```
