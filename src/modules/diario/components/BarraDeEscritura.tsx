// Lo que se puede hacer mientras se escribe, siempre a la vista: poner una foto, grabar una
// nota de voz, decir de qué sermón se habla y ver quién va a poder leerlo.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { ORIGENES } from '@modules/archivos/components/Adjuntos';
import type { AdjuntosDelFormulario } from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsBarraDeEscritura {
  readonly adjuntos?: Pick<AdjuntosDelFormulario, 'alAnadir' | 'anadiendo'> | undefined;
  /** Sin él, ya hay uno puesto. */
  readonly alEnlazarSermon?: (() => void) | undefined;
  readonly enArca: boolean;
  readonly arcaAbierta: boolean;
  readonly alVerArca: () => void;
}

/** Lo que ocupa cada letra puesta en dos renglones, y lo que rodea al texto. */
const POR_LETRA = 2.9;
const CANDADO = 14;

/**
 * Si quién puede leerlo cabe escrito al lado de los botones. Si no, se queda el candado
 * solo: se sigue pudiendo tocar, y el lector de pantalla lo dice igual.
 */
export function cabeEscrito(sitio: number, texto: string, fontScale: number): boolean {
  return sitio / fontScale >= texto.length * POR_LETRA;
}

export function BarraDeEscritura({
  adjuntos,
  alEnlazarSermon,
  enArca,
  arcaAbierta,
  alVerArca,
}: PropsBarraDeEscritura) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const quienLoLee = t(enArca ? 'diario.enElArca' : 'diario.soloTu');
  const botones =
    (adjuntos === undefined ? 0 : ORIGENES.length) + (alEnlazarSermon === undefined ? 0 : 1);
  const escrito = cabeEscrito(
    medidaDe(width, height).anchoDeContenido -
      botones * AREA_TACTIL_MINIMA -
      espaciado.xs * 5 -
      CANDADO,
    quienLoLee,
    fontScale,
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 56,
        paddingHorizontal: escrito ? espaciado.xs : 0,
        borderRadius: radios.xl,
        backgroundColor: colores.ficha,
        boxShadow: colores.sombraFlotante,
      }}
    >
      {adjuntos === undefined
        ? null
        : ORIGENES.map(({ deDonde, icono }) => (
            <Accion
              key={deDonde}
              icono={icono}
              etiqueta={t(`archivos.origen.${deDonde}`)}
              inactiva={adjuntos.anadiendo}
              alPulsar={() => adjuntos.alAnadir(deDonde)}
            />
          ))}
      {alEnlazarSermon === undefined ? null : (
        <Accion
          // Un micrófono, que es el de los sermones, aquí ya es el de grabar.
          icono="predicacion"
          etiqueta={t('sermones.enlace.enlazar')}
          alPulsar={alEnlazarSermon}
        />
      )}
      <Pulsable
        onPress={alVerArca}
        accessibilityLabel={t(enArca ? 'arca.enLista' : 'diario.soloTu')}
        accessibilityHint={t('arca.ver')}
        accessibilityState={{ expanded: arcaAbierta }}
        estilo={{ flex: 1 }}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: escrito ? 'flex-end' : 'center',
          gap: espaciado.xs,
          paddingHorizontal: escrito ? espaciado.xs : 0,
        }}
      >
        <Icono
          nombre={enArca ? 'seguridad' : 'privacidad'}
          color={enArca ? colores.acento : colores.textoSecundario}
          tamano={escrito ? CANDADO : 20}
        />
        {escrito ? (
          <Texto
            nivel="pie"
            tono={enArca ? 'acento' : 'secundario'}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={{ flexShrink: 1 }}
          >
            {quienLoLee}
          </Texto>
        ) : null}
      </Pulsable>
    </View>
  );
}

function Accion({
  icono,
  etiqueta,
  inactiva = false,
  alPulsar,
}: {
  readonly icono: NombreIcono;
  readonly etiqueta: string;
  readonly inactiva?: boolean;
  readonly alPulsar: () => void;
}) {
  const { colores } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={inactiva}
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: inactiva, busy: inactiva }}
      estiloInterior={{
        width: AREA_TACTIL_MINIMA,
        height: AREA_TACTIL_MINIMA,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: inactiva ? 0.45 : 1,
      }}
    >
      <Icono nombre={icono} color={colores.textoPrincipal} tamano={20} />
    </Pulsable>
  );
}
