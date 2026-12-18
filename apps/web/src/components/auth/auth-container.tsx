import Link from 'next/link';

import { Logo } from '@/components/common/logo';
import { cn } from '@/lib/utils';

interface AuthContainerProps extends React.ComponentProps<'div'> {
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthContainer({ children, footer, className, ...props }: AuthContainerProps) {
  return (
    <div className={cn('flex flex-col items-center gap-6', className)} {...props}>
      <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
        <Logo className="size-6" />
        Lima Limpia
      </Link>

      <div className="w-full rounded-xl bg-card p-6 shadow-raised md:p-8">{children}</div>

      {footer ? <div className="w-full">{footer}</div> : null}
    </div>
  );
}
