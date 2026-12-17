import { ChartColumn, Globe, Smartphone } from 'lucide-react';
import Link from 'next/link';

import { AppStoreButton, GooglePlayButton } from '@/components/home/app-store-buttons';
import { BlurryHero } from '@/components/home/blurry-hero';
import { PageWrapper } from '@/components/shared/page-wrapper';

const CARD =
  'rounded-xl bg-card p-8 text-center shadow-raised transition-shadow duration-150 ease-out-quad hover:shadow-raised-hover';
const ICON = 'mx-auto mb-4 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary';
const CARD_LINK = 'text-[14px] font-medium text-primary hover:underline';

export default function HomePage() {
  return (
    <PageWrapper>
      <BlurryHero />

      <section className="bg-background px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className={CARD}>
              <div className={ICON}>
                <Smartphone aria-hidden className="size-5" />
              </div>
              <h3 className="mb-3 text-[20px] font-semibold text-foreground">Para ciudadanos</h3>
              <p className="mb-4 text-[15px] leading-[1.7] text-pretty text-muted-foreground">
                Sigue la recolección de residuos en tiempo real. Aprende a separar correctamente. Reporta incidencias.
              </p>
              <Link href="/blog" className={CARD_LINK}>
                Leer más →
              </Link>
            </div>

            <div className={CARD}>
              <div className={ICON}>
                <ChartColumn aria-hidden className="size-5" />
              </div>
              <h3 className="mb-3 text-[20px] font-semibold text-foreground">Para municipalidades</h3>
              <p className="mb-4 text-[15px] leading-[1.7] text-pretty text-muted-foreground">
                Seguimiento de camiones en vivo. Gestión de choferes. Optimización de rutas con datos.
              </p>
              <Link href="/signin" className={CARD_LINK}>
                Acceder al panel →
              </Link>
            </div>

            <div className={CARD}>
              <div className={ICON}>
                <Globe aria-hidden className="size-5" />
              </div>
              <h3 className="mb-3 text-[20px] font-semibold text-foreground">Abierto y transparente</h3>
              <p className="mb-4 text-[15px] leading-[1.7] text-pretty text-muted-foreground">
                Gratuito. Self-hosted. Código abierto. Construido para municipalidades de todos los tamaños.
              </p>
              <a
                href="https://github.com/risinghq/lima-limpia"
                target="_blank"
                rel="noopener noreferrer"
                className={CARD_LINK}
              >
                Ver en GitHub →
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-muted px-6 py-20">
        <div className="mx-auto max-w-[640px] text-center">
          <h2 className="mb-4 text-[32px] font-semibold tracking-tight text-balance text-foreground md:text-[40px]">
            Descarga la app
          </h2>
          <p className="mb-8 text-[17px] leading-[1.7] text-muted-foreground">
            Sigue la recolección de residuos en tiempo real. Disponible para iOS y Android.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <AppStoreButton size="md" href="#" />
            <GooglePlayButton size="md" href="#" />
          </div>
        </div>
      </section>

      <footer className="px-6 py-8 text-center">
        <p className="text-[13px] text-muted-foreground">
          © 2025 Un proyecto de transparencia de datos por The Empirical Company
        </p>
      </footer>
    </PageWrapper>
  );
}
