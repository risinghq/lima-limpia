'use client';

import { IconAlertCircle, IconRefresh } from '@tabler/icons-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';

// A server error reaches the client with a generic message and a digest, so the copy is fixed.
// The digest is shown because it is the key to the server log line.
export default function ProtectedError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <IconAlertCircle className="size-5" aria-hidden={true} />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-balance">No se pudo cargar esta página</p>
        <p className="max-w-prose text-sm text-pretty text-muted-foreground">
          Puede ser una falla de conexión con el servidor. Vuelve a intentarlo en unos segundos.
        </p>
        {error.digest ? <p className="font-mono text-xs text-muted-foreground">Código: {error.digest}</p> : null}
      </div>
      <Button variant="outline" size="sm" onClick={() => retry()}>
        <IconRefresh className="me-2 size-4" aria-hidden={true} />
        Reintentar
      </Button>
    </div>
  );
}
