import { ConfigService } from '@nestjs/config';
import { ConfigKey } from '../config/config-key.enum';
import { Collection } from './collection.enum';
import { DatabaseService } from './database.service';

type Row = { id: string; title?: string };

const buildDatabase = (DB_LATENCY_MS = 0) =>
  new DatabaseService(
    new ConfigService({ [ConfigKey.DB_LATENCY_MS]: DB_LATENCY_MS }),
  );
const sameId = (existing: Row, candidate: Row) => existing.id === candidate.id;

describe('DatabaseService', () => {
  it('returns an empty list when nothing was inserted', async () => {
    await expect(buildDatabase().findAll(Collection.TASKS)).resolves.toEqual(
      [],
    );
  });

  it('returns inserted rows in insertion order', async () => {
    const database = buildDatabase();

    await database.insertIfAbsent(Collection.TASKS, { id: '1' }, sameId);
    await database.insertIfAbsent(Collection.TASKS, { id: '2' }, sameId);

    await expect(database.findAll(Collection.TASKS)).resolves.toEqual([
      { id: '1' },
      { id: '2' },
    ]);
  });

  it('keeps collections separate', async () => {
    const database = buildDatabase();
    // Only one collection exists today, so another one is forced through a cast.
    const other = 'other' as Collection;

    await database.insertIfAbsent(Collection.TASKS, { id: '1' }, sameId);

    await expect(database.findAll(other)).resolves.toEqual([]);
  });

  it('does not insert a row that is the same as an existing one', async () => {
    const database = buildDatabase();
    await database.insertIfAbsent(Collection.TASKS, { id: '1' }, sameId);

    const second = await database.insertIfAbsent(
      Collection.TASKS,
      { id: '1', title: 'again' },
      sameId,
    );

    expect(second).toBeNull();
    await expect(database.findAll(Collection.TASKS)).resolves.toEqual([
      { id: '1' },
    ]);
  });

  it('hands out copies, so callers cannot mutate the store', async () => {
    const database = buildDatabase();
    const row = { id: '1', title: 'original' };

    const inserted = await database.insertIfAbsent(
      Collection.TASKS,
      row,
      sameId,
    );
    row.title = 'changed after insert';
    inserted.title = 'changed on returned value';
    (await database.findAll<Row>(Collection.TASKS))[0].title =
      'changed on read';

    await expect(database.findAll(Collection.TASKS)).resolves.toEqual([
      { id: '1', title: 'original' },
    ]);
  });

  describe('simulated latency', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('answers only after the configured delay', async () => {
      const database = buildDatabase(50);
      let answered = false;
      void database.findAll(Collection.TASKS).then(() => {
        answered = true;
      });

      await jest.advanceTimersByTimeAsync(49);
      expect(answered).toBe(false);

      await jest.advanceTimersByTimeAsync(1);
      expect(answered).toBe(true);
    });

    it('lets only one of two concurrent inserts of the same row through', async () => {
      const database = buildDatabase(50);

      const results = Promise.all([
        database.insertIfAbsent(Collection.TASKS, { id: '1' }, sameId),
        database.insertIfAbsent(Collection.TASKS, { id: '1' }, sameId),
      ]);
      // Plenty of time for every call to finish, so only the logic is under test.
      await jest.advanceTimersByTimeAsync(500);

      const [first, second] = await results;
      expect([first, second].filter(Boolean)).toHaveLength(1);

      const stored = database.findAll(Collection.TASKS);
      await jest.advanceTimersByTimeAsync(50);
      await expect(stored).resolves.toHaveLength(1);
    });
  });
});
