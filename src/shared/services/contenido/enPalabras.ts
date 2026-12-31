// Cómo se le dice a una persona lo que hay en un registro cualquiera.
//
// Lo comparten los cambios por decidir y la papelera. No sabe de tipos: escribe una
// descripción ya hecha.
import type { TFunction } from 'i18next';

import { escrituraDelCalendario, mesDe } from '@shared/i18n/calendario';
import { escribirDinero } from '@shared/i18n/dinero';
import { diaDe, fechaBreve, fechaLegible } from '@shared/i18n/fechas';
import { horaLegible } from '@shared/i18n/horas';
import { minutosLegibles } from '@shared/i18n/minutos';

import { antelacionLegible, repeticionLegible, type Jornada } from './agenda';
import {
  claveDeQueEs,
  rotuloDe,
  type Dato,
  type Descripcion,
  type ValorVisible,
} from './describirContenido';
import { diaDelCumple } from './lider';
import type { Bloque } from './predicacion';
import { referenciaLegible } from './referencia';

/** Más días seguidos no los lee nadie. */
const DIAS_A_LA_VISTA = 5;

/** «14 de enero». */
export function cumpleLegible(cumple: string, idioma: string): string {
  const dia = diaDelCumple(cumple);
  // Del mismo año que él: así no se escribe ninguno.
  return fechaBreve(dia, idioma, dia);
}

/** «Ilustración», y si tiene título, «Ilustración: la oveja». */
export function nombreDelBloque(
  t: TFunction,
  { clase, titulo }: Pick<Bloque, 'clase' | 'titulo'>,
): string {
  const nombre = t(`predicaciones.bloques.${clase}.nombre`);
  return titulo.trim() === ''
    ? nombre
    : t('predicaciones.bloques.conTitulo', { clase: nombre, titulo: titulo.trim() });
}

/** Lo que se sabe de algo, detrás de su nombre: «Punto: las llama (Juan 10:3 · 5 min)». */
const conDetalle = (t: TFunction, que: string, detalles: readonly string[]): string => {
  const escritos = detalles.filter((uno) => uno.trim() !== '').join(' · ');
  return escritos === '' ? que : t('contenido.conDetalle', { que, detalle: escritos });
};
const enMinutos = (t: TFunction, minutos: number | null): string =>
  minutos === null ? '' : minutosLegibles(t, minutos);

/**
 * «lun–vie 8:00–21:00 · sáb 9:00–14:00». Los días seguidos con las mismas horas van juntos, y
 * de los que no se cuenta con nadie no se dice nada.
 */
export function jornadasLegibles(
  t: TFunction,
  idioma: string,
  jornadas: readonly (Jornada | null)[],
): string {
  const { diaDeLaSemana } = escrituraDelCalendario(idioma);
  const tramos: { readonly horas: string; desde: number; hasta: number }[] = [];
  jornadas.forEach((jornada, i) => {
    if (jornada === null) return;
    const horas = `${horaLegible(jornada.desde, idioma, true)}–${horaLegible(jornada.hasta, idioma, true)}`;
    const ultimo = tramos.at(-1);
    if (ultimo?.horas === horas && ultimo.hasta === i) ultimo.hasta = i + 1;
    else tramos.push({ horas, desde: i + 1, hasta: i + 1 });
  });
  if (tramos.length === 0) return t('contenido.sinPoner');
  return tramos
    .map(({ horas, desde, hasta }) => {
      const dias = desde === hasta ? [desde] : [desde, hasta];
      return `${dias.map(diaDeLaSemana).join('–')} ${horas}`;
    })
    .join(' · ');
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
    case 'mes':
      return escrituraDelCalendario(idioma).mes(mesDe(`${valor.mes}-01`));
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
    case 'jornadas':
      return jornadasLegibles(t, idioma, valor.jornadas);
    case 'repeticion':
      return repeticionLegible(t, idioma, valor.repeticion, valor.fecha);
    case 'antelacion':
      return antelacionLegible(t, valor.minutos);
    case 'pasos':
      return valor.pasos
        .map(({ texto, hecho, dia }) =>
          conDetalle(t, hecho ? t('contenido.pasoHecho', { texto }) : texto, [
            dia === undefined ? '' : fechaLegible(dia, idioma),
          ]),
        )
        .join(' · ');
    case 'minutos':
      return enMinutos(t, valor.minutos);
    case 'bloques':
      return valor.bloques
        .map((bloque) =>
          conDetalle(t, nombreDelBloque(t, bloque), [
            ...bloque.pasajes.map((uno) => referenciaLegible(t, uno)),
            enMinutos(t, bloque.minutos),
          ]),
        )
        .join(' · ');
    case 'respuestas':
      return valor.respuestas
        .map(({ pregunta, texto }) =>
          // Una que esta versión no conozca se enseña sin su pregunta: lo escrito es lo que vale.
          `${t(`predicaciones.estudio.preguntas.${pregunta}`, { defaultValue: '' })} ${texto}`.trim(),
        )
        .join(' · ');
    case 'ensayos':
      return valor.ensayos
        .map(({ fecha, segundos }) =>
          conDetalle(t, fechaLegible(diaDe(fecha), idioma), [
            enMinutos(t, Math.max(1, Math.round(segundos / 60))),
          ]),
        )
        .join(' · ');
    case 'veces':
      return valor.veces
        .map(({ fecha, lugar, minutos, comoFue, cambiaria }) =>
          conDetalle(t, fechaLegible(fecha, idioma), [
            lugar,
            enMinutos(t, minutos),
            comoFue,
            cambiaria,
          ]),
        )
        .join(' · ');
    case 'cumple':
      return cumpleLegible(valor.cumple, idioma);
    case 'dinero':
      return escribirDinero(valor.valor, valor.moneda, idioma, { conCodigo: true });
    case 'registro':
      // Quien enseña dos versiones le pone antes su nombre. Si ya no está, no lo tiene.
      return t('contenido.sinNombre');
    case 'foto':
      return t('contenido.fotoPuesta');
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
  const tipo = t(claveDeQueEs(contenido));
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
