import 'reflect-metadata';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { Column, DataSource, MigrationInterface, QueryRunner } from 'typeorm';
import { Reservation } from './academic/academic';
import { Enrollment } from './enrollment/enrollment';

class A1700000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      "create table academic_reservations (operationId varchar primary key, section varchar not null default 'x')",
    );
  }
  async down() {}
}
class E1700000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      "create table enrollment_enrollments (id varchar primary key, status varchar not null default 'x')",
    );
  }
  async down() {}
}
const file = join(__dirname, 'schema.db');
const make = (domain: string, entity: Function, migration: Function, extra = {}) =>
  new DataSource({
    type: 'better-sqlite3',
    database: file,
    entities: [entity],
    migrations: [migration],
    entityPrefix: `${domain}_`,
    migrationsTableName: `${domain}_migrations`,
    ...extra,
  } as any);
const tables = async (ds: DataSource) =>
  (await ds.query("select name from sqlite_master where type='table' order by name"))
    .map((r: any) => r.name)
    .join(', ');

async function main() {
  rmSync(file, { force: true });
  const a = await make('academic', Reservation, A1700000000000).initialize();
  const e = await make('enrollment', Enrollment, E1700000000000).initialize();
  await a.runMigrations();
  await e.runMigrations();
  console.log('migraciones por dominio ->', await tables(a));
  for (const ds of [a, e])
    console.log(
      'pendiente según generate ->',
      (await ds.driver.createSchemaBuilder().log()).upQueries.map((q) => q.query),
    );
  await a.synchronize();
  console.log('tras synchronize de academic ->', await tables(a));
  await e.destroy();
  await a.dropDatabase();
  console.log('tras dropDatabase de academic ->', (await tables(a)) || '(sin tablas)');
  await a.destroy();
}
main();
