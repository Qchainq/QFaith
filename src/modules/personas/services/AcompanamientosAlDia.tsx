// Lleva a cada persona que participa lo que se le enseña, y trae lo que ella cuenta.
//
// No pinta nada. Está aquí y no en `acompanamiento` porque la próxima cita y los encargos son de
// la agenda, y de quién son se sabe por el nombre.
import { useCallback } from 'react';

import { useEntreDosAlDia } from '@modules/acompanamiento/hooks/useEntreDos';
import { useApuntes } from '@modules/agenda/hooks/useAgenda';
import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { useCopiaEnLaNube } from '@modules/perfil/hooks/usePerfil';
import { usePuedeSincronizar } from '@modules/sincronizacion/hooks/usePuedeSincronizar';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { horaDe } from '@shared/i18n/horas';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { useLoSuyo } from '../hooks/useLoSuyo';
import { usePersonas } from '../hooks/usePersonas';
import { loQueVeDeLaAgenda } from '../use-cases/loQueVe';

export function AcompanamientosAlDia() {
  const { usuarioId } = useSincronizacion();
  const abierta = useEstadoSesion((estado) => estado.fase === 'lista');
  const { encendida } = useCopiaEnLaNube(usuarioId);
  const puede = usePuedeSincronizar(usuarioId);
  const ahora = useAhora();
  const hoy = elDiaDe(ahora);
  const hora = horaDe(ahora.toISOString());
  const { reparto, cargando } = useLoSuyo();
  const deQueSale = [useApuntes(), usePersonas()];
  useEntreDosAlDia({
    agendaDe: useCallback(
      (personaId) => loQueVeDeLaAgenda(reparto.de(personaId), { hoy, hora }),
      [reparto, hoy, hora],
    ),
    // Todo leído, todo abierto y los dos de ahora. De quién es una cita se sabe por el nombre: si
    // falta por llegar la otra Marta, lo suyo se le enseñaría a esta.
    completa:
      !cargando &&
      deQueSale.every(
        ({ data, isFetching, isError }) => data?.ilegibles === 0 && !isFetching && !isError,
      ),
    version: deQueSale.map(({ dataUpdatedAt }) => dataUpdatedAt).join('/'),
    // Quien no guarda copia en la nube y comparte esto lo ha pedido expresamente.
    activo: abierta && (puede || !encendida),
  });
  return null;
}
