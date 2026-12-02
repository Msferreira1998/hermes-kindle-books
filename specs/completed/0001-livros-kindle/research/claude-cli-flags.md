# Claude Code 2.1.334 — flags do modo -p

Origem: `claude --help`, 2026-12-02.

## Flags

```text
  --json-schema <schema>                JSON Schema for structured output
                                        validation (only works with --print).
--
  --mcp-config <configs...>             Load MCP servers from JSON files or
                                        strings (space-separated)
--
  --no-session-persistence              Don't save sessions to disk; they can't
                                        be resumed (only works with --print)
  --output-format <format>              Output format (only works with --print):
                                        "text" (default), "json" (single
--
                                        tools) and WebFetch unless --tools names
                                        them, and ignores user, project and
--
                                        --strict-mcp-config to skip MCP servers
                                        too). Also starts no plugin language
--
  --strict-mcp-config                   Only use MCP servers from --mcp-config,
                                        ignoring all other MCP configurations
--
  --tools <tools...>                    Built-in tools to make available: "" for
                                        none, "default" for the default set, or
```

## Precedente rapport

`~/Documentos/rapport-diario/src/executor.mjs`: `spawnSync("claude", ["-p","--output-format","json","--allowedTools",...,"--disallowedTools",...], {input: prompt, timeout})` e lê `JSON.parse(stdout).result`.

## Verificação

2026-12-02, nesta VPS:

- `echo 'Responda com x=1.' | claude -p --output-format json --no-session-persistence --tools "" --strict-mcp-config --json-schema '{...x:number}' --model haiku` → `subtype: success`, `result: '{"x":1}'`, `structured_output: {"x": 1}`.
- `zlib search duna --ext epub --json --count 2` sem login → `✗ Error: not logged in. Run \`zlib login\` first.` (saída 0 do CLI).
- `zlib mcp --help`: `--read-only`, `--allowed-dir string`, `--disable-weread`.
