// Una cosa del día: a qué hora, qué es y, si se marca, su círculo.
//
// Se marca en el círculo y se abre en lo escrito. Lo hecho no se tacha ni se esconde: se ve
// que está hecho, y ya.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CIRCULO, CirculoDeCasilla } from '@shared/components/Casilla';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { claveDe, type Renglon } from '../models/renglon';
import { deQueHoraAQueHora, TINTE_DE } from './aspecto';

export interface PropsRenglones {
  readonly renglones: readonly Renglon[];
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alMarcar: (renglon: Renglon) => void;
  /** En una lista de tareas el día se dice en el detalle, y no hay columna de horas. */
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
  const { de, titulo, hora, horaFin, lugar, hecho, tramo } = renglon;

  const aQueHora = esSinHora(renglon)
    ? t('agenda.sinHora')
    : (hora ?? (horaFin === null ? t('agenda.todoElDia') : t('agenda.hasta', { hora: horaFin })));
  const detalle = [
    t(`agenda.origen.${de}`),
    cuando?.(renglon) ?? null,
    hora === null || horaFin === null ? null : deQueHoraAQueHora(t, renglon),
    tramo === null ? null : t('agenda.tramo', { ...tramo }),
    lugar === '' ? null : lugar,
  ]
    .filter((uno) => uno !== null)
    .join(' · ');

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pulsable
        onPress={() => alAbrir(renglon)}
        accessibilityLabel={conHoras ? `${aQueHora}, ${titulo}` : titulo}
        accessibilityHint={detalle}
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
          <Texto nivel="nota" tono="secundario" style={{ width: ANCHO_DE_LA_HORA }}>
            {aQueHora}
          </Texto>
        )}
        <View
          style={{
            width: 4,
            alignSelf: 'stretch',
            borderRadius: tema.radios.completo,
            backgroundColor: tema.colores.tintes[TINTE_DE[de]].color,
          }}
        />
        <View style={{ flex: 1 }}>
          <Texto nivel="boton">{titulo}</Texto>
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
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
