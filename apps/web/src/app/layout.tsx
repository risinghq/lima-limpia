import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

import './globals.css';
import { Providers } from '@/providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Lima Limpia',
  description: 'Explorando datos sobre gestión de residuos sólidos en Lima Metropolitana',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning={true}>
      <body className={`${inter.variable} scroll-smooth font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
