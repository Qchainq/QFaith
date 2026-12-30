// Modelo de Perfil y Configuración (Documento 11, módulos 9 y 10).
//
// Es el único módulo cuyo contenido viaja en claro, y eso obliga a ser
// estricto con qué cabe aquí: preferencias y datos de cuenta, nunca nada que
// la persona escribiera sobre su vida. Un campo de «notas» en esta tabla sería
// una fuga con forma de comodidad.
import { z } from 'zod';

import { CATEGORIAS, type CategoriaApagable } from '@shared/services/notificaciones/politica';

export const TEMAS = ['system', 'light', 'dark'] as const;
export type Tema = (typeof TEMAS)[number];

export const IDIOMAS = ['es', 'en'] as const;
export type Idioma = (typeof IDIOMAS)[number];

export interface Perfil {
  readonly id: string;
  readonly nombre: string | null;
  readonly idioma: Idioma;
  readonly pais: string | null;
  readonly anoNacimiento: number | null;
  readonly onboardingCompletado: boolean;
}

/** Cuánto se agranda la letra al leer la Biblia, sobre lo que ya pida el teléfono. */
export const LETRAS_AL_LEER = [0.85, 1, 1.15, 1.3, 1.5] as const;

export interface Ajustes {
  readonly tema: Tema;
  /** Una de `LETRAS_AL_LEER`. */
  readonly letraAlLeer: number;
  readonly notificaciones: boolean;
  /** Desactivada por defecto: privacidad por defecto (Documento 5). */
  readonly analitica: boolean;
  readonly bloqueoBiometrico: boolean;
  readonly segundosBloqueo: number;
  readonly respaldoEnNube: boolean;
  readonly soloConWifi: boolean;
  /**
   * Cuánto se nombra en la pantalla bloqueada.
   *
   * `generico` no dice ni de qué módulo es; `area` dice «tu momento de
   * oración». **Nunca contenido** en ninguno de los dos: el texto sale de un
   * catálogo cerrado y esta preferencia solo elige entre dos entradas de él.
   */
  readonly detalleNotificacion: DetalleNotificacion;
  /** Minutos locales desde medianoche. Ver `HorarioSilencio`. */
  readonly silencioDesde: number;
  readonly silencioHasta: number;
  readonly maxEspiritualesAlDia: number;
  readonly maxResumenesAlDia: number;
  readonly maxPromocionalesALaSemana: number;
  /** Sin esto no salen promocionales, aunque el interruptor general esté dado. */
  readonly aceptaPromocionales: boolean;
  /** Los tipos de aviso que no quiere, uno a uno. Vacío de partida: los tiene todos. */
  readonly avisosApagados: readonly CategoriaApagable[];
}

/** Un tramo que acaba donde empieza no calla nada: ver `enSilencio`. */
export const hayHorasSinAvisos = ({
  silencioDesde,
  silencioHasta,
}: Pick<Ajustes, 'silencioDesde' | 'silencioHasta'>): boolean => silencioDesde !== silencioHasta;

/** La seguridad no se apaga, aunque lo diga una fila de fuera. */
export const esCategoriaApagable = (valor: string): valor is CategoriaApagable =>
  valor !== 'seguridad' && (CATEGORIAS as readonly string[]).includes(valor);

export const DETALLES_NOTIFICACION = ['generico', 'area'] as const;
export type DetalleNotificacion = (typeof DETALLES_NOTIFICACION)[number];

export const esDetalleNotificacion = (valor: unknown): valor is DetalleNotificacion =>
  typeof valor === 'string' && (DETALLES_NOTIFICACION as readonly string[]).includes(valor);

export type EstadoDispositivo = 'active' | 'revoked' | 'lost' | 'inactive';

export interface Dispositivo {
  readonly id: string;
  readonly nombre: string | null;
  readonly plataforma: string;
  readonly estado: EstadoDispositivo;
  readonly vistoEn: string | null;
  readonly revocadoEn: string | null;
  /** El dispositivo desde el que se está mirando. No se puede revocar solo. */
  readonly esEste: boolean;
}

export interface SolicitudEliminacion {
  readonly id: string;
  readonly solicitadaEn: string;
  readonly programadaPara: string;
}

/**
 * Días entre la solicitud de borrado y el borrado.
 *
 * Los mismos 30 días que la papelera (invariante 6). Un plazo distinto para
 * la cuenta y para su contenido solo serviría para confundir a quien intenta
 * entender qué le va a pasar a lo suyo.
 */
export const DIAS_DE_GRACIA = 30;

export const esquemaPerfil = z.object({
  nombre: z.string().trim().max(80, 'perfil.errores.nombreLargo').nullable(),
  idioma: z.enum(IDIOMAS),
  pais: z
    .string()
    .trim()
    .regex(/^[A-Z]{2}$/, 'perfil.errores.paisInvalido')
    .nullable(),
  anoNacimiento: z
    // Lo que no se entiende como número llega aquí como `NaN`.
    .number('perfil.errores.anoInvalido')
    .int('perfil.errores.anoInvalido')
    .min(1900, 'perfil.errores.anoInvalido')
    .max(new Date().getUTCFullYear(), 'perfil.errores.anoInvalido')
    .nullable(),
});

export type BorradorPerfil = z.infer<typeof esquemaPerfil>;

/** Días que faltan para el borrado, redondeando hacia arriba. */
export function diasHastaElBorrado(solicitud: SolicitudEliminacion, ahora: Date): number {
  const restante = new Date(solicitud.programadaPara).getTime() - ahora.getTime();
  return restante <= 0 ? 0 : Math.ceil(restante / 86_400_000);
}
