import 'reflect-metadata';
import assert from 'node:assert/strict';
import { Column, DataSource, MigrationInterface, QueryRunner } from 'typeorm';
import { Reservation } from './academic/academic';
import { Enrollment } from './enrollment/enrollment';
import { DomainTransaction } from './common/transaction';

class A1700000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `create table academic_reservations ("operationId" varchar primary key, section varchar not null default 'x')`,
    );
  }
  async down() {}
}
class E1700000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `create table enrollment_enrollments (id varchar primary key, status varchar not null default 'x')`,
    );
  }
  async down() {}
}
const make = (domain: string, entity: Function, migration: Function, max = 5) =>
  new DataSource({
    type: 'postgres',
    host: '127.0.0.1',
    port: Number(process.env.PG_PORT),
    username: 'proto',
    password: process.env.PG_PASSWORD,
    database: 'mig',
    entities: [entity],
    migrations: [migration],
    entityPrefix: `${domain}_`,
    migrationsTableName: `${domain}_migrations`,
    extra: { max, application_name: domain, connectionTimeoutMillis: 1500 },
  } as any);
const tables = async (ds: DataSource) =>
  (await ds.query("select tablename from pg_tables where schemaname='public' order by 1"))
    .map((r: any) => r.tablename)
    .join(', ') || '(sin tablas)';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const a = await make('academic', Reservation, A1700000000000).initialize();
  const e = await make('enrollment', Enrollment, E1700000000000).initialize();
  await Promise.all([a.runMigrations(), e.runMigrations()]);
  console.log('migraciones simultáneas de dos dominios ->', await tables(a));
  for (const ds of [a, e])
    console.log(
      'cambios que propone generate ->',
      (await ds.driver.createSchemaBuilder().log()).upQueries.map((q) => q.query),
    );
  await a.synchronize();
  console.log('tras synchronize de academic ->', await tables(a));

  // aislamiento real entre conexiones
  const txA = new DomainTransaction('academic', a),
    txE = new DomainTransaction('enrollment', e);
  await txA.run(async () => {
    await txA.manager.query(
      `insert into academic_reservations("operationId") values ('sin-commit')`,
    );
    const [{ count }] = await a.query('select count(*) from academic_reservations');
    console.log('visible fuera de la transacción antes del commit ->', count, 'filas');
  });

  // grupos de conexiones independientes: un dominio agotado no frena al otro
  const small = await make('academic', Reservation, A1700000000000, 2).initialize();
  const txS = new DomainTransaction('academic', small);
  const busy = Promise.all(
    [1, 2].map(() =>
      txS.run(async () => {
        await txS.manager.query('select pg_sleep(1)');
      }),
    ),
  );
  await wait(200);
  let t = Date.now();
  await txE.run(async () => {
    await txE.manager.query('select 1');
  });
  console.log('otro dominio responde con academic ocupado ->', Date.now() - t, 'ms');
  await busy;

  // riesgo: pedir otra conexión del mismo grupo estando dentro de la transacción
  const one = await make('academic', Reservation, A1700000000000, 1).initialize();
  const txO = new DomainTransaction('academic', one);
  t = Date.now();
  await txO
    .run(async () => {
      await one.manager.query('select 1');
    })
    .then(
      () => console.log('grupo de 1 sin tx.manager -> pasó'),
      (err) =>
        console.log('grupo de 1 saltándose tx.manager ->', err.message, `(${Date.now() - t} ms)`),
    );
  await txO.run(async () => {
    await txO.manager.query('select 1');
    await txO.run(async () => {
      await txO.manager.query('select 1');
    });
  });
  console.log('grupo de 1 usando tx.manager, con anidada -> pasó');

  console.log(
    'conexiones abiertas por dominio ->',
    await a.query(
      "select application_name d, count(*)::int n from pg_stat_activity where datname='mig' group by 1 order by 1",
    ),
  );
  await small.destroy();
  await one.destroy();
  await e.destroy();
  await a.dropDatabase();
  console.log('tras dropDatabase de academic ->', await tables(a));
  await a.destroy();
}
main();
