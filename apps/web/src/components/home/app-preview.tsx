const KPIS = [
  { label: 'Camiones activos', value: '24' },
  { label: 'Cobertura hoy', value: '87%' },
  { label: 'Paraderos pendientes', value: '12' },
];

const ROUTES = [
  { name: 'Ruta Miraflores 03', status: 'En curso', width: 'w-[72%]' },
  { name: 'Ruta San Isidro 01', status: 'En curso', width: 'w-[45%]' },
  { name: 'Ruta Surco 07', status: 'Completada', width: 'w-full' },
  { name: 'Ruta Barranco 02', status: 'Retrasada', width: 'w-[28%]' },
];

const NAV = ['Resumen', 'Mapa', 'Rutas', 'Choferes', 'Camiones'];

/** Static mock of the dashboard. It is decoration, so assistive technology skips it. */
export function AppPreview() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto w-full max-w-[1000px] overflow-hidden rounded-xl bg-card text-left shadow-overlay select-none"
    >
      <div className="flex h-9 items-center gap-1.5 border-b border-border px-4">
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
      </div>
      <div className="flex">
        <div className="hidden w-44 shrink-0 flex-col gap-0.5 border-r border-border p-3 sm:flex">
          {NAV.map((item, i) => (
            <span
              key={item}
              className={`rounded-md px-2 py-1.5 text-[12px] ${i === 0 ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground'}`}
            >
              {item}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 p-4 sm:p-5">
          <p className="mb-3 text-[13px] font-medium text-foreground">Resumen de hoy</p>
          <div className="mb-4 grid grid-cols-3 gap-3">
            {KPIS.map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-border p-3">
                <p className="text-[11px] leading-tight text-muted-foreground">{kpi.label}</p>
                <p className="mt-1 text-[20px] font-semibold tracking-tight text-foreground tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-5">
            <div className="relative h-44 overflow-hidden rounded-lg border border-border bg-muted md:col-span-3">
              <svg viewBox="0 0 300 180" className="size-full" preserveAspectRatio="xMidYMid slice">
                <g className="stroke-border" fill="none" strokeWidth="1">
                  <path d="M0 40H300M0 90H300M0 140H300M50 0V180M120 0V180M200 0V180M260 0V180" />
                </g>
                <path
                  d="M20 150C60 130 70 90 110 85S170 100 200 60 260 30 285 25"
                  className="stroke-primary"
                  fill="none"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M30 40C70 50 90 70 130 120S210 150 270 140"
                  className="stroke-primary/50"
                  fill="none"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="2 6"
                />
                <circle cx="200" cy="60" r="12" className="fill-primary/20" />
                <circle cx="200" cy="60" r="6" className="fill-primary" />
                <circle cx="130" cy="120" r="5" className="fill-primary" />
              </svg>
            </div>
            <div className="hidden flex-col divide-y divide-border rounded-lg border border-border md:col-span-2 md:flex">
              {ROUTES.map((route) => (
                <div key={route.name} className="flex flex-col gap-1.5 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] text-foreground">{route.name}</span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">{route.status}</span>
                  </div>
                  <div className="h-1 rounded-full bg-muted">
                    <div className={`h-1 rounded-full bg-primary ${route.width}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
