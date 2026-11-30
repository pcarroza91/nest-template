import { Body, Controller, Get, Injectable, Module, Post } from '@nestjs/common';
import { RouterModule } from '@nestjs/core';
import { Column, Entity, PrimaryColumn } from 'typeorm';
import { domainDatabase } from '../common/database';
import { EventBus } from '../common/events';
import { DomainTransaction } from '../common/transaction';

// public/
export abstract class SeatsContract {
  abstract reserve(command: { operationId: string }): Promise<void>;
  abstract count(): Promise<number>;
}

@Entity('reservations')
export class Reservation {
  @PrimaryColumn() operationId: string;
  @Column({ default: 'x' }) section: string;
}

export const AcademicDb = domainDatabase('academic', [Reservation]);

@Injectable()
export class SeatService implements SeatsContract {
  readonly received: string[] = [];
  constructor(
    private readonly tx: DomainTransaction,
    events: EventBus,
  ) {
    events.subscribe('enrollment.created', async (e) => {
      // el listener abre su propia transacción en su dominio
      await this.tx.run(async () => {
        await this.tx.manager.count(Reservation);
        this.received.push(String(e.data));
      });
    });
  }
  async reserve({ operationId }: { operationId: string }) {
    await this.tx.run(async () => {
      await this.tx.manager.save(Reservation, { operationId });
    });
  }
  count() {
    return this.tx.manager.count(Reservation);
  }
}

@Controller('v1/seats')
export class SeatController {
  constructor(private readonly s: SeatService) {}
  @Get() async list() {
    return { n: await this.s.count() };
  }
}
@Controller('v2/seats')
export class SeatV2Controller {
  @Get() list() {
    return { v: 2 };
  }
}

@Module({
  imports: [AcademicDb],
  providers: [SeatService],
  controllers: [SeatController, SeatV2Controller],
  exports: [SeatService],
})
export class SectionModule {}
@Controller('v1/closing')
export class ClosingController {
  @Post() run() {
    return {};
  }
}
@Module({ controllers: [ClosingController] })
export class ClosingProcessModule {}

@Module({
  imports: [SectionModule],
  providers: [{ provide: SeatsContract, useExisting: SeatService }],
  exports: [SeatsContract],
})
export class AcademicContractsModule {}

@Module({
  imports: [
    SectionModule,
    ClosingProcessModule,
    RouterModule.register([{ path: 'academic', children: [SectionModule, ClosingProcessModule] }]),
  ],
})
export class AcademicDomainModule {}
