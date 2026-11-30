export type PhotoQualityFlag = 'BLURRY' | 'DARK' | 'BRIGHT' | 'TEXT_UNREADABLE' | 'CROPPED';

const FLAGS: readonly PhotoQualityFlag[] = ['BLURRY', 'DARK', 'BRIGHT', 'TEXT_UNREADABLE', 'CROPPED'];

// Flags are for the reviewer only. They never fail a photo or warn the person who took it;
// only an approver's rejection does.
const LABEL: Record<PhotoQualityFlag, string> = {
  BLURRY: 'Blurry',
  DARK: 'Too dark',
  BRIGHT: 'Too bright',
  TEXT_UNREADABLE: 'Text unreadable',
  CROPPED: 'Cropped',
};

const TITLE: Record<PhotoQualityFlag, string> = {
  BLURRY: 'This photo looks out of focus',
  DARK: 'This photo looks too dark to see clearly',
  BRIGHT: 'This photo looks washed out by light or glare',
  TEXT_UNREADABLE: 'The writing in this photo looks too soft to read',
  CROPPED: 'The writing in this photo runs off the edge of the picture',
};

const REVIEW_LABEL: Record<string, string> = {
  BLURRY: 'Blurry',
  TEXT_UNREADABLE: 'Text unreadable',
  CROPPED: 'Cropped',
  OTHER: 'Not clear',
};

export const REVIEW_REASONS: readonly { value: 'BLURRY' | 'TEXT_UNREADABLE' | 'CROPPED' | 'OTHER'; label: string }[] = [
  { value: 'BLURRY', label: 'Blurry' },
  { value: 'TEXT_UNREADABLE', label: 'Text unreadable' },
  { value: 'CROPPED', label: 'Cropped' },
  { value: 'OTHER', label: 'Other' },
];

type WithQuality = { qualityFlags?: string | null; reviewStatus?: string | null; reviewReason?: string | null };

export const qualityFlagsOf = (image: WithQuality): PhotoQualityFlag[] =>
  (image.qualityFlags ?? '')
    .split(',')
    .filter((flag): flag is PhotoQualityFlag => (FLAGS as readonly string[]).includes(flag));

export const qualityLabel = (flag: PhotoQualityFlag): string => LABEL[flag];

export const qualityTitle = (flag: PhotoQualityFlag): string => TITLE[flag];

export const isFailedPhoto = (image: WithQuality): boolean => image.reviewStatus === 'REJECTED';

export const passingPhotos = <T extends WithQuality>(images: readonly T[] | undefined): T[] => (images ?? []).filter((img) => !isFailedPhoto(img));

export const failedPhotos = <T extends WithQuality>(images: readonly T[] | undefined): T[] => (images ?? []).filter(isFailedPhoto);

export const failureLabel = (image: WithQuality): string =>
  `Rejected: ${REVIEW_LABEL[image.reviewReason ?? 'OTHER'] ?? 'Not clear'}`;

export const failureTitle = (): string => 'Your approver rejected this photo. Take a new, clear one. This one stays on record.';

export const hasWeakPhoto = (images: readonly WithQuality[] | undefined): boolean =>
  (images ?? []).some((img) => qualityFlagsOf(img).length > 0 || img.reviewStatus === 'REJECTED');
