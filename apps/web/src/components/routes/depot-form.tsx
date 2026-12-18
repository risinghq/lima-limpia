'use client';

import { IconLoader2 } from '@tabler/icons-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { setRouteDepot } from '@/features/routes/actions';

interface DepotFormProps {
  routeId: string;
  depotLat: number | null;
  depotLng: number | null;
}

export function DepotForm({ routeId, depotLat, depotLng }: DepotFormProps) {
  const [lat, setLat] = useState(depotLat === null ? '' : String(depotLat));
  const [lng, setLng] = useState(depotLng === null ? '' : String(depotLng));
  const [isPending, startTransition] = useTransition();

  const save = (clear: boolean) => {
    startTransition(async () => {
      const result = await setRouteDepot(routeId, clear ? null : { depot_lat: Number(lat), depot_lng: Number(lng) });
      if (result.error !== undefined) {
        toast.error(result.error);
        return;
      }
      if (clear) {
        setLat('');
        setLng('');
      }
      toast.success(clear ? 'La ruta ya no termina en un punto fijo.' : 'Punto final guardado.');
    });
  };

  const empty = lat.trim() === '' || lng.trim() === '';

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        save(false);
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="depot-lat">Latitud del punto final</Label>
        <Input
          id="depot-lat"
          inputMode="decimal"
          value={lat}
          onChange={(event) => setLat(event.target.value)}
          placeholder="-12.0464"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="depot-lng">Longitud del punto final</Label>
        <Input
          id="depot-lng"
          inputMode="decimal"
          value={lng}
          onChange={(event) => setLng(event.target.value)}
          placeholder="-77.0428"
        />
      </div>
      <Button type="submit" disabled={isPending || empty}>
        {isPending && <IconLoader2 className="animate-spin" aria-hidden={true} />}
        Guardar
      </Button>
      {depotLat !== null && (
        <Button type="button" variant="ghost" disabled={isPending} onClick={() => save(true)}>
          Quitar
        </Button>
      )}
    </form>
  );
}
