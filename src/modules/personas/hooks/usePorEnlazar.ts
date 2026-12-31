// Quienes participan y no se sabe quiénes son de la lista.
//
// Solo se pregunta al servidor si puede haber alguien: por lo que hay guardado, o porque se está
// en una iglesia. Lo que se pide por ella no deja nada aquí hasta que se dice quién es.
import { useMemo } from 'react';

import type { Acompanamiento } from '@modules/acompanamiento/models/hojas';
import { useAcompanamientos } from '@modules/acompanamiento/hooks/useEntreDos';
import { useRegistros, useRegistrosQuitados } from '@modules/acompanamiento/hooks/useRegistros';
import type { RegistroDeAcompanamiento } from '@modules/acompanamiento/models/registros';
import { hayEntreDos } from '@modules/acompanamiento/use-cases/entreDos';
import { useMisIglesias } from '@modules/iglesia/hooks/useIglesia';

import type { Persona } from '../models/persona';
import { quienesPorEnlazar, type PorEnlazar } from '../use-cases/porEnlazar';

const NINGUNO: readonly Acompanamiento[] = [];
const NADA: readonly RegistroDeAcompanamiento[] = [];

export function usePorEnlazar({
  personas,
  ilegibles,
  cargando,
}: {
  readonly personas: readonly Persona[];
  readonly ilegibles: number;
  /** Sin saber quiénes están, parecería que faltan todas. */
  readonly cargando: boolean;
}): readonly PorEnlazar[] {
  const registros = useRegistros();
  const todos = registros.data?.todos ?? NADA;
  const quitados = useRegistrosQuitados().data ?? NADA;
  const enUnaIglesia =
    useMisIglesias().data?.some(({ membresia }) => membresia.estado === 'active') === true;
  const { datos = NINGUNO } = useAcompanamientos(enUnaIglesia || hayEntreDos(todos, quitados));
  // De uno que no se puede abrir no se sabe con quién va.
  const seSabe = !cargando && registros.data !== undefined && registros.data.ilegibles === 0;
  return useMemo(
    () => (seSabe ? quienesPorEnlazar(datos, todos, { personas, ilegibles }) : []),
    [seSabe, datos, todos, personas, ilegibles],
  );
}
