import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { RouterModule } from '@nestjs/core';
import { Column, Entity, PrimaryColumn } from 'typeorm';
import { AcademicContractsModule, SeatsContract } from '../academic/academic';
import { domainDatabase } from '../common/database';
import { EventBus } from '../common/events';
import { DomainTransaction } from '../common/transaction';

@Entity('enrollments')
export class Enrollment {
  @PrimaryColumn() id: string;
  @Column({ default: 'x' }) status: string;
}
export const EnrollmentDb = domainDatabase('enrollment', [Enrollment]);

@Module({ imports: [AcademicContractsModule], exports: [AcademicContractsModule] })
export class AcademicIntegrationModule {}

@Injectable()
export class EnrollmentService {
  constructor(
    readonly tx: DomainTransaction,
    readonly seats: SeatsContract,
    readonly events: EventBus,
  ) {}
  create(id: string, fail = false) {
    return this.tx.run(async () => {
      await this.tx.manager.save(Enrollment, { id });
      this.events.publish({ name: 'enrollment.created', data: id });
      if (fail) throw new Error('falla');
    });
  }
  count() {
    return this.tx.manager.count(Enrollment);
  }
}
@Controller('v1/enrollments')
export class EnrollmentController {
  @Get() list() {
    return [];
  }
}

@Module({
  imports: [EnrollmentDb, AcademicIntegrationModule],
  providers: [EnrollmentService],
  controllers: [EnrollmentController],
  exports: [EnrollmentService],
})
export class EnrollmentModule {}
@Module({
  imports: [
    EnrollmentModule,
    RouterModule.register([{ path: 'enrollment', children: [EnrollmentModule] }]),
  ],
})
export class EnrollmentDomainModule {}
