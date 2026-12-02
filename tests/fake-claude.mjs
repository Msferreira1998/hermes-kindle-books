#!/usr/bin/env node
// Claude falso: grava argv e stdin, espera, devolve a resposta configurada.
import { appendFileSync, readFileSync } from "node:fs";
const stdin = readFileSync(0, "utf8");
if (process.env.FAKE_CLAUDE_LOG) appendFileSync(process.env.FAKE_CLAUDE_LOG, JSON.stringify({ args: process.argv.slice(2), stdin }) + "\n");
const ms = Number(process.env.FAKE_CLAUDE_SLEEP_MS || 0);
if (ms) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
if (process.env.FAKE_CLAUDE_ERR) process.stderr.write(process.env.FAKE_CLAUDE_ERR + "\n");
const out = process.env.FAKE_CLAUDE_OUT;
if (out) process.stdout.write(JSON.stringify({ type: "result", subtype: "success", is_error: false, result: out, structured_output: JSON.parse(out) }));
process.exit(Number(process.env.FAKE_CLAUDE_EXIT || 0));
