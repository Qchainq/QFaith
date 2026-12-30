// Lo que la iglesia ha anunciado, y todavía no ha pasado.
import { useTranslation } from 'react-i18next';

import { CajaPunteada } from '@shared/components/CajaPunteada';
import { NotaPrivada } from '@shared/components/NotaPrivada';

import type { Evento } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';
import { TarjetaDeEvento, type PropsTarjetaDeEvento } from './TarjetaDeEvento';

export interface PropsEventosDeIglesia extends Pick<PropsTarjetaDeEvento, 'alAbrir' | 'avisoDe'> {
  /** Los de después del próximo, que está arriba. */
  readonly eventos: readonly Evento[];
  /** Hay alguno, aunque aquí debajo no quede ninguno. */
  readonly hayMas: boolean;
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
}

export function EventosDeIglesia({
  eventos,
  hayMas,
  trabajando,
  alHacer,
  alAbrir,
  avisoDe,
}: PropsEventosDeIglesia) {
  const { t } = useTranslation();
  return (
    <>
      {eventos.map((evento) => (
        <TarjetaDeEvento
          key={evento.id}
          evento={evento}
          conDescripcion
          trabajando={trabajando}
          alHacer={alHacer}
          alAbrir={alAbrir}
          avisoDe={avisoDe}
        />
      ))}
      <CajaPunteada
        texto={t(hayMas ? 'iglesia.eventos.masAdelante' : 'iglesia.eventos.sinEventos')}
      />
      {hayMas ? <NotaPrivada icono="calendario" texto={t('iglesia.eventos.enTuAgenda')} /> : null}
    </>
  );
}
