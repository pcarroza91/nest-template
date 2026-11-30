// Monolito modular mínimo y válido, más un caso por violación. Lo usa test-rules.mjs.
// Solo importa el grafo de imports: las clases están vacías a propósito.

const module_ = (name, imports = []) => [...imports, `export class ${name} {}`, ''].join('\n');
const from = (name, path) => `import { ${name} } from '${path}';`;
const uses = (...lines) => [...lines, ''].join('\n');

const A = 'src/domains/academic';
const E = 'src/domains/enrollment';
const AI = `${A}/integrations/domains/enrollment`;
const EI = `${E}/integrations/domains/academic`;

export const manifest = {
  academic: { calls: [], subscribes: ['enrollment'] },
  enrollment: { calls: ['academic'], subscribes: [] },
};

export const base = {
  'tsconfig.json': JSON.stringify({
    compilerOptions: {
      baseUrl: '.',
      experimentalDecorators: true,
      paths: { 'src/*': ['./src/*'], '@domains/*': ['./src/domains/*'] },
    },
  }),

  'src/app.module.ts': module_('AppModule', [
    from('AcademicDomainModule', './domains/academic/academic-domain.module'),
    from('EnrollmentDomainModule', './domains/enrollment/enrollment-domain.module'),
  ]),
  'src/common/transaction.ts': module_('DomainTransaction'),
  'src/common/integration/http.client.ts': module_('HttpBaseClient'),

  // academic: ofrece contratos y escucha eventos de enrollment
  [`${A}/academic-domain.module.ts`]: module_('AcademicDomainModule', [
    from('SectionModule', './modules/section/section.module'),
  ]),
  [`${A}/academic-contracts.module.ts`]: module_('AcademicContractsModule', [
    from('SectionModule', './modules/section/section.module'),
    from('SeatsContract', './public/contracts/seats.contract'),
  ]),
  [`${A}/database/academic-database.module.ts`]: module_('AcademicDatabaseModule', [
    from('DomainTransaction', 'src/common/transaction'),
  ]),
  [`${A}/database/migrations/init.ts`]: 'export class Init {}\n',
  [`${A}/public/contracts/seats.contract.ts`]: uses(
    from('ReserveSeat', '../models/reserve-seat'),
    'export abstract class SeatsContract { abstract reserve(c: ReserveSeat): Promise<void>; }',
  ),
  [`${A}/public/models/reserve-seat.ts`]: 'export interface ReserveSeat { operationId: string }\n',
  [`${A}/public/index.ts`]: uses(
    "export { SeatsContract } from './contracts/seats.contract';",
    "export type { ReserveSeat } from './models/reserve-seat';",
  ),
  [`${A}/modules/section/section.module.ts`]: module_('SectionModule', [
    from('AcademicDatabaseModule', '../../database/academic-database.module'),
    from('SectionService', './section.service'),
  ]),
  [`${A}/modules/section/section.service.ts`]: uses(
    from('SeatsContract', '../../public/contracts/seats.contract'),
    from('SectionRepository', './repositories/section.repository'),
    'export class SectionService {}',
  ),
  [`${A}/modules/section/repositories/section.repository.ts`]: uses(
    from('DomainTransaction', 'src/common/transaction'),
    'export class SectionRepository {}',
  ),
  [`${A}/modules/section/listeners/enrollment-created.listener.ts`]: uses(
    from('ENROLLMENT_CREATED', '../../../integrations/domains/enrollment'),
    'export class EnrollmentCreatedListener {}',
  ),
  [`${AI}/index.ts`]: "export { ENROLLMENT_CREATED } from '@domains/enrollment/public/events';\n",

  // enrollment: consume el contrato de academic y publica un evento
  [`${E}/enrollment-domain.module.ts`]: module_('EnrollmentDomainModule', [
    from('EnrollmentModule', './modules/enrollment/enrollment.module'),
    from('ClosingModule', './orchestrator/closing/closing.module'),
  ]),
  [`${E}/public/events/index.ts`]: "export const ENROLLMENT_CREATED = 'enrollment.created';\n",
  [`${E}/modules/enrollment/enrollment.module.ts`]: module_('EnrollmentModule', [
    from('AcademicIntegrationModule', '../../integrations/domains/academic'),
    from('EnrollmentService', './enrollment.service'),
  ]),
  [`${E}/modules/enrollment/enrollment.service.ts`]: uses(
    from('SeatsContract', '../../integrations/domains/academic'),
    from('ENROLLMENT_CREATED', '../../public/events'),
    'export class EnrollmentService {}',
  ),
  [`${E}/orchestrator/closing/closing.module.ts`]: module_('ClosingModule', [
    from('EnrollmentModule', '../../modules/enrollment/enrollment.module'),
  ]),
  [`${EI}/academic-integration.module.ts`]: module_('AcademicIntegrationModule', [
    from('AcademicContractsModule', '@domains/academic/academic-contracts.module'),
  ]),
  [`${EI}/index.ts`]: uses(
    "export { AcademicIntegrationModule } from './academic-integration.module';",
    "export { SeatsContract, type ReserveSeat } from '@domains/academic/public';",
  ),
};

/** Cada caso agrega o reemplaza archivos sobre la base y espera que falle esa regla. */
const add = (rule, title, files, extra = {}) => ({ rule, title, files, ...extra });
const imports = (path, name = 'X') => uses(from(name, path), 'export class Violation {}');
const SERVICE = `${E}/modules/enrollment/violation.ts`;

export const violations = [
  add('AR-01', 'un dominio fuera del manifiesto', {
    'src/domains/billing/billing-domain.module.ts': module_('BillingDomainModule'),
  }),
  add('AR-03-solo-integrations-domains-cruza-dominios', 'un módulo importa otro dominio', {
    [SERVICE]: imports('@domains/academic/public'),
  }),
  add('AR-03-de-otro-dominio-solo-public-y-contratos', 'una integración importa un módulo ajeno', {
    [`${EI}/violation.ts`]: imports('@domains/academic/modules/section/section.service'),
  }),
  add('AR-03-cada-origen-importa-su-dominio', 'un origen importa un tercer dominio', {
    [`${E}/integrations/domains/billing/index.ts`]: imports('@domains/academic/public'),
  }),
  add('AR-03-integracion-por-index', 'un módulo se salta el index de la integración', {
    [SERVICE]: imports('../../integrations/domains/academic/academic-integration.module'),
  }),
  add('AR-03-base-http-solo-integrations', 'un módulo usa la base HTTP', {
    [SERVICE]: imports('src/common/integration/http.client'),
  }),
  add('AR-03:', 'un dominio del monolito en internal/', {
    [`${E}/integrations/internal/academic/index.ts`]: 'export const x = 1;\n',
  }),
  add('AR-04-academic-solo-escucha-enrollment', 'quien solo escucha usa más que eventos', {
    [`${AI}/violation.ts`]: imports('@domains/enrollment/enrollment-contracts.module'),
    [`${E}/enrollment-contracts.module.ts`]: module_('X'),
  }),
  add('AR-04-enrollment-eventos-requieren-subscribes', 'escucha eventos sin declararlo', {
    [`${EI}/violation.ts`]: imports('@domains/academic/public/events'),
    [`${A}/public/events/index.ts`]: 'export const X = 1;\n',
  }),
  add(
    'AR-04-academic-solo-dominios-declarados',
    'dependencia no declarada',
    {},
    { manifest: { ...manifest, academic: { calls: [], subscribes: [] } } },
  ),
  add('AR-04-eventos-solo-por-su-ruta', 'public/index reexporta eventos', {
    [`${A}/public/events/index.ts`]: 'export const X = 1;\n',
    [`${A}/public/index.ts`]: "export { X } from './events';\n",
  }),
  add(
    'AR-05',
    'ciclo en calls',
    {},
    { manifest: { ...manifest, academic: { calls: ['enrollment'], subscribes: [] } } },
  ),
  add(
    'AR-06',
    'ciclo de eventos sin declarar',
    {},
    { manifest: { ...manifest, enrollment: { calls: ['academic'], subscribes: ['academic'] } } },
  ),
  add('AR-08-orquestador-no-llama-a-otro', 'un orquestador importa otro', {
    [`${E}/orchestrator/closing/violation.ts`]: imports('../opening/opening.orchestrator'),
    [`${E}/orchestrator/opening/opening.orchestrator.ts`]: module_('X'),
  }),
  add('MS-R22-nadie-importa-el-orquestador', 'un contrato lo implementa un orquestador', {
    [`${E}/enrollment-contracts.module.ts`]: imports('./orchestrator/closing/closing.module'),
  }),
  add('AR-09-public-solo-importa-public', 'un contrato importa una entidad', {
    [`${A}/public/contracts/violation.ts`]: imports('../../modules/section/section.service'),
  }),
  add('AR-09-public-solo-importa-public', 'public/ usa una librería', {
    [`${A}/public/models/violation.ts`]: imports('typeorm', 'Entity'),
  }),
  add('AR-09-eventos-son-hoja', 'un evento importa un modelo', {
    [`${A}/public/events/index.ts`]: imports('../models/reserve-seat', 'ReserveSeat'),
  }),
  add('AR-capas-contracts-module', 'el contracts module importa una integración', {
    [`${A}/academic-contracts.module.ts`]: imports('./integrations/domains/enrollment'),
  }),
  add('AR-capas-domain-module', 'el domain module importa una integración', {
    [`${A}/academic-domain.module.ts`]: imports('./integrations/domains/enrollment'),
  }),
  add('AR-capas-database', 'database/ importa un módulo', {
    [`${A}/database/violation.ts`]: imports('../modules/section/section.service'),
  }),
  add('AR-capas-raiz-del-dominio-privada', 'un módulo importa una migración', {
    [`${A}/modules/section/violation.ts`]: imports('../../database/migrations/init', 'Init'),
  }),
  add('AR-capas-raiz-del-dominio-privada', 'un módulo importa el contracts module', {
    [`${A}/modules/section/violation.ts`]: imports('../../academic-contracts.module'),
  }),
  add('MS-R05-sin-ciclos', 'ciclo de imports', {
    [`${SERVICE}`]: imports('./violation-b'),
    [`${E}/modules/enrollment/violation-b.ts`]: uses(
      from('Violation', './violation'),
      'export class X {}',
    ),
  }),
  add('no-restricted-syntax', '@InjectRepository dentro de un dominio', {
    [`${A}/modules/section/repositories/violation.ts`]:
      'export class V { constructor(@InjectRepository(Object) r: unknown) {} }\n',
  }),
];
