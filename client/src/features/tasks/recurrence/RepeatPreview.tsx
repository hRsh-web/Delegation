import type { RecurrenceRule } from '../../../api/task';
import { errorMessage } from '../../../lib/queryHelpers';
import { useRecurrencePreview } from './hook';
import { formatDayKey } from './repeatDraft';

const SHOWN = 8;

type RepeatPreviewProps = {
  rule: RecurrenceRule;
  dueDate?: string;
};

/** What the repeat will create, worked out by the server so it matches what the server will actually do. */
export const RepeatPreview = ({ rule, dueDate }: RepeatPreviewProps) => {
  const preview = useRecurrencePreview(rule, dueDate);

  if (preview.isError) {
    return (
      <p role="alert" className="t-meta font-display text-danger">
        {errorMessage(preview.error, "Couldn't work out the dates. Try again.")}
      </p>
    );
  }
  if (!preview.data) {
    return <p className="t-meta font-display text-text-muted" aria-live="polite">Working out the dates…</p>;
  }

  const { summary, dueTime, total, occurrences } = preview.data;
  const hidden = total - Math.min(occurrences.length, SHOWN);

  return (
    <div aria-live="polite" className="flex flex-col gap-2 rounded-lg border border-primary-500/20 bg-primary-500/10 p-3 dark:bg-primary-500/15">
      <p className="t-card font-display font-semibold text-text">{summary}</p>
      <p className="t-meta font-display text-text-secondary">
        {total === 0
          ? 'None of these days are still to come. Pick a later day.'
          : `${total} ${total === 1 ? 'delegation' : 'delegations'}, each due at ${dueTime}. The later ones are created as their day comes near.`}
      </p>
      {occurrences.length > 0 && (
        <ul aria-label="Upcoming dates" className="flex flex-wrap gap-1.5">
          {occurrences.slice(0, SHOWN).map((occurrence) => (
            <li key={occurrence.date} className="t-meta font-display tabular-nums rounded-md border border-border bg-surface px-2 py-0.5 text-text">
              {formatDayKey(occurrence.date)}
            </li>
          ))}
          {hidden > 0 && <li className="t-meta font-display self-center text-text-muted">+{hidden} more</li>}
        </ul>
      )}
    </div>
  );
};
