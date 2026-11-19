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
  ValidateIf,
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

  // Puede faltar, pero no ser null (@IsOptional dejaría pasar null hasta la base).
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ResourceStatus)
  status?: ResourceStatus;
}
