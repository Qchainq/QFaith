// Una cosa del día: a qué hora, qué es y, si se marca, su círculo.
//
// Se marca en el círculo y se abre en lo escrito. Lo hecho no se tacha ni se esconde: se ve
// que está hecho, y ya.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { CIRCULO, CirculoDeCasilla } from '@shared/components/Casilla';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { claveDe, type Renglon } from '../models/renglon';
import { TINTE_DE, useDeQueHoraAQueHora } from './aspecto';

export interface PropsRenglones {
  readonly renglones: readonly Renglon[];
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alMarcar: (renglon: Renglon) => void;
  /** En una lista de tareas se dice para cuándo son, y no hay columna de horas. */
  readonly cuando?: (renglon: Renglon) => string | null;
}

/** Algo por hacer que no es de ninguna hora. */
export const esSinHora = ({ hora, hecho }: Renglon): boolean => hora === null && hecho !== null;

export function Renglones({ renglones, ...resto }: PropsRenglones) {
  // Con una sola hora que decir hay columna para todos, y lo escrito queda alineado.
  const conHoras = resto.cuando === undefined && !renglones.every(esSinHora);
  return (
    <GrupoFilas>
      {renglones.map((renglon) => (
        <RenglonDeAgenda key={claveDe(renglon)} renglon={renglon} conHoras={conHoras} {...resto} />
      ))}
    </GrupoFilas>
  );
}

/** Cabe «Todo el día» en dos líneas, y las horas de todos quedan alineadas. */
const ANCHO_DE_LA_HORA = 58;
const LETRA_DE_LA_HORA = 1.4;

function RenglonDeAgenda({
  renglon,
  conHoras,
  alAbrir,
  alMarcar,
  cuando,
}: Omit<PropsRenglones, 'renglones'> & {
  readonly renglon: Renglon;
  readonly conHoras: boolean;
}) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useHoraLegible(true);
  const deQueHoraAQueHora = useDeQueHoraAQueHora();
  // La columna crece con las cifras: si no, «20:00» se partiría.
  const letra = Math.min(LETRA_DE_LA_HORA, Math.max(1, useWindowDimensions().fontScale));
  const { de, titulo, hora, horaFin, lugar, encargadaA, hecho, tramo } = renglon;
  const { porTratar, deQue, cancelado } = renglon;

  const aQueHora = esSinHora(renglon)
    ? t('agenda.sinHora')
    : hora === null
      ? horaFin === null
        ? t('agenda.todoElDia')
        : t('agenda.hasta', { hora: legible(horaFin) })
      : legible(hora);
  const detalle = [
    cancelado === true ? t('agenda.cancelado') : null,
    // Entre tareas no hace falta decir que lo es.
    cuando !== undefined && de === 'tarea' ? null : t(`agenda.origen.${de}`),
    deQue ?? null,
    encargadaA === '' ? null : encargadaA,
    cuando?.(renglon) ?? null,
    hora === null || horaFin === null ? null : deQueHoraAQueHora(renglon),
    tramo === null ? null : t('agenda.tramo', { ...tramo }),
    lugar === '' ? null : lugar,
    porTratar === undefined ? null : t('agenda.porTratar', { count: porTratar }),
  ]
    .filter((uno) => uno !== null)
    .join(' · ');

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pulsable
        onPress={() => alAbrir(renglon)}
        accessibilityLabel={conHoras ? `${aQueHora}, ${titulo}` : titulo}
        {...(detalle === '' ? {} : { accessibilityHint: detalle })}
        estilo={{ flex: 1 }}
        estiloInterior={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tema.espaciado.sm + tema.espaciado.xs,
          minHeight: AREA_TACTIL_MINIMA,
          paddingVertical: tema.espaciado.sm + 2,
        }}
      >
        {!conHoras ? null : (
          <Texto
            nivel="nota"
            tono="secundario"
            maxFontSizeMultiplier={LETRA_DE_LA_HORA}
            style={{ width: ANCHO_DE_LA_HORA * letra }}
          >
            {aQueHora}
          </Texto>
        )}
        <View
          style={{
            width: 4,
            alignSelf: 'stretch',
            borderRadius: tema.radios.completo,
            backgroundColor: tema.colores.tintes[TINTE_DE[de]].vivo,
          }}
        />
        <View style={{ flex: 1 }}>
          <Texto nivel="boton">{titulo}</Texto>
          {detalle === '' ? null : (
            <Texto nivel="nota" tono="secundario">
              {detalle}
            </Texto>
          )}
        </View>
      </Pulsable>
      {hecho === null ? null : (
        <Pulsable
          onPress={() => alMarcar(renglon)}
          accessibilityRole="checkbox"
          accessibilityLabel={titulo}
          accessibilityState={{ checked: hecho }}
          estiloInterior={{
            minHeight: AREA_TACTIL_MINIMA,
            // El círculo queda al ras del borde, y se puede tocar también a su izquierda.
            width: CIRCULO + tema.espaciado.md,
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <CirculoDeCasilla marcado={hecho} />
        </Pulsable>
      )}
    </View>
  );
}
