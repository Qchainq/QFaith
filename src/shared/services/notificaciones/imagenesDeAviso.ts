// El paisaje de cada hora, para el aviso y para la muestra que se enseña en Avisos.
//
// Cambia con la hora y nunca con el tema: uno para la oración diría en la pantalla bloqueada
// lo mismo que el texto se calla. Los dibuja `scripts/imagenes-de-aviso.mjs`.
import { Platform, type ImageSourcePropType } from 'react-native';

const DE_DIA = require('../../../../assets/aviso/manana.jpg') as ImageSourcePropType;
const AL_ATARDECER = require('../../../../assets/aviso/tarde.jpg') as ImageSourcePropType;
const DE_NOCHE = require('../../../../assets/aviso/noche.jpg') as ImageSourcePropType;

/** Android solo admite uno, el mismo para todos los avisos. Lo pone `app.config.ts`. */
const EN_ANDROID = require('../../../../assets/icono/aviso-grande.png') as ImageSourcePropType;

/**
 * El que lleva un aviso que suena a esa hora.
 *
 * Va por la luz y no por el saludo: a la una ya se dice «Buenas tardes», y el sol no se está
 * poniendo.
 */
export function imagenDeAviso(minutoDelDia: number): ImageSourcePropType {
  if (Platform.OS === 'android') return EN_ANDROID;
  const hora = Math.floor(minutoDelDia / 60);
  if (hora < 5 || hora >= 19) return DE_NOCHE;
  return hora < 16 ? DE_DIA : AL_ATARDECER;
}
