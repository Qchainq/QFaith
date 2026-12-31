// A quién acompaña alguien: su nombre, unas notas y su cumpleaños.
//
// Lo que tiene con ella —las citas, las oraciones, lo que hablaron— no se guarda aquí. Vive
// donde se escribió y se busca por el nombre, que es como se escribe: nadie elige a Marta de
// una lista para apuntarse un café con Marta.
//
// **Quien se nombra es otra persona, que no ha aceptado nada.** Va cifrado entero, no sale
// en ningún aviso y no hay manera de compartirlo.
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';
import { mesDe, ultimoDiaDe } from '@shared/i18n/calendario';
import { CADA_CUANTO, diaDelCumple, esquemaCumple } from '@shared/services/contenido/lider';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

export const LARGO_DEL_NOMBRE = 120;
export const LARGO_DE_LAS_NOTAS = 10_000;
/** Los que se recuerdan de antes. Nadie cambia de nombre veinte veces. */
export const NOMBRES_DE_ANTES = 20;

export const esquemaContenidoPersona = z.object({
  nombre: z.string().min(1).max(LARGO_DEL_NOMBRE),
  /** Con los que se la apuntó antes de corregirlo: lo de entonces sigue siendo suyo. */
  nombresDeAntes: z.array(z.string().max(LARGO_DEL_NOMBRE)).max(NOMBRES_DE_ANTES).catch([]),
  /** `MM-DD`, o `null` si no se sabe. */
  cumple: esquemaCumple.nullable().catch(null),
  /** Avisar el día antes. */
  avisoDeCumple: z.boolean().catch(false),
  /** Cada cuánto se le quiere ver, o `null` si no se ha dicho: casi nunca. */
  cadaCuanto: z.enum(CADA_CUANTO).nullable().catch(null),
  notas: z.string().max(LARGO_DE_LAS_NOTAS),
});
export type ContenidoPersona = z.infer<typeof esquemaContenidoPersona>;

export type Persona = Readonly<Guardado<ContenidoPersona>>;

/**
 * Lo que se escribe. Los nombres de antes los lleva quien guarda, y sin decir cada cuánto se
 * queda como estaba.
 */
export interface BorradorPersona
  extends
    Omit<ContenidoPersona, 'nombresDeAntes' | 'cadaCuanto'>,
    Partial<Pick<ContenidoPersona, 'cadaCuanto'>>,
    ConMarca {
  readonly id?: string;
}

/**
 * Lo que hay en el formulario. El mes y el día van sueltos: entre tocar uno y otro todavía
 * no hay una fecha, y lo que se deja a medias tiene que volver igual.
 */
export const esquemaFormularioPersona = z.object({
  nombre: z.string(),
  mes: z.number().int().min(1).max(12).nullable(),
  dia: z.number().int().min(1).max(31).nullable(),
  avisoDeCumple: z.boolean(),
  // Lo que se dejó a medias antes de que existiera no lo dice.
  cadaCuanto: z.enum(CADA_CUANTO).nullable().default(null),
  notas: z.string(),
});
export type FormularioPersona = z.infer<typeof esquemaFormularioPersona>;

const con2 = (numero: number): string => String(numero).padStart(2, '0');

/** Cuántos días tiene un mes. Febrero, 29: hay quien cumple años entonces. */
export const diasDelMes = (mes: number): number =>
  Number(ultimoDiaDe(mesDe(diaDelCumple(`${con2(mes)}-01`))).slice(8));

/** `MM-DD`, o `null` si falta el mes o el día. */
export const cumpleDe = ({ mes, dia }: Pick<FormularioPersona, 'mes' | 'dia'>): string | null =>
  mes === null || dia === null ? null : `${con2(mes)}-${con2(dia)}`;

export function formularioDe(persona: ContenidoPersona | undefined): FormularioPersona {
  const [mes = null, dia = null] = persona?.cumple?.split('-').map(Number) ?? [];
  return {
    nombre: persona?.nombre ?? '',
    mes,
    dia,
    avisoDeCumple: persona?.avisoDeCumple ?? false,
    cadaCuanto: persona?.cadaCuanto ?? null,
    notas: persona?.notas ?? '',
  };
}
