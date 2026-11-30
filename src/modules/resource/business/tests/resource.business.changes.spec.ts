import { BusinessRuleViolationException } from 'src/common/exceptions/domain-exceptions';
import { aResource } from '../../tests/support/resource.builder';
import { ResourceStatus } from '../../models/enums/resource-status.enum';
import { ResourceBusiness } from '../resource.business';

describe('ResourceBusiness · cambios · partición y valores límite', () => {
  let business: ResourceBusiness;

  beforeEach(() => {
    business = new ResourceBusiness();
  });

  it('recorta name y description', () => {
    const entity = business
      .init(aResource().build())
      .applyChanges({ name: '  Nuevo nombre  ', description: '  texto  ' })
      .getEntity();

    expect(entity.name).toBe('Nuevo nombre');
    expect(entity.description).toBe('texto');
  });

  it('convierte una description nula en null', () => {
    const entity = business
      .init(aResource().withDescription('previa').build())
      .applyChanges({ description: null as unknown as string })
      .getEntity();

    expect(entity.description).toBeNull();
  });

  it('no cambia nada con los campos ausentes', () => {
    const resource = aResource().withDescription('previa').withAmount(300).build();

    const entity = business.init(resource).applyChanges({}).getEntity();

    expect(entity).toEqual(aResource().withDescription('previa').withAmount(300).build());
  });

  it('acepta amount 0 (borde válido)', () => {
    const entity = business.init(aResource().build()).applyChanges({ amount: 0 }).getEntity();

    expect(entity.amount).toBe(0);
  });

  it('rechaza amount -0,01 con el monto en los detalles', () => {
    let error: unknown;
    try {
      business.init(aResource().build()).applyChanges({ amount: -0.01 });
    } catch (e) {
      error = e;
    }

    expect(error).toBeInstanceOf(BusinessRuleViolationException);
    expect((error as BusinessRuleViolationException).message).toBe(
      'El monto no puede ser negativo',
    );
    expect((error as BusinessRuleViolationException).details).toEqual({ amount: -0.01 });
  });

  it('el amount nuevo pasa a ser la base del cálculo', () => {
    const calculation = business
      .init(aResource().withAmount(10).build())
      .applyChanges({ amount: 2_000_000 })
      .applyVolumeDiscount()
      .getCalculation();

    expect(calculation.baseAmount).toBe(2_000_000);
    expect(calculation.appliedRules).toHaveLength(1);
  });

  it('aplica el status vía transitionTo y rechaza el inválido', () => {
    const entity = business
      .init(aResource().withStatus(ResourceStatus.Draft).build())
      .applyChanges({ status: ResourceStatus.Active })
      .getEntity();
    expect(entity.status).toBe(ResourceStatus.Active);

    expect(() =>
      business.init(aResource().withStatus(ResourceStatus.Active).build()).applyChanges({
        status: ResourceStatus.Draft,
      }),
    ).toThrow(BusinessRuleViolationException);
  });
});
