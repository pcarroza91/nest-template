import 'reflect-metadata';
import assert from 'node:assert/strict';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getDataSourceToken } from '@nestjs/typeorm';
import { HealthCheckService, TerminusModule, TypeOrmHealthIndicator } from '@nestjs/terminus';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AcademicDomainModule, SeatService, SeatsContract } from './academic/academic';
import { EnrollmentDomainModule, EnrollmentService } from './enrollment/enrollment';
import { EventBus, EventsModule } from './common/events';

@Controller('health')
class HealthController {
  constructor(
    private h: HealthCheckService,
    private db: TypeOrmHealthIndicator,
    @(require('@nestjs/typeorm').InjectDataSource('academic')) private a: DataSource,
    @(require('@nestjs/typeorm').InjectDataSource('enrollment')) private e: DataSource,
  ) {}
  @Get('default') def() {
    return this.h.check([() => this.db.pingCheck('database')]);
  }
  @Get() check() {
    return this.h.check([
      () => this.db.pingCheck('academic', { connection: this.a }),
      () => this.db.pingCheck('enrollment', { connection: this.e }),
    ]);
  }
}
@Module({ imports: [TerminusModule], controllers: [HealthController] })
class HealthModule {}
@Module({ imports: [EventsModule, HealthModule, AcademicDomainModule, EnrollmentDomainModule] })
class AppModule {}

async function check(name: string, fn: () => unknown) {
  try {
    await fn();
    console.log('OK   ', name);
  } catch (e) {
    console.log('FALLA', name, '->', (e as Error).message.split('\n')[0]);
  }
}

async function main() {
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  app.setGlobalPrefix('api', { exclude: ['health', 'health/default'] });
  await app.init();
  const http = request(app.getHttpServer());
  const bus = app.get(EventBus);
  const en = app.get(EnrollmentService, { strict: false });
  const seats = app.get(SeatService, { strict: false });
  const dsA = app.get<DataSource>(getDataSourceToken('academic'), { strict: false });
  const dsE = app.get<DataSource>(getDataSourceToken('enrollment'), { strict: false });

  await check('rutas por dominio y versión por controller', async () => {
    for (const u of [
      '/api/academic/v1/seats',
      '/api/academic/v2/seats',
      '/api/enrollment/v1/enrollments',
    ])
      assert.equal((await http.get(u)).status, 200, u);
    assert.equal((await http.post('/api/academic/v1/closing')).status, 201);
    assert.equal((await http.get('/api/v1/seats')).status, 404);
  });
  await check('el contrato resuelve al service del módulo dueño', () =>
    assert.equal(en.seats, seats),
  );
  await check('dos DataSource distintos', () => assert.notEqual(dsA, dsE));
  await check('prefijo de tabla por entityPrefix', () => {
    assert.equal(dsA.entityMetadatas[0].tableName, 'academic_reservations');
    assert.equal(dsE.entityMetadatas[0].tableName, 'enrollment_enrollments');
  });
  await check('health por conexión', async () =>
    assert.equal((await http.get('/health')).status, 200),
  );
  await check('health sin indicar conexión falla: no hay conexión por defecto', async () =>
    assert.equal((await http.get('/health/default')).status, 503),
  );
  await check('commit: guarda y entrega el evento después', async () => {
    await en.create('1');
    await bus.drain();
    assert.equal(await en.count(), 1);
    assert.deepEqual(seats.received, ['1']);
    assert.deepEqual(
      bus.errors.map((e) => e.message),
      [],
    );
  });
  await check('rollback: no guarda ni entrega', async () => {
    await assert.rejects(en.create('2', true));
    await bus.drain();
    assert.equal(await en.count(), 1);
    assert.deepEqual(seats.received, ['1']);
  });
  await check('comando de otro dominio dentro de una transacción se rechaza', () =>
    assert.rejects(
      en.tx.run(() => en.seats.reserve({ operationId: 'a' })),
      /AR-12/,
    ),
  );
  await check('consulta de otro dominio dentro de una transacción se rechaza', () =>
    assert.rejects(
      en.tx.run(() => en.seats.count()),
      /AR-12/,
    ),
  );
  await check('fuera de transacción el comando funciona', async () => {
    await en.seats.reserve({ operationId: 'b' });
    assert.equal(await seats.count(), 1);
  });
  await check(
    'el contexto no se filtra entre operaciones concurrentes de dos dominios',
    async () => {
      await Promise.all([en.create('3'), seats.reserve({ operationId: 'c' })]);
      await bus.drain();
      assert.deepEqual(
        bus.errors.map((e) => e.message),
        [],
      );
    },
  );
  await check(
    'dos transacciones concurrentes del MISMO dominio quedan aisladas (falla en SQLite)',
    async () => {
      const before = await en.count();
      const r = await Promise.allSettled([
        en.tx.run(async () => {
          await new Promise((s) => setTimeout(s, 50));
          await en.tx.manager.query(`insert into enrollment_enrollments(id) values ('ok')`);
        }),
        en.tx.run(async () => {
          await en.tx.manager.query(`insert into enrollment_enrollments(id) values ('bad')`);
          await new Promise((s) => setTimeout(s, 100));
          throw new Error('x');
        }),
      ]);
      await bus.drain();
      const added = (await en.count()) - before;
      assert.ok(
        r[0].status === 'fulfilled' && added === 1,
        `estados=${r.map((x) => x.status + (x.status === 'rejected' ? ':' + x.reason.message : ''))} filas nuevas=${added}, esperaba 1`,
      );
    },
  );
  await check('cierre ordenado de la aplicación', () => app.close());
}
main();
