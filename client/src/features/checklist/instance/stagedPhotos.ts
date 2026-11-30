import { useCallback, useEffect, useRef, useState } from 'react';

export interface StagedPhoto {
  file:    File;
  url:     string;
  sending: boolean;
}

export interface PhotoBatch {
  batch: File[];
  next:  number;
}

// Pure core of `takeBatch`: walks `files` once from `from`, skipping files no longer staged, and
// marks what it takes as sending. `next` is where the caller resumes, so a full pass is O(n).
export const takeStagedBatch = (entries: Map<File, StagedPhoto>, files: File[], from: number, size: number): PhotoBatch => {
  const batch: File[] = [];
  let i = from;
  for (; i < files.length && batch.length < size; i++) {
    const entry = entries.get(files[i]);
    if (!entry) continue;
    entry.sending = true;
    batch.push(entry.file);
  }
  return { batch, next: i };
};

// Photos picked on one question before the server has them. Entries are keyed by File, so a
// tile's × and the upload loop each find theirs in O(1). A photo can be removed only until its
// batch is sent; after that the tile shows a spinner instead of ×.
export const useStagedPhotos = () => {
  const entries = useRef(new Map<File, StagedPhoto>());
  const [list, setList] = useState<StagedPhoto[]>([]);

  const publish = useCallback(() => setList(Array.from(entries.current.values())), []);

  const stage = useCallback((files: File[]) => {
    for (const file of files) entries.current.set(file, { file, url: URL.createObjectURL(file), sending: false });
    publish();
  }, [publish]);

  const remove = useCallback((file: File) => {
    const entry = entries.current.get(file);
    if (!entry || entry.sending) return;
    URL.revokeObjectURL(entry.url);
    entries.current.delete(file);
    publish();
  }, [publish]);

  // Takes up to `size` still-staged files starting at `from`, marking them as sending.
  const takeBatch = useCallback((files: File[], from: number, size: number): PhotoBatch => {
    const taken = takeStagedBatch(entries.current, files, from, size);
    if (taken.batch.length) publish();
    return taken;
  }, [publish]);

  const clear = useCallback(() => {
    for (const entry of entries.current.values()) URL.revokeObjectURL(entry.url);
    entries.current.clear();
    publish();
  }, [publish]);

  useEffect(() => {
    const map = entries.current;
    return () => {
      for (const entry of map.values()) URL.revokeObjectURL(entry.url);
      map.clear();
    };
  }, []);

  return { list, stage, remove, takeBatch, clear };
};
