import Link from 'next/link';

import { AppStoreButton, GooglePlayButton } from '@/components/home/app-store-buttons';
import { BlurryHero } from '@/components/home/blurry-hero';
import { PageWrapper } from '@/components/shared/page-wrapper';

export default function HomePage() {
  return (
    <PageWrapper>
      <BlurryHero />

      <section className="bg-white px-6 py-20">
        <div className="mx-auto" style={{ maxWidth: '1024px' }}>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="rounded-lg border border-gray-200 bg-[#fafaf9] p-8 text-center transition-colors hover:border-gray-300">
              <div className="mb-4 flex justify-center">
                <span className="text-4xl">📱</span>
              </div>
              <h3 className="mb-3 text-[20px] font-semibold text-gray-900">Para ciudadanos</h3>
              <p className="mb-4 text-[15px] leading-[1.7] text-gray-600">
                Sigue la recolección de residuos en tiempo real. Aprende a separar correctamente. Reporta incidencias.
              </p>
              <Link href="/blog" className="text-[14px] font-medium text-gray-900 hover:text-gray-700">
                Leer más →
              </Link>
            </div>

            <div className="rounded-lg border border-gray-200 bg-[#fafaf9] p-8 text-center transition-colors hover:border-gray-300">
              <div className="mb-4 flex justify-center">
                <span className="text-4xl">📊</span>
              </div>
              <h3 className="mb-3 text-[20px] font-semibold text-gray-900">Para municipalidades</h3>
              <p className="mb-4 text-[15px] leading-[1.7] text-gray-600">
                Seguimiento de camiones en vivo. Gestión de choferes. Optimización de rutas con datos.
              </p>
              <Link href="/signin" className="text-[14px] font-medium text-gray-900 hover:text-gray-700">
                Acceder al dashboard →
              </Link>
            </div>

            <div className="rounded-lg border border-gray-200 bg-[#fafaf9] p-8 text-center transition-colors hover:border-gray-300">
              <div className="mb-4 flex justify-center">
                <span className="text-4xl">🌍</span>
              </div>
              <h3 className="mb-3 text-[20px] font-semibold text-gray-900">Abierto y transparente</h3>
              <p className="mb-4 text-[15px] leading-[1.7] text-gray-600">
                Gratuito. Self-hosted. Código abierto. Construido para municipalidades de todos los tamaños.
              </p>
              <a
                href="https://github.com/empiricalhq/lima-limpia"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[14px] font-medium text-gray-900 hover:text-gray-700"
              >
                Ver en GitHub →
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#fafaf9] px-6 py-20">
        <div className="mx-auto text-center" style={{ maxWidth: '640px' }}>
          <h2 className="mb-4 text-[32px] font-semibold tracking-tight text-gray-900 md:text-[40px]">
            Descarga la App
          </h2>
          <p className="mb-8 text-[17px] leading-[1.7] text-gray-600">
            Sigue la recolección de residuos en tiempo real. Disponible para iOS y Android.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <AppStoreButton size="md" href="#" />
            <GooglePlayButton size="md" href="#" />
          </div>
        </div>
      </section>

      <footer className="px-6 py-8 text-center">
        <p className="text-[13px] text-gray-500">
          © 2025 Un proyecto de transparencia de datos por The Empirical Company
        </p>
      </footer>
    </PageWrapper>
  );
}
