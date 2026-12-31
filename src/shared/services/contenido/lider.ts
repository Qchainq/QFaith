// Lo que llevan dentro las reuniones, las personas y las predicaciones, cuando hace falta
// entenderlo fuera de su módulo: en la papelera, al elegir entre dos versiones y al buscar.
//
// Lo escrito no lleva `catch`. Si un punto no se entendiera y se diera por no puesto, al
// guardar lo siguiente se perdería sin que nadie lo supiera: es mejor que no se abra, que
// se dice (invariante 5).
import { z } from 'zod';

import { esDia } from '@shared/i18n/calendario';

export const LARGO_DE_UN_PASO = 300;
export const MAXIMO_DE_PASOS = 100;

/** Una línea que se marca: un punto por tratar, o un paso de una predicación. */
export const esquemaPaso = z.object({
  id: z.string().min(1).max(64),
  texto: z.string().min(1).max(LARGO_DE_UN_PASO),
  hecho: z.boolean(),
});
export type Paso = Readonly<z.infer<typeof esquemaPaso>>;

export const esquemaPasos = z.array(esquemaPaso).max(MAXIMO_DE_PASOS);

/** Bisiesto, para que el 29 de febrero exista. */
const ANO_CUALQUIERA = 2000;

/** Un cumpleaños como si fuera de un año concreto, para escribirlo y contarlo. */
export const diaDelCumple = (cumple: string): string => `${ANO_CUALQUIERA}-${cumple}`;

/** `MM-DD`, sin el año: para felicitar a alguien no hace falta saber cuántos cumple. */
export const esquemaCumple = z
  .string()
  .regex(/^\d{2}-\d{2}$/)
  .refine((cumple) => esDia(diaDelCumple(cumple)));

/**
 * Cada cuánto quiere alguien ver a una persona. Lo elige quien la acompaña, y es para
 * acordarse: ni una cuenta atrás ni un deber (invariante 12).
 */
export const CADA_CUANTO = ['semana', 'dosSemanas', 'mes', 'tresMeses'] as const;
export type CadaCuanto = (typeof CADA_CUANTO)[number];

/** Las dos clases de lo que se prepara. */
export const CLASES_DE_PREDICACION = ['predicacion', 'ensenanza'] as const;
export type ClaseDePredicacion = (typeof CLASES_DE_PREDICACION)[number];
