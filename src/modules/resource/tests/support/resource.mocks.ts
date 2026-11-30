import { ResourceRepository } from '../../repositories/resource.repository';

export const createResourceRepositoryMock = (): jest.Mocked<ResourceRepository> =>
  ({
    create: jest.fn(),
    findPaginated: jest.fn(),
    findOneById: jest.fn(),
    findWithRelationsForCalculation: jest.fn(),
    save: jest.fn(),
    softRemove: jest.fn(),
  }) as unknown as jest.Mocked<ResourceRepository>;
