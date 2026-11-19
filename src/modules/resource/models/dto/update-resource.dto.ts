import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateResourceDto } from './create-resource.dto';

// skipNullProperties: false → un campo puede faltar, pero si llega en null se valida (y falla);
// solo description, que declara @IsOptional propio, admite null para borrarla.
export class UpdateResourceDto extends PartialType(OmitType(CreateResourceDto, ['code'] as const), {
  skipNullProperties: false,
}) {}
