// @ts-check
// Pruebas de mutación (TD-R12): solo piezas con lógica de negocio o de cálculo. Umbral: 80 %.
// Uso: pnpm test:mutation · Informe HTML en reports/mutation/.

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'jest',
  // pnpm no deja que core descubra plugins por comodín: se declaran.
  plugins: ['@stryker-mutator/jest-runner'],
  jest: { configFile: 'jest.config.js', enableFindRelatedTests: true },
  mutate: [
    'src/**/business/*.ts',
    'src/**/libs/*.ts',
    '!src/**/__tests__/**',
    '!src/**/*.spec.ts',
  ],
  coverageAnalysis: 'perTest',
  concurrency: 4,
  timeoutMS: 10_000,
  thresholds: { high: 90, low: 80, break: 80 },
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
};
