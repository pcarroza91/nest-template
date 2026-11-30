import { aResource } from '../../tests/support/resource.builder';
import { ResourceMapper } from '../resource.mapper';

describe('ResourceMapper · contrato de salida y robustez', () => {
  const mapper = new ResourceMapper();

  it('toResponseDto copia los campos públicos y no expone deletedAt', () => {
    const resource = aResource().withDescription('texto').withAmount(42).build();

    const dto = mapper.toResponseDto(resource);

    expect(dto).toEqual({
      id: resource.id,
      code: resource.code,
      name: resource.name,
      description: 'texto',
      amount: 42,
      status: resource.status,
      createdAt: resource.createdAt,
      updatedAt: resource.updatedAt,
    });
    expect(dto).not.toHaveProperty('deletedAt');
  });

  it('convierte el amount que llega como string del driver', () => {
    const resource = aResource().build();
    (resource as unknown as { amount: string }).amount = '10.50';

    expect(mapper.toResponseDto(resource).amount).toBe(10.5);
  });

  it('toResponseDtoList mapea cada recurso', () => {
    const list = mapper.toResponseDtoList([aResource().build(), aResource().withCode('B').build()]);

    expect(list.map((r) => r.code)).toEqual(['RES-001', 'B']);
  });

  // M3 · invariante total = base + ajustes, con ajustes nulos, negativos y decimales (TD-R18)
  it.each([
    { baseAmount: 2_000_000, adjustments: -140_000, total: 1_860_000 },
    { baseAmount: 500_000, adjustments: 0, total: 500_000 },
    { baseAmount: 2.5, adjustments: -0.12, total: 2.38 },
    { baseAmount: 0, adjustments: 0, total: 0 },
  ])(
    'toCalculationDto: base $baseAmount + ajustes $adjustments = total $total',
    ({ baseAmount, adjustments, total }) => {
      const dto = mapper.toCalculationDto(aResource().build(), {
        baseAmount,
        adjustments,
        appliedRules: [],
      });

      expect(dto.total).toBeCloseTo(total, 2);
    },
  );

  it('toCalculationDto conserva base, ajustes y reglas y anida el recurso', () => {
    const resource = aResource().build();

    const dto = mapper.toCalculationDto(resource, {
      baseAmount: 2_000_000,
      adjustments: -140_000,
      appliedRules: ['a', 'b'],
    });

    expect(dto.baseAmount).toBe(2_000_000);
    expect(dto.adjustments).toBe(-140_000);
    expect(dto.appliedRules).toEqual(['a', 'b']);
    expect(dto.resource).toEqual(mapper.toResponseDto(resource));
  });
});
