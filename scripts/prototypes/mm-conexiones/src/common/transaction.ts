import { AsyncLocalStorage } from 'node:async_hooks';
import { DataSource, EntityManager } from 'typeorm';

interface TxState {
  domain: string;
  manager: EntityManager;
  afterCommit: Array<() => void>;
}
// Un solo almacén para todo el proceso: permite detectar el cruce de dominios.
export const txStorage = new AsyncLocalStorage<TxState | undefined>();

export class DomainTransaction {
  constructor(
    private readonly domain: string,
    private readonly dataSource: DataSource,
  ) {}

  get manager(): EntityManager {
    const state = txStorage.getStore();
    this.assertSameDomain(state);
    return state?.manager ?? this.dataSource.manager;
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    const current = txStorage.getStore();
    this.assertSameDomain(current);
    if (current) return work(); // anidada: se une
    const afterCommit: Array<() => void> = [];
    const result = await this.dataSource.transaction((manager) =>
      txStorage.run({ domain: this.domain, manager, afterCommit }, work),
    );
    afterCommit.forEach((deliver) => deliver()); // fuera del contexto transaccional
    return result;
  }

  private assertSameDomain(state: TxState | undefined): void {
    if (state && state.domain !== this.domain) {
      throw new Error(`AR-12: ${this.domain} usado dentro de una transacción de ${state.domain}`);
    }
  }
}
