import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Link
        href="/"
        className="fixed top-4 left-4 z-10 inline-flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm font-medium text-foreground shadow-raised transition-[box-shadow,transform] duration-150 ease-out-quad hover:shadow-raised-hover active:scale-[0.97]"
      >
        <IconArrowLeft aria-hidden={true} size={16} />
        Mapa
      </Link>
      {children}
    </>
  );
}
