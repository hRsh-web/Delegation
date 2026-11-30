import { X } from 'lucide-react';
import { Loader } from '../../../components';
import { cn } from '@/lib/utils';
import type { StagedPhoto } from './stagedPhotos';

interface StagedPhotoTileProps {
  photo:    StagedPhoto;
  onRemove: (file: File) => void;
}

// A photo the user just picked, shown before the server has it. The × is a 44px target around a
// smaller visible dot, and it disappears once the photo's batch is on its way.
export const StagedPhotoTile = ({ photo, onRemove }: StagedPhotoTileProps) => (
  <div className="relative size-24 overflow-hidden rounded-xl border border-border bg-surface-hover sm:size-28">
    <img src={photo.url} alt="" className={cn('size-full object-cover transition-opacity duration-150', photo.sending && 'opacity-60')} />
    {photo.sending ? (
      <span role="status" className="absolute inset-0 flex items-center justify-center">
        <Loader size="sm" variant="slate" />
        <span className="sr-only">Uploading photo</span>
      </span>
    ) : (
      <button
        type="button"
        onClick={() => onRemove(photo.file)}
        aria-label="Remove this photo before it uploads"
        className="absolute right-0 top-0 flex size-11 cursor-pointer items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
      >
        <span className="flex size-6 items-center justify-center rounded-full bg-text/70 text-surface transition-colors duration-150 hover:bg-text">
          <X size={14} strokeWidth={2.5} aria-hidden />
        </span>
      </button>
    )}
  </div>
);
