'use client';

import Link from 'next/link';
import { useState } from 'react';

import { marketingTheme } from '@/config/marketing';

import { VideoModal } from './video-modal';

export function BlurryHero() {
  const [showVideo, setShowVideo] = useState(false);

  return (
    <section
      aria-labelledby="hero-title"
      className="relative flex items-center justify-center px-6 py-20"
      style={{
        paddingTop: marketingTheme.layout.navHeight,
        minHeight: 'calc(100vh)',
      }}
    >
      <div className="relative z-10 text-center" style={{ maxWidth: marketingTheme.layout.contentMaxWidth }}>
        <h1
          id="hero-title"
          className={`${marketingTheme.title.fontSize} ${marketingTheme.title.fontWeight} ${marketingTheme.title.lineHeight} ${marketingTheme.title.tracking} ${marketingTheme.title.textColor} mb-6`}
        >
          <span className="blur-word">Donde</span> <span className="blur-word">los datos</span>{' '}
          <span className="blur-word">terminan</span>
        </h1>

        <p className="mb-12 text-[20px] leading-[1.5] text-gray-600 md:text-[24px]">
          El sistema de residuos de Lima mueve 3.8 millones de toneladas al año. Nadie sabe dónde están los camiones.
        </p>

        <div className="flex items-center justify-center gap-4">
          <Link
            href="/blog/what-we-were-cooking"
            className="inline-block rounded-lg bg-gray-900 px-6 py-3 text-[15px] font-medium text-white transition-colors hover:bg-gray-800"
          >
            Leer el artículo
          </Link>
          <button
            type="button"
            onClick={() => setShowVideo(true)}
            className="inline-block rounded-lg border border-gray-300 bg-white px-6 py-3 text-[15px] font-medium text-gray-900 transition-colors hover:bg-gray-50"
          >
            Ver el video
          </button>
        </div>
      </div>

      {showVideo ? <VideoModal onClose={() => setShowVideo(false)} /> : null}
    </section>
  );
}
