// Vigila que los avisos de eventos sigan valiendo. No pinta nada.
//
// Solo pregunta a la iglesia si hay alguno puesto: a quien no usa esto no le cuesta red. Se
// entera al abrir la aplicación con conexión. Si se cancela con ella cerrada, el teléfono
// todavía avisa: para callarlo haría falta que avisara el servidor (Documento 13).
import { useEffect } from 'react';

import { useEventos, useMisIglesias } from '@modules/iglesia/hooks/useIglesia';

import { useAvisosDeEventos, usePonerAvisosAlDia } from '../hooks/useAvisosDeEventos';
import { avisosAlDia } from '../use-cases/avisosDeEventos';

export function EventosAlDia() {
  const avisos = useAvisosDeEventos().data ?? [];
  return [...new Set(avisos.map(({ iglesiaId }) => iglesiaId))].map((iglesiaId) => (
    <LosDeUnaIglesia key={iglesiaId} iglesiaId={iglesiaId} />
  ));
}

function LosDeUnaIglesia({ iglesiaId }: { readonly iglesiaId: string }) {
  const avisos = useAvisosDeEventos().data;
  const iglesias = useMisIglesias().data;
  const sigue = iglesias?.some(
    ({ iglesia, membresia }) => iglesia.id === iglesiaId && membresia.estado === 'active',
  );
  const eventos = useEventos(sigue === true ? iglesiaId : null).data;
  const { mutate } = usePonerAvisosAlDia();

  useEffect(() => {
    // Sin conexión no se sabe nada, y no saber no es que se haya cancelado.
    if (avisos === undefined || sigue === undefined) return;
    if (sigue && eventos === undefined) return;
    const anunciado = sigue ? (eventos ?? []) : null;
    if (avisosAlDia(avisos, iglesiaId, anunciado) !== avisos) mutate({ iglesiaId, anunciado });
  }, [avisos, sigue, eventos, iglesiaId, mutate]);
  return null;
}
