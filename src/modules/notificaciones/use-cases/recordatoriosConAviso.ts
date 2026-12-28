// De una oración o de un propósito, a su recordatorio.
//
// Como con los hábitos, lo que se manda es el identificador y nunca de qué trata: el
// texto lo elige el catálogo cerrado.
import type { Peticion } from '@modules/oracion/models/peticion';
import type { AccionSermon } from '@modules/sermones/models/sermon';
import type { Aviso } from '@shared/services/notificaciones/aviso';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

import { pedidoDeAviso } from '../models/aviso';

export const pedidoDeOracion = (entidadId: string, aviso: Aviso): RecordatorioPedido =>
  pedidoDeAviso({ entidadId, categoria: 'oracion', ruta: 'Oracion' }, aviso);

export const pedidoDeAccion = (entidadId: string, aviso: Aviso): RecordatorioPedido =>
  pedidoDeAviso({ entidadId, categoria: 'sermon', ruta: 'Sermones' }, aviso);

/** De la respondida o archivada ya no se avisa. Si se reactiva, vuelve a sonar. */
export const recordatorioDePeticion = ({
  id,
  estado,
  aviso,
}: Pick<Peticion, 'id' | 'estado' | 'aviso'>): RecordatorioPedido | undefined =>
  estado !== 'active' || aviso === null ? undefined : pedidoDeOracion(id, aviso);

/** De lo que ya está hecho tampoco. */
export const recordatorioDeAccion = ({
  id,
  completadaEn,
  aviso,
}: Pick<AccionSermon, 'id' | 'completadaEn' | 'aviso'>): RecordatorioPedido | undefined =>
  completadaEn !== null || aviso === null ? undefined : pedidoDeAccion(id, aviso);
