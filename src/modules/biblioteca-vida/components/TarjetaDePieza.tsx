// Algo escrito, en una lista: de dónde es, de qué día, cómo empieza y de qué trata.
//
// Tocarla lo abre en su sitio. Los temas son otro botón: se ha podido clasificar mal, y
// corregirlo tiene que estar donde se ve.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Insignia } from '@shared/components/Insignia';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { ASPECTO_DE_CONTENIDO } from '@shared/components/aspectoDeContenido';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { TIPO_DEL_ORIGINAL, type Origen, type Pieza } from '../models/biblioteca';
import { ASPECTO_DE_TEMA } from './TarjetaDeTema';

/** Lo que se enseña de una pieza, ya abierta y en palabras. */
export interface Linea {
  readonly titulo: string;
  /** Cómo sigue. Vacío si el título ya lo dice todo. */
  readonly fragmento: string;
  /** «Diario, 3 de marzo». */
  readonly donde: string;
}

export interface PropsTarjetaDePieza {
  readonly pieza: Pieza;
  readonly linea: Linea;
  readonly alAbrir?: (() => void) | undefined;
  readonly alCorregir: () => void;
}

export function TarjetaDePieza({ pieza, linea, alAbrir, alCorregir }: PropsTarjetaDePieza) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const temas = pieza.temas.map((tema) => t(`biblioteca.temas.${tema}`));
  return (
    <Superficie relleno="md">
      <LoQueDice {...linea} origen={pieza.origen} alAbrir={alAbrir} />
      <Pulsable
        onPress={alCorregir}
        accessibilityLabel={t('biblioteca.corregir.abrir', { titulo: linea.titulo })}
        accessibilityValue={{ text: temas.join(', ') }}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          // El dedo necesita más sitio que lo escrito: se toma del margen de la tarjeta.
          marginBottom: -espaciado.sm,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          alignContent: 'center',
          gap: espaciado.xs + 2,
        }}
      >
        <Icono nombre="etiqueta" color={colores.textoTenue} tamano={15} />
        {pieza.temas.map((tema, i) => (
          <Insignia key={tema} texto={temas[i] ?? ''} tinte={ASPECTO_DE_TEMA[tema].tinte} />
        ))}
        {temas.length > 0 ? null : (
          <Texto nivel="pie" tono="secundario">
            {t('biblioteca.corregir.poner')}
          </Texto>
        )}
      </Pulsable>
    </Superficie>
  );
}

const RENGLONES = 3;

export interface PropsLoQueDice extends Linea {
  readonly origen: Origen;
  /** Cuánto se lee sin abrirlo. */
  readonly renglones?: number;
  readonly alAbrir?: (() => void) | undefined;
}

/** De dónde es, el título y cómo sigue. Entero se lee en su sitio. */
export function LoQueDice({
  origen,
  titulo,
  fragmento,
  donde,
  renglones = RENGLONES,
  alAbrir,
}: PropsLoQueDice) {
  const { colores, espaciado } = useTema();
  const { icono, tinte } = ASPECTO_DE_CONTENIDO[TIPO_DEL_ORIGINAL[origen]];
  const dentro = (
    <>
      <De icono={icono} color={colores.tintes[tinte].color} donde={donde} />
      <Texto nivel="subtitulo" serif>
        {titulo}
      </Texto>
      {fragmento === '' ? null : (
        <Texto nivel="nota" tono="secundario" numberOfLines={renglones}>
          {fragmento}
        </Texto>
      )}
    </>
  );
  return alAbrir === undefined ? (
    <View style={{ gap: espaciado.xs }}>{dentro}</View>
  ) : (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={titulo}
      accessibilityHint={donde}
      estiloInterior={{ gap: espaciado.xs }}
    >
      {dentro}
    </Pulsable>
  );
}

function De({
  icono,
  color,
  donde,
}: {
  readonly icono: NombreIcono;
  readonly color: string;
  readonly donde: string;
}) {
  const { espaciado } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs + 2 }}>
      <Icono nombre={icono} color={color} tamano={15} />
      <Texto nivel="pie" tono="secundario" style={{ flexShrink: 1 }}>
        {donde}
      </Texto>
    </View>
  );
}
