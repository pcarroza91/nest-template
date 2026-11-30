import { aResource } from '../../tests/support/resource.builder';
import { ResourceStatus } from '../../models/enums/resource-status.enum';
import { ResourceBusiness } from '../resource.business';
import { DECISION_CASES, VOLUME_LIMIT_CASES } from './cases/resource.business.calculate.cases';

describe('ResourceBusiness · cálculo', () => {
  let business: ResourceBusiness;

  beforeEach(() => {
    business = new ResourceBusiness();
  });

  const calculate = (status: ResourceStatus, amount: number) =>
    business
      .init(aResource().withStatus(status).withAmount(amount).build())
      .validateEligibility()
      .applyDraftPenalty()
      .applyVolumeDiscount()
      .enforceMinimumAmount()
      .round()
      .getCalculation();

  describe('valores límite: umbral de descuento por volumen', () => {
    it.each(VOLUME_LIMIT_CASES)('$label ($amount)', ({ amount, adjustments, rules }) => {
      const result = calculate(ResourceStatus.Active, amount);

      expect(result.baseAmount).toBe(amount);
      expect(result.adjustments).toBe(adjustments);
      expect(result.appliedRules).toHaveLength(rules);
    });
  });

  describe('tabla de decisión: estado y volumen', () => {
    it.each(DECISION_CASES)(
      '$status con $amount aplica $rules',
      ({ status, amount, adjustments, total, rules }) => {
        const result = calculate(status, amount);

        expect(result.adjustments).toBe(adjustments);
        expect(result.baseAmount + result.adjustments).toBe(total);
        expect(result.appliedRules).toEqual(rules);
      },
    );
  });

  it('un borrador de monto 0 queda en 0 sin activar el piso mínimo', () => {
    const result = calculate(ResourceStatus.Draft, 0);

    expect(result.baseAmount + result.adjustments).toBe(0);
    expect(result.appliedRules.join('|')).not.toContain('MIN_AMOUNT_FLOOR');
  });

  it('corrige un monto base negativo (dato corrupto) hasta el mínimo permitido', () => {
    const result = business
      .init(aResource().withAmount(-10).build())
      .enforceMinimumAmount()
      .getCalculation();

    expect(result.adjustments).toBe(10);
    expect(result.appliedRules).toEqual(['MIN_AMOUNT_FLOOR = +10.00']);
  });

  it('el piso considera los ajustes ya acumulados, no solo el monto base', () => {
    const result = business
      .init(aResource().withAmount(-10).withStatus(ResourceStatus.Draft).build())
      .applyDraftPenalty()
      .enforceMinimumAmount()
      .getCalculation();

    expect(result.baseAmount + result.adjustments).toBe(0);
    expect(result.appliedRules).toContain('MIN_AMOUNT_FLOOR = +9.50');
  });

  // Defecto caracterizado (deuda de ref-resource-align): Math.round redondea la mitad negativa hacia +infinito (-0,125 -> -0,12)
  it('redondea la mitad negativa hacia cero [defecto]', () => {
    const result = business
      .init(aResource().withStatus(ResourceStatus.Draft).withAmount(2.5).build())
      .applyDraftPenalty()
      .round()
      .getCalculation();

    expect(result.adjustments).toBe(-0.12);
  });

  it('round() acepta otra cantidad de decimales', () => {
    const result = business
      .init(aResource().withStatus(ResourceStatus.Draft).withAmount(2.5).build())
      .applyDraftPenalty()
      .round(3)
      .getCalculation();

    expect(result.adjustments).toBe(-0.125);
  });

  it('init() resetea ajustes y reglas entre dos ejecuciones', () => {
    calculate(ResourceStatus.Draft, 2_000_000);

    const second = business
      .init(aResource().withAmount(500_000).build())
      .applyVolumeDiscount()
      .getCalculation();

    expect(second.adjustments).toBe(0);
    expect(second.appliedRules).toEqual([]);
  });

  it('getCalculation entrega una copia de las reglas aplicadas', () => {
    const first = calculate(ResourceStatus.Draft, 2_000_000);
    first.appliedRules.push('ajena');

    expect(business.getCalculation().appliedRules).toHaveLength(2);
  });
});
