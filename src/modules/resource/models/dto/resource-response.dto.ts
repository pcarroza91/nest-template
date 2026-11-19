import { ResourceStatus } from '../enums/resource-status.enum';

export class ResourceResponseDto {
  id!: string;

  code!: string;

  name!: string;

  description!: string | null;

  amount!: number;

  status!: ResourceStatus;

  createdAt!: Date;

  updatedAt!: Date;
}

export class ResourceCalculationDto {
  resource!: ResourceResponseDto;

  baseAmount!: number;

  adjustments!: number;

  total!: number;

  appliedRules!: string[];
}
