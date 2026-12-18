'use client';

import { IconLoader2 } from '@tabler/icons-react';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { decideRouteProposal, proposeRoute } from '@/features/route-proposals/actions';

export function ProposeRouteButton({ routeId }: { routeId: string }) {
  const [isPending, startTransition] = useTransition();

  const propose = () => {
    startTransition(async () => {
      const result = await proposeRoute(routeId);
      if (result.error === undefined) {
        toast.success('Propuesta lista. Revísala en el mapa.');
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <Button onClick={propose} disabled={isPending}>
      {isPending && <IconLoader2 className="animate-spin" aria-hidden={true} />}
      {isPending ? 'Calculando…' : 'Calcular un orden más corto'}
    </Button>
  );
}

interface DecideProposalButtonsProps {
  routeId: string;
  proposalId: string;
}

export function DecideProposalButtons({ routeId, proposalId }: DecideProposalButtonsProps) {
  const [isPending, startTransition] = useTransition();

  const decide = (decision: 'approve' | 'reject') => {
    startTransition(async () => {
      const result = await decideRouteProposal(routeId, proposalId, decision);
      if (result.error !== undefined) {
        toast.error(result.error);
        return;
      }
      toast.success(decision === 'approve' ? 'La ruta usa el nuevo orden.' : 'Propuesta descartada.');
    });
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => decide('approve')} disabled={isPending}>
        Aprobar el nuevo orden
      </Button>
      <Button variant="ghost" onClick={() => decide('reject')} disabled={isPending}>
        Rechazar
      </Button>
    </div>
  );
}
