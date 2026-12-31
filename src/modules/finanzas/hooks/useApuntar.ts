// Guarda un movimiento con todo lo que lleva detrás: lo que lo hace fijo, y el pago que estaba
// pendiente si era ese.
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { MarcaDeVersion } from '@shared/database/tipos';

import type { ContenidoMovimiento, Cuando } from '../models/finanzas';
import { fijoDe } from '../use-cases/movimientoEscrito';
import type { Vez } from '../use-cases/pagos';
import { useGuardarFijo, useGuardarMovimiento } from './useFinanzas';
import { useNombres } from './useNombres';

export interface LoQueSeApunta {
  readonly contenido: ContenidoMovimiento;
  /** Cada cuánto vuelve, si se quiere que vuelva. */
  readonly cuando: Cuando | null;
  /** De qué vez pendiente es. */
  readonly vez: Vez | null;
}

export function useApuntar({
  id,
  nuevoId,
  marca,
}: {
  /** El del que se cambia. */
  readonly id: string | undefined;
  /** El que ya tiene uno nuevo, si le cuelga un recibo. */
  readonly nuevoId: string | undefined;
  readonly marca: MarcaDeVersion;
}): (que: LoQueSeApunta) => Promise<void> {
  const { t } = useTranslation();
  const { deCategoria } = useNombres();
  const guardarMovimiento = useGuardarMovimiento();
  const guardarFijo = useGuardarFijo();
  // Si lo segundo falla y se vuelve a pulsar, lo primero ya está: se corrige, no se hace otro igual.
  const yaFijo = useRef<string | null>(null);

  const comoSeLlama = ({ descripcion, dar, categoria, tipo }: ContenidoMovimiento): string =>
    descripcion ||
    (dar === null
      ? deCategoria(categoria ?? (tipo === 'ingreso' ? 'otrosIngresos' : 'otros'))
      : t(`finanzas.destinos.${dar}`));

  return async ({ contenido, cuando, vez }) => {
    if (cuando !== null) {
      const fijo = await guardarFijo.mutateAsync({
        ...(yaFijo.current === null ? {} : { id: yaFijo.current }),
        contenido: fijoDe(contenido, comoSeLlama(contenido), cuando),
        marca: null,
      });
      yaFijo.current = fijo.id;
    }
    const origen =
      vez !== null
        ? { fijoId: vez.compromiso.id, dia: vez.dia }
        : // Si la primera vez es otro día, esta no es una de ellas.
          yaFijo.current !== null && cuando?.primera === contenido.dia
          ? { fijoId: yaFijo.current, dia: contenido.dia }
          : contenido.origen;
    await guardarMovimiento.mutateAsync({
      ...(id === undefined ? {} : { id }),
      ...(nuevoId === undefined ? {} : { nuevoId }),
      contenido: { ...contenido, origen },
      marca,
    });
  };
}
