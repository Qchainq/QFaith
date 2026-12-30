// Una meta: su anillo, cuánto lleva y cómo se llama. Al tocarla se abre.
//
// Las que se apuntan a mano llevan su «Hoy sí» en el borde. Es una casilla y no un «más»:
// tocarla otra vez lo quita, y un toque sin querer no deja nada mal apuntado. Si hoy ya cuenta
// por una cita de la agenda, sale marcada y no se toca: apuntar otra vez el mismo rato sobraría.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTono } from '@shared/theme/tokens';

import { loDeHoyEn, type LoDeHoy, type MetaContada } from '../use-cases/avance';
import { fraseEnBreve, frasesDeMeta } from '../use-cases/frases';
import { Anillo } from './Anillo';
import { ASPECTO_DE_META } from './aspecto';

export interface PropsAnilloDeMeta {
  readonly contada: MetaContada;
  /** El día que es, para saber si lo de hoy ya está puesto. */
  readonly hoy: string;
  readonly lado: number;
  /** Lo escrito a la derecha y no debajo: con la letra grande. */
  readonly enFila?: boolean;
  readonly espera?: number;
  readonly alAbrir: () => void;
  /** Pone lo de hoy, o lo quita si ya estaba. */
  readonly alMarcarHoy: () => void;
}

const MARCA = 30;
/** Por fuera del anillo: encima taparía dónde acaba lo que lleva. */
const MARCA_FUERA = 7;

export function AnilloDeMeta({
  contada,
  hoy,
  lado,
  enFila = false,
  espera = 0,
  alAbrir,
  alMarcarHoy,
}: PropsAnilloDeMeta) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { hecho, cuanto, llego } = contada.avance;
  const { icono, tono } = ASPECTO_DE_META[contada.meta.clase];
  const { nombre, avance, paraOir } = frasesDeMeta(t, i18n.language, contada);
  const deHoy = loDeHoyEn(contada, hoy);
  const conAlgo = hecho > 0 || llego;

  return (
    <View style={{ flexGrow: 1 }}>
      <Pulsable
        onPress={alAbrir}
        accessibilityLabel={paraOir}
        estiloInterior={{
          flexDirection: enFila ? 'row' : 'column',
          // En fila, el anillo no baja con lo escrito: iría descolocado con los de al lado.
          alignItems: enFila ? 'flex-start' : 'center',
          gap: enFila ? espaciado.md : espaciado.sm,
        }}
      >
        <Anillo
          lado={lado}
          hecho={hecho}
          cuanto={cuanto}
          llego={llego || contada.estado === 'cumplida'}
          tono={tono}
          icono={icono}
          espera={espera}
        />
        <View
          style={
            enFila
              ? { flex: 1, gap: 2, minHeight: lado, justifyContent: 'center' }
              : { alignSelf: 'stretch', gap: 1 }
          }
        >
          {/* Al lado hay sitio para decirlo entero. La que está por empezar dice solo cuánto se
              quiere, y en letra más pequeña: cabe en un renglón, y aún no hay de qué presumir. */}
          <Texto
            {...(conAlgo
              ? { nivel: 'subtitulo' as const, serif: true }
              : { nivel: 'etiqueta' as const })}
            style={{ textAlign: enFila ? 'left' : 'center' }}
          >
            {enFila && conAlgo ? avance : fraseEnBreve(t, contada)}
          </Texto>
          <Texto
            nivel="nota"
            tono="secundario"
            numberOfLines={3}
            style={{ textAlign: enFila ? 'left' : 'center' }}
          >
            {nombre}
          </Texto>
        </View>
      </Pulsable>
      {deHoy === null ? null : (
        <CasillaDeHoy
          nombre={t('metas.hoySi', { nombre })}
          deHoy={deHoy}
          tono={tono}
          lado={lado}
          enFila={enFila}
          alPulsar={alMarcarHoy}
        />
      )}
    </View>
  );
}

/** En el borde del anillo, abajo a la derecha. */
function CasillaDeHoy({
  nombre,
  deHoy,
  tono,
  lado,
  enFila,
  alPulsar,
}: {
  readonly nombre: string;
  readonly deHoy: LoDeHoy;
  readonly tono: NombreTono;
  /** El del anillo. */
  readonly lado: number;
  /** El anillo está a la izquierda, y no en medio de su columna. */
  readonly enFila: boolean;
  readonly alPulsar: () => void;
}) {
  const { colores, radios } = useTema();
  const sobra = (AREA_TACTIL_MINIMA - MARCA) / 2;
  const { cabecera, sobre } = colores.tonos[tono];
  const puesta = deHoy !== 'porPoner';
  const centrada = {
    width: AREA_TACTIL_MINIMA,
    height: AREA_TACTIL_MINIMA,
    alignItems: 'center',
    justifyContent: 'center',
  } as const;
  const marca = (
    <View
      style={{
        width: MARCA,
        height: MARCA,
        borderRadius: radios.completo,
        alignItems: 'center',
        justifyContent: 'center',
        // El corte con el anillo: del color de lo que hay detrás.
        borderWidth: 3,
        borderColor: colores.fondo,
        backgroundColor: puesta ? cabecera : colores.ficha,
      }}
    >
      <Icono
        nombre={puesta ? 'hecho' : 'anadir'}
        tamano={15}
        color={puesta ? sobre : colores.tintes[tono].color}
      />
    </View>
  );
  return (
    <View
      // La que cuenta sola deja pasar el toque a la meta, que se abre: ahí se apunta otro.
      {...(deHoy === 'sola' ? CALLADO : {})}
      style={{
        ...(deHoy === 'sola' ? { pointerEvents: 'none' } : {}),
        position: 'absolute',
        top: lado - MARCA + MARCA_FUERA - sobra,
        left: enFila ? lado / 2 : '50%',
        marginLeft: lado / 2 - MARCA + MARCA_FUERA - sobra,
      }}
    >
      {deHoy === 'sola' ? (
        <View style={centrada}>{marca}</View>
      ) : (
        <Pulsable
          onPress={alPulsar}
          accessibilityRole="checkbox"
          accessibilityLabel={nombre}
          accessibilityState={{ checked: puesta }}
          estiloInterior={centrada}
        >
          {marca}
        </Pulsable>
      )}
    </View>
  );
}
