import { Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../../../components/ui/popover';

export interface AnswerGuideLine {
  key:    string;
  answer: string;
  need:   string;
}

interface AnswerGuideProps {
  label: string;
  lines: AnswerGuideLine[];
}

// Replaces the helper lines that used to sit under the answer buttons. The full guidance lives
// behind this ⓘ trigger, so the card stays quiet until someone asks for it.
export const AnswerGuide = ({ label, lines }: AnswerGuideProps) => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        type="button"
        aria-label={`How to answer: ${label}`}
        title="How to answer"
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent text-text-muted outline-none transition-colors duration-150 hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:size-8 sm:border-0 pointer-coarse:size-11 max-sm:absolute max-sm:top-3.5 max-sm:right-3.5 max-sm:z-[1] max-sm:border-border/60 max-sm:bg-surface [-webkit-tap-highlight-color:transparent]"
      >
        <Info size={16} aria-hidden />
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" className="flex w-64 max-w-[calc(100vw-1.5rem)] flex-col gap-2 p-3">
      <p className="t-meta font-display font-semibold text-text-secondary">How to answer</p>
      <ul className="flex flex-col gap-1.5">
        {lines.map((line) => (
          <li key={line.key} className="t-meta font-display text-text">
            <span className="font-semibold">{line.answer}:</span> {line.need}
          </li>
        ))}
      </ul>
    </PopoverContent>
  </Popover>
);
