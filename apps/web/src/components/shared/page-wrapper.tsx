import type { ReactNode } from 'react';

export interface PageWrapperProps {
  children: ReactNode;
  className?: string;
}

export function PageWrapper({ children, className = '' }: PageWrapperProps) {
  return <div className={`min-h-screen bg-background ${className}`}>{children}</div>;
}
