export const needsDesktopCamera = (live: boolean, accept: string) =>
  live
  && accept.startsWith('image')
  && typeof navigator !== 'undefined'
  && !!navigator.mediaDevices?.getUserMedia
  && !window.matchMedia('(pointer: coarse)').matches;

export const MAX_LIVE_PHOTOS = 25;

export type CameraFacing = 'environment' | 'user';

/**
 * Phones use the system camera (a file input with `capture`), not the in-app stream. The system
 * camera writes the rotation tag the server straightens on upload; the in-app canvas capture
 * carries none, so landscape shots came out sideways.
 */
const isTouchPhone = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export const canUseInAppCamera = (accept: string) =>
  accept.startsWith('image')
  && !isTouchPhone()
  && typeof navigator !== 'undefined'
  && !!navigator.mediaDevices?.getUserMedia;

export const toFileList = (files: File | readonly File[]): FileList => {
  const transfer = new DataTransfer();
  for (const file of Array.isArray(files) ? files : [files as File]) transfer.items.add(file);
  return transfer.files;
};
