import type { PrismaService } from '../../../prisma/prisma.service';
import { IngestionRepository, WRITE_MAX_WAIT_MS, WRITE_TIMEOUT_MS } from './ingestion.repository';

describe('IngestionRepository', () => {
  it('grava o catálogo numa transação que espera o banco acordar para abrir', async () => {
    const transaction = jest.fn<
      Promise<unknown[]>,
      [unknown[], { maxWait?: number; timeout?: number }]
    >(() => Promise.resolve([]));
    const prisma = { $transaction: transaction, $executeRaw: jest.fn(() => ({})) };

    await new IngestionRepository(prisma as unknown as PrismaService).writeCatalog('run', {
      criteriaVersion: 'v',
      evaluatedAt: new Date('2026-11-28T00:00:00Z'),
      catalog: [],
      outOfCatalog: [],
      idf: new Map(),
      collections: [],
      flags: [],
    });

    expect(transaction.mock.calls[0]![1]).toEqual({
      maxWait: WRITE_MAX_WAIT_MS,
      timeout: WRITE_TIMEOUT_MS,
    });
    expect(WRITE_MAX_WAIT_MS).toBeGreaterThanOrEqual(30_000);
  });
});
