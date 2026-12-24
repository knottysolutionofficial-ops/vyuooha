import { useId, type ReactNode } from 'react';
import { useReveal } from '../motion/useReveal';

interface CardProps {
  /** Lets a #link scroll to this card. */
  id?: string;
  title: string;
  description?: string;
  children: ReactNode;
}

export function Card({ id, title, description, children }: CardProps) {
  const titleId = useId();
  const { ref, visible } = useReveal<HTMLElement>();
  return (
    <section
      ref={ref}
      id={id}
      className={visible ? 'card reveal reveal-visible' : 'card reveal'}
      aria-labelledby={titleId}
    >
      <header className="card-header">
        <h2 id={titleId}>{title}</h2>
        {description && <p>{description}</p>}
      </header>
      {children}
    </section>
  );
}
