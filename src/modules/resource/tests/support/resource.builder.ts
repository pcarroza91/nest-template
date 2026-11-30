import { Resource } from '../../entities/resource.entity';
import { ResourceStatus } from '../../models/enums/resource-status.enum';

export class ResourceBuilder {
  private readonly data: Resource = {
    id: '3f1a2b4c-0000-4000-8000-000000000001',
    code: 'RES-001',
    name: 'Recurso de prueba',
    description: null,
    amount: 1_000,
    status: ResourceStatus.Active,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    deletedAt: null,
  };

  withId(id: string): this {
    this.data.id = id;
    return this;
  }

  withCode(code: string): this {
    this.data.code = code;
    return this;
  }

  withName(name: string): this {
    this.data.name = name;
    return this;
  }

  withDescription(description: string | null): this {
    this.data.description = description;
    return this;
  }

  withStatus(status: ResourceStatus): this {
    this.data.status = status;
    return this;
  }

  withAmount(amount: number): this {
    this.data.amount = amount;
    return this;
  }

  build(): Resource {
    return { ...this.data };
  }
}

export const aResource = (): ResourceBuilder => new ResourceBuilder();
