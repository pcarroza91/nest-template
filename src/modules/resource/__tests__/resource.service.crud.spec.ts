import { Test } from '@nestjs/testing';
import { PaginatedResultDto } from 'src/common/dto/paginated-result.dto';
import { EntityNotFoundException } from 'src/common/exceptions/domain-exceptions';
import { ResourceBusiness } from '../business/resource.business';
import { ResourceMapper } from '../mappers/resource.mapper';
import { FindResourcesQueryDto } from '../models/dto/find-resources-query.dto';
import { ResourceRepository } from '../repositories/resource.repository';
import { ResourceService } from '../resource.service';
import { aResource } from '../testing/resource.builder';
import { createResourceRepositoryMock } from '../testing/resource.mocks';

describe('ResourceService · crud', () => {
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

  it('findOne devuelve el DTO de salida, sin exponer la entidad', async () => {
    repository.findOneById.mockResolvedValue(aResource().withAmount(1_000_000).build());

    const result = await service.findOne('id-1');

    expect(repository.findOneById).toHaveBeenCalledWith('id-1');
    expect(result).toMatchObject({ code: 'RES-001', amount: 1_000_000 });
    expect(result).not.toHaveProperty('deletedAt');
  });

  it('findOne propaga la excepción de dominio sin envolverla', async () => {
    const error = new EntityNotFoundException('Resource', 'x');
    repository.findOneById.mockRejectedValue(error);

    await expect(service.findOne('x')).rejects.toBe(error);
  });

  it('findAll conserva la metadata de paginación al mapear', async () => {
    const query = Object.assign(new FindResourcesQueryDto(), { page: 2, limit: 10 });
    repository.findPaginated.mockResolvedValue(
      new PaginatedResultDto([aResource().build()], 47, 2, 10),
    );

    const result = await service.findAll(query);

    expect(repository.findPaginated).toHaveBeenCalledWith(query);
    expect(result.meta).toMatchObject({
      page: 2,
      limit: 10,
      totalItems: 47,
      totalPages: 5,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(result.items[0].code).toBe('RES-001');
  });

  it('create delega en el repository y devuelve el DTO', async () => {
    const dto = { code: 'RES-001', name: 'Recurso de prueba' };
    repository.create.mockResolvedValue(aResource().build());

    const result = await service.create(dto);

    expect(repository.create).toHaveBeenCalledWith(dto);
    expect(result.code).toBe('RES-001');
  });

  it('remove delega en softRemove', async () => {
    repository.softRemove.mockResolvedValue(undefined);

    await expect(service.remove('id-1')).resolves.toBeUndefined();
    expect(repository.softRemove).toHaveBeenCalledWith('id-1');
  });
});
