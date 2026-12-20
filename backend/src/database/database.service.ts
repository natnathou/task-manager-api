import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConfigKey } from '../config/config-key.enum';
import { EnvironmentVariables } from '../config/env.validation';
import { Collection } from './collection.enum';

/**
 * Simulates a database: named collections kept in memory, accessed
 * asynchronously, with optional simulated latency. It always hands out
 * copies so callers cannot mutate the store by accident.
 */
@Injectable()
export class DatabaseService {
  private readonly collections = new Map<Collection, unknown[]>();

  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async findAll<T>(collection: Collection): Promise<T[]> {
    await this.simulateLatency();
    return (this.collections.get(collection) ?? []).map((row) =>
      structuredClone(row),
    ) as T[];
  }

  /**
   * Inserts the row unless an existing row is the same (a unique constraint).
   * Returns the inserted row, or null when it already exists.
   *
   * The check and the insert happen in one synchronous step after the
   * simulated latency, so two concurrent calls with the same row cannot both
   * insert it, as with a real database unique index.
   */
  async insertIfAbsent<T>(
    collection: Collection,
    row: T,
    isSame: (existing: T, candidate: T) => boolean,
  ): Promise<T | null> {
    await this.simulateLatency();

    const rows = (this.collections.get(collection) ?? []) as T[];
    if (rows.some((existing) => isSame(existing, row))) {
      return null;
    }
    rows.push(structuredClone(row));
    this.collections.set(collection, rows);
    return structuredClone(row);
  }

  private async simulateLatency(): Promise<void> {
    const latencyMs = this.config.get(ConfigKey.DB_LATENCY_MS, { infer: true });
    if (latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, latencyMs));
    }
  }
}
