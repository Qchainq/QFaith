// Cómo viene un día, sin leer la lista: a qué hora empieza, a qué hora se sale y cuánto queda libre.
//
// El arco es el mismo que recorre el sol en toda la aplicación. En él se marcan los ratos que ya
// tienen algo: se ve de un vistazo si el día está apretado y hacia dónde.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';

import { jornadaDe } from '../../models/organizacion';
import type { Donde } from '../../use-cases/organizar/huecos';
import type { ComoViene } from '../../use-cases/organizar/prepararDia';
import { enMinutos, type Rato } from '../../use-cases/organizar/ratos';
import { useDuracionLegible } from '../organizar/aspecto';

export interface PropsElDiaDeUnVistazo {
  readonly viene: ComoViene;
  readonly dia: string;
  readonly donde: Donde;
}

export function ElDiaDeUnVistazo(props: PropsElDiaDeUnVistazo) {
  return (
    <ProveedorTono tono={props.dia === props.donde.cuando.hoy ? 'azul' : 'marino'}>
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </ProveedorTono>
  );
}

function Dentro({ viene, dia, donde }: PropsElDiaDeUnVistazo) {
  const { t } = useTranslation();
  const { colores, espaciado, radios, tono } = useTema();
  const legible = useHoraLegible();
  const duracion = useDuracionLegible();
  const { primero, hasta, libre, renglones } = viene;
  const cuando = dia === donde.cuando.hoy ? 'hoy' : 'manana';
  const jornada = jornadaDe(donde.horario, dia);
  const datos: readonly (readonly [NombreIcono, string])[] = [
    ...(primero === null || primero.salir === null
      ? []
      : [['lugar', t('agenda.ver.sal', { hora: legible(primero.salir) })] as const]),
    ...(hasta === null || primero === null
      ? []
      : [['ocaso', t('agenda.organizar.manana.hasta', { hora: legible(hasta) })] as const]),
    ...(libre < UN_RATO || primero === null
      ? []
      : [['hoja', t('agenda.organizar.manana.libre', { cuanto: duracion(libre) })] as const]),
  ];
  return (
    <View
      style={{
        padding: espaciado.ml,
        gap: espaciado.md,
        borderRadius: radios.xl,
        backgroundColor: colores.tonos[tono].cabecera,
        boxShadow: colores.sombraTarjeta,
      }}
    >
      <Arco
        ratos={viene.ocupado}
        desde={jornada === null ? DE_DIA.desde : enMinutos(jornada.desde)}
        hasta={jornada === null ? DE_DIA.hasta : enMinutos(jornada.hasta)}
      />
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="tituloSecundario" serif accessibilityRole="header">
          {primero !== null
            ? t(`agenda.organizar.manana.empieza.${cuando}`, { hora: legible(primero.hora) })
            : t(
                `agenda.organizar.manana.${renglones.length > 0 ? 'sinHoras' : jornada === null ? 'descanso' : 'vacio'}.${cuando}`,
              )}
        </Texto>
        <Texto tono="secundario">
          {primero !== null
            ? t('agenda.organizar.manana.con', { titulo: primero.renglon.titulo })
            : t(
                `agenda.organizar.manana.${renglones.length > 0 ? 'sinHoras' : jornada === null ? 'descanso' : 'vacio'}.detalle`,
                { count: renglones.length },
              )}
        </Texto>
      </View>
      {datos.length === 0 ? null : (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            columnGap: espaciado.ml,
            rowGap: espaciado.sm,
          }}
        >
          {datos.map(([icono, texto]) => (
            <View
              key={icono}
              style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}
            >
              <Icono nombre={icono} color={colores.tonos[tono].punto} tamano={16} />
              <Texto nivel="etiqueta" style={{ flexShrink: 1 }}>
                {texto}
              </Texto>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** Lo que dura el arco del día en que se descansa. */
const DE_DIA: Rato = { desde: 8 * 60, hasta: 21 * 60 };
/** Menos de esto no es tiempo libre del que alegrarse. */
const UN_RATO = 30;

const ANCHO = 300;
const RX = 142;
const RY = 66;
const BASE = 74;
/** Lo que se pinta de algo corto: con menos sería un punto. */
const LO_MENOS = 0.02;

function Arco({
  ratos,
  desde,
  hasta,
}: {
  readonly ratos: readonly Rato[];
  readonly desde: number;
  readonly hasta: number;
}) {
  const { colores, tono } = useTema();
  const { linea, punto } = colores.tonos[tono];
  const empieza = Math.min(desde, ...ratos.map((uno) => uno.desde));
  const acaba = Math.max(hasta, ...ratos.map((uno) => uno.hasta));
  const en = (parte: number): string => {
    const angulo = Math.PI * (1 - Math.min(1, Math.max(0, parte)));
    return `${ANCHO / 2 + RX * Math.cos(angulo)} ${BASE - RY * Math.sin(angulo)}`;
  };
  const trazo = (de: number, a: number): string => `M${en(de)} A${RX} ${RY} 0 0 1 ${en(a)}`;
  const parteDe = (minuto: number): number => (minuto - empieza) / (acaba - empieza);
  return (
    <View {...CALLADO}>
      <Svg width="100%" height={BASE + 6} viewBox={`0 0 ${ANCHO} ${BASE + 6}`}>
        <Path d={trazo(0, 1)} stroke={linea} strokeWidth={2} fill="none" strokeLinecap="round" />
        {ratos.map(({ desde: de, hasta: a }, i) => (
          <Path
            key={i}
            d={trazo(parteDe(de), Math.max(parteDe(a), parteDe(de) + LO_MENOS))}
            stroke={punto}
            strokeWidth={6}
            fill="none"
            strokeLinecap="round"
          />
        ))}
      </Svg>
    </View>
  );
}
