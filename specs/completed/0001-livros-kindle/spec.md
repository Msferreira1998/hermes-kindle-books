# Especificação integrada: Livros no Kindle pelo Hermes

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0001 |
| Slug | 0001-livros-kindle |
| Status | Complete |
| Effort | 2 |
| Effort updated at | 2026-12-02 |
| Effort rationale | Dois subcomandos pequenos sem dependências npm, uma skill Hermes e testes com Claude falso; integração real depende de login feito pelo usuário. |
| ClickUp Task | |
| Milestones | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não |
| Atualizada em | 2026-12-02 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Para ler um livro no Kindle, o Matheus precisa abrir um computador, achar o arquivo e mandá-lo por
e-mail. Ele já conversa com o Hermes (secretário na VPS) pelo Telegram várias vezes por dia, mas o Hermes não
sabe buscar nem entregar livros. Origem: `specs/backlog/0001-livros-kindle.md` e
`specs/inbox/2026-12-02-014120-hermes-busca-livros-no-z-library-e-manda-pro-kindle.md`.

#### Resultado desejado

Pelo Telegram, o Matheus pede um livro, recebe uma lista numerada, responde com o número e o livro
chega no Kindle, sem tocar em outra ferramenta.

#### Métricas de sucesso

- Do pedido ao "enviado ao Kindle" em no máximo 2 mensagens do Matheus (pedido + número).
- Cada etapa responde em até 3 minutos (timeout do script).
- Zero envio para número fora da última busca (coberto por teste).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001** [critical] O servidor MCP do zlib v0.0.16 expõe `search_books` (query, count, extensions) e `download_book` (id, dir, send_to_kindle) — Verdict: verified — Confidence: high — Evidence: research/zlib-mcp-tools.md#ferramentas — Budget: 1/3
- **R-002** [high] O Claude Code 2.1.334 aceita `--tools ""`, `--strict-mcp-config`, `--mcp-config`, `--json-schema` e `--no-session-persistence` em `-p` — Verdict: verified — Confidence: high — Evidence: research/claude-cli-flags.md#flags — Budget: 1/3
- **R-004** [critical] `claude -p --output-format json --json-schema` devolve o objeto em `structured_output` (e o texto em `result`); `--tools ""` é aceito; `zlib search` sem login falha com "not logged in. Run `zlib login` first."; `zlib mcp` tem `--read-only`, `--allowed-dir` e `--disable-weread` — Verdict: verified — Confidence: high — Evidence: research/claude-cli-flags.md#verificacao — Budget: 1/2
- **R-003** [medium] A ponte do rapport-diario roda `claude -p --output-format json` com prompt por stdin e lista de ferramentas proibidas — Verdict: verified — Confidence: high — Evidence: research/claude-cli-flags.md#precedente-rapport — Budget: 1/2

#### Fontes e contexto consultados

- `~/Documentos/rapport-diario/src/executor.mjs` e `hermes-skill/rapport-aprovacao/SKILL.md` (precedente da ponte e da skill).
- Saída de `zlib --help`, `zlib download --help`, `zlib search --help`, `zlib config --json` e `tools/list` do `zlib mcp`, em 2026-12-02.

#### Documentação consultada

- zlib (heartleo/zlib) v0.0.16, https://zlib.heartleo.dev/ e README do GitHub, 2026-12-02: comandos, MCP, login local.
- `claude --help`, Claude Code 2.1.334, 2026-12-02: flags do modo `-p`.

#### Artefatos de pesquisa armazenados

- `specs/completed/0001-livros-kindle/research/zlib-mcp-tools.md`: lista de ferramentas do `zlib mcp` v0.0.16 (MIT), obtida por `tools/list` em 2026-12-02; define o contrato MCP.
- `specs/completed/0001-livros-kindle/research/claude-cli-flags.md`: flags do Claude Code 2.1.334 e precedente do rapport-diario, 2026-12-02; define a ponte.

#### Dúvidas respondidas

- **Q**: O que o Hermes faz com o zlib? → **A**: busca e manda ao Kindle (usuário, 2026-12-02).
- **Q**: Como ligar? → **A**: servidor MCP via Claude Code como ponte, como no rapport (usuário, 2026-12-02).
- **Q**: Quantos resultados, quais formatos, confirmação? → **A**: decisão inferida após "vai fazendo todos os passos": 5 resultados, epub e pdf, o número escolhido é a confirmação (DEC-003).

- **Q**: Revisão do council (2026-12-02, Nemotron 3.5 Super VL e Nemotron 3 Ultra; Gemini sem cota) → **A**: incorporados escrita atômica do estado, estado corrompido = sem estado, `--allowed-dir`/`--disable-weread` no envio e regra do número na skill; alternativa CLI direto registrada em DEC-001.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Subcomando `buscar <termo>`: lista numerada de até 5 livros em epub/pdf.
- Subcomando `enviar <n>`: baixa o item `n` da última busca e manda ao Kindle.
- Skill Hermes `livros-kindle` que aciona os dois subcomandos pelo Telegram.

#### Fora de escopo

- Mandar o arquivo no Telegram, WeRead, edição de metadados, favoritos, histórico e recomendações.
- Fallback sem Claude Code (CLI direto ou Hermes) e agendamento por cron.
- Fazer `zlib login` ou `zlib kindle config`: o Matheus faz uma vez, fora do chat.

#### Atores

- **Matheus**: único usuário; pede livros e escolhe o número no Telegram.
- **Hermes Agent**: recebe a mensagem, roda o subcomando pela skill e repassa a saída.
- **Claude Code headless**: ponte para o servidor MCP do zlib, com uma ferramenta por etapa.

### 4. Princípios e restrições do projeto

- **PR-001**: Node.js ESM sem dependências npm, testes com `node:test` (mesmo padrão do `rapport-diario`).
- **PR-002**: Menor privilégio: cada `claude -p` vê só a ferramenta MCP da sua etapa e nenhuma ferramenta embutida.
- **PR-003**: Quanto menos o modelo do Hermes precisa acertar, menos falha: o estado da busca fica em arquivo, não na memória da conversa.
- **PR-004**: Credenciais ficam só na configuração do zlib; nunca em prompt, estado, log ou chat.

### 5. Histórias de usuário

#### US-001 — Buscar um livro pelo Telegram (P1)

Como Matheus, quero pedir um livro ao Hermes e ver uma lista numerada, para escolher a edição certa.

**Por que P1**: sem a busca não existe o envio.
**Teste independente**: `node --test` com Claude falso devolvendo 7 livros mostra 5 linhas numeradas e grava o estado.
**Requisitos**: FR-001, FR-002, FR-004, FR-005, NFR-001, NFR-002, NFR-003

#### US-002 — Mandar o livro escolhido ao Kindle (P1)

Como Matheus, quero responder só com o número, para o livro chegar no Kindle sem outro passo.

**Por que P1**: é o resultado que o Matheus pediu.
**Teste independente**: com estado salvo, `enviar 2` chama o Claude falso com o id do item 2 e imprime o título enviado.
**Requisitos**: FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Busca devolve lista numerada e guarda o estado

**Cobre**: US-001, FR-001, FR-002, FR-005, NFR-001, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @FR-005 @NFR-001 @NFR-003 @AC-001
Feature: Buscar livros

  Scenario: Busca com resultados
    Given o Claude responde 7 livros para "duna"
    When o Matheus roda "buscar duna"
    Then a saída tem 5 linhas numeradas de 1 a 5 com título, autor, ano, formato e tamanho
    And o estado guarda o termo e os 5 ids na mesma ordem
    And o Claude recebeu "--tools" vazio, "--strict-mcp-config", o zlib em modo "--read-only" e só "mcp__zlib__search_books" permitido
    And nem o prompt nem o estado contêm senha, cookie ou e-mail
```

#### AC-009 — Epub antes de PDF

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-009
Feature: Buscar livros

  Scenario: Resultados misturados
    Given o Claude responde 7 livros nos formatos pdf, epub, pdf, pdf, epub, pdf, epub
    When o Matheus roda "buscar napoleao"
    Then a lista mostra os 3 epub primeiro, na ordem recebida, e depois 2 pdf
    And o prompt pede count 10
```

#### AC-002 — Busca sem resultados

**Cobre**: US-001, FR-001, FR-002, FR-004

```gherkin
@US-001 @FR-001 @FR-002 @FR-004 @AC-002
Feature: Buscar livros

  Scenario: Nenhum livro encontrado
    Given o Claude responde lista vazia para "xyzabc"
    When o Matheus roda "buscar xyzabc"
    Then a saída é "Nada encontrado para xyzabc"
    And o estado fica com a lista vazia
    And a saída do processo é 0
```

#### AC-003 — Falha do Claude na busca

**Cobre**: US-001, FR-001, FR-004, NFR-002

```gherkin
@US-001 @FR-001 @FR-004 @NFR-002 @AC-003
Feature: Buscar livros

  Scenario: Login vencido
    Given existe um estado de busca anterior
    And o Claude termina com erro "not logged in"
    When o Matheus roda "buscar duna"
    Then a saída de erro contém "not logged in"
    And o processo sai com código diferente de 0
    And o estado anterior fica intacto
```

#### AC-004 — Envio do item escolhido ao Kindle

**Cobre**: US-002, FR-003, FR-005, NFR-001, NFR-003

```gherkin
@US-002 @FR-003 @FR-005 @NFR-001 @NFR-003 @AC-004
Feature: Mandar ao Kindle

  Scenario: Número válido
    Given o estado tem 5 livros e o item 2 é "Duna" com id "123:abc"
    And o Claude responde envio concluído
    When o Matheus roda "enviar 2"
    Then o prompt pede "download_book" com id "123:abc", send_to_kindle true e a pasta ~/Livros
    And o Claude recebeu só "mcp__zlib__download_book" permitido e "--tools" vazio
    And a saída é "📚 Duna enviado ao Kindle."
```

#### AC-005 — Número fora da última busca

**Cobre**: US-002, FR-002, FR-003, FR-004

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @AC-005
Feature: Mandar ao Kindle

  Scenario Outline: Número inválido ou sem busca
    Given <estado>
    When o Matheus roda "enviar <n>"
    Then a saída de erro contém "número fora da última busca"
    And o Claude não é chamado
    And o processo sai com código diferente de 0

    Examples:
      | estado              | n   |
      | o estado tem 5 livros | 9 |
      | o estado tem 5 livros | abc |
      | não existe estado   | 1   |
      | o estado está corrompido | 1 |
```

#### AC-006 — Falha no envio (cota ou SMTP)

**Cobre**: US-002, FR-003, FR-004, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @AC-006
Feature: Mandar ao Kindle

  Scenario: Cota diária esgotada
    Given o estado tem 5 livros
    And o Claude responde ok false com erro "daily limit reached"
    When o Matheus roda "enviar 1"
    Then a saída de erro contém "daily limit reached"
    And o processo sai com código diferente de 0
```

#### AC-007 — Tempo esgotado

**Cobre**: US-001, FR-004, NFR-002

```gherkin
@US-001 @FR-004 @NFR-002 @AC-007
Feature: Limite de tempo

  Scenario: Claude não responde
    Given o limite de tempo é 1 segundo
    And o Claude demora mais que isso
    When o Matheus roda "buscar duna"
    Then a saída de erro contém "tempo esgotado"
    And o processo sai com código diferente de 0
```

#### AC-008 — Skill do Hermes aciona só os dois subcomandos

**Cobre**: US-002, FR-005, NFR-001, NFR-003

```gherkin
@US-002 @FR-005 @NFR-001 @NFR-003 @AC-008
Feature: Skill Hermes

  Scenario: Instruções da skill
    Given o arquivo hermes-skill/livros-kindle/SKILL.md
    Then ele manda rodar "livros-kindle buscar" para pedido de livro e "livros-kindle enviar" para um número dado logo após uma lista de livros
    And ele limita a ação a mensagens do próprio usuário no Telegram
    And ele proíbe rodar outros comandos do zlib e pedir senha no chat
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `buscar <termo>` deve chamar o Claude headless com o servidor `zlib mcp --read-only`, pedir `search_books` com `extensions` epub e pdf e `count` 10, ordenar epub antes de pdf (mantendo a ordem do Z-Library dentro de cada formato) e imprimir até 5 resultados numerados (título, autor, ano, formato, tamanho), ou "Nada encontrado para <termo>".
- **FR-002**: `buscar` deve gravar o termo e a lista (id, título) no arquivo de estado só quando o Claude responder com sucesso, por escrita atômica (arquivo temporário + rename); `enviar` deve ler a lista desse arquivo e tratar arquivo ausente ou corrompido como "sem busca".
- **FR-003**: `enviar <n>` deve validar `n` contra o estado e chamar o Claude headless pedindo `download_book` com o id do item, `send_to_kindle: true` e `dir` ~/Livros, com o servidor `zlib mcp --allowed-dir ~/Livros --disable-weread`; o prompt leva só o id vindo do estado (nunca título ou texto do Z-Library); imprime "📚 <título> enviado ao Kindle.".
- **FR-004**: Qualquer falha (número inválido, estado ausente, erro do Claude, ok false, tempo esgotado) deve sair com código diferente de 0 e uma linha de erro legível, sem alterar o estado.
- **FR-005**: A skill Hermes `livros-kindle` deve mapear pedido de livro para `buscar` e resposta numérica para `enviar` somente quando a última resposta do Hermes foi uma lista de livros, repassando a saída ao Matheus; erro de login vira a dica "rode `zlib login` na VPS".

#### Não funcionais

- **NFR-001**: Cada chamada ao Claude usa `--tools ""`, `--strict-mcp-config`, só o servidor zlib e só a ferramenta MCP da etapa em `--allowedTools`. **Verificação**: teste de unidade sobre os argumentos (AC-001, AC-004) e inspeção da skill (AC-008).
- **NFR-002**: Cada chamada ao Claude tem limite de 3 minutos (configurável por `LIVROS_TIMEOUT_MS`) e falha com "tempo esgotado". **Verificação**: teste com Claude falso lento (AC-003, AC-006, AC-007).
- **NFR-003**: Prompt, estado e saída não contêm credenciais; o script não lê a config do zlib. **Verificação**: teste sobre prompt/estado (AC-001, AC-004) e inspeção da skill (AC-008).

#### Erros e casos-limite

- Termo vazio → erro "uso: livros.mjs buscar <termo> | enviar <n>", sem Claude.
- Resposta do Claude que não segue o schema → erro "resposta inválida do Claude".
- Mais de 5 resultados → só os 5 primeiros, na ordem do Z-Library.
- Arquivo de estado com JSON inválido → tratado como "sem busca" (AC-005).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Contexto existente

- Repositório novo, sem código. Precedente: `~/Documentos/rapport-diario` (Node ESM, `node:test`, `spawnSync("claude", ...)` com prompt por stdin).
- zlib v0.0.16 em `~/.local/bin/zlib`; Claude Code 2.1.334; Hermes em `~/.hermes` com skills em `~/.hermes/skills/`.

#### Arquitetura e módulos

- `src/livros.mjs`: funções puras e E/S pequena — `argsClaude(etapa)`, `promptBusca(termo)`, `promptEnvio(livro)`, `formatarLista(livros)`, `lerEstado()`, `gravarEstado()`, `chamarClaude(etapa, prompt)`, `buscar(termo)`, `enviar(n)`.
- `bin/livros.mjs`: CLI; despacha `buscar`/`enviar`, imprime e define o código de saída.
- `hermes-skill/livros-kindle/SKILL.md`: instruções da skill; instalada por link em `~/.hermes/skills/productivity/livros-kindle`.
- Ponte: `claude -p --output-format json --no-session-persistence --tools "" --strict-mcp-config --mcp-config <json> --allowedTools mcp__zlib__<ferramenta> --json-schema <schema>`, prompt por stdin. Binários por env (`LIVROS_CLAUDE`, `LIVROS_ZLIB`) para os testes.

#### Migrations

- Não aplicável: sem banco.

#### Models

- Não aplicável: só o objeto de estado descrito na seção 9.

#### Controllers e casos de uso

- `buscar(termo)` e `enviar(n)` em `src/livros.mjs`; entrada pela linha de comando; sem autorização própria (a skill age só para o Matheus).

#### Views e experiência

- Não aplicável: saída em texto repassada pelo Hermes no Telegram.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável: execução síncrona por pedido.

#### Estrutura de arquivos

```text
specs/completed/0001-livros-kindle/
  spec.md
  research/
bin/livros.mjs
src/livros.mjs
hermes-skill/livros-kindle/SKILL.md
tests/livros.test.js
tests/fake-claude.mjs
package.json
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Última busca | arquivo `~/.local/state/livros-kindle/ultima-busca.json` (`LIVROS_ESTADO` nos testes) | `termo`, `em` (ISO), `livros[]` com `id` (id:hash) e `titulo`; no máximo 5; sobrescrita a cada busca bem-sucedida | 1 arquivo, 0..5 livros |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Última busca | ausente ou anterior | busca bem-sucedida | nova lista | falha não altera o arquivo |

#### Migração e retenção

- Não aplicável: só a última busca é guardada; arquivos baixados ficam em `~/Livros` por decisão do Matheus.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. O Matheus usa o chat do Telegram do Hermes, que já existe; esta entrega só produz texto de saída.

#### Stack e convenções de interface

- Não aplicável: sem tela.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: o fluxo é pedido → lista → número → confirmação, no Telegram.

#### Menus e navegação principal

- Não aplicável: sem menu; a skill do Hermes é acionada pela mensagem.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Não aplicável | Não aplicável | Sem interface | Não aplicável | Não aplicável | Não aplicável | Não aplicável |

#### Estados e acessibilidade

- Não aplicável: texto simples no Telegram.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: sem superfície visual.

#### APIs expostas

- CLI: `node bin/livros.mjs buscar <termo>` e `node bin/livros.mjs enviar <n>`; saída 0 com texto, ≠0 com erro em stderr.

#### APIs externas utilizadas

- Claude Code CLI `-p` (assinatura do Matheus), timeout 3 min, sem retry, sem fallback.
- `zlib mcp` v0.0.16 via stdio: `search_books` (modo `--read-only`) e `download_book`. Login e SMTP pela config local do zlib.

#### Documentação das APIs consultadas

- `research/zlib-mcp-tools.md` e `research/claude-cli-flags.md`.

#### Eventos e outros contratos

- Schema de saída da busca: `{"livros":[{"id","titulo","autor","ano","formato","tamanho"}]}`.
- Schema de saída do envio: `{"ok":boolean,"titulo":string,"erro":string}`.

### 11. Estratégia TDD

- **Unidade**: `argsClaude`, `formatarLista`, validação de `n`, prompts sem credenciais.
- **Integração/contrato**: `bin/livros.mjs` com `tests/fake-claude.mjs` no lugar do Claude (grava argumentos e stdin, devolve resposta configurada).
- **BDD/aceite**: Gherkin da seção 6 orienta os casos de `tests/livros.test.js`.
- **Runner TDD**: `node:test` via `npm run test:tdd` (PR-001).
- **E2E**: uma busca real após o `zlib login` do Matheus, manual.
- **Verificação manual**: envio real ao Kindle, porque depende da conta Amazon e do SMTP do Matheus. Responsável: Matheus. Feita em 2026-12-02: pelo Telegram, "Napoleão: uma vida" chegou em PDF às 18:08 (sem capa, motivou DEC-005) e "Napoleão" (Cronin) em epub às 18:17, com capa, confirmado pelo Matheus; `zlib profile` → 2/10 downloads.
- **Regressão**: `npm run test:tdd` → 8 pass, 0 fail (2026-12-02). Integração real: `node bin/livros.mjs buscar "duna frank herbert"` sem login → `✗ not logged in. Ask the user to run \`zlib login\` in their terminal.`, exit 1, 6,5 s.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, FR-005, NFR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso AC-001 em tests/livros.test.js com marcador `SPECSFY: AC-001` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |
| US-001, FR-001, AC-009 | AC-009 na seção 6 | caso AC-009 em tests/livros.test.js com marcador `SPECSFY: AC-009` | RED 2026-12-02: ordem pdf/epub misturada | GREEN 2026-12-02: `npm run test:tdd` 9/9 | Regressão 2026-12-02: 9/9 |
| US-001, FR-001, FR-002, FR-004, AC-002 | AC-002 na seção 6 | caso AC-002 em tests/livros.test.js com marcador `SPECSFY: AC-002` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |
| US-001, FR-001, FR-004, NFR-002, AC-003 | AC-003 na seção 6 | caso AC-003 em tests/livros.test.js com marcador `SPECSFY: AC-003` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |
| US-002, FR-003, FR-005, NFR-001, NFR-003, AC-004 | AC-004 na seção 6 | caso AC-004 em tests/livros.test.js com marcador `SPECSFY: AC-004` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |
| US-002, FR-002, FR-003, FR-004, AC-005 | AC-005 na seção 6 | caso AC-005 em tests/livros.test.js com marcador `SPECSFY: AC-005` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |
| US-002, FR-003, FR-004, NFR-002, AC-006 | AC-006 na seção 6 | caso AC-006 em tests/livros.test.js com marcador `SPECSFY: AC-006` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |
| US-001, FR-004, NFR-002, AC-007 | AC-007 na seção 6 | caso AC-007 em tests/livros.test.js com marcador `SPECSFY: AC-007` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |
| US-002, FR-005, NFR-001, NFR-003, AC-008 | AC-008 na seção 6 | caso AC-008 em tests/livros.test.js com marcador `SPECSFY: AC-008` | RED 2026-12-02: `npm run test:tdd` falha 8/8 — bin/livros.mjs e SKILL.md ausentes | GREEN 2026-12-02: `npm run test:tdd` 8/8 | Regressão 2026-12-02: `npm run test:tdd` 8/8; ponte real `buscar` → "not logged in" em 6,5 s, exit 1, estado intacto |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-001 | AC-002 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-001 | AC-003 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-001 | AC-009 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-002 | AC-001 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-002 | AC-002 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-002 | AC-005 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-003 | AC-004 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-003 | AC-005 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-003 | AC-006 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-004 | AC-002 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-004 | AC-003 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-004 | AC-005 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-004 | AC-006 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-004 | AC-007 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-005 | AC-001 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-005 | AC-004 | Integração | tests/livros.test.js | Passed (2026-12-02) |
| FR-005 | AC-008 | Inspeção | tests/livros.test.js | Passed (2026-12-02) |
| NFR-001 | AC-001 | Unidade | npm run test:tdd | Passed (2026-12-02) |
| NFR-001 | AC-004 | Unidade | npm run test:tdd | Passed (2026-12-02) |
| NFR-001 | AC-008 | Inspeção | npm run test:tdd | Passed (2026-12-02) |
| NFR-002 | AC-003 | Integração | npm run test:tdd | Passed (2026-12-02) |
| NFR-002 | AC-006 | Integração | npm run test:tdd | Passed (2026-12-02) |
| NFR-002 | AC-007 | Integração | npm run test:tdd | Passed (2026-12-02) |
| NFR-003 | AC-001 | Unidade | npm run test:tdd | Passed (2026-12-02) |
| NFR-003 | AC-004 | Unidade | npm run test:tdd | Passed (2026-12-02) |
| NFR-003 | AC-008 | Inspeção | npm run test:tdd | Passed (2026-12-02) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY, 2026-12-02)
- **Comando**: `node .agents/skills/specsfy-04-validate/scripts/validate_spec.mjs specs/completed/0001-livros-kindle/spec.md`
- **Achados**: 0 BLOCKER, 0 WARNING. Cobertura mínima: US-001 (4 AC), US-002 (4), FR-001 (3), FR-002 (3), FR-003 (3), FR-004 (5), FR-005 (3), NFR-001 (3), NFR-002 (3), NFR-003 (3). NOTE: AC-004 não cita `--allowed-dir`; coberto em FR-003 e pelo teste de argumentos.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-02)
- **Comando**: `node .agents/skills/specsfy-05-tasks/scripts/validate_tasks.mjs specs/completed/0001-livros-kindle/spec.md`
- **Achados**: 14 tarefas (8 TEST/TDD, 3 CODE, 2 OPS, 1 DOC); 18/18 IDs cobertos; T001–T009 concluídas com RED; nenhuma tarefa [P] (arquivos compartilhados).

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-02)
- **Comando**: `node .agents/skills/specsfy-06-tdd-bdd/scripts/check_traceability.mjs specs/completed/0001-livros-kindle/spec.md .`
- **Achados**: 16/16 tarefas; `npm run test:tdd` 9/9; rastreabilidade `--full-chain` OK (19 IDs); QA PASSED; envio real ao Kindle confirmado pelo Matheus (epub com capa).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Runner TDD: `node:test` via `npm run test:tdd` (PR-001, mesmo padrão do rapport-diario).

#### Fase 0 — Setup

- [x] T001 [OPS] Criar package.json com `type: module` e script `test:tdd`, e o Claude falso tests/fake-claude.mjs — Refs: NFR-001, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Confirmar que não há package.json nem dependências npm (PR-001).
  - [x] **EXECUTE**: Escrever package.json e tests/fake-claude.mjs, que grava argv e stdin em `FAKE_CLAUDE_LOG`, dorme `FAKE_CLAUDE_SLEEP_MS`, devolve `FAKE_CLAUDE_OUT` e sai com `FAKE_CLAUDE_EXIT`.
  - [x] **VERIFY**: `npm run test:tdd` roda (0 testes) sem erro.
  - [x] **VISUAL**: Não aplicável: entrega sem interface visual, só texto no Telegram.
  - [x] **EVIDENCE**: Registrar comando e saída na seção 11.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.

#### Fase 1 — RED TDD informado pelo BDD

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-001 um caso falhando em tests/livros.test.js — Refs: US-001, FR-001, FR-002, FR-005, NFR-001, NFR-003, AC-001 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-001 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-001`: busca com 7 livros vira 5 linhas numeradas, estado salvo, argumentos mínimos e prompt sem credenciais.
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-002 um caso falhando em tests/livros.test.js — Refs: US-001, FR-001, FR-002, FR-004, AC-002 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-002 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-002`: busca vazia imprime "Nada encontrado para xyzabc" e grava lista vazia.
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-003 um caso falhando em tests/livros.test.js — Refs: US-001, FR-001, FR-004, NFR-002, AC-003 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-003 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-003`: erro "not logged in" sai ≠0 e preserva o estado anterior.
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-004 um caso falhando em tests/livros.test.js — Refs: US-002, FR-003, FR-005, NFR-001, NFR-003, AC-004 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-004 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-004`: enviar 2 pede download_book com o id do estado, só essa ferramenta, e imprime o título.
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-005 um caso falhando em tests/livros.test.js — Refs: US-002, FR-002, FR-003, FR-004, AC-005 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-005 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-005`: número 9, "abc", estado ausente ou corrompido dão erro sem chamar o Claude.
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-006 um caso falhando em tests/livros.test.js — Refs: US-002, FR-003, FR-004, NFR-002, AC-006 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-006 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-006`: ok false com "daily limit reached" sai ≠0 com a mensagem.
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T008 [TEST] [TDD] [US-001] Derivar do AC-007 um caso falhando em tests/livros.test.js — Refs: US-001, FR-004, NFR-002, AC-007 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-007 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-007`: Claude falso lento com LIVROS_TIMEOUT_MS=1000 dá "tempo esgotado".
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-008 um caso falhando em tests/livros.test.js — Refs: US-002, FR-005, NFR-001, NFR-003, AC-008 — Depends: T001
  - [x] **PREP**: Ler o Gherkin do AC-008 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Escrever o caso com marcador `SPECSFY: AC-008`: SKILL.md cita buscar/enviar, a regra do número após lista, só o Matheus, e proíbe outros comandos do zlib e senha no chat.
  - [x] **VERIFY**: Observar RED válido (módulo ou comportamento ausente).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

#### Fase 2 — US-001 Buscar um livro (P1)

**Objetivo**: lista numerada no Telegram.
**Teste independente**: `npm run test:tdd -- --test-name-pattern=AC-00[1237]`.

- [x] T010 [CODE] [US-001] Implementar `buscar` em src/livros.mjs e bin/livros.mjs — Refs: US-001, FR-001, FR-002, FR-004, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-007 — Depends: T002, T003, T004, T008
  - [x] **PREP**: Confirmar RED de T002, T003, T004 e T008; rodar `$specsfy-documentator` para `docs/` antes de executar.
  - [x] **EXECUTE**: Implementar argsClaude, promptBusca, chamarClaude (timeout, structured_output com fallback em result), formatarLista, gravarEstado atômico e o subcomando buscar.
  - [x] **VERIFY**: Rodar `npm run test:tdd` e ver GREEN de AC-001, AC-002, AC-003 e AC-007.
  - [x] **VISUAL**: Não aplicável: entrega sem interface visual, só texto no Telegram.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","FR-002","FR-004","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-007"],"files":["src/livros.mjs","bin/livros.mjs"],"commands":[{"run":"npm run test:tdd","exit":0}]} -->

**Checkpoint**: `buscar` com Claude falso imprime a lista e grava o estado.

#### Fase 3 — US-002 Mandar ao Kindle (P1)

**Objetivo**: o número escolhido chega ao Kindle.
**Teste independente**: `npm run test:tdd -- --test-name-pattern=AC-00[4568]`.

- [x] T011 [CODE] [US-002] Implementar `enviar` em src/livros.mjs e bin/livros.mjs — Refs: US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003, AC-004, AC-005, AC-006 — Depends: T005, T006, T007, T010
  - [x] **PREP**: Confirmar RED de T005, T006 e T007; rodar `$specsfy-documentator` para `docs/` antes de executar.
  - [x] **EXECUTE**: Implementar lerEstado (ausente/corrompido = sem busca), validação de n, promptEnvio só com o id e servidor com --allowed-dir ~/Livros --disable-weread.
  - [x] **VERIFY**: Rodar `npm run test:tdd` e ver GREEN de AC-004, AC-005 e AC-006.
  - [x] **VISUAL**: Não aplicável: entrega sem interface visual, só texto no Telegram.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003","AC-004","AC-005","AC-006"],"files":["src/livros.mjs","bin/livros.mjs"],"commands":[{"run":"npm run test:tdd","exit":0}]} -->

- [x] T012 [CODE] [US-002] Escrever a skill Hermes em hermes-skill/livros-kindle/SKILL.md — Refs: US-002, FR-005, NFR-001, NFR-003, AC-008 — Depends: T009, T011
  - [x] **PREP**: Confirmar RED de T009 e ler hermes-skill/rapport-aprovacao do rapport-diario como modelo; rodar `$specsfy-documentator` para `docs/` antes de executar.
  - [x] **EXECUTE**: Escrever SKILL.md com gatilhos, comandos, regra do número após lista, dica de `zlib login` e proibições.
  - [x] **VERIFY**: Rodar `npm run test:tdd` e ver GREEN de AC-008.
  - [x] **VISUAL**: Não aplicável: entrega sem interface visual, só texto no Telegram.
  - [x] **EVIDENCE**: Registrar GREEN e arquivo.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T012","refs":["US-002","FR-005","NFR-001","NFR-003","AC-008"],"files":["hermes-skill/livros-kindle/SKILL.md"],"commands":[{"run":"npm run test:tdd","exit":0}]} -->

#### Fase final — Qualidade e operação

- [x] T013 [DOC] Atualizar .specsfy/STACK.md com package.json, runner e binários — Refs: NFR-001, NFR-002, NFR-003 — Depends: T012
  - [x] **PREP**: Rodar o monitor de contexto.
  - [x] **EXECUTE**: Registrar package.json, `test:tdd`, `LIVROS_CLAUDE`, `LIVROS_ZLIB`, `LIVROS_ESTADO`, `LIVROS_TIMEOUT_MS`.
  - [x] **VERIFY**: Monitor de contexto em CURRENT.
  - [x] **VISUAL**: Não aplicável: entrega sem interface visual, só texto no Telegram.
  - [x] **EVIDENCE**: Registrar comando do monitor.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.

- [x] T014 [OPS] Instalar a skill no Hermes por link em ~/.hermes/skills/productivity/livros-kindle e rodar a regressão em tests/livros.test.js — Refs: US-001, US-002, FR-005, AC-001, AC-004, AC-008 — Depends: T013
  - [x] **PREP**: Conferir que a pasta de skills do Hermes existe.
  - [x] **EXECUTE**: Criar o link simbólico e rodar `npm run test:tdd` completo e o check de rastreabilidade.
  - [x] **VERIFY**: 8 casos GREEN e rastreabilidade sem gaps; `hermes skills list` mostra livros-kindle.
  - [x] **VISUAL**: Não aplicável: entrega sem interface visual, só texto no Telegram.
  - [x] **EVIDENCE**: Registrar contagens e comandos finais.
  - [x] **IMPROVE**: Registrar retrospectiva.

- [x] T016 [TEST] [TDD] [US-001] Derivar do AC-009 um caso falhando em tests/livros.test.js — Refs: US-001, FR-001, AC-009 — Depends: T014
  - [x] **PREP**: Ler o Gherkin do AC-009 na seção 6 e confirmar IDs.
  - [x] **EXECUTE**: Caso com marcador `SPECSFY: US-001 FR-001 AC-009`: 7 livros mistos viram 3 epub + 2 pdf e o prompt pede count 10.
  - [x] **VERIFY**: RED observado: a lista mantinha pdf e epub misturados.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: RED registrado na seção 11.
  - [x] **IMPROVE**: Nenhuma; caso único cobre ordem e quantidade pedida.

- [x] T015 [CODE] [US-001] Ordenar epub antes de pdf em src/livros.mjs — Refs: US-001, FR-001, AC-009 — Depends: T016
  - [x] **PREP**: Pedido do Matheus após o 1º envio real (PDF sem capa); teste AC-009 escrito e RED observado.
  - [x] **EXECUTE**: `count` 10 e ordenação estável epub → pdf antes de cortar em 5.
  - [x] **VERIFY**: `npm run test:tdd` 9/9.
  - [x] **VISUAL**: Não aplicável: entrega sem interface visual, só texto no Telegram.
  - [x] **EVIDENCE**: Seções 11 e 12 atualizadas com AC-009.
  - [x] **IMPROVE**: Nenhuma melhoria adicional; mudança mínima.
  <!-- specsfy:evidence {"task":"T015","refs":["US-001","FR-001","AC-009"],"files":["src/livros.mjs","tests/livros.test.js"],"commands":[{"run":"npm run test:tdd","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 → T002–T009 → T010 → T011 → T012 → T013 → T014.
- Tarefas paralelas: nenhuma; T002–T009 compartilham tests/livros.test.js e T010–T011 compartilham src/livros.mjs.
- Estratégia de MVP: US-001 + US-002 juntas; uma sem a outra não entrega valor.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- `zlib` v0.0.16 em `~/.local/bin/zlib` (instalado em 2026-12-02).
- `zlib login` e `zlib config kindle` (to, from, SMTP) feitos pelo Matheus; remetente aprovado na Amazon.
- Claude Code logado na VPS (assinatura do Matheus).

#### Riscos

- Domínio do Z-Library muda ou cai → o zlib tem `doctor`/`mirrors`; erro repassado ao Matheus.
- Atualização do zlib renomeia ferramentas MCP → teste de contrato manual após `zlib update`; versão registrada em R-001.
- Texto vindo do Z-Library tenta instruir o modelo → só uma ferramenta por etapa, sem ferramentas embutidas, e o id enviado vem do estado, não do modelo.
- Obras protegidas por direito autoral → uso pessoal por conta do Matheus.

#### Suposições

- O Kindle aceita epub e pdf pelo Send to Kindle.
- O `structured_output` do `--json-schema` vem no JSON de `--output-format json`; se não vier, o script lê `result`.
- `~/Livros` serve como pasta dos arquivos baixados.

### 17. Decisões

- **DEC-001**: Ponte pelo Claude Code headless com MCP — escolha do Matheus (2026-12-02). O council apontou que aqui o Claude é só um proxy de ferramenta (no rapport ele resume) e que o CLI direto (`zlib search --json`, `zlib download --send-to-kindle`) seria mais rápido e sem custo de modelo; mantido o pedido, com `chamarClaude` isolado para a troca ser local se a ponte se mostrar frágil.
- **DEC-002**: MCP via `--strict-mcp-config --mcp-config` em vez de `claude mcp add` — isola o servidor por chamada, permite `--read-only` na busca e não mexe na config global do Claude Code.
- **DEC-003**: 5 resultados, epub+pdf, número = confirmação — defaults inferidos após "vai fazendo todos os passos"; reversíveis por constante.
- **DEC-006**: Publicação open source (2026-12-02) — a skill chama o comando `livros-kindle` (`bin` do package.json, link em `~/.local/bin`) em vez do caminho fixo, e fala em "usuário" em vez do nome do dono; assim funciona clonado em qualquer pasta.
- **DEC-005**: Epub antes de PDF, sem mobi — pedido do Matheus (2026-12-02) de priorizar mobi; o Send to Kindle recusa `.mobi` desde 2023, e o epub convertido pela Amazon dá o mesmo resultado (capa, texto refluível). O primeiro envio real veio em PDF, sem capa e com página fixa.
- **DEC-004**: Estado em arquivo e id vindo do estado — o modelo do Hermes só repassa um número (PR-003).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
