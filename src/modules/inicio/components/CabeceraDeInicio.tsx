// Lo primero que se ve: el cielo de esta hora, el día que es, un saludo y la semana, que
// sube por el arco hasta el sol de hoy. En la ladera, lo que ha ido dando.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CosaDeLaSemana, Semana } from '@modules/progreso/models/semana';
import { fraseDeLaSemana } from '@modules/progreso/use-cases/frasesDeLaSemana';
import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import {
  ALTO_DE_CUMBRES,
  Cielo,
  Cumbres,
  deNoche,
  type HoraDelCielo,
} from '@shared/components/dibujos/Horizonte';
import { useHuecos } from '@shared/components/huecos';
import { Icono } from '@shared/components/Icono';
import { Monograma } from '@shared/components/Monograma';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, tipografia } from '@shared/theme/tokens';

import { CifrasDeLaSemana } from './CifrasDeLaSemana';
import { altoDeLaSemana, SemanaEnElCielo } from './SemanaEnElCielo';

/** Con menos alto que esto, el paisaje se comería la pantalla. */
const ALTO_JUSTO = 600;
/** Más estrecha, el día no cabe en un renglón al lado de los botones. */
const ANCHO_JUSTO = 360;
/** Lo que baja el primer día dentro de la ladera. */
const EN_LA_LADERA = 8;
/** Mientras se cuenta, lo que ocuparán las cifras: lo de debajo no salta al llegar. */
const ALTO_DE_CIFRAS = 48;

export interface PropsCabeceraDeInicio {
  /** Ya escritos como se leen. */
  readonly saludo: string;
  readonly fecha: string;
  readonly nombre: string | null;
  readonly hora: HoraDelCielo;
  /**
   * `null` si aún no hay nada que contar, o no se ha podido: queda el paisaje. `undefined`
   * mientras se cuenta: se le guarda el sitio.
   */
  readonly semana: Semana | null | undefined;
  /** Cuánto se mete lo primero en el paisaje. */
  readonly montado: number;
  readonly alBuscar: () => void;
  readonly alAbrirPerfil: () => void;
  readonly alAbrirSemana: () => void;
  readonly alAbrirCifra: (que: CosaDeLaSemana) => void;
}

export function CabeceraDeInicio({
  saludo,
  fecha,
  nombre,
  hora,
  semana,
  montado,
  alBuscar,
  alAbrirPerfil,
  alAbrirSemana,
  alAbrirCifra,
}: PropsCabeceraDeInicio) {
  const { t, i18n } = useTranslation();
  const { escena, espaciado, radios } = useTema();
  const { lateral } = useHuecos();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const justa = height < ALTO_JUSTO;
  const cumbres = justa ? 70 : ALTO_DE_CUMBRES;
  const ladera = escena.montes[deNoche(hora) ? 'noche' : 'dia'][3];
  const dias = semana?.dias ?? [];
  const cifras = semana?.indicadores ?? [];
  const conCifras = semana === undefined || cifras.length > 0;
  const renglon = tipografia.escala.nota.alturaLinea;

  return (
    <View>
      <View style={{ paddingTop: top + AIRE_ARRIBA, paddingHorizontal: lateral }}>
        <Cielo hora={hora} alto={justa ? 156 : 172} horizonte={cumbres * 0.42} />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: espaciado.sm,
            minHeight: AREA_TACTIL_MINIMA,
          }}
        >
          <Texto
            nivel={width < ANCHO_JUSTO ? 'nota' : 'texto'}
            style={{ flex: 1, color: escena.sobre }}
          >
            {fecha}
          </Texto>
          <Pulsable
            onPress={alBuscar}
            accessibilityLabel={t('inicio.buscar')}
            estiloInterior={{
              width: AREA_TACTIL_MINIMA,
              height: AREA_TACTIL_MINIMA,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radios.completo,
              borderWidth: 1,
              borderColor: escena.cristalBorde,
              backgroundColor: escena.cristal,
            }}
          >
            <Icono nombre="buscar" color={escena.sobre} tamano={19} />
          </Pulsable>
          <Pulsable onPress={alAbrirPerfil} accessibilityLabel={t('inicio.abrirPerfil')}>
            <Monograma nombre={nombre} enBlanco />
          </Pulsable>
        </View>
        <Texto
          nivel="tituloPrincipal"
          serif
          accessibilityRole="header"
          style={{ marginTop: justa ? 2 : 8, color: escena.sobre }}
        >
          {saludo}
        </Texto>
        {/* Sin semana se deja su renglón: el sol no sube hasta lo escrito. */}
        <View style={{ marginTop: 2, minHeight: renglon, alignItems: 'flex-start' }}>
          {dias.length === 0 ? null : (
            <Pulsable
              onPress={alAbrirSemana}
              accessibilityLabel={fraseDeLaSemana(t, i18n.language, dias)}
              accessibilityHint={t('inicio.semana.verProgreso')}
              hitSlop={(AREA_TACTIL_MINIMA - renglon) / 2}
            >
              <Texto nivel="nota" style={{ color: escena.sobre }}>
                {/* La flecha va pegada a la última palabra: suelta, bajaría sola. */}
                {`${t('progreso.semana.resumen', {
                  count: dias.filter(({ conAlgo }) => conAlgo).length,
                })}\u00A0\u203A`}
              </Texto>
            </Pulsable>
          )}
        </View>
        {/* El sitio de la semana, que se pinta por delante de las cumbres. */}
        <View style={{ height: altoDeLaSemana(justa) - EN_LA_LADERA + espaciado.xs }} />
      </View>
      <View
        style={{
          paddingHorizontal: lateral,
          paddingTop: conCifras ? espaciado.sm + espaciado.xs : 0,
          // Lo que se monta ya trae su aire por arriba.
          paddingBottom: montado === 0 ? espaciado.sm + espaciado.xs : montado,
          backgroundColor: ladera,
        }}
      >
        <Cumbres hora={hora} alto={cumbres} />
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: EN_LA_LADERA - altoDeLaSemana(justa),
          }}
        >
          <SemanaEnElCielo hora={hora} dias={dias} justa={justa} alPulsar={alAbrirSemana} />
        </View>
        {semana === undefined ? (
          <View style={{ height: ALTO_DE_CIFRAS }} />
        ) : (
          <CifrasDeLaSemana cifras={cifras} alAbrir={alAbrirCifra} />
        )}
      </View>
    </View>
  );
}
