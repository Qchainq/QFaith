// El recordatorio de algo que no tiene días propios: una oración, un propósito.
//
// Un hábito ya dice cada cuánto se hace, y avisa esos días. Aquí hay que preguntarlo.
import { useTranslation } from 'react-i18next';

import { CampoFecha } from '@shared/components/CampoFecha';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
import { Opciones } from '@shared/components/Opciones';
import type { Aviso } from '@shared/services/notificaciones/aviso';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

import { CUANDO, leerAviso, repeticionDeAviso, type AvisoEscrito } from '../models/aviso';
import { SeccionRecordatorio, type AvisosDelFormulario } from './SeccionRecordatorio';

export interface PropsSeccionAviso {
  readonly escrito: AvisoEscrito;
  /** Lo mismo que se programará al guardar, para decir antes si va a sonar. */
  readonly pedidoDe: (aviso: Aviso) => RecordatorioPedido;
  readonly avisos: AvisosDelFormulario;
  readonly alCambiar: (escrito: AvisoEscrito) => void;
}

export function SeccionAviso({ escrito, pedidoDe, avisos, alCambiar }: PropsSeccionAviso) {
  const { t } = useTranslation();
  const leido = leerAviso(escrito);
  const aviso = typeof leido === 'string' ? undefined : leido;
  const con = (cambio: Partial<AvisoEscrito>): void => alCambiar({ ...escrito, ...cambio });

  return (
    <SeccionRecordatorio
      activo={escrito.activo}
      hora={escrito.hora}
      cuando={
        aviso === undefined ? null : { hora: aviso.hora, repeticion: repeticionDeAviso(aviso) }
      }
      situacion={
        escrito.activo
          ? avisos.situacionDe(aviso === undefined ? undefined : pedidoDe(aviso))
          : null
      }
      avisos={avisos}
      alCambiarActivo={(activo) => con({ activo })}
      alCambiarHora={(hora) => con({ hora })}
    >
      <Opciones
        titulo={t('recordatorio.cuando.titulo')}
        opciones={CUANDO.map((valor) => ({ valor, etiqueta: t(`recordatorio.cuando.${valor}`) }))}
        valor={escrito.cuando}
        alElegir={(cuando) => con({ cuando })}
      />
      {escrito.cuando === 'algunosDias' ? (
        <DiasDeLaSemana
          titulo={t('recordatorio.queDias')}
          elegidos={escrito.dias}
          alElegir={(dias) => con({ dias })}
        />
      ) : null}
      {escrito.cuando === 'unDia' ? (
        <CampoFecha
          etiqueta={t('recordatorio.queDia')}
          valor={escrito.fecha}
          alCambiar={(fecha) => con({ fecha })}
          cuando="porVenir"
        />
      ) : null}
    </SeccionRecordatorio>
  );
}
