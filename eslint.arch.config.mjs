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

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/common/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='forwardRef']",
          message:
            'MS-R05: forwardRef esconde un ciclo. Baja la pieza común a otro módulo o a common/.',
        },
      ],
    },
  },
  {
    files: LAYERS,
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='forwardRef']",
          message:
            'MS-R05: forwardRef esconde un ciclo. Baja la pieza común a otro módulo o a common/.',
        },
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message:
            'MS-R03: un módulo no lee process.env; recibe la configuración por ConfigService.',
        },
      ],
    },
  },
);
