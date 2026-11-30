#!/usr/bin/env node
// Prueba las reglas de arch:check contra un monolito de ejemplo (pnpm arch:test).
// El válido no debe tener violaciones y cada caso inválido debe hacer fallar su regla: si una regla
// deja de detectar, esta prueba falla.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { base, manifest, violations } from './fixtures/mm.mjs';

const arch = import.meta.dirname;
const modules = resolve(arch, '..', '..', 'node_modules');
const bin = (name) => join(modules, '.bin', name);

const run = (command, args, cwd) =>
  new Promise((done) => {
    execFile(command, args, { cwd, encoding: 'utf8' }, (error, stdout, stderr) =>
      done({ code: error ? 1 : 0, output: stdout + stderr }),
    );
  });

/** Escribe el proyecto en una carpeta temporal y corre los tres pasos de arch:check. */
async function check(files, domains) {
  const root = mkdtempSync(join(tmpdir(), 'arch-'));
  try {
    const all = { ...base, ...files, 'architecture/domains.json': JSON.stringify(domains) };
    for (const [path, content] of Object.entries(all)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    symlinkSync(modules, join(root, 'node_modules'), 'dir');

    return await Promise.all([
      run(
        bin('depcruise'),
        ['src', '--config', join(arch, 'dependency-cruiser.cjs'), '--output-type', 'err'],
        root,
      ),
      run(
        bin('eslint'),
        ['--no-config-lookup', '-c', join(arch, 'eslint.arch.config.mjs'), 'src/**/*.ts'],
        root,
      ),
      run('node', [join(arch, 'check-manifest.mjs')], root),
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('arch:check en un monolito modular', { concurrency: availableParallelism() }, () => {
  it('acepta el monolito válido', async () => {
    for (const { code, output } of await check({}, manifest)) assert.equal(code, 0, output);
  });

  for (const violation of violations) {
    it(`${violation.rule}: ${violation.title}`, async () => {
      const results = await check(violation.files, violation.manifest ?? manifest);
      const failed = results.filter((r) => r.code !== 0);
      const output = failed.map((r) => r.output).join('\n');
      assert.ok(failed.length > 0, 'arch:check no detectó la violación');
      assert.ok(output.includes(violation.rule), `falló por otra causa:\n${output}`);
    });
  }
});
