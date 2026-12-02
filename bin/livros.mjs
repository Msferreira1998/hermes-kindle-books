#!/usr/bin/env node
import { buscar, enviar } from "../src/livros.mjs";

const [cmd, ...resto] = process.argv.slice(2);
const arg = resto.join(" ").trim();
const acoes = { buscar, enviar };

if (!acoes[cmd] || !arg) {
  console.error("uso: livros.mjs buscar <termo> | enviar <n>");
  process.exit(64);
}
try {
  console.log(acoes[cmd](arg));
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
