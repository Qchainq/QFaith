// Los eventos, para quien los pone: lo que se escribe de ellos y cómo se manda.
//
// Los días y las horas se escriben como en la agenda, donde esté el teléfono. Lo que se manda es
// un instante. Los de «cada semana» los reparte el servidor, a la misma hora de la iglesia.
import { esDia, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';
import { aMinutoDelDia, instanteDe, leerHora } from '@shared/services/notificaciones/programacion';
import {
  DIAS_CON_LISTA,
  type DatosDeEvento,
  type EventoDeIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { FormularioEvento } from '../models/organizar';
import { exigirTexto, noVale, oNada } from './loQueSeEscribe';

/** De un último día sin hora, hasta que acabe. */
const FIN_DEL_DIA = '23:59';

export function formularioDeEvento(
  id: string,
  evento: EventoDeIglesia | undefined,
  grupoId: string | null = null,
): FormularioEvento {
  if (evento === undefined) {
    return {
      id,
      titulo: '',
      fecha: '',
      hora: '',
      fechaFin: '',
      horaFin: '',
      lugar: '',
      descripcion: '',
      grupoId,
      hayQueApuntarse: false,
      plazas: null,
      semanas: 1,
    };
  }
  const fecha = diaDe(evento.comienzaEn);
  const hora = horaDe(evento.comienzaEn);
  const ultimo = evento.terminaEn === null ? fecha : diaDe(evento.terminaEn);
  const horaFin = evento.terminaEn === null ? '' : horaDe(evento.terminaEn);
  // De diez de la noche a dos de la mañana es una noche, y no dos días.
  const esUnaNoche = ultimo === moverDia(fecha, 1) && horaFin <= hora;
  const variosDias = ultimo > fecha && !esUnaNoche;
  return {
    id,
    titulo: evento.titulo,
    fecha,
    hora,
    fechaFin: variosDias ? ultimo : '',
    horaFin: variosDias && horaFin === FIN_DEL_DIA ? '' : horaFin,
    lugar: evento.lugar ?? '',
    descripcion: evento.descripcion ?? '',
    grupoId: evento.grupoId,
    // Con plazas contadas hay que apuntarse, se haya dicho o no.
    hayQueApuntarse: evento.requiereInscripcion || evento.aforo !== null,
    plazas: evento.aforo,
    semanas: 1,
  };
}

const instante = (dia: string, hora: string): string =>
  instanteDe(dia, aMinutoDelDia(hora) ?? 0).toISOString();

function cuandoAcaba({ fecha, fechaFin, horaFin: escrita }: FormularioEvento, hora: string) {
  const horaFin = escrita.trim() === '' ? null : leerHora(escrita);
  if (horaFin === null && escrita.trim() !== '') {
    throw noVale('iglesia.organizar.errores.horaMal');
  }
  if (fechaFin !== '' && fechaFin > fecha) return instante(fechaFin, horaFin ?? FIN_DEL_DIA);
  if (horaFin === null) return null;
  // Si acaba antes de la hora a la que empieza, es que acaba al día siguiente.
  return instante(horaFin <= hora ? moverDia(fecha, 1) : fecha, horaFin);
}

export function eventoQueSeGuarda(escrito: FormularioEvento): DatosDeEvento {
  const titulo = exigirTexto(escrito.titulo, 'iglesia.organizar.errores.faltaTitulo');
  if (!esDia(escrito.fecha)) throw noVale('iglesia.organizar.errores.faltaDia');
  const hora = leerHora(escrito.hora);
  if (hora === null) {
    throw noVale(
      escrito.hora.trim() === ''
        ? 'iglesia.organizar.errores.faltaHora'
        : 'iglesia.organizar.errores.horaMal',
    );
  }
  return {
    titulo,
    descripcion: oNada(escrito.descripcion),
    lugar: oNada(escrito.lugar),
    comienzaEn: instante(escrito.fecha, hora),
    terminaEn: cuandoAcaba(escrito, hora),
    aforo: escrito.hayQueApuntarse ? escrito.plazas : null,
    requiereInscripcion: escrito.hayQueApuntarse,
  };
}

const SEMANA_MS = DIAS_CON_LISTA * 24 * 60 * 60 * 1000;

/** Ya ha acabado. Sin hora de acabar, los de hoy siguen hasta que acabe el día. */
export const yaPaso = (
  { comienzaEn, terminaEn }: Pick<DatosDeEvento, 'comienzaEn' | 'terminaEn'>,
  ahora: Date,
): boolean =>
  terminaEn === null
    ? diaDe(comienzaEn) < diaDe(ahora.toISOString())
    : new Date(terminaEn) <= ahora;

/**
 * Cómo está la lista de quien viene. `antes`: todavía no es el día, y marcar a alguien sería
 * decir que ha venido a lo que no ha empezado. `cerrada`: ya pasó una semana, y no se cambia.
 */
export function comoEstaLaLista(
  { comienzaEn, terminaEn, cancelado }: EventoDeIglesia,
  ahora: Date,
): 'antes' | 'abierta' | 'cerrada' {
  if (cancelado) return 'cerrada';
  if (diaDe(comienzaEn) > diaDe(ahora.toISOString())) return 'antes';
  // Es la cuenta del servidor, que la hace en instantes y no en días.
  return ahora.getTime() < new Date(terminaEn ?? comienzaEn).getTime() + SEMANA_MS
    ? 'abierta'
    : 'cerrada';
}

/** Los que vienen, del más cercano al más lejano, y los que pasaron, al revés. */
export function repartirEventos(
  eventos: readonly EventoDeIglesia[],
  ahora: Date,
): { readonly porVenir: readonly EventoDeIglesia[]; readonly pasados: readonly EventoDeIglesia[] } {
  return {
    porVenir: eventos.filter((uno) => !yaPaso(uno, ahora)),
    pasados: eventos.filter((uno) => yaPaso(uno, ahora)).reverse(),
  };
}

/** Quedan otros de la misma serie después de este. */
export const haySiguientes = (
  evento: EventoDeIglesia,
  eventos: readonly EventoDeIglesia[],
): boolean =>
  evento.serieId !== null &&
  eventos.some(
    (otro) =>
      otro.serieId === evento.serieId &&
      !otro.cancelado &&
      new Date(otro.comienzaEn) > new Date(evento.comienzaEn),
  );
