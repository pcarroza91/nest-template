#!/usr/bin/env node
// Mantiene .claude/skills/ como copia exacta de .agents/skills/ (la fuente).
//
//   node scripts/sync-skills.mjs          copia .agents/skills → .claude/skills
//   node scripts/sync-skills.mjs --check  falla (exit 1) si las dos carpetas difieren
//
// Las skills se editan solo en .agents/skills/. Las definiciones de subagentes
// (.claude/agents/) son propias de Claude Code y no se sincronizan.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = join(root, '.agents', 'skills');
const target = join(root, '.claude', 'skills');
const checkOnly = process.argv.includes('--check');

function listFiles(dir) {
  if (!existsSync(dir)) return new Map();
  const files = new Map();
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
    files.set(relative(dir, path), hash);
  }
  return files;
}

function diff() {
  const src = listFiles(source);
  const dst = listFiles(target);
  const changes = [];
  for (const [path, hash] of src) {
    if (!dst.has(path)) changes.push(`falta en .claude:  ${path}`);
    else if (dst.get(path) !== hash) changes.push(`distinto:          ${path}`);
  }
  for (const path of dst.keys()) {
    if (!src.has(path)) changes.push(`sobra en .claude:  ${path}`);
  }
  return changes;
}

if (!existsSync(source)) {
  console.error(`No existe ${relative(root, source)}: es la fuente de las skills.`);
  process.exit(1);
}

const changes = diff();

if (checkOnly) {
  if (changes.length > 0) {
    console.error('.claude/skills no coincide con .agents/skills:');
    for (const line of changes) console.error(`  ${line}`);
    console.error('Edita en .agents/skills y corre: pnpm skills:sync');
    process.exit(1);
  }
  console.log('Skills sincronizadas.');
  process.exit(0);
}

if (changes.length === 0) {
  console.log('Skills ya sincronizadas.');
  process.exit(0);
}

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });
for (const line of changes) console.log(line);
console.log(`Copiados ${listFiles(target).size} archivos a ${relative(root, target)}.`);
