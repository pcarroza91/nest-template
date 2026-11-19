import { Test } from '@nestjs/testing';
import { BusinessRuleViolationException } from 'src/common/exceptions/domain-exceptions';
import { ResourceBusiness } from '../business/resource.business';
import { ResourceMapper } from '../mappers/resource.mapper';
import { ResourceStatus } from '../models/enums/resource-status.enum';
import { ResourceRepository } from '../repositories/resource.repository';
import { ResourceService } from '../resource.service';
import { aResource } from '../testing/resource.builder';
import { createResourceRepositoryMock } from '../testing/resource.mocks';

describe('ResourceService · calculate', () => {
  let service: ResourceService;
  let repository: jest.Mocked<ResourceRepository>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ResourceService,
        ResourceBusiness,
        ResourceMapper,
        { provide: ResourceRepository, useValue: createResourceRepositoryMock() },
      ],
    }).compile();

    service = moduleRef.get(ResourceService);
    repository = moduleRef.get(ResourceRepository);
  });

  it('usa la entidad del repository y devuelve el DTO de cálculo mapeado', async () => {
    const resource = aResource().withStatus(ResourceStatus.Draft).withAmount(2_000_000).build();
    repository.findWithRelationsForCalculation.mockResolvedValue(resource);

    const result = await service.calculate('id-1');

    expect(repository.findWithRelationsForCalculation).toHaveBeenCalledWith('id-1');
    expect(result).toMatchObject({
      baseAmount: 2_000_000,
      adjustments: -140_000,
      total: 1_860_000,
    });
    expect(result.appliedRules).toHaveLength(2);
    expect(result.resource.code).toBe('RES-001');
  });

  it('un recurso cerrado no se calcula', async () => {
    repository.findWithRelationsForCalculation.mockResolvedValue(
      aResource().withStatus(ResourceStatus.Closed).build(),
    );

    await expect(service.calculate('id-1')).rejects.toBeInstanceOf(BusinessRuleViolationException);
  });
});
