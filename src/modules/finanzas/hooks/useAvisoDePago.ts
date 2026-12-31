// Lo que un formulario con fecha de pago necesita de los avisos.
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import type { SituacionDeAviso } from '@modules/notificaciones/hooks/useRecordatorios';
import { proximoAvisoDe } from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';

import type { Cuando } from '../models/finanzas';
import { comoAviso } from '../use-cases/avisos';

export interface AvisoDePago {
  readonly avisos: AvisosDelFormulario;
  /** Por qué no sonaría, o `null`. */
  readonly situacionDe: (cuando: Cuando) => SituacionDeAviso | null;
  /** Después de guardar: pide el permiso del teléfono, si hace falta para este. */
  readonly trasGuardar: (cuando: Cuando | null) => Promise<void>;
}

const pedidoDe = (cuando: Cuando) =>
  proximoAvisoDe(comoAviso('este', cuando), new Date(), 'Finanzas');

export function useAvisoDePago(): AvisoDePago {
  const { avisos, trasGuardar } = useAvisosDelFormulario();
  return {
    avisos,
    situacionDe: (cuando) => (cuando.aviso === null ? null : avisos.situacionDe(pedidoDe(cuando))),
    trasGuardar: async (cuando) => {
      if (cuando !== null) await trasGuardar(pedidoDe(cuando));
    },
  };
}
