import { Injectable } from '@nestjs/common';
import { ResourceCalculationDto, ResourceResponseDto } from '../models/dto/resource-response.dto';
import { Resource } from '../entities/resource.entity';
import { ResourceCalculation } from '../models/interfaces/resource-calculation.interface';

@Injectable()
export class ResourceMapper {
  toResponseDto(resource: Resource): ResourceResponseDto {
    return {
      id: resource.id,
      code: resource.code,
      name: resource.name,
      description: resource.description,
      amount: Number(resource.amount),
      status: resource.status,
      createdAt: resource.createdAt,
      updatedAt: resource.updatedAt,
    };
  }

  toResponseDtoList(resources: Resource[]): ResourceResponseDto[] {
    return resources.map((resource) => this.toResponseDto(resource));
  }

  toCalculationDto(resource: Resource, calculation: ResourceCalculation): ResourceCalculationDto {
    return {
      resource: this.toResponseDto(resource),
      baseAmount: calculation.baseAmount,
      adjustments: calculation.adjustments,
      total: calculation.baseAmount + calculation.adjustments,
      appliedRules: calculation.appliedRules,
    };
  }
}
