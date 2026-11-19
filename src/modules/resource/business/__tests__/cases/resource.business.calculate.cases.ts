import { ResourceStatus } from '../../../models/enums/resource-status.enum';

export interface LimitCase {
  label: string;
  amount: number;
  adjustments: number;
  rules: number;
}

/** B1: valores límite del umbral de descuento por volumen (1 000 000). */
export const VOLUME_LIMIT_CASES: LimitCase[] = [
  { label: 'justo bajo el umbral', amount: 999_999.99, adjustments: 0, rules: 0 },
  { label: 'en el umbral', amount: 1_000_000, adjustments: -20_000, rules: 1 },
  {
    label: 'justo sobre el umbral (redondeado)',
    amount: 1_000_000.01,
    adjustments: -20_000,
    rules: 1,
  },
];

export interface DecisionCase {
  status: ResourceStatus;
  amount: number;
  adjustments: number;
  total: number;
  rules: string[];
}

/** B2: tabla de decisión estado x volumen. */
export const DECISION_CASES: DecisionCase[] = [
  {
    status: ResourceStatus.Draft,
    amount: 500_000,
    adjustments: -25_000,
    total: 475_000,
    rules: ['DRAFT_PENALTY(5%) = -25000.00'],
  },
  {
    status: ResourceStatus.Draft,
    amount: 2_000_000,
    adjustments: -140_000,
    total: 1_860_000,
    rules: ['DRAFT_PENALTY(5%) = -100000.00', 'VOLUME_DISCOUNT(2%) = -40000.00'],
  },
  {
    status: ResourceStatus.Active,
    amount: 500_000,
    adjustments: 0,
    total: 500_000,
    rules: [],
  },
  {
    status: ResourceStatus.Active,
    amount: 2_000_000,
    adjustments: -40_000,
    total: 1_960_000,
    rules: ['VOLUME_DISCOUNT(2%) = -40000.00'],
  },
];
