import { Test } from '@nestjs/testing';
import { BusinessRuleViolationException } from 'src/common/exceptions/domain-exceptions';
import { ResourceBusiness } from '../business/resource.business';
import { ResourceMapper } from '../mappers/resource.mapper';
import { ResourceStatus } from '../models/enums/resource-status.enum';
import { ResourceRepository } from '../repositories/resource.repository';
import { ResourceService } from '../resource.service';
import { aResource } from '../testing/resource.builder';
import { createResourceRepositoryMock } from '../testing/resource.mocks';

describe('ResourceService · update', () => {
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

  it('busca, aplica el business, guarda la entidad modificada y devuelve el DTO', async () => {
    repository.findOneById.mockResolvedValue(aResource().build());
    repository.save.mockImplementation((resource) => Promise.resolve(resource));

    const result = await service.update('id-1', { name: 'Actualizado' });

    expect(repository.findOneById).toHaveBeenCalledWith('id-1');
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Actualizado' }));
    expect(result.name).toBe('Actualizado');
  });

  it('un recurso suspendido no llega a save', async () => {
    repository.findOneById.mockResolvedValue(
      aResource().withStatus(ResourceStatus.Suspended).build(),
    );

    await expect(service.update('id-1', { name: 'x' })).rejects.toBeInstanceOf(
      BusinessRuleViolationException,
    );
    expect(repository.save).not.toHaveBeenCalled();
  });
});
