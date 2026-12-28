// Del aviso que se escribe en un formulario al que se guarda, y de ese al que suena.
import { z } from 'zod';

import { ErrorApp } from '@shared/errores/erroresApp';
import { esDia } from '@shared/i18n/calendario';
import { esquemaDias, sonTodos, type Aviso } from '@shared/services/notificaciones/aviso';
import type { Ruta } from '@shared/services/notificaciones/cargaRemota';
import type { Categoria } from '@shared/services/notificaciones/politica';
import {
  aMinutoDelDia,
  leerHora,
  type Repeticion,
} from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

export function repeticionDeAviso({ dias, fecha }: Pick<Aviso, 'dias' | 'fecha'>): Repeticion {
  if (fecha !== null) return { tipo: 'unica', fecha };
  return dias.length === 0 ? { tipo: 'diaria' } : { tipo: 'semanal', dias };
}

/** De qué se avisa. Nunca qué dice. */
export interface DeQueAvisa {
  readonly entidadId: string;
  readonly categoria: Categoria;
  readonly ruta: Ruta;
}

export const pedidoDeAviso = (de: DeQueAvisa, aviso: Aviso): RecordatorioPedido => ({
  ...de,
  recordatorio: {
    // El esquema ya ha mirado que sea una hora.
    minutoDelDia: aMinutoDelDia(aviso.hora) ?? 0,
    repeticion: repeticionDeAviso(aviso),
  },
});

// ── Lo que hay en el formulario ──────────────────────────────────────────

export const CUANDO = ['cadaDia', 'algunosDias', 'unDia'] as const;
export type Cuando = (typeof CUANDO)[number];

/** Se propone al encenderlo, para no empezar con un campo vacío. */
export const HORA_PROPUESTA = '08:00';

const SIN_PONER = {
  activo: false,
  hora: HORA_PROPUESTA,
  cuando: 'cadaDia' as Cuando,
  dias: [] as number[],
  fecha: '',
};

export const esquemaAvisoEscrito = z
  .object({
    activo: z.boolean(),
    /** Puede estar a medio escribir. */
    hora: z.string(),
    cuando: z.enum(CUANDO),
    dias: esquemaDias,
    fecha: z.string(),
  })
  // Lo que se dejó a medias antes de que hubiera recordatorios no lo trae.
  .default(SIN_PONER);
export type AvisoEscrito = z.infer<typeof esquemaAvisoEscrito>;

/** Lo guardado, como se escribe. `propuesto` es lo que se ofrece si no hay ninguno. */
export function comoSeEscribe(
  aviso: Aviso | null,
  propuesto: Partial<AvisoEscrito> = {},
): AvisoEscrito {
  if (aviso === null) return { ...SIN_PONER, ...propuesto };
  const { hora, dias, fecha } = aviso;
  return {
    activo: true,
    hora,
    cuando: fecha !== null ? 'unDia' : dias.length > 0 ? 'algunosDias' : 'cadaDia',
    dias,
    fecha: fecha ?? '',
  };
}

export type Falta = 'hora' | 'dias' | 'fecha';

/** Lo que se entiende de lo escrito, o lo que falta para entenderlo. */
export function leerAviso(escrito: AvisoEscrito): Aviso | Falta {
  const { cuando, dias, fecha } = escrito;
  const hora = leerHora(escrito.hora);
  if (hora === null) return 'hora';
  if (cuando === 'cadaDia') return { hora, dias: [], fecha: null };
  if (cuando === 'unDia') return esDia(fecha) ? { hora, dias: [], fecha } : 'fecha';
  if (dias.length === 0) return 'dias';
  // Los siete son cada día, y al volver a abrirlo se lee así.
  return { hora, dias: sonTodos(dias) ? [] : dias, fecha: null };
}

/** Lo que se guarda. Lanza si está encendido y falta algo: no sonaría nunca. */
export function avisoParaGuardar(escrito: AvisoEscrito): Aviso | null {
  if (!escrito.activo) return null;
  const leido = leerAviso(escrito);
  if (typeof leido !== 'string') return leido;
  throw new ErrorApp({
    codigo: 'AVISO_INVALIDO',
    categoria: 'validacion',
    claveMensaje: `recordatorio.errores.${leido}`,
    puedeReintentarse: false,
  });
}
