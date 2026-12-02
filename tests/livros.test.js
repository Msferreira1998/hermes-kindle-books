import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const CREDENCIAL = /senha|password|cookie|smtp|@/i;

function cenario() {
  const home = mkdtempSync(join(tmpdir(), "livros-"));
  return { home, estado: join(home, "estado.json"), log: join(home, "claude.log") };
}

function rodar(c, args, env = {}) {
  const r = spawnSync("node", [join(raiz, "bin/livros.mjs"), ...args], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: c.home, LIVROS_CLAUDE: join(raiz, "tests/fake-claude.mjs"), LIVROS_ESTADO: c.estado, FAKE_CLAUDE_LOG: c.log, ...env },
  });
  return { ...r, chamadas: existsSync(c.log) ? readFileSync(c.log, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [] };
}

const opcao = (args, nome) => args[args.indexOf(nome) + 1];
const livro = (i) => ({ id: `${i}:h${i}`, titulo: `Livro ${i}`, autor: `Autor ${i}`, ano: "2001", formato: "epub", tamanho: "1 MB" });
const estadoCom5 = (c) => writeFileSync(c.estado, JSON.stringify({ termo: "duna", em: "2026-12-02T00:00:00Z", livros: [1, 2, 3, 4, 5].map((i) => (i === 2 ? { id: "123:abc", titulo: "Duna" } : { id: `${i}:h`, titulo: `L${i}` })) }));

test("AC-001 busca devolve lista numerada e guarda o estado", () => {
  // SPECSFY: US-001 FR-001 FR-002 FR-005 NFR-001 NFR-003 AC-001
  const c = cenario();
  const r = rodar(c, ["buscar", "duna"], { FAKE_CLAUDE_OUT: JSON.stringify({ livros: [1, 2, 3, 4, 5, 6, 7].map(livro), erro: "" }) });
  assert.equal(r.status, 0, r.stderr);
  const linhas = r.stdout.trim().split("\n").filter((l) => /^\d+\./.test(l));
  assert.deepEqual(linhas.map((l) => l.split(".")[0]), ["1", "2", "3", "4", "5"]);
  assert.match(linhas[0], /Livro 1.*Autor 1.*2001.*epub.*1 MB/);
  const estado = JSON.parse(readFileSync(c.estado, "utf8"));
  assert.equal(estado.termo, "duna");
  assert.deepEqual(estado.livros.map((l) => l.id), ["1:h1", "2:h2", "3:h3", "4:h4", "5:h5"]);
  const { args, stdin } = r.chamadas[0];
  assert.equal(opcao(args, "--tools"), "");
  assert.ok(args.includes("--strict-mcp-config"));
  assert.equal(opcao(args, "--allowedTools"), "mcp__zlib__search_books");
  assert.deepEqual(JSON.parse(opcao(args, "--mcp-config")).mcpServers.zlib.args, ["mcp", "--read-only"]);
  assert.match(stdin, /duna/);
  assert.match(stdin, /epub/);
  assert.match(stdin, /pdf/);
  assert.doesNotMatch(stdin, CREDENCIAL);
  assert.doesNotMatch(readFileSync(c.estado, "utf8"), CREDENCIAL);
});

test("AC-002 busca sem resultados", () => {
  // SPECSFY: US-001 FR-001 FR-002 FR-004 AC-002
  const c = cenario();
  const r = rodar(c, ["buscar", "xyzabc"], { FAKE_CLAUDE_OUT: JSON.stringify({ livros: [], erro: "" }) });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), "Nada encontrado para xyzabc");
  assert.deepEqual(JSON.parse(readFileSync(c.estado, "utf8")).livros, []);
});

test("AC-003 falha do Claude na busca preserva o estado", () => {
  // SPECSFY: US-001 FR-001 FR-004 NFR-002 AC-003
  const c = cenario();
  estadoCom5(c);
  const antes = readFileSync(c.estado, "utf8");
  const viaErro = rodar(c, ["buscar", "duna"], { FAKE_CLAUDE_OUT: JSON.stringify({ livros: [], erro: "not logged in. Run `zlib login` first." }) });
  assert.notEqual(viaErro.status, 0);
  assert.match(viaErro.stderr, /not logged in/);
  const viaSaida = rodar(c, ["buscar", "duna"], { FAKE_CLAUDE_EXIT: "1", FAKE_CLAUDE_ERR: "Error: not logged in" });
  assert.notEqual(viaSaida.status, 0);
  assert.match(viaSaida.stderr, /not logged in/);
  assert.equal(readFileSync(c.estado, "utf8"), antes);
});

test("AC-004 envia o item escolhido ao Kindle", () => {
  // SPECSFY: US-002 FR-003 FR-005 NFR-001 NFR-003 AC-004
  const c = cenario();
  estadoCom5(c);
  const r = rodar(c, ["enviar", "2"], { FAKE_CLAUDE_OUT: JSON.stringify({ ok: true, titulo: "Duna", erro: "" }) });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), "📚 Duna enviado ao Kindle.");
  const { args, stdin } = r.chamadas[0];
  assert.equal(opcao(args, "--tools"), "");
  assert.equal(opcao(args, "--allowedTools"), "mcp__zlib__download_book");
  const livros = join(c.home, "Livros");
  assert.deepEqual(JSON.parse(opcao(args, "--mcp-config")).mcpServers.zlib.args, ["mcp", "--allowed-dir", livros, "--disable-weread"]);
  assert.match(stdin, /123:abc/);
  assert.match(stdin, /send_to_kindle/);
  assert.ok(stdin.includes(livros));
  assert.doesNotMatch(stdin, /Duna/);
  assert.doesNotMatch(stdin, CREDENCIAL);
});

test("AC-005 número fora da última busca não chama o Claude", () => {
  // SPECSFY: US-002 FR-002 FR-003 FR-004 AC-005
  for (const [preparar, n] of [[estadoCom5, "9"], [estadoCom5, "abc"], [() => {}, "1"], [(c) => writeFileSync(c.estado, "{quebrado"), "1"]]) {
    const c = cenario();
    preparar(c);
    const r = rodar(c, ["enviar", n], { FAKE_CLAUDE_OUT: JSON.stringify({ ok: true, titulo: "x", erro: "" }) });
    assert.notEqual(r.status, 0, n);
    assert.match(r.stderr, /número fora da última busca/);
    assert.equal(r.chamadas.length, 0);
  }
});

test("AC-006 falha no envio repassa o erro", () => {
  // SPECSFY: US-002 FR-003 FR-004 NFR-002 AC-006
  const c = cenario();
  estadoCom5(c);
  const r = rodar(c, ["enviar", "1"], { FAKE_CLAUDE_OUT: JSON.stringify({ ok: false, titulo: "", erro: "daily limit reached" }) });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /daily limit reached/);
});

test("AC-007 tempo esgotado", () => {
  // SPECSFY: US-001 FR-004 NFR-002 AC-007
  const c = cenario();
  const r = rodar(c, ["buscar", "duna"], { LIVROS_TIMEOUT_MS: "300", FAKE_CLAUDE_SLEEP_MS: "3000", FAKE_CLAUDE_OUT: JSON.stringify({ livros: [], erro: "" }) });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /tempo esgotado/);
});

test("AC-008 skill do Hermes aciona só os dois subcomandos", () => {
  // SPECSFY: US-002 FR-005 NFR-001 NFR-003 AC-008
  const skill = readFileSync(join(raiz, "hermes-skill/livros-kindle/SKILL.md"), "utf8");
  assert.match(skill, /livros-kindle buscar/);
  assert.match(skill, /livros-kindle enviar/);
  assert.match(skill, /lista de livros/i);
  assert.match(skill, /mensagem do próprio usuário/);
  assert.match(skill, /zlib login/);
  assert.match(skill, /nunca.*senha/i);
  assert.match(skill, /não rode outros comandos do zlib/i);
});

test("AC-009 epub vem antes de pdf e pede mais resultados para escolher", () => {
  // SPECSFY: US-001 FR-001 AC-009
  const c = cenario();
  const fmt = ["pdf", "epub", "pdf", "pdf", "epub", "pdf", "epub"];
  const livros = fmt.map((f, i) => ({ ...livro(i + 1), formato: f }));
  const r = rodar(c, ["buscar", "napoleao"], { FAKE_CLAUDE_OUT: JSON.stringify({ livros, erro: "" }) });
  assert.equal(r.status, 0, r.stderr);
  const formatos = r.stdout.trim().split("\n").map((l) => l.match(/, (epub|pdf),/)[1]);
  assert.deepEqual(formatos, ["epub", "epub", "epub", "pdf", "pdf"]);
  assert.deepEqual(JSON.parse(readFileSync(c.estado, "utf8")).livros.map((l) => l.id), ["2:h2", "5:h5", "7:h7", "1:h1", "3:h3"]);
  assert.match(r.chamadas[0].stdin, /count 10/);
});
