import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { PaginatedResultDto } from 'src/common/dto/paginated-result.dto';
import { CreateResourceDto } from './models/dto/create-resource.dto';
import { FindResourcesQueryDto } from './models/dto/find-resources-query.dto';
import { ResourceCalculationDto, ResourceResponseDto } from './models/dto/resource-response.dto';
import { UpdateResourceDto } from './models/dto/update-resource.dto';
import { ResourceService } from './resource.service';

@Controller('resources')
export class ResourceController {
  constructor(private readonly service: ResourceService) {}

  @Post()
  @ResponseMessage('Recurso creado correctamente')
  create(@Body() dto: CreateResourceDto): Promise<ResourceResponseDto> {
    return this.service.create(dto);
  }

  @Get()
  findAll(@Query() query: FindResourcesQueryDto): Promise<PaginatedResultDto<ResourceResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ResourceResponseDto> {
    return this.service.findOne(id);
  }

  @Get(':id/calculation')
  calculate(@Param('id', ParseUUIDPipe) id: string): Promise<ResourceCalculationDto> {
    return this.service.calculate(id);
  }

  @Patch(':id')
  @ResponseMessage('Recurso actualizado correctamente')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateResourceDto,
  ): Promise<ResourceResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ResponseMessage('Recurso eliminado correctamente')
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
