import type { Metadata } from 'next';

import { parseMapView } from '@/features/public-map/params';
import { PublicMap } from '@/features/public-map/public-map';
import { getDistricts, getPublicRoutes } from '@/features/public-map/server';
import { ENV } from '@/lib/env';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DESCRIPTION = 'Mira en vivo por dónde va el camión de basura y a qué hora pasa por tu calle.';

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const view = parseMapView(await searchParams);
  const routes = view.routeId ? await getPublicRoutes() : null;
  const route = routes?.find((candidate) => candidate.id === view.routeId);
  const title = route
    ? `${route.name}, ${route.municipality_name}: camión de basura en vivo`
    : '¿Cuándo pasa el camión de basura?';

  return {
    metadataBase: new URL(ENV.NEXT_PUBLIC_BASE_URL),
    title: `${title} | Lima Limpia`,
    description: DESCRIPTION,
    openGraph: { title, description: DESCRIPTION, type: 'website', locale: 'es_PE', siteName: 'Lima Limpia' },
  };
}

export default async function MapPage({ searchParams }: { searchParams: SearchParams }) {
  const [view, routes, districts] = await Promise.all([
    searchParams.then(parseMapView),
    getPublicRoutes(),
    getDistricts(),
  ]);
  return <PublicMap routes={routes} districts={districts} initialView={view} />;
}
