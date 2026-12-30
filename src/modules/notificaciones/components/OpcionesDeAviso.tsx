// Si se quiere aviso de un evento, y con cuánto tiempo. Pieza pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuandoSuena, type Cuando } from '../hooks/useCuandoSuena';
import type { SituacionDeAviso } from '../hooks/useRecordatorios';
import type { Antelacion } from '../models/avisoDeEvento';
import type { AvisosDelFormulario } from './SeccionRecordatorio';
import { SituacionDelAviso } from './SituacionDelAviso';

export interface PropsOpcionesDeAviso {
  /** Con las que todavía se llega a tiempo. */
  readonly antelaciones: readonly Antelacion[];
  readonly elegida: Antelacion | null;
  /** Qué día y a qué hora es, con la elegida. */
  readonly cuando: Cuando | null;
  readonly situacion: SituacionDeAviso | null;
  readonly avisos: AvisosDelFormulario;
  /** Tocar la que está puesta la quita. */
  readonly alElegir: (antelacion: Antelacion | null) => void;
}

export function OpcionesDeAviso({
  antelaciones,
  elegida,
  cuando,
  situacion,
  avisos,
  alElegir,
}: PropsOpcionesDeAviso) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const decirCuando = useCuandoSuena();
  return (
    <View style={{ gap: espaciado.sm }}>
      <Opciones<Antelacion | null>
        titulo={t('iglesia.eventos.aviso.titulo')}
        opcional
        opciones={antelaciones.map((valor) => ({
          valor,
          etiqueta: t(`iglesia.eventos.aviso.${valor}`),
        }))}
        valor={elegida}
        alElegir={(cual) => alElegir(cual === elegida ? null : cual)}
      />
      {situacion === 'porPedir' ? (
        // Antes de tocar nada: el teléfono pregunta en cuanto se elige.
        <Texto nivel="nota" tono="secundario">
          {t('iglesia.eventos.aviso.porPedir')}
        </Texto>
      ) : elegida === null ? null : (
        <SituacionDelAviso situacion={situacion} avisos={avisos} />
      )}
      {cuando === null || situacion !== null ? null : (
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="nota">{decirCuando(cuando)}</Texto>
          <Texto nivel="pie" tono="secundario">
            {t('iglesia.eventos.aviso.privacidad')}
          </Texto>
        </View>
      )}
    </View>
  );
}
