import { createContext, useContext } from 'react';
import type { ChecklistVerificationStatus } from '../../../api/checklistInstances';

// Photos can be removed only until the checklist is submitted. The detail page provides the
// answer once, so every photo tile reads the same rule. Outside it nothing is removable.
const PhotoRemovalContext = createContext(false);

export const PhotoRemovalProvider = PhotoRemovalContext.Provider;

export const usePhotosRemovable = (): boolean => useContext(PhotoRemovalContext);

export const isSubmittedStatus = (status: ChecklistVerificationStatus): boolean =>
  status === 'PENDING_APPROVAL' || status === 'APPROVED';
