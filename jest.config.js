// @ts-check
// Configuración de los tests unitarios (pnpm test). Integración y e2e: test/jest-int.json y
// test/jest-e2e.json. Organización de las pruebas: docs/testing/test-design.md §13.

const { existsSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const SRC = join(__dirname, 'src');

// Umbrales de cobertura de ramas por pieza (TD-R11). Jest falla si un umbral apunta a archivos que no
// existen, así que cada uno se activa recién cuando el proyecto tiene esa pieza.
const BRANCH_THRESHOLDS = [
  { glob: './**/business/**/*.ts', match: /\/business\/[^/]+\.ts$/, branches: 100 },
  { glob: './**/libs/**/*.ts', match: /\/libs\/[^/]+\.ts$/, branches: 100 },
  { glob: './**/mappers/**/*.ts', match: /\/mappers\/[^/]+\.ts$/, branches: 90 },
  {
    glob: './**/integrations/**/*.client.ts',
    match: /\/integrations\/.+\.client\.ts$/,
    branches: 90,
  },
  { glob: './**/orchestrator/**/*.orchestrator.ts', match: /\.orchestrator\.ts$/, branches: 90 },
];

const TEST_CODE = /\/(__tests__|testing)\/|\.(spec|int-spec|e2e-spec|cases)\.ts$/;

function sourceFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).replaceAll('\\', '/'))
    .filter((path) => path.endsWith('.ts') && !TEST_CODE.test(path));
}

const files = sourceFiles(SRC);
const coverageThreshold = { global: { branches: 80 } };
for (const { glob, match, branches } of BRANCH_THRESHOLDS) {
  if (files.some((path) => match.test(path))) coverageThreshold[glob] = { branches };
}

/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  setupFiles: ['reflect-metadata'],
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  // Solo las piezas cuyo nivel de prueba es el unitario (TD-R08, TD-R11). Controller, repository,
  // entidades, common/ y config/ se verifican con e2e e integración y no entran en este cómputo.
  collectCoverageFrom: [
    '**/business/**/*.ts',
    '**/libs/**/*.ts',
    '**/mappers/**/*.ts',
    '**/*.service.ts',
    '**/integrations/**/*.client.ts',
    '**/*.orchestrator.ts',
  ],
  coveragePathIgnorePatterns: [
    '\\.module\\.ts$',
    '\\.entity\\.ts$',
    '\\.dto\\.ts$',
    'main\\.ts$',
    '/__tests__/',
    '/testing/',
    '\\.cases\\.ts$',
  ],
  coverageThreshold,
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
  moduleNameMapper: { '^src/(.*)$': '<rootDir>/$1' },
};
