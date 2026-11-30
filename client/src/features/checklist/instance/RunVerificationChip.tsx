import { memo } from 'react';
import { ApprovalStatusChip } from '../../../components';
import { getInstanceView } from '../checklistDisplay';
import type { ChecklistInstance } from '../../../api/checklistInstances';

export const RunVerificationChip = memo(function RunVerificationChip({
  instance,
  className,
  compactOnMobile = false,
}: {
  instance: ChecklistInstance;
  className?: string;
  /** On phones the status icon stands in for the words. */
  compactOnMobile?: boolean;
}) {
  const { verification, isComplete } = getInstanceView(instance);
  const statusKey =
    isComplete && (instance.verificationStatus === 'NOT_SUBMITTED' || instance.verificationStatus === 'REJECTED')
      ? 'READY_TO_SUBMIT'
      : instance.verificationStatus;

  return (
    <ApprovalStatusChip
      status={statusKey}
      label={verification.label}
      className={className}
      compactOnMobile={compactOnMobile}
    />
  );
});

RunVerificationChip.displayName = 'RunVerificationChip';
