export function applyTestEnv(): void {
  Object.assign(process.env, {
    NODE_ENV: 'dev',
    DB_TYPE: 'better-sqlite3',
    DB_DATABASE: ':memory:',
    DB_SYNCHRONIZE: 'true',
    DB_LOGGING: 'false',
    DOCS_ENABLED: 'false',
    LOG_LEVEL: 'silent',
    LOG_PRETTY: 'false',
  });
}
