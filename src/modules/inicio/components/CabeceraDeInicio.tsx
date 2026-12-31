// Lo primero que se ve: el cielo de esta hora, el día que es, un saludo y una frase. Nada más:
// lo que importa empieza justo debajo.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import {
  Astro,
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
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Con menos alto que esto, el paisaje se comería la pantalla. */
const ALTO_JUSTO = 600;
/** Más estrecha, el día no cabe en un renglón al lado de los botones. */
const ANCHO_JUSTO = 360;
const MEDIDAS = {
  normal: { cumbres: 50, cielo: 132, astro: 20 },
  justa: { cumbres: 42, cielo: 118, astro: 17 },
} as const;
/** Lo que asoma el sol por encima de lo más alto de las cumbres, en partes de sí mismo. */
const ASOMA: Readonly<Record<HoraDelCielo, number>> = {
  amanecer: 0.7,
  manana: 1.15,
  mediodia: 1.5,
  atardecer: 0.7,
  anochecer: 1.15,
  noche: 1.5,
};

export interface PropsCabeceraDeInicio {
  /** Ya escritos como se leen. */
  readonly saludo: string;
  readonly fecha: string;
  readonly frase: string;
  readonly nombre: string | null;
  /** La suya, si la ha puesto. Sin ella, su inicial. */
  readonly foto: string | null;
  readonly hora: HoraDelCielo;
  /** Cuánto se mete lo primero en el paisaje. */
  readonly montado: number;
  readonly alBuscar: () => void;
  readonly alAbrirPerfil: () => void;
}

export function CabeceraDeInicio({
  saludo,
  fecha,
  frase,
  nombre,
  foto,
  hora,
  montado,
  alBuscar,
  alAbrirPerfil,
}: PropsCabeceraDeInicio) {
  const { t } = useTranslation();
  const { escena, espaciado, radios } = useTema();
  const { lateral } = useHuecos();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const justa = height < ALTO_JUSTO;
  const { cumbres, cielo, astro } = MEDIDAS[justa ? 'justa' : 'normal'];
  const ladera = escena.montes[deNoche(hora) ? 'noche' : 'dia'][3];

  return (
    <View>
      <View style={{ paddingTop: top + AIRE_ARRIBA, paddingHorizontal: lateral }}>
        <Cielo hora={hora} alto={cielo} horizonte={cumbres * 0.42} />
        {/* Por detrás de las cumbres, y a la derecha: por ahí se abren, y no se escribe. */}
        <Astro
          hora={hora}
          radio={astro}
          style={{
            position: 'absolute',
            right: lateral + astro,
            bottom: cumbres * 0.62 + astro * 2 * (ASOMA[hora] - 1),
          }}
        />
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
            <Monograma nombre={nombre} foto={foto} enBlanco />
          </Pulsable>
        </View>
        <Texto
          nivel="tituloPrincipal"
          serif
          accessibilityRole="header"
          style={{ marginTop: justa ? 0 : 4, color: escena.sobre }}
        >
          {saludo}
        </Texto>
        <Texto
          nivel="nota"
          // Deja libre el lado del sol.
          style={{ marginTop: 2, marginRight: astro * 4, color: escena.sobre }}
        >
          {frase}
        </Texto>
        {/* El sitio de las cumbres, que se pintan desde la ladera, y un respiro: no se escribe
            encima de ellas. */}
        <View style={{ height: cumbres + espaciado.xs }} />
      </View>
      <View
        style={{
          paddingHorizontal: lateral,
          // Lo que se monta ya trae su aire por arriba.
          paddingBottom: montado === 0 ? espaciado.sm + espaciado.xs : montado,
          backgroundColor: ladera,
        }}
      >
        <Cumbres hora={hora} alto={cumbres} />
      </View>
    </View>
  );
}
