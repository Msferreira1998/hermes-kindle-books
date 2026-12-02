# hermes-kindle-books

Skill para o [Hermes Agent](https://github.com/NousResearch/hermes-agent) que busca livros no
Z-Library e manda o escolhido para o Kindle, tudo pelo Telegram.

> **English:** a [Hermes Agent](https://github.com/NousResearch/hermes-agent) skill. Ask for a book
> on Telegram, pick a number, and it lands on your Kindle. It searches Z-Library through the
> [zlib](https://zlib.heartleo.dev/) MCP server, bridged by Claude Code in headless mode, prefers
> EPUB (Kindle no longer accepts MOBI by e-mail) and sends it with Send to Kindle over SMTP.
> Setup steps below are in Portuguese; the commands are the same.

```
Você: livro duna
Hermes: 1. Duna (Crônicas de Duna) — Herbert, Frank (2015, epub, 3.92 MB)
        2. Duna — Frank Herbert (2015, epub, 701 KB)
        ...
        Qual número?
Você: 1
Hermes: 📚 Duna (Crônicas de Duna) enviado ao Kindle.
```

## Como funciona

```
Telegram → Hermes (skill livros-kindle) → livros-kindle buscar|enviar
        → claude -p (Claude Code headless) → zlib mcp → Z-Library / SMTP → Kindle
```

- `buscar <termo>`: pede até 10 resultados em epub/pdf, ordena **epub antes de pdf** e mostra 5.
  Guarda a lista em `~/.local/state/livros-kindle/ultima-busca.json`.
- `enviar <n>`: pega o id do item `n` dessa lista, baixa em `~/Livros` e envia ao Kindle por SMTP.
- Cada chamada ao Claude roda sem ferramentas embutidas (`--tools ""`), só com o servidor MCP
  do zlib (`--strict-mcp-config`) e só com a ferramenta da etapa liberada. A busca usa o MCP em
  `--read-only`; o envio fica preso a `~/Livros` (`--allowed-dir`).
- O id enviado vem do arquivo de estado, nunca do modelo, e nenhum texto do Z-Library entra no
  prompt de envio.

Por que epub e não mobi: o Send to Kindle recusa `.mobi` desde 2023. O epub é convertido pela
Amazon e chega com capa e texto ajustável; o PDF chega sem capa e com página fixa.

## Requisitos

- Node.js 20+ (sem dependências npm)
- [Claude Code](https://claude.com/claude-code) logado (`claude -p` funcionando)
- [zlib](https://zlib.heartleo.dev/) (CLI do Z-Library, MIT) v0.0.16+
- Hermes Agent com Telegram, toolsets `terminal` e `skills`
- Conta no Z-Library (grátis, 10 downloads/dia) e um e-mail com SMTP (ex.: Gmail com senha de app)

## Instalação

1. Clone, rode os testes e ponha o comando `livros-kindle` no PATH:
   ```sh
   git clone https://github.com/Msferreira1998/hermes-kindle-books.git
   cd hermes-kindle-books && npm run test:tdd
   ln -sfn "$PWD/bin/livros.mjs" ~/.local/bin/livros-kindle
   livros-kindle enviar x        # deve responder "número fora da última busca"
   ```
2. Instale o zlib em `~/.local/bin` (leia o script antes; ele confere o checksum):
   ```sh
   curl -fsSL https://raw.githubusercontent.com/heartleo/zlib/main/install.sh -o /tmp/zlib-install.sh
   ZLIB_INSTALL_DIR=$HOME/.local/bin sh /tmp/zlib-install.sh
   ```
3. Escolha um domínio que responda e grave no `.env` global do zlib:
   ```sh
   zlib doctor
   echo 'ZLIB_DOMAIN=https://z-lib.gd' >> ~/.config/zlib/.env
   ```
4. Entre na conta (precisa de terminal interativo; crie a conta com e-mail e senha, não com Google):
   ```sh
   zlib login
   ```
5. Configure o Kindle. Em amazon.com → Conteúdo e dispositivos → Preferências →
   Configurações de documentos pessoais: copie o e-mail `@kindle.com` e adicione o remetente à
   **lista de e-mails aprovados**. Depois:
   ```sh
   zlib kindle config          # Kindle (to), remetente (from), host, porta, security
   ```
   A senha do SMTP **não** é pedida nessa tela. Grave a senha de app no `.env`:
   ```zsh
   read -s "p?Senha de app: "; echo; printf 'ZLIB_SMTP_PWD=%s\n' "$p" >> ~/.config/zlib/.env; chmod 600 ~/.config/zlib/.env; unset p
   ```
6. Instale a skill no Hermes:
   ```sh
   mkdir -p ~/.hermes/skills/productivity
   ln -sfn "$PWD/hermes-skill/livros-kindle" ~/.hermes/skills/productivity/livros-kindle
   hermes skills list | grep livros-kindle
   ```
7. Modelos grátis às vezes ignoram a descrição da skill. Se o Hermes responder sobre o livro em
   vez de buscar, acrescente à memória dele (`~/.hermes/memories/MEMORY.md`, entradas separadas por `§`):
   ```
   §
   Livros: quando eu citar um livro para ler ("livro X", "manda pro kindle") NÃO responda sobre o livro: carregue a skill livros-kindle e rode livros-kindle buscar "<minhas palavras>".
   ```
   Reinicie o gateway (`systemctl --user restart hermes-gateway`).

## Testar sem o Hermes

```sh
livros-kindle buscar "duna"
livros-kindle enviar 1          # gasta 1 download da cota do dia
zlib profile                          # mostra a cota
```

## Configuração opcional

| Variável | Padrão |
| --- | --- |
| `LIVROS_CLAUDE` | `claude` |
| `LIVROS_ZLIB` | `~/.local/bin/zlib` |
| `LIVROS_ESTADO` | `~/.local/state/livros-kindle/ultima-busca.json` |
| `LIVROS_TIMEOUT_MS` | `180000` |

## Problemas comuns

| Sintoma | Causa e saída |
| --- | --- |
| `domain is not configured` | Falta `ZLIB_DOMAIN` (passo 3) |
| Senha errada no `zlib login` | Conta criada com Google ou num site falso de Z-Library; crie uma conta nova com e-mail e senha no domínio do `zlib doctor` |
| `not logged in` | Sessão expirou: `zlib login` |
| Enviado, mas não aparece no Kindle | Remetente fora da lista aprovada da Amazon, ou Kindle sem Wi-Fi/sincronizar |
| `daily limit reached` | Cota de 10/dia do Z-Library |

## Desenvolvimento

- Testes: `npm run test:tdd` (`node:test`, com um Claude falso em `tests/fake-claude.mjs`).
- Especificação completa (requisitos, cenários, decisões): `specs/completed/0001-livros-kindle/spec.md`.

## Contribuir

Issues e pull requests são bem-vindos. Antes de abrir um PR, rode `npm run test:tdd`; todo
comportamento novo vem com um teste em `tests/livros.test.js` e, se mudar o que a spec diz, com
a atualização em `specs/completed/0001-livros-kindle/spec.md`.

## Licença

[MIT](LICENSE). O [zlib](https://github.com/heartleo/zlib) é um projeto separado, também MIT.

## Aviso

O Z-Library distribui obras protegidas por direito autoral sem licença. O uso é por conta e risco
de quem instala.
