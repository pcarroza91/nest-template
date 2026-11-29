#!/usr/bin/env node
// Verifica architecture/domains.json en un monolito modular (MM §8, AR-04 a AR-06).
// En un microservicio (sin manifiesto) no hay nada que verificar y termina en cero.
//
//   1. Cada dominio del manifiesto existe en src/domains/ y viceversa.
//   2. calls y subscribes solo nombran dominios declarados.
//   3. calls es acíclico, incluidos los ciclos indirectos (AR-05).
//   4. Cada integrations/domains/<origen>/ es un dominio del manifiesto y figura en calls o
//      subscribes (AR-04). Ningún dominio del manifiesto está en internal/ ni external/ (AR-03).
//   5. Cada evento de otro dominio que reexporta integrations/domains/<origen>/index.ts figura en
//      subscribes (MM §8, punto 4).
//   6. Un ciclo en subscribes solo se admite declarado en eventCycles con su condición de
//      término (AR-06).

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const manifestPath = join(root, 'architecture', 'domains.json');
const domainsDir = join(root, 'src', 'domains');

if (!existsSync(manifestPath)) {
  console.log('Sin architecture/domains.json: proyecto ms, nada que verificar.');
  process.exit(0);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const { eventCycles = [], ...domains } = manifest;
const names = Object.keys(domains);
const errors = [];

const dirs = (path) =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
    : [];

// 1
const onDisk = dirs(domainsDir);
for (const d of names)
  if (!onDisk.includes(d)) errors.push(`AR-01: ${d} está en el manifiesto pero no en src/domains/`);
for (const d of onDisk)
  if (!names.includes(d)) errors.push(`AR-01: src/domains/${d} no está en el manifiesto`);

// 2
for (const [d, deps] of Object.entries(domains)) {
  for (const key of ['calls', 'subscribes']) {
    for (const target of deps[key] ?? []) {
      if (!names.includes(target))
        errors.push(`AR-04: ${d}.${key} nombra un dominio inexistente: ${target}`);
      if (target === d) errors.push(`AR-04: ${d}.${key} se nombra a sí mismo`);
    }
  }
}

function findCycles(edgesOf) {
  const cycles = [];
  const state = new Map();
  const stack = [];
  const visit = (node) => {
    state.set(node, 'visiting');
    stack.push(node);
    for (const next of edgesOf(node)) {
      if (state.get(next) === 'visiting') cycles.push([...stack.slice(stack.indexOf(next)), next]);
      else if (!state.has(next)) visit(next);
    }
    stack.pop();
    state.set(node, 'done');
  };
  for (const n of names) if (!state.has(n)) visit(n);
  return cycles;
}

// 3
for (const cycle of findCycles((d) => domains[d]?.calls ?? [])) {
  errors.push(`AR-05: ciclo en calls: ${cycle.join(' → ')}`);
}

// 4 y 5
for (const d of names) {
  const deps = domains[d];
  const allowed = new Set([...(deps.calls ?? []), ...(deps.subscribes ?? [])]);
  const integrations = join(domainsDir, d, 'integrations');

  for (const folder of ['internal', 'external']) {
    for (const origin of dirs(join(integrations, folder))) {
      if (names.includes(origin)) {
        errors.push(
          `AR-03: src/domains/${d}/integrations/${folder}/${origin}/ es un dominio del monolito: va en integrations/domains/`,
        );
      }
    }
  }

  for (const origin of dirs(join(integrations, 'domains'))) {
    const path = `src/domains/${d}/integrations/domains/${origin}/`;
    if (!names.includes(origin)) {
      errors.push(`AR-04: ${path} no es un dominio del manifiesto`);
      continue;
    }
    if (!allowed.has(origin)) {
      errors.push(`AR-04: ${path} no está en calls ni subscribes de ${d}`);
    }
    const index = join(integrations, 'domains', origin, 'index.ts');
    if (existsSync(index) && /public\/events/.test(readFileSync(index, 'utf8'))) {
      if (!(deps.subscribes ?? []).includes(origin)) {
        errors.push(`AR-04: ${d} reexporta eventos de ${origin} sin declararlo en subscribes`);
      }
    }
  }
}

// 6
const sameCycle = (a, b) => {
  const setA = new Set(a);
  return setA.size === new Set(b).size && b.every((n) => setA.has(n));
};
for (const cycle of findCycles((d) => domains[d]?.subscribes ?? [])) {
  const declared = eventCycles.find((c) => sameCycle(c.path ?? [], cycle) && c.termination);
  if (!declared) {
    errors.push(
      `AR-06: ciclo de eventos sin declarar: ${cycle.join(' → ')} (agrégalo a eventCycles con su termination)`,
    );
  }
}

if (errors.length > 0) {
  console.error('architecture/domains.json no se cumple:');
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}

console.log(`Manifiesto válido: ${names.length} dominios, calls acíclico.`);
