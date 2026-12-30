// Por qué un aviso no va a sonar, y el botón que lo arregla. Pieza pura.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDe, diaDesdeHoy } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { CATEGORIAS_QUE_AVISAN } from '@shared/services/notificaciones/politica';

import type { SituacionDeAviso } from '../hooks/useRecordatorios';
import type { DiaSinSitio, PasaDelMaximo } from '../use-cases/maximoAlDia';
import type { AvisosDelFormulario } from './SeccionRecordatorio';

export interface PropsSituacionDelAviso {
  readonly situacion: SituacionDeAviso | null;
  readonly avisos: AvisosDelFormulario;
}

/** Más nombres seguidos ya no se leen. */
const DIAS_QUE_SE_NOMBRAN = 3;

/** «los lunes, el 15 de octubre y algún día más». */
function useNombrarDias(): (dias: readonly DiaSinSitio[]) => string {
  const { t, i18n } = useTranslation();
  const hoy = diaDe(new Date().toISOString());
  const nombre = (dia: DiaSinSitio): string => {
    if ('cada' in dia) return t(`recordatorio.maximo.cada.${dia.cada}`);
    const visto = diaDesdeHoy(dia.fecha, i18n.language, hoy);
    return t(
      `recordatorio.maximo.dia.${visto.cual}`,
      visto.cual === 'otro' ? { dia: visto.escrito } : {},
    );
  };
  return (dias) =>
    enumerar(
      [
        ...dias.slice(0, DIAS_QUE_SE_NOMBRAN).map(nombre),
        ...(dias.length > DIAS_QUE_SE_NOMBRAN ? [t('recordatorio.maximo.algunoMas')] : []),
      ],
      i18n.language,
    );
}

export function SituacionDelAviso({ situacion, avisos }: PropsSituacionDelAviso) {
  const { t } = useTranslation();
  const hora = useHoraLegible();
  const nombrarDias = useNombrarDias();
  const tipoApagado = CATEGORIAS_QUE_AVISAN.find((tipo) => situacion === `apagados_${tipo}`);
  const conElMaximo = ({ quien, dias }: PasaDelMaximo): string => {
    const { maximo } = avisos;
    if (maximo === 0) return t('recordatorio.maximo.ninguno');
    return dias === null
      ? t(`recordatorio.maximo.${quien}`, { maximo })
      : t(`recordatorio.maximo.${quien}AlgunosDias`, { maximo, dias: nombrarDias(dias) });
  };
  const delMaximo = typeof situacion === 'object' && situacion !== null;

  return (
    <>
      {situacion === null ? null : (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {typeof situacion === 'object'
            ? conElMaximo(situacion)
            : t(`recordatorio.situacion.${situacion}`, {
                desde: hora(avisos.silencio.desde),
                hasta: hora(avisos.silencio.hasta),
              })}
        </Texto>
      )}
      {delMaximo && avisos.maximo > 0 ? (
        <Texto nivel="nota" tono="tenue">
          {t('recordatorio.maximo.juntos')}
        </Texto>
      ) : null}

      {situacion === 'apagados' ? (
        <Boton
          variante="secundario"
          etiqueta={t('recordatorio.encender')}
          onPress={() => avisos.alEncender()}
        />
      ) : null}
      {tipoApagado === undefined ? null : (
        <Boton
          variante="secundario"
          etiqueta={t('recordatorio.encenderTipo')}
          onPress={() => avisos.alEncender(tipoApagado)}
        />
      )}
      {(delMaximo || situacion === 'silencio') && avisos.alIrAAvisos !== undefined ? (
        <Boton
          variante="secundario"
          etiqueta={t(delMaximo ? 'recordatorio.cambiarMaximo' : 'recordatorio.cambiarSilencio')}
          onPress={avisos.alIrAAvisos}
        />
      ) : null}
      {avisos.error === null ? null : (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {t(avisos.error)}
        </Texto>
      )}
      {situacion === 'denegado' ? (
        <Boton
          variante="secundario"
          etiqueta={t('recordatorio.abrirAjustes')}
          onPress={avisos.alAbrirAjustes}
        />
      ) : null}
    </>
  );
}
