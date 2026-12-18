'use client';

import Link from 'next/link';
import { useState } from 'react';

import { AppPreview } from './app-preview';
import { VideoModal } from './video-modal';

export function BlurryHero() {
  const [showVideo, setShowVideo] = useState(false);

  return (
    <section aria-labelledby="hero-title" className="px-6 pt-32 pb-20 text-center md:pt-40">
      <div className="mx-auto mb-16 max-w-[720px]">
        <p className="mx-auto mb-5 inline-flex min-h-7 items-center rounded-2xl border border-border px-3 py-1 text-center text-[12px] text-balance text-muted-foreground">
          Código abierto, para municipalidades de todos los tamaños
        </p>
        <h1
          id="hero-title"
          className="mb-5 text-[40px] leading-[1.08] font-semibold tracking-tighter text-balance text-foreground md:text-[60px]"
        >
          Cada camión, cada ruta, a la vista
        </h1>
        <p className="mx-auto mb-9 max-w-[560px] text-[17px] leading-[1.6] text-pretty text-muted-foreground md:text-[18px]">
          Lima Limpia sigue la recolección de residuos en tiempo real. Las municipalidades miden la cobertura y planean
          mejores rutas con sus propios datos.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/signin"
            className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-[14px] font-medium text-primary-foreground transition-[background-color,scale] duration-150 ease-out-quad hover:bg-primary/90 active:scale-[0.97]"
          >
            Acceder al panel
          </Link>
          <Link
            href="/mapa"
            className="inline-flex h-10 items-center rounded-lg bg-card px-5 text-[14px] font-medium text-foreground shadow-raised transition-[box-shadow,scale] duration-150 ease-out-quad hover:shadow-raised-hover active:scale-[0.97]"
          >
            Ver el mapa en vivo
          </Link>
        </div>
      </div>

      <AppPreview />

      <button
        type="button"
        onClick={() => setShowVideo(true)}
        className="mt-8 inline-flex h-8 items-center text-[13px] text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
      >
        Ver el video de presentación
      </button>

      {showVideo ? <VideoModal onClose={() => setShowVideo(false)} /> : null}
    </section>
  );
}
