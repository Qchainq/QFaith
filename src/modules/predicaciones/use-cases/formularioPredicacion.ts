// De lo guardado a lo que se escribe, y de vuelta.
import type { TFunction } from 'i18next';

import { pasajesAlGuardar } from '@modules/biblia/use-cases/enlazarPasajes';
import {
  avisoDePredicacion,
  proximoAvisoDe,
  type PredicacionConAviso,
} from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';
import { ErrorApp } from '@shared/errores/erroresApp';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { leerHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

import type {
  BorradorPredicacion,
  FormularioPredicacion,
  Predicacion,
} from '../models/predicacion';

const PASOS_POR_DEFECTO = ['pasaje', 'estudio', 'idea', 'bosquejo', 'repaso'] as const;

/** Con qué se empieza una nueva. Los pasos se guardan escritos: después son de cada uno. */
export const formularioNuevo = (t: TFunction, dia = ''): FormularioPredicacion => ({
  titulo: '',
  clase: 'predicacion',
  fecha: dia,
  hora: '',
  aviso: null,
  lugar: '',
  pasajes: [],
  pasaje: '',
  idea: '',
  bosquejo: '',
  pasos: PASOS_POR_DEFECTO.map((cual) => ({
    id: generarUuid(),
    texto: t(`predicaciones.pasos.porDefecto.${cual}`),
    hecho: false,
  })),
});

export const formularioDe = (predicacion: Predicacion): FormularioPredicacion => ({
  titulo: predicacion.titulo,
  clase: predicacion.clase,
  fecha: predicacion.fecha ?? '',
  hora: predicacion.hora ?? '',
  aviso: predicacion.aviso,
  lugar: predicacion.lugar,
  pasajes: predicacion.pasajes,
  pasaje: '',
  idea: predicacion.idea,
  bosquejo: predicacion.bosquejo,
  pasos: predicacion.pasos,
});

/** Lo escrito, para guardarlo. Lanza si hay algo a medias que no se sabe qué es. */
export function borradorDe(
  t: TFunction,
  { pasaje, ...valores }: FormularioPredicacion,
): BorradorPredicacion {
  const hora = valores.hora.trim() === '' ? null : leerHora(valores.hora);
  // Sin día la hora no se ve, ni se guarda: no se puede pedir que se corrija.
  if (valores.fecha !== '' && valores.hora.trim() !== '' && hora === null) {
    throw new ErrorApp({
      codigo: 'PREDICACION_INVALIDA',
      categoria: 'validacion',
      claveMensaje: 'agenda.errores.hora',
      puedeReintentarse: false,
    });
  }
  return {
    ...valores,
    fecha: valores.fecha === '' ? null : valores.fecha,
    hora,
    pasajes: pasajesAlGuardar(t, { pasajes: valores.pasajes, pasaje }),
  };
}

export function avisoPedido(
  predicacion: PredicacionConAviso,
  ahora: Date,
): RecordatorioPedido | undefined {
  const { apunte, ruta } = avisoDePredicacion(predicacion);
  return proximoAvisoDe(apunte, ahora, ruta);
}

/** El de lo que hay escrito, o nada mientras no se entienda cuándo es. */
export function avisoDelFormulario(
  { fecha, hora, aviso }: FormularioPredicacion,
  ahora: Date,
): RecordatorioPedido | undefined {
  const leida = hora.trim() === '' ? null : leerHora(hora);
  if (fecha === '' || (hora.trim() !== '' && leida === null)) return undefined;
  return avisoPedido({ id: 'esta', fecha, hora: leida, aviso }, ahora);
}
