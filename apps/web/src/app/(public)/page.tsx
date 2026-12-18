import { IconChartBar, IconDeviceMobile, IconMapPin, IconRoute, IconUsers, IconWorld } from '@tabler/icons-react';
import Link from 'next/link';

import { Logo } from '@/components/common/logo';
import { AppStoreButton, GooglePlayButton } from '@/components/home/app-store-buttons';
import { BlurryHero } from '@/components/home/blurry-hero';
import { PageWrapper } from '@/components/shared/page-wrapper';

const FEATURES = [
  {
    icon: IconMapPin,
    title: 'Seguimiento en vivo',
    body: 'Cada camión reporta su posición. Ves quién avanza por la ruta y quién se quedó atrás.',
  },
  {
    icon: IconRoute,
    title: 'Rutas con datos',
    body: 'Compara lo planeado con lo recorrido y corrige los paraderos que no se atienden.',
  },
  {
    icon: IconChartBar,
    title: 'Cobertura medible',
    body: 'Una ficha por ruta con cobertura, retraso y paraderos pendientes.',
  },
  {
    icon: IconUsers,
    title: 'Choferes y supervisores',
    body: 'Cada rol ve lo que necesita. El chofer, su ruta. El supervisor, su zona.',
  },
  {
    icon: IconDeviceMobile,
    title: 'App para ciudadanos',
    body: 'Los vecinos ven cuándo pasa el camión y reportan incidencias desde el celular.',
  },
  {
    icon: IconWorld,
    title: 'Abierto y propio',
    body: 'Código abierto. Una municipalidad puede desplegar su propia instancia.',
  },
];

const FOOTER_LINKS = [
  { href: '/mapa', label: 'Mapa' },
  { href: '/blog', label: 'Blog' },
  { href: 'https://github.com/risinghq/lima-limpia', label: 'GitHub' },
];

export default function HomePage() {
  return (
    <PageWrapper>
      <BlurryHero />

      <section id="funciones" className="border-t border-border px-6 py-24">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="mb-3 max-w-[560px] text-[28px] font-semibold tracking-tight text-balance text-foreground md:text-[36px]">
            Todo lo que necesita la limpieza pública
          </h2>
          <p className="mb-12 max-w-[520px] text-[16px] leading-[1.6] text-pretty text-muted-foreground">
            Una sola plataforma para la municipalidad metropolitana, los distritos y los vecinos.
          </p>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl bg-border shadow-raised sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="bg-card p-6">
                <div className="mb-4 flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon aria-hidden className="size-4" />
                </div>
                <h3 className="mb-1.5 text-[15px] font-semibold text-foreground">{title}</h3>
                <p className="text-[14px] leading-[1.6] text-pretty text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border px-6 py-24">
        <div className="mx-auto flex max-w-[1100px] flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-[480px]">
            <h2 className="mb-3 text-[28px] font-semibold tracking-tight text-balance text-foreground md:text-[36px]">
              Descarga la app
            </h2>
            <p className="text-[16px] leading-[1.6] text-pretty text-muted-foreground">
              Sigue la recolección en tiempo real. Disponible para iOS y Android.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AppStoreButton size="md" href="#" />
            <GooglePlayButton size="md" href="#" />
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-6 py-10">
        <div className="mx-auto flex max-w-[1100px] flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2 text-[13px] text-muted-foreground">
            <Logo className="mt-0.5 size-4 shrink-0" />
            <span>© 2025 Lima Limpia. Un proyecto de transparencia de datos por The Empirical Company</span>
          </div>
          <div className="flex items-center gap-1 text-[13px]">
            {FOOTER_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex h-8 items-center rounded-md px-2 text-muted-foreground transition-colors duration-150 hover:text-foreground"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </PageWrapper>
  );
}
