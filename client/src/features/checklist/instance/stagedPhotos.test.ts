import { describe, expect, it } from 'vitest';
import { takeStagedBatch, type StagedPhoto } from './stagedPhotos';

const stagedFrom = (files: File[], removed: File[] = []) => {
  const entries = new Map<File, StagedPhoto>();
  for (const file of files) if (!removed.includes(file)) entries.set(file, { file, url: '', sending: false });
  return entries;
};

const photos = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `p${i}` }) as unknown as File);

describe('takeStagedBatch', () => {
  it('walks 30 photos in batches of three and marks each as sending', () => {
    const files = photos(30);
    const entries = stagedFrom(files);
    let cursor = 0;
    const batches: File[][] = [];
    while (cursor < files.length) {
      const taken = takeStagedBatch(entries, files, cursor, 3);
      cursor = taken.next;
      if (taken.batch.length) batches.push(taken.batch);
    }
    expect(batches).toHaveLength(10);
    expect(batches.flat()).toEqual(files);
    expect([...entries.values()].every((e) => e.sending)).toBe(true);
  });

  it('skips photos removed before their batch and sends the rest in order', () => {
    const files = photos(7);
    const entries = stagedFrom(files, [files[1], files[4]]);
    const first = takeStagedBatch(entries, files, 0, 3);
    expect(first.batch).toEqual([files[0], files[2], files[3]]);
    expect(first.next).toBe(4);
    const second = takeStagedBatch(entries, files, first.next, 3);
    expect(second.batch).toEqual([files[5], files[6]]);
    expect(second.next).toBe(7);
  });

  it('returns an empty batch and the end index when nothing is left', () => {
    const files = photos(2);
    const entries = stagedFrom(files, files);
    expect(takeStagedBatch(entries, files, 0, 3)).toEqual({ batch: [], next: 2 });
  });
});
