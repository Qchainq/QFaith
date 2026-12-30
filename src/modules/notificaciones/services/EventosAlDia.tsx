// Vigila que los avisos de eventos sigan valiendo. No pinta nada.
//
// Solo pregunta a la iglesia si hay alguno puesto: a quien no usa esto no le cuesta red. Se
// entera al abrir la aplicación con conexión, y al regresar a ella: en muchos teléfonos pasa
// días sin cerrarse. Si se cancela con ella cerrada, el teléfono todavía avisa: para callarlo
// haría falta que avisara el servidor (Documento 13).
import { useEffect } from 'react';
import { AppState } from 'react-native';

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
  const { data: iglesias, refetch: preguntarPorIglesias } = useMisIglesias();
  const sigue = iglesias?.some(
    ({ iglesia, membresia }) => iglesia.id === iglesiaId && membresia.estado === 'active',
  );
  const { data: eventos, refetch: preguntarPorEventos } = useEventos(
    sigue === true ? iglesiaId : null,
  );
  const { mutate } = usePonerAvisosAlDia();

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      void preguntarPorIglesias();
      void preguntarPorEventos();
    });
    return () => suscripcion.remove();
  }, [preguntarPorIglesias, preguntarPorEventos]);

  useEffect(() => {
    // Sin conexión no se sabe nada, y no saber no es que se haya cancelado.
    if (avisos === undefined || sigue === undefined) return;
    if (sigue && eventos === undefined) return;
    const anunciado = sigue ? (eventos ?? []) : null;
    if (avisosAlDia(avisos, iglesiaId, anunciado) !== avisos) mutate({ iglesiaId, anunciado });
  }, [avisos, sigue, eventos, iglesiaId, mutate]);
  return null;
}
