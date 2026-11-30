import { BusinessRuleViolationException } from 'src/common/exceptions/domain-exceptions';
import { aResource } from '../../tests/support/resource.builder';
import { ResourceBusiness } from '../resource.business';
import {
  INVALID_TRANSITIONS,
  SELF_TRANSITIONS,
  VALID_TRANSITIONS,
} from './cases/resource.business.transitions.cases';

describe('ResourceBusiness · transición de estados', () => {
  let business: ResourceBusiness;

  beforeEach(() => {
    business = new ResourceBusiness();
  });

  it.each(VALID_TRANSITIONS)('permite %s -> %s', (from, to) => {
    const entity = business.init(aResource().withStatus(from).build()).transitionTo(to).getEntity();

    expect(entity.status).toBe(to);
  });

  it.each(INVALID_TRANSITIONS)('rechaza %s -> %s con from y to en los detalles', (from, to) => {
    const resource = aResource().withStatus(from).build();

    let error: unknown;
    try {
      business.init(resource).transitionTo(to);
    } catch (e) {
      error = e;
    }

    expect(error).toBeInstanceOf(BusinessRuleViolationException);
    expect((error as BusinessRuleViolationException).message).toBe(
      `Transición de estado inválida: ${from} -> ${to}`,
    );
    expect((error as BusinessRuleViolationException).details).toEqual({
      resourceId: resource.id,
      from,
      to,
    });
    expect(resource.status).toBe(from);
  });

  // Defecto caracterizado (deuda de ref-resource-align): CLOSED -> CLOSED pasa aunque CLOSED es terminal
  it.each(SELF_TRANSITIONS)(
    'acepta la auto-transición %s -> %s [defecto en CLOSED]',
    (from, to) => {
      expect(() =>
        business.init(aResource().withStatus(from).build()).transitionTo(to),
      ).not.toThrow();
    },
  );
});
