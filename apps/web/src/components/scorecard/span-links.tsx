import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { SPANS, type Span } from '@/features/scorecard/window';

interface SpanLinksProps {
  /** The page the links point at; each link adds `?dias=N`. */
  href: string;
  current: Span;
}

export function SpanLinks({ href, current }: SpanLinksProps) {
  return (
    <nav aria-label="Periodo" className="flex gap-1">
      {SPANS.map((span) => (
        <Button key={span} asChild={true} size="sm" variant={span === current ? 'default' : 'outline'}>
          <Link href={`${href}?dias=${span}`} aria-current={span === current ? 'page' : undefined}>
            {span} días
          </Link>
        </Button>
      ))}
    </nav>
  );
}
