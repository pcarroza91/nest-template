// @ts-check
// Reglas de arquitectura que el grafo de imports no ve (pnpm arch:check).
// Sin type-checking: es rápido y solo mira la sintaxis.
import tseslint from 'typescript-eslint';

const LAYERS = [
  'src/modules/**/*.ts',
  'src/integrations/**/*.ts',
  'src/orchestrator/**/*.ts',
  'src/domains/**/*.ts',
];

const NO_FORWARD_REF = {
  selector: "CallExpression[callee.name='forwardRef']",
  message: 'MS-R05: forwardRef esconde un ciclo. Baja la pieza común a otro módulo o a common/.',
};
const NO_PROCESS_ENV = {
  selector: "MemberExpression[object.name='process'][property.name='env']",
  message: 'MS-R03: un módulo no lee process.env; recibe la configuración por ConfigService.',
};
const NO_INJECT_REPOSITORY = {
  selector: "Decorator[expression.callee.name='InjectRepository']",
  message:
    'AR-12: en un dominio se accede a la base por tx.manager; @InjectRepository queda fuera de la transacción.',
};

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
  // Cada bloque reemplaza la lista de selectores del anterior para sus archivos.
  {
    files: ['src/**/*.ts'],
    ignores: ['src/common/**'],
    rules: { 'no-restricted-syntax': ['error', NO_FORWARD_REF] },
  },
  {
    files: LAYERS,
    rules: { 'no-restricted-syntax': ['error', NO_FORWARD_REF, NO_PROCESS_ENV] },
  },
  {
    files: ['src/domains/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', NO_FORWARD_REF, NO_PROCESS_ENV, NO_INJECT_REPOSITORY],
    },
  },
);
