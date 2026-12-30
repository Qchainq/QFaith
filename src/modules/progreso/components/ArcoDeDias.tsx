// Los días en que hubo algo, puestos en el arco del sol. Cuenta los que hubo y no dice nada
// de los que no: un anillo pequeño es un día más, y no una falta (invariante 12).
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useHuecos } from '@shared/components/huecos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { diaYMesCorto } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsArcoDeDias {
  /** Los que se enseñan, en orden y con hoy al final. `null` si son todos los que ha habido. */
  readonly dias: readonly string[] | null;
  readonly conAlgo: ReadonlySet<string>;
}

const ANCHO = 300;
const ALTO = 162;
const CENTRO = { x: ANCHO / 2, y: 152 } as const;
const RADIO = 128;
/** Dónde van el primero y el último: un poco por encima de donde acaba la línea. */
const DESDE = 168;
const HASTA = 12;
const ALTO_DE_INICIAL = 20;
const LETRA_MAXIMA = 1.2;

const enElArco = (grados: number, radio = RADIO) => ({
  x: CENTRO.x + radio * Math.cos((grados * Math.PI) / 180),
  y: CENTRO.y - radio * Math.sin((grados * Math.PI) / 180),
});

export function ArcoDeDias({ dias, conAlgo }: PropsArcoDeDias) {
  const { t, i18n } = useTranslation();
  const { colores } = useTema();
  const { lateral } = useHuecos();
  const { width } = useWindowDimensions();
  const escala = Math.min(1, (width - lateral * 2 - 16) / ANCHO);

  const cuantos = conAlgo.size;
  const pocos = dias !== null && dias.length <= 7;
  const medidas = pocos
    ? { lleno: 12, anillo: 5.5, hoy: 14, halo: 23 }
    : { lleno: 5, anillo: 2.5, hoy: 6.5, halo: 10.5 };
  const { inicialesDeLaSemana, diaEnFrase } = escrituraDelCalendario(i18n.language);
  const iniciales = inicialesDeLaSemana(1);
  const ultimo = dias?.at(-1);

  const puestos = (dias ?? []).map((dia, cual, { length }) => ({
    dia,
    grados: DESDE - (cual * (DESDE - HASTA)) / (length - 1),
    hay: conAlgo.has(dia),
    esHoy: dia === ultimo,
  }));
  const nombreDe = (dia: string): string =>
    dia === ultimo
      ? t('progreso.hoy').toLocaleLowerCase(i18n.language)
      : diaEnFrase(diaDeLaSemanaDe(dia));
  const leido = pocos
    ? t('progreso.diasLeidos', {
        count: cuantos,
        lista: enumerar(
          puestos.flatMap(({ dia, hay }) => (hay ? [nombreDe(dia)] : [])),
          i18n.language,
        ),
      })
    : `${t('progreso.dias', { count: cuantos })} ${t('progreso.conAlgo')}`;

  const sol = enElArco(90);
  return (
    <Superficie relleno="md" estilo={{ alignItems: 'center' }}>
      <View
        accessible
        accessibilityLabel={leido}
        style={{ width: ANCHO * escala, height: ALTO * escala }}
      >
        <View {...CALLADO}>
          <Svg width={ANCHO * escala} height={ALTO * escala} viewBox={`0 0 ${ANCHO} ${ALTO}`}>
            <Path
              d={`M${CENTRO.x - RADIO} ${CENTRO.y} A${RADIO} ${RADIO} 0 0 1 ${CENTRO.x + RADIO} ${CENTRO.y}`}
              stroke={colores.campoBorde}
              strokeOpacity={0.55}
              strokeWidth={1.25}
              fill="none"
            />
            {dias === null ? (
              <>
                <Circle cx={sol.x} cy={sol.y} r={23} fill={colores.tintes.dorado.fondo} />
                <Circle cx={sol.x} cy={sol.y} r={14} fill={colores.doradoVivo} />
              </>
            ) : null}
            {puestos.map(({ dia, grados, hay, esHoy }) => {
              const { x, y } = enElArco(grados);
              return hay ? (
                <Circle
                  key={dia}
                  cx={x}
                  cy={y}
                  // La línea se reparte a los dos lados del borde: por eso va a medio halo.
                  r={esHoy ? (medidas.hoy + medidas.halo) / 2 : medidas.lleno}
                  fill={colores.doradoVivo}
                  stroke={colores.tintes.dorado.fondo}
                  strokeWidth={esHoy ? medidas.halo - medidas.hoy : 0}
                />
              ) : (
                <Circle
                  key={dia}
                  cx={x}
                  cy={y}
                  r={esHoy ? medidas.anillo * 1.5 : medidas.anillo}
                  fill={colores.fondoElevado}
                  stroke={colores.tintes.acento.color}
                  strokeWidth={pocos ? 2 : 1.25}
                />
              );
            })}
          </Svg>
        </View>
        {puestos.map(({ dia, grados, esHoy }, cual) => {
          if (!pocos && !esHoy && cual !== 0) return null;
          const { x, y } = enElArco(grados, esHoy || !pocos ? RADIO - 44 : RADIO - 30);
          return (
            <Texto
              key={dia}
              nivel="pie"
              tono={esHoy ? 'principal' : 'secundario'}
              maxFontSizeMultiplier={LETRA_MAXIMA}
              numberOfLines={1}
              style={{
                position: 'absolute',
                left: x * escala - 32,
                top: (y - ALTO_DE_INICIAL / 2) * escala,
                width: 64,
                textAlign: 'center',
              }}
            >
              {esHoy
                ? t('progreso.hoy')
                : pocos
                  ? iniciales[diaDeLaSemanaDe(dia) - 1]
                  : diaYMesCorto(dia, i18n.language)}
            </Texto>
          );
        })}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 2, alignItems: 'center' }}>
          <Texto nivel="tituloPrincipal" serif maxFontSizeMultiplier={LETRA_MAXIMA}>
            {t('progreso.dias', { count: cuantos })}
          </Texto>
          <Texto nivel="nota" tono="secundario" maxFontSizeMultiplier={LETRA_MAXIMA}>
            {t('progreso.conAlgo')}
          </Texto>
        </View>
      </View>
    </Superficie>
  );
}
