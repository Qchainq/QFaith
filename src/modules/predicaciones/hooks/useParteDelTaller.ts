// Una parada del taller: lo que se ve en ella, y cómo se guarda sin pedirlo.
import { useCallback, useMemo } from 'react';
import type { z } from 'zod';

import { useRepositorioBorradores } from '@modules/borradores/hooks/useBorradores';

import { claveDeParte } from '../models/clave';
import {
  esquemaDePartesEscritas,
  PARTES_DEL_TALLER,
  type LoDeLaParte,
  type ParteDelTaller,
  type Predicacion,
  type Taller,
} from '../models/predicacion';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { tallerDe } from '../use-cases/taller';
import { useGuardadoSolo, type GuardadoSolo, type PorSiAcaso } from './useGuardadoSolo';
import { useCambiarPredicacion } from './usePredicaciones';

function loDe<P extends ParteDelTaller>(predicacion: Predicacion, parte: P): LoDeLaParte<P> {
  const taller = tallerDe(predicacion);
  const campos: readonly (keyof Taller)[] = PARTES_DEL_TALLER[parte];
  return Object.fromEntries(campos.map((campo) => [campo, taller[campo]])) as LoDeLaParte<P>;
}

/**
 * Lo de una parada, que se guarda solo sobre lo que haya guardado.
 *
 * Quien la enseñe le pone `key={predicacion.id}`: es de una predicación y no de otra.
 */
export function useParteDelTaller<P extends ParteDelTaller>(
  predicacion: Predicacion,
  parte: P,
): GuardadoSolo<LoDeLaParte<P>> {
  const { id } = predicacion;
  const { mutateAsync } = useCambiarPredicacion();
  const borradores = useRepositorioBorradores();
  const guardadas = useMemo(() => loDe(predicacion, parte), [predicacion, parte]);

  const alGuardar = useCallback(
    async (
      cambio: { readonly antes: LoDeLaParte<P>; readonly ahora: LoDeLaParte<P> },
      soloEsto: (hay: LoDeLaParte<P>) => void,
    ) =>
      loDe(
        await mutateAsync({
          id,
          ...cambio,
          alGuardarParte: (queda) => soloEsto(loDe(queda, parte)),
        }),
        parte,
      ),
    [id, mutateAsync, parte],
  );

  const porSiAcaso = useMemo((): PorSiAcaso<LoDeLaParte<P>> => {
    const lugar = { tipo: TIPO_PREDICACION, clave: claveDeParte(id, parte) } as const;
    return {
      // Con la aplicación bloqueada no hay con qué cerrarlo ni abrirlo. Lo escrito sigue en
      // pantalla, y se vuelve a intentar.
      leer: () =>
        borradores
          // Lo comprueba el esquema, menos qué partes son: eso lo dice la clave.
          .leer(lugar, esquemaDePartesEscritas as unknown as z.ZodType<Partial<LoDeLaParte<P>>>)
          .catch(() => ({ contenido: null, ilegible: false })),
      anotar: (escrito) => borradores.guardar(lugar, escrito).catch(() => undefined),
      quitar: () => borradores.quitar(lugar).catch(() => undefined),
    };
  }, [borradores, id, parte]);

  return useGuardadoSolo(guardadas, alGuardar, porSiAcaso);
}
