// Los eventos anunciados, y apuntarse a ellos.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaYHoraLegible } from '@shared/i18n/fechas';

import type { Evento } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

export interface PropsEventosDeIglesia {
  readonly eventos: readonly Evento[];
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
}

export function EventosDeIglesia({ eventos, trabajando, alHacer }: PropsEventosDeIglesia) {
  const { t, i18n } = useTranslation();

  return (
    <Seccion titulo={t('iglesia.eventos.titulo')}>
      {eventos.length === 0 ? (
        <Texto nivel="nota" tono="secundario">
          {t('iglesia.eventos.sinEventos')}
        </Texto>
      ) : (
        eventos.map((evento) => (
          <Superficie key={evento.id} relleno="md" separacion="xs">
            <Renglon
              icono="calendario"
              titulo={evento.titulo}
              detalle={[fechaYHoraLegible(evento.comienzaEn, i18n.language), evento.lugar]
                .filter(Boolean)
                .join(' · ')}
            />
            <Boton
              variante={evento.inscrito ? 'texto' : 'secundario'}
              etiqueta={
                evento.inscrito ? t('iglesia.eventos.anular') : t('iglesia.eventos.inscribirse')
              }
              onPress={() =>
                alHacer({
                  hacer: evento.inscrito ? 'desapuntarse' : 'apuntarse',
                  eventoId: evento.id,
                })
              }
              deshabilitado={trabajando}
            />
          </Superficie>
        ))
      )}
    </Seccion>
  );
}
