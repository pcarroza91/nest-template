import { DynamicModule } from '@nestjs/common';
import { getDataSourceToken, TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions, EntitySchema } from 'typeorm';
import { DomainTransaction } from './transaction';

export function domainDatabase(domain: string, entities: Function[]): DynamicModule {
  class DomainDatabaseModule {}
  return {
    module: DomainDatabaseModule,
    global: false,
    imports: [
      TypeOrmModule.forRootAsync({
        name: domain,
        useFactory: () =>
          process.env.PG_PORT
            ? {
                name: domain,
                type: 'postgres' as const,
                host: '127.0.0.1',
                port: Number(process.env.PG_PORT),
                username: 'proto',
                password: process.env.PG_PASSWORD,
                database: 'mm',
                entities,
                entityPrefix: `${domain}_`,
                migrationsTableName: `${domain}_migrations`,
                synchronize: true,
                extra: {
                  max: Number(process.env.PG_POOL ?? 5),
                  application_name: domain,
                  connectionTimeoutMillis: 3000,
                },
              }
            : {
                name: process.env.NO_NAME ? undefined : domain,
                type: 'better-sqlite3',
                database:
                  process.env.DB_SHARED ??
                  (process.env.DB_DIR ? `${process.env.DB_DIR}/${domain}.db` : ':memory:'),
                entities,
                entityPrefix: `${domain}_`,
                migrationsTableName: `${domain}_migrations`,
                synchronize: true,
              },
      }),
    ],
    providers: [
      {
        provide: DomainTransaction,
        inject: [getDataSourceToken(domain)],
        useFactory: (ds: DataSource) => new DomainTransaction(domain, ds),
      },
    ],
    exports: [DomainTransaction],
  };
}
