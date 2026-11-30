// @ts-check
// Reglas de arquitectura verificables (pnpm arch:check).
// Cada regla lleva el ID de la guía: MS-Rnn (docs/architecture/modular-microservice.md §12)
// o AR-nn (docs/architecture/modular-monolith.md §11).
//
// Las reglas MS valen para ms y para cada dominio de un mm. Las reglas AR se generan desde
// architecture/domains.json y solo se activan si ese manifiesto existe (monolito modular).

const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

/** Un módulo de dominio: src/modules/<x>/ o src/domains/<d>/modules/<x>/ */
const MODULE = '^src/(?:modules/[^/]+|domains/[^/]+/modules/[^/]+)/';
const ORCHESTRATOR = '^src/(?:orchestrator|domains/[^/]+/orchestrator)/';
const INTEGRATIONS = '^src/(?:integrations|domains/[^/]+/integrations)/';
/** Un origen: integrations/{domains,services,external}/<origen>/ (MS §8.1, MM §6). */
const ORIGIN = '(?:domains|services|external)/[^/]+/';
const PRIVATE_PIECES =
  '(?:repositories|business|mappers|entities|libs|models/(?:interfaces|types|constants))/';
const HTTP_CLIENTS = 'node_modules/(?:@nestjs/axios|axios|got|node-fetch|undici|superagent)/';
const ORM = 'node_modules/(?:typeorm|@nestjs/typeorm)/';
const NOT_TYPE_ONLY = { dependencyTypesNot: ['type-only'] };
/** Soporte y specs de prueba (.claude/skills/nest-test-design/references/guide.md §13). */
const TEST_CODE = '/tests/|\\.(?:spec|int-spec|e2e-spec|cases)\\.ts$';

/** @type {import('dependency-cruiser').IForbiddenRuleType[]} */
const msRules = [
  {
    name: 'MS-R05-sin-ciclos',
    comment: 'El grafo entre piezas no tiene ciclos: la pieza común baja a otro módulo o a common.',
    severity: 'error',
    from: {},
    to: { circular: true },
  },
  {
    name: 'MS-R02-common-sin-dominio',
    comment: 'common no conoce módulos, orquestadores, integraciones ni dominios.',
    severity: 'error',
    from: { path: '^src/common/' },
    to: { path: '^src/(?:modules|orchestrator|integrations|domains)/' },
  },
  {
    name: 'MS-R02-common-solo-enum-de-entornos',
    comment: 'De config, common solo usa el enum de entornos (env.validation).',
    severity: 'error',
    from: { path: '^src/common/' },
    to: { path: '^src/config/(?!env\\.validation)' },
  },
  {
    name: 'MS-R02-config-no-depende',
    comment: 'config no depende de ninguna otra capa.',
    severity: 'error',
    from: { path: '^src/config/' },
    to: { path: '^src/(?:common|modules|orchestrator|integrations|domains|health)/' },
  },
  {
    name: 'MS-R02-health-sin-modulos',
    severity: 'error',
    from: { path: '^src/health/' },
    to: { path: '^src/(?:modules|orchestrator|domains)/' },
  },
  {
    name: 'MS-R02-modulos-sin-config-directo',
    comment: 'Un módulo recibe la configuración por ConfigService, no importando config/.',
    severity: 'error',
    from: { path: MODULE },
    to: { path: '^src/config/' },
  },
  {
    name: 'MS-R02-modulos-no-usan-orquestador',
    severity: 'error',
    from: { path: MODULE },
    to: { path: ORCHESTRATOR },
  },
  {
    name: 'MS-R04-privacidad-entre-modulos',
    comment: 'De otro módulo solo se usa su service, models/dto y models/enums.',
    severity: 'error',
    from: { path: '^src/modules/([^/]+)/' },
    to: { path: `^src/modules/(?!$1/)[^/]+/${PRIVATE_PIECES}` },
  },
  {
    name: 'MS-R04-privacidad-entre-modulos-del-dominio',
    severity: 'error',
    from: { path: '^src/domains/([^/]+)/modules/([^/]+)/' },
    to: { path: `^src/domains/$1/modules/(?!$2/)[^/]+/${PRIVATE_PIECES}` },
  },
  {
    name: 'MS-R04-orquestador-usa-contrato-publico',
    severity: 'error',
    from: { path: ORCHESTRATOR },
    to: { path: `${MODULE}${PRIVATE_PIECES}` },
  },
  {
    name: 'MS-R08-orm-solo-en-repositories',
    comment: 'Solo repositories (y entidades y *.module.ts para registrar) usan TypeORM.',
    severity: 'error',
    from: {
      path: `${MODULE}|${ORCHESTRATOR}|${INTEGRATIONS}`,
      pathNot: `/(?:repositories|entities)/|\\.module\\.ts$|${TEST_CODE}`,
    },
    to: { path: ORM },
  },
  {
    name: 'MS-R11-models-solo-definiciones',
    comment: 'models/ no importa ninguna otra pieza de su módulo.',
    severity: 'error',
    from: { path: '^src/modules/([^/]+)/models/' },
    to: { path: '^src/modules/$1/(?!models/)' },
  },
  {
    name: 'MS-R11-models-solo-definiciones-del-dominio',
    severity: 'error',
    from: { path: '^src/domains/([^/]+)/modules/([^/]+)/models/' },
    to: { path: '^src/domains/$1/modules/$2/(?!models/)' },
  },
  {
    name: 'MS-R13-business-sin-io',
    comment: 'El business es síncrono y sin E/S: no usa repositories, clients ni ORM.',
    severity: 'error',
    from: { path: `${MODULE}business/`, pathNot: TEST_CODE },
    to: { path: `/repositories/|\\.client\\.ts$|${ORM}|${HTTP_CLIENTS}`, ...NOT_TYPE_ONLY },
  },
  {
    name: 'MS-R14-libs-puros',
    comment: 'Un lib no es provider ni usa ORM, HTTP ni excepciones de dominio.',
    severity: 'error',
    from: { path: `${MODULE}libs/`, pathNot: TEST_CODE },
    to: { path: `node_modules/@nestjs/|${ORM}|${HTTP_CLIENTS}|^src/common/exceptions/` },
  },
  {
    name: 'MS-R17-http-solo-en-integrations',
    severity: 'error',
    from: { path: `${MODULE}|${ORCHESTRATOR}` },
    to: { path: HTTP_CLIENTS },
  },
  {
    name: 'MS-R18-integrations-no-usan-modulos',
    severity: 'error',
    from: { path: '^src/integrations/' },
    to: { path: '^src/(?:modules|orchestrator)/' },
  },
  {
    name: 'MS-R18-integrations-del-dominio-no-usan-modulos',
    severity: 'error',
    from: { path: '^src/domains/([^/]+)/integrations/' },
    to: { path: '^src/domains/$1/(?:modules|orchestrator)/' },
  },
  {
    name: 'MS-R18-integrations-carpeta-de-origen',
    comment: 'En un ms, todo origen vive en integrations/services/ o integrations/external/.',
    severity: 'error',
    from: {
      path: '^src/integrations/',
      pathNot: '^src/integrations/(?:common|services|external)/',
    },
    to: {},
  },
  {
    name: 'MS-R18-integrations-del-dominio-carpeta-de-origen',
    comment: 'En un mm, todo origen vive en integrations/{domains,services,external}/.',
    severity: 'error',
    from: {
      path: '^src/domains/[^/]+/integrations/',
      pathNot: '^src/domains/[^/]+/integrations/(?:common|domains|services|external)/',
    },
    to: {},
  },
  {
    name: 'MS-R18-integrations-aisladas',
    comment: 'Los orígenes de integrations no se importan entre sí, salvo common/.',
    severity: 'error',
    from: { path: `(${INTEGRATIONS}${ORIGIN})` },
    to: { path: INTEGRATIONS, pathNot: `^$1|${INTEGRATIONS}common/` },
  },
  {
    name: 'MS-R18-integration-privada',
    comment: 'El mapper y las formas crudas (responses/) de una integración son privados.',
    severity: 'error',
    from: { path: `${MODULE}|${ORCHESTRATOR}` },
    to: { path: `${INTEGRATIONS}${ORIGIN}(?:mappers|models/responses)/` },
  },
  {
    name: 'MS-R22-nadie-importa-el-orquestador',
    severity: 'error',
    from: {
      pathNot: `^src/app\\.module\\.ts$|^src/domains/[^/]+/[^/]+-domain\\.module\\.ts$|${ORCHESTRATOR}`,
    },
    to: { path: ORCHESTRATOR },
  },
  {
    name: 'MS-R22-orquestador-no-llama-a-otro',
    severity: 'error',
    from: { path: '^src/orchestrator/([^/]+)/' },
    to: { path: '^src/orchestrator/(?!$1/)' },
  },
  {
    name: 'TD-R20-produccion-no-importa-pruebas',
    comment:
      'El código de producción no importa tests/ ni specs (.claude/skills/nest-test-design/references/guide.md §13).',
    severity: 'error',
    from: { path: '^src/', pathNot: TEST_CODE },
    to: { path: `^src/.*(?:${TEST_CODE})` },
  },
];

/** Reglas del monolito modular, generadas desde el manifiesto. */
function mmRules(manifest) {
  /** @type {import('dependency-cruiser').IForbiddenRuleType[]} */
  const rules = [
    {
      name: 'AR-03-solo-integrations-domains-cruza-dominios',
      comment: 'Solo integrations/domains/ importa otro dominio.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/(?!integrations/domains/)' },
      to: { path: '^src/domains/(?!$1/)' },
    },
    {
      name: 'AR-03-de-otro-dominio-solo-public-y-contratos',
      comment: 'De otro dominio solo se importa su public/ y su <d>-contracts.module.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/integrations/domains/' },
      to: {
        path: '^src/domains/(?!$1/)',
        pathNot: '^src/domains/[^/]+/(?:public/|[^/]+-contracts\\.module\\.ts$)',
      },
    },
    {
      name: 'AR-03-cada-origen-importa-su-dominio',
      comment: 'integrations/domains/<origen>/ solo importa el dominio <origen>.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/integrations/domains/([^/]+)/' },
      to: { path: '^src/domains/', pathNot: '^src/domains/(?:$1|$2)/' },
    },
    {
      name: 'AR-03-integracion-por-index',
      comment: 'Módulos y orquestadores importan una integración solo por su index.ts.',
      severity: 'error',
      from: { path: '^src/domains/[^/]+/(?:modules|orchestrator)/', pathNot: TEST_CODE },
      to: {
        path: '^src/domains/[^/]+/integrations/(?:domains|services|external)/[^/]+/(?!index\\.ts$)',
      },
    },
    {
      name: 'AR-03-base-http-solo-integrations',
      comment: 'La base HTTP de common/integration/ solo la usan las integraciones.',
      severity: 'error',
      from: {
        path: '^src/',
        pathNot: `${INTEGRATIONS}|^src/common/integration/|${TEST_CODE}`,
      },
      to: { path: '^src/common/integration/' },
    },
    {
      name: 'AR-04-eventos-solo-por-su-ruta',
      comment:
        'Los eventos se importan desde public/events/: el resto de public/ no los reexporta.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/public/(?!events/)' },
      to: { path: '^src/domains/$1/public/events/' },
    },
    {
      name: 'AR-08-orquestador-no-llama-a-otro',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/orchestrator/([^/]+)/' },
      to: { path: '^src/domains/$1/orchestrator/(?!$2/)' },
    },
    {
      name: 'AR-09-public-solo-importa-public',
      comment: 'public/ solo contiene definiciones: no importa otras capas ni librerías.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/public/', pathNot: TEST_CODE },
      to: { pathNot: '^src/domains/$1/public/' },
    },
    {
      name: 'AR-09-eventos-son-hoja',
      comment: 'public/events/ no importa nada fuera de public/events/ de su dominio.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/public/events/', pathNot: TEST_CODE },
      to: { pathNot: '^src/domains/$1/public/events/' },
    },
    {
      name: 'AR-capas-contracts-module',
      comment: 'El contracts module solo usa los modules/ y el public/ de su dominio.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/[^/]+-contracts\\.module\\.ts$' },
      to: { path: '^src/', pathNot: '^src/domains/$1/(?:modules|public)/' },
    },
    {
      name: 'AR-capas-domain-module',
      comment: 'El domain module solo compone los modules/ y orchestrator/ de su dominio.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/[^/]+-domain\\.module\\.ts$' },
      to: { path: '^src/', pathNot: '^src/domains/$1/(?:modules|orchestrator)/' },
    },
    {
      name: 'AR-capas-database',
      comment: 'database/ solo usa common/, config/ y su propia carpeta.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/database/' },
      to: { path: '^src/', pathNot: '^src/(?:common|config)/|^src/domains/$1/database/' },
    },
    {
      name: 'AR-capas-raiz-del-dominio-privada',
      comment:
        'Módulos y orquestadores no importan el domain module, el contracts module ni migraciones.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/(?:modules|orchestrator)/', pathNot: TEST_CODE },
      to: {
        path: '^src/domains/$1/(?:[^/]+-(?:domain|contracts)\\.module\\.ts$|database/migrations/)',
      },
    },
  ];

  const domains = Object.keys(manifest).filter((key) => key !== 'eventCycles');

  for (const domain of domains) {
    const { calls = [], subscribes = [] } = manifest[domain];
    const allowed = [...new Set([domain, ...calls, ...subscribes])];
    rules.push({
      name: `AR-04-${domain}-solo-dominios-declarados`,
      comment: `${domain} solo usa los dominios de su calls/subscribes en architecture/domains.json.`,
      severity: 'error',
      from: { path: `^src/domains/${domain}/` },
      to: { path: `^src/domains/(?!(?:${allowed.join('|')})/)` },
    });

    for (const other of subscribes.filter((d) => !calls.includes(d))) {
      rules.push({
        name: `AR-04-${domain}-solo-escucha-${other}`,
        comment: `${domain} declara ${other} en subscribes: solo importa su public/events/.`,
        severity: 'error',
        from: { path: `^src/domains/${domain}/` },
        to: { path: `^src/domains/${other}/(?!public/events/)` },
      });
    }

    for (const other of calls.filter((d) => !subscribes.includes(d))) {
      rules.push({
        name: `AR-04-${domain}-eventos-requieren-subscribes`,
        comment: `Para escuchar a ${other}, ${domain} lo declara en subscribes.`,
        severity: 'error',
        from: { path: `^src/domains/${domain}/` },
        to: { path: `^src/domains/${other}/public/events/` },
      });
    }
  }

  return rules;
}

const manifestPath = join(process.cwd(), 'architecture', 'domains.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
const tsConfig = join(process.cwd(), 'tsconfig.json');

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: manifest ? [...msRules, ...mmRules(manifest)] : msRules,
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^(?:dist|coverage)/' },
    tsPreCompilationDeps: true,
    ...(existsSync(tsConfig) ? { tsConfig: { fileName: tsConfig } } : {}),
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.js', '.json'],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
