import type { CoverageDistrict, CoveragePlan } from '@lima-garbage/api-types';
import Link from 'next/link';

import { PageHeader } from '@/components/shared/page-header';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getCoveragePlan } from '@/features/metropolitan/actions';
import { cn } from '@/lib/utils';

type SearchParams = Promise<{ visitas?: string | string[] }>;

const DEFAULT_VISITS = 3;
const MAX_VISITS = 7;
const PERCENT = 100;
const KM_DIGITS = 1;

function parseVisits(value: string | string[] | undefined): number {
  const visits = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(visits) && visits >= 1 && visits <= MAX_VISITS ? visits : DEFAULT_VISITS;
}

const kmFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: KM_DIGITS });
const km = (value: number | null) => (value === null ? 'Sin datos' : `${kmFormat.format(value)} km`);
const count = (value: number | null) => (value === null ? 'Sin datos' : String(value));
const share = (value: number | null) => (value === null ? 'Sin datos' : `${Math.round(value * PERCENT)} %`);

function gap(value: number | null): string {
  if (value === null) {
    return 'Sin datos';
  }
  if (value > 0) {
    return `Faltan ${value}`;
  }
  return value === 0 ? 'Cubierto' : `Sobran ${-value}`;
}

export default async function CoveragePage({ searchParams }: { searchParams: SearchParams }) {
  const visits = parseVisits((await searchParams).visitas);
  const plan = await getCoveragePlan(visits);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cobertura de la ciudad"
        description="Cuántos camiones hacen falta para pasar por todas las calles de cada distrito."
        actions={
          <Link href="/metropolitan" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
            Volver a distritos
          </Link>
        }
      />
      <Summary plan={plan} />
      <Scenarios plan={plan} current={visits} />
      <DistrictTable districts={plan.districts} />
    </div>
  );
}

function Summary({ plan }: { plan: CoveragePlan }) {
  const { totals, assumptions } = plan;
  const missing = totals.districts_without_streets;
  return (
    <Card>
      <CardHeader>
        <CardTitle>La ciudad necesita {count(totals.trucks_needed)} camiones</CardTitle>
        <p className="text-sm text-muted-foreground">
          Hoy hay {totals.trucks} con {km(totals.weekly_route_km)} de ruta por semana. La ciudad tiene{' '}
          {km(totals.street_km)} de calles con datos. Cada calle recibe {assumptions.visits_per_week}{' '}
          {assumptions.visits_per_week === 1 ? 'visita' : 'visitas'} por semana, un camión trabaja{' '}
          {assumptions.shifts_per_truck_per_week} turnos por semana y cada turno recorre {km(assumptions.km_per_shift)}.
          {missing > 0
            ? ` ${missing} ${missing === 1 ? 'distrito no tiene' : 'distritos no tienen'} datos de calles y no se cuentan.`
            : ''}
        </p>
      </CardHeader>
    </Card>
  );
}

function Scenarios({ plan, current }: { plan: CoveragePlan; current: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Según las visitas por semana</CardTitle>
        <p className="text-sm text-muted-foreground">Elige cuántas veces por semana pasa un camión por cada calle.</p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Visitas por semana</TableHead>
              <TableHead className="text-right">Camiones necesarios</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {plan.scenarios.map((scenario) => (
              <TableRow key={scenario.visits_per_week}>
                <TableCell className={scenario.visits_per_week === current ? 'font-medium' : undefined}>
                  {scenario.visits_per_week}
                </TableCell>
                <TableCell className="text-right">{count(scenario.trucks_needed)}</TableCell>
                <TableCell className="text-right">
                  {scenario.visits_per_week === current ? (
                    'Elegido'
                  ) : (
                    <Link
                      href={`/metropolitan/cobertura?visitas=${scenario.visits_per_week}`}
                      className="text-sm underline underline-offset-4"
                    >
                      Ver
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function DistrictTable({ districts }: { districts: CoverageDistrict[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Por distrito</CardTitle>
        <p className="text-sm text-muted-foreground">Primero los distritos a los que más camiones les faltan.</p>
      </CardHeader>
      <CardContent>
        <Table className="[&_td]:whitespace-normal sm:[&_td]:whitespace-nowrap [&_th]:whitespace-normal sm:[&_th]:whitespace-nowrap">
          <TableHeader>
            <TableRow>
              <TableHead>Distrito</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Calles</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Calles cubiertas</TableHead>
              <TableHead className="text-right">Camiones hoy</TableHead>
              <TableHead className="text-right">Camiones necesarios</TableHead>
              <TableHead className="text-right">Diferencia</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {districts.map((district) => (
              <TableRow key={district.id}>
                <TableCell className="font-medium">{district.name}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">{km(district.street_km)}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">{share(district.covered_share)}</TableCell>
                <TableCell className="text-right">{district.trucks}</TableCell>
                <TableCell className="text-right">{count(district.trucks_needed)}</TableCell>
                <TableCell className="text-right">{gap(district.truck_gap)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export const runtime = 'edge';
