// Cómo se le dice a una persona lo que hay en un registro cualquiera.
//
// Lo comparten los cambios por decidir y la papelera. No sabe de tipos: escribe una
// descripción ya hecha.
import type { TFunction } from 'i18next';

import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { fechaBreve, fechaLegible } from '@shared/i18n/fechas';

import { antelacionLegible, repeticionLegible } from './agenda';
import { rotuloDe, type Dato, type Descripcion, type ValorVisible } from './describirContenido';
import { diaDelCumple } from './lider';
import { referenciaLegible } from './referencia';

/** Más días seguidos no los lee nadie. */
const DIAS_A_LA_VISTA = 5;

/** «14 de enero». */
export function cumpleLegible(cumple: string, idioma: string): string {
  const dia = diaDelCumple(cumple);
  // Del mismo año que él: así no se escribe ninguno.
  return fechaBreve(dia, idioma, dia);
}

/** «Categoría: Familia», en el idioma de la persona. */
export function textoDelDato(t: TFunction, idioma: string, { campo, valor }: Dato): string {
  return t('contenido.dato', {
    campo: t(`contenido.campos.${campo}`),
    valor: valorLegible(t, idioma, valor),
  });
}

function valorLegible(t: TFunction, idioma: string, valor: ValorVisible): string {
  switch (valor.clase) {
    case 'literal':
      return valor.texto;
    case 'fecha':
      return fechaLegible(valor.dia, idioma);
    case 'vacio':
      return t('contenido.sinPoner');
    case 'dias':
      return valor.dias.length === 0
        ? t('recordatorio.cuando.cadaDia')
        : valor.dias.map(escrituraDelCalendario(idioma).diaDeLaSemana).join(', ');
    case 'pasajes':
      return valor.pasajes.map((uno) => referenciaLegible(t, uno)).join(', ');
    case 'fechas': {
      // Los últimos: son los que se acaban de tocar.
      const escritos = valor.dias
        .slice(-DIAS_A_LA_VISTA)
        .map((dia) => fechaLegible(dia, idioma))
        .join(' · ');
      const mas = valor.dias.length - DIAS_A_LA_VISTA;
      return mas > 0 ? t('contenido.yMas', { count: mas, escritos }) : escritos;
    }
    case 'repeticion':
      return repeticionLegible(t, idioma, valor.repeticion, valor.fecha);
    case 'antelacion':
      return antelacionLegible(t, valor.minutos);
    case 'pasos':
      return valor.pasos
        .map(({ texto, hecho }) => (hecho ? t('contenido.pasoHecho', { texto }) : texto))
        .join(' · ');
    case 'cumple':
      return cumpleLegible(valor.cumple, idioma);
    case 'clave':
      return t(valor.clave, { defaultValue: valor.siFalta });
  }
}

export interface Presentacion {
  readonly titulo: string;
  readonly detalle: string;
}

/** Cómo se llama y qué es, para una lista de cosas distintas. */
export function presentar(
  t: TFunction,
  idioma: string,
  contenido: Descripcion,
  /** El nombre del hábito o de la petición de la que cuelga, si cuelga de algo. */
  de: string | null = null,
): Presentacion {
  const { referencia, identidad } = contenido;
  const tipo = t(`contenido.tipos.${contenido.tipo}`);
  // Lo que no tiene ni título ni texto se reconoce por el pasaje que marca.
  const nombre =
    rotuloDe(contenido) ?? (referencia === null ? null : referenciaLegible(t, referencia));
  return {
    titulo: nombre ?? tipo,
    detalle: [
      ...(nombre === null ? [] : [tipo]),
      ...(contenido.protegida ? [t('contenido.protegida')] : []),
      ...(identidad === null ? [] : [textoDelDato(t, idioma, identidad)]),
      ...(de === null ? [] : [t('contenido.de', { titulo: de })]),
      ...(contenido.legible ? [] : [t('contenido.ilegible')]),
    ].join(' · '),
  };
}
