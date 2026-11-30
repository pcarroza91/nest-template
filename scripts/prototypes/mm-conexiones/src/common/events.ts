import { Global, Injectable, Module } from '@nestjs/common';
import { txStorage } from './transaction';

export interface DomainEvent {
  name: string;
  data: unknown;
}
type Handler = (event: DomainEvent) => Promise<void>;

@Injectable()
export class EventBus {
  readonly errors: Error[] = [];
  private readonly handlers = new Map<string, Handler[]>();
  private readonly pending = new Set<Promise<void>>();

  subscribe(name: string, handler: Handler): void {
    this.handlers.set(name, [...(this.handlers.get(name) ?? []), handler]);
  }

  publish(event: DomainEvent): void {
    const state = txStorage.getStore();
    if (state) state.afterCommit.push(() => this.deliver(event));
    else this.deliver(event);
  }

  async drain(): Promise<void> {
    while (this.pending.size) await Promise.all(this.pending);
  }

  private deliver(event: DomainEvent): void {
    for (const handler of this.handlers.get(event.name) ?? []) {
      const task: Promise<void> = txStorage
        .exit(() => Promise.resolve().then(() => handler(event)))
        .catch((error: Error) => void this.errors.push(error))
        .finally(() => this.pending.delete(task));
      this.pending.add(task);
    }
  }
}

@Global()
@Module({ providers: [EventBus], exports: [EventBus] })
export class EventsModule {}
