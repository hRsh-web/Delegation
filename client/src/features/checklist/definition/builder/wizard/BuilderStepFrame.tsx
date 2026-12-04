import { useEffect, useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useEmbeddedBuilder } from '../embeddedBuilder';

interface BuilderStepFrameProps {
  stepIndex: number;
  stepCount?: number;
  icon?: LucideIcon;
  title: string;
  description?: string;
  children: ReactNode;
}

export const BuilderStepFrame = ({ stepIndex, stepCount, title, description, children }: BuilderStepFrameProps) => {
  const embedded = useEmbeddedBuilder();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const active = document.activeElement;
    if (!active || active === document.body || frameRef.current?.contains(active)) return;
    headingRef.current?.focus();
  }, [stepIndex]);

  return (
    <div ref={frameRef} className="flex flex-col gap-4">
      <div className={embedded ? 'sr-only' : 'sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-0.5 lg:rounded-xl lg:border lg:border-border/60 lg:bg-surface lg:px-5 lg:py-3 lg:shadow-sm'}>
        <h2 ref={headingRef} tabIndex={-1} className="font-display t-card font-bold text-text outline-none">
          {stepCount && <span className="font-semibold text-text-muted">Step {stepIndex + 1}: </span>}
          {title}
        </h2>
        {description && <p className="text-sm font-display text-text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
};
