import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';

import './globals.css';
import { Providers } from '@/providers';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const metadata: Metadata = {
  title: 'Lima Limpia',
  description: 'Explorando datos sobre gestión de residuos sólidos en Lima Metropolitana',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning={true}>
      <body className={`${geist.variable} ${geistMono.variable} scroll-smooth font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
