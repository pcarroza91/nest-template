// Corre el prototipo contra un PostgreSQL temporal (paquete embedded-postgres).
// El paquete no es dependencia del proyecto: ver README.md.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const home = process.env.EMBEDDED_PG_DIR;
if (!home) throw new Error('Define EMBEDDED_PG_DIR: carpeta donde se instaló embedded-postgres.');
const entry = resolve(home, 'node_modules/embedded-postgres/dist/index.js');
const { default: EmbeddedPostgres } = await import(pathToFileURL(entry).href);

const dist = join(import.meta.dirname, 'dist');
const data = mkdtempSync(join(tmpdir(), 'mm-pg-'));
const password = randomBytes(16).toString('hex');
const port = Number(process.env.PG_PORT ?? 55439);
const server = new EmbeddedPostgres({
  databaseDir: join(data, 'db'),
  user: 'proto',
  password,
  port,
  persistent: false,
  onLog: () => {},
  onError: () => {},
});

let failed = false;
await server.initialise();
await server.start();
try {
  await server.createDatabase('mm');
  await server.createDatabase('mig');
  const env = { ...process.env, PG_PORT: String(port), PG_PASSWORD: password };
  for (const file of ['main.js', 'pg.js']) {
    console.log(`=== ${file}`);
    const run = spawnSync('node', [join(dist, file)], { env, stdio: 'inherit', timeout: 60_000 });
    failed ||= run.status !== 0;
  }
} finally {
  await server.stop();
  rmSync(data, { recursive: true, force: true });
}
process.exitCode = failed ? 1 : 0;
