// Alguien a quien se ve hoy, o algo que pide atención: un momento para pedir por ello antes.
import { useTranslation } from 'react-i18next';

import { useMarcar } from '@modules/agenda/hooks/useMarcar';
import type { Renglon } from '@modules/agenda/models/renglon';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { DeNoche, Frase, type EnElRecorrido } from '@shared/components/DeNoche';
import type { Acompana, Atiende } from '../models/camino';

export interface PropsPasoAtiende extends EnElRecorrido {
  readonly paso: Acompana | Atiende;
  readonly alSeguir: () => void;
  readonly alSaltar: () => void;
  readonly alAbrirPersona: (id: string) => void;
  readonly alAbrirDelDia: (renglon: Renglon) => void;
}

/** De qué se pide, según lo que sea. */
function porQuien({ de }: Renglon): 'tarea' | 'conOtros' | 'ensenar' | 'otro' {
  if (de === 'tarea' || de === 'paso' || de === 'sermon') return 'tarea';
  if (de === 'predicacion' || de === 'ensenanza') return 'ensenar';
  return de === 'cita' || de === 'iglesia' ? 'conOtros' : 'otro';
}

export function PasoAtiende({
  paso,
  numero,
  total,
  alSeguir,
  alSaltar,
  alAbrirPersona,
  alAbrirDelDia,
  ...salidas
}: PropsPasoAtiende) {
  const { t } = useTranslation();
  const { escena } = useTema();
  const legible = useHoraLegible();
  const { marcar, fallo } = useMarcar();
  const { clave, renglon } = paso;
  const { titulo, hora, horaFin, lugar, deQue } = renglon;
  const conQuien = paso.que === 'acompana' ? paso.persona : null;
  const cuando =
    hora === null
      ? ''
      : [hora, horaFin].flatMap((una) => (una === null ? [] : [legible(una)])).join('–');
  const datos = [conQuien === null ? '' : titulo, cuando, lugar, deQue ?? ''].filter(
    (dato) => dato !== '',
  );
  const abrir = {
    etiqueta: t('camino.recorrido.abrir'),
    alPulsar: () => alAbrirDelDia(renglon),
  };
  return (
    <DeNoche
      {...salidas}
      nombre={t(`camino.pasos.${paso.que}`)}
      paso={{ numero, total }}
      clave={clave}
      fallo={fallo}
      principal={{ etiqueta: t('camino.recorrido.seguir'), alPulsar: alSeguir }}
      otras={
        conQuien !== null
          ? [
              {
                etiqueta: t('camino.recorrido.suFicha'),
                alPulsar: () => alAbrirPersona(conQuien.id),
              },
              abrir,
            ]
          : renglon.hecho === false
            ? [{ etiqueta: t('camino.recorrido.yaEsta'), alPulsar: () => marcar(renglon) }, abrir]
            : [abrir]
      }
      alSaltar={paso.hecho ? undefined : alSaltar}
    >
      <Frase
        titulo={
          conQuien === null ? titulo : t('camino.acompana.titulo', { nombre: conQuien.nombre })
        }
        texto={
          conQuien === null
            ? t(`camino.atiende.${porQuien(renglon)}`)
            : t('camino.acompana.ora', { nombre: conQuien.nombre })
        }
      />
      {datos.length === 0 ? null : (
        <Texto nivel="nota" style={{ textAlign: 'center', color: escena.sobreSecundario }}>
          {datos.join(' · ')}
        </Texto>
      )}
    </DeNoche>
  );
}
