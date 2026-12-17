import type { Metadata } from 'next';
import Link from 'next/link';

import { PageWrapper } from '@/components/shared/page-wrapper';
import { marketingTheme } from '@/config/marketing';
import { generateExcerpt, getBlogPosts } from '@/lib/blog';

export const metadata: Metadata = {
  title: 'Blog - Lima Limpia',
  description: 'Artículos y análisis sobre la gestión de residuos en Lima.',
};

export default function BlogIndexPage() {
  const posts = getBlogPosts();

  return (
    <PageWrapper>
      <div
        className={`mx-auto ${marketingTheme.spacing.pageSide} ${marketingTheme.spacing.pageTop} ${marketingTheme.spacing.pageBottom}`}
        style={{ maxWidth: marketingTheme.layout.contentMaxWidth }}
      >
        <div className="mb-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tighter text-foreground md:text-5xl">Blog</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Análisis sobre la transparencia de datos en la gestión de residuos.
          </p>
        </div>

        <div className="space-y-12">
          {posts.map((post) => (
            <article key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                className="group block rounded-xl bg-card p-6 shadow-raised transition-shadow duration-150 ease-out-quad hover:shadow-raised-hover"
              >
                <div className="mb-2 flex items-center gap-x-3 text-sm text-muted-foreground">
                  <time dateTime={post.metadata.date}>
                    {new Date(post.metadata.date).toLocaleDateString('es-ES', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </time>
                  <span>·</span>
                  <span>{post.metadata.category}</span>
                </div>
                <h2 className="text-2xl font-semibold text-balance text-foreground">{post.metadata.title}</h2>
                <p className="mt-3 leading-relaxed text-pretty text-muted-foreground">
                  {post.metadata.summary || generateExcerpt(post.content)}
                </p>
                <div className="mt-4 text-sm font-medium text-primary group-hover:underline">Leer más →</div>
              </Link>
            </article>
          ))}

          {posts.length === 0 && (
            <div className="py-12 text-center text-muted-foreground">No hay artículos publicados todavía.</div>
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
