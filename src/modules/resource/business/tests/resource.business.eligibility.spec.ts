import { BusinessRuleViolationException } from 'src/common/exceptions/domain-exceptions';
import { aResource } from '../../tests/support/resource.builder';
import { ResourceStatus } from '../../models/enums/resource-status.enum';
import { ResourceBusiness } from '../resource.business';

describe('ResourceBusiness · elegibilidad · partición por estado', () => {
  const business = new ResourceBusiness();

  it.each([ResourceStatus.Draft, ResourceStatus.Active])('deja pasar un recurso %s', (status) => {
    const resource = aResource().withStatus(status).build();

    expect(business.init(resource).validateEligibility().getEntity()).toBe(resource);
  });

  it.each([
    [ResourceStatus.Closed, "El recurso 'RES-001' está cerrado y no admite operaciones"],
    [ResourceStatus.Suspended, "El recurso 'RES-001' está suspendido"],
  ])('rechaza un recurso %s con su mensaje y detalles', (status, message) => {
    const resource = aResource().withStatus(status).build();

    let error: unknown;
    try {
      business.init(resource).validateEligibility();
    } catch (e) {
      error = e;
    }

    expect(error).toBeInstanceOf(BusinessRuleViolationException);
    expect((error as BusinessRuleViolationException).message).toBe(message);
    expect((error as BusinessRuleViolationException).details).toEqual({
      resourceId: resource.id,
      status,
    });
  });
});
