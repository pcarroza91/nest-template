import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import {
  DuplicateEntityException,
  EntityNotFoundException,
} from 'src/common/exceptions/domain-exceptions';
import { Repository } from 'typeorm';
import { Resource } from '../../entities/resource.entity';
import { CreateResourceDto } from '../../models/dto/create-resource.dto';
import { FindResourcesQueryDto } from '../../models/dto/find-resources-query.dto';
import { ResourceStatus } from '../../models/enums/resource-status.enum';
import { aResource } from '../../tests/support/resource.builder';
import { ResourceRepository } from '../resource.repository';

const UNKNOWN_ID = '00000000-0000-4000-8000-00000000dead';

const newCreateDto = (overrides: Partial<CreateResourceDto> = {}): CreateResourceDto =>
  plainToInstance(CreateResourceDto, { code: 'RES-001', name: 'Recurso', ...overrides });

const newQuery = (plain: Record<string, unknown> = {}): FindResourcesQueryDto =>
  plainToInstance(FindResourcesQueryDto, plain);

describe('ResourceRepository (integración, SQLite en memoria)', () => {
  let moduleRef: TestingModule;
  let repository: ResourceRepository;
  let orm: Repository<Resource>;

  const seed = async (
    code: string,
    overrides: { name?: string; status?: ResourceStatus; amount?: number } = {},
  ): Promise<Resource> => {
    const base = aResource()
      .withCode(code)
      .withName(overrides.name ?? `Recurso ${code}`)
      .withStatus(overrides.status ?? ResourceStatus.Draft)
      .withAmount(overrides.amount ?? 0)
      .build();
    return orm.save(
      orm.create({
        code: base.code,
        name: base.name,
        description: base.description,
        amount: base.amount,
        status: base.status,
      }),
    );
  };

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [Resource],
          synchronize: true,
          dropSchema: true,
        }),
        TypeOrmModule.forFeature([Resource]),
      ],
      providers: [ResourceRepository],
    }).compile();
    repository = moduleRef.get(ResourceRepository);
    orm = moduleRef.get<Repository<Resource>>(getRepositoryToken(Resource));
  });

  beforeEach(async () => {
    await orm.createQueryBuilder().delete().from(Resource).execute();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  describe('create', () => {
    it('persiste con los valores por defecto (amount 0 y estado DRAFT)', async () => {
      const created = await repository.create(newCreateDto());

      const stored = await repository.findOneById(created.id);
      expect(stored.code).toBe('RES-001');
      expect(stored.amount).toBe(0);
      expect(stored.status).toBe(ResourceStatus.Draft);
      expect(stored.deletedAt).toBeNull();
    });

    it('rechaza un código ya existente con DuplicateEntityException', async () => {
      await repository.create(newCreateDto());

      await expect(repository.create(newCreateDto({ name: 'Otro' }))).rejects.toBeInstanceOf(
        DuplicateEntityException,
      );
    });

    it('rechaza el código de un recurso eliminado: sigue reservado por el índice único', async () => {
      const gone = await seed('RES-001');
      await repository.softRemove(gone.id);

      await expect(repository.create(newCreateDto())).rejects.toBeInstanceOf(
        DuplicateEntityException,
      );
    });
  });

  describe('findOneById y softRemove', () => {
    it('lanza EntityNotFoundException con un id inexistente', async () => {
      await expect(repository.findOneById(UNKNOWN_ID)).rejects.toBeInstanceOf(
        EntityNotFoundException,
      );
    });

    it('lanza EntityNotFoundException para un recurso ya eliminado (soft delete)', async () => {
      const resource = await seed('RES-DEL');
      await repository.softRemove(resource.id);

      await expect(repository.findOneById(resource.id)).rejects.toBeInstanceOf(
        EntityNotFoundException,
      );
    });

    it('lanza EntityNotFoundException al eliminar un id inexistente', async () => {
      await expect(repository.softRemove(UNKNOWN_ID)).rejects.toBeInstanceOf(
        EntityNotFoundException,
      );
    });
  });

  describe('findPaginated', () => {
    it('devuelve una página vacía cuando no hay recursos', async () => {
      const result = await repository.findPaginated(newQuery());

      expect(result.items).toEqual([]);
      expect(result.meta).toMatchObject({
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('devuelve un único recurso con los valores por defecto del query', async () => {
      await seed('RES-001');

      const result = await repository.findPaginated(newQuery());

      expect(result.items).toHaveLength(1);
      expect(result.meta).toMatchObject({ totalItems: 1, totalPages: 1, hasNextPage: false });
    });

    it('aplica skip y take: página 2 de 3 recursos con limit 2 trae 1 y marca hasPreviousPage', async () => {
      await seed('RES-A');
      await seed('RES-B');
      await seed('RES-C');

      const result = await repository.findPaginated(
        newQuery({ page: '2', limit: '2', sortBy: 'code', sortOrder: 'asc' }),
      );

      expect(result.items.map((r) => r.code)).toEqual(['RES-C']);
      expect(result.meta).toMatchObject({
        page: 2,
        limit: 2,
        totalItems: 3,
        totalPages: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });

    it('primera página con limit 2 de 3 recursos trae 2 y marca hasNextPage', async () => {
      await seed('RES-A');
      await seed('RES-B');
      await seed('RES-C');

      const result = await repository.findPaginated(
        newQuery({ limit: '2', sortBy: 'code', sortOrder: 'ASC' }),
      );

      expect(result.items.map((r) => r.code)).toEqual(['RES-A', 'RES-B']);
      expect(result.meta).toMatchObject({ hasNextPage: true, hasPreviousPage: false });
    });

    it('busca por nombre o código sin distinguir mayúsculas', async () => {
      await seed('ABC-1', { name: 'Zeta' });
      await seed('XYZ-2', { name: 'Gran Proyecto' });
      await seed('OTR-3', { name: 'Otro' });

      const byName = await repository.findPaginated(newQuery({ search: 'GRAN proy' }));
      const byCode = await repository.findPaginated(newQuery({ search: 'abc' }));

      expect(byName.items.map((r) => r.code)).toEqual(['XYZ-2']);
      expect(byCode.items.map((r) => r.code)).toEqual(['ABC-1']);
    });

    it('filtra por estado', async () => {
      await seed('RES-D', { status: ResourceStatus.Draft });
      await seed('RES-A', { status: ResourceStatus.Active });

      const result = await repository.findPaginated(newQuery({ status: ResourceStatus.Active }));

      expect(result.items.map((r) => r.code)).toEqual(['RES-A']);
      expect(result.meta.totalItems).toBe(1);
    });

    it('filtra por minAmount incluyendo el valor límite exacto', async () => {
      await seed('RES-LOW', { amount: 99.99 });
      await seed('RES-EDGE', { amount: 100 });
      await seed('RES-HIGH', { amount: 100.01 });

      const result = await repository.findPaginated(
        newQuery({ minAmount: '100', sortBy: 'code', sortOrder: 'ASC' }),
      );

      expect(result.items.map((r) => r.code)).toEqual(['RES-EDGE', 'RES-HIGH']);
    });

    it('no incluye recursos eliminados', async () => {
      const gone = await seed('RES-GONE');
      await seed('RES-KEEP');
      await repository.softRemove(gone.id);

      const result = await repository.findPaginated(newQuery());

      expect(result.items.map((r) => r.code)).toEqual(['RES-KEEP']);
    });
  });

  describe('amount decimal', () => {
    it('vuelve como number con 2 decimales (1500.55)', async () => {
      const created = await repository.create(newCreateDto({ amount: 1500.55 }));

      const stored = await repository.findOneById(created.id);

      expect(typeof stored.amount).toBe('number');
      expect(stored.amount).toBe(1500.55);
    });
  });
});
