import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
  MaxLength,
} from 'class-validator';
import { ResourceStatus } from '../enums/resource-status.enum';

export class CreateResourceDto {
  @IsString()
  @Length(3, 50)
  @Matches(/^[A-Za-z0-9-_]+$/, {
    message: 'code solo admite letras, números, guion y guion bajo',
  })
  code!: string;

  @IsString()
  @Length(3, 150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsEnum(ResourceStatus)
  status?: ResourceStatus;
}
