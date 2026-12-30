// Las fotos, las notas de voz y los archivos de un registro, dentro de su formulario.
//
// No es una pantalla: un archivo siempre es de algo. Las fotos se ven en pequeño sin
// abrir nada, porque su miniatura viaja con la ficha; lo demás, por su nombre.
import { useTranslation } from 'react-i18next';
import { Image, useWindowDimensions, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Emblema } from '@shared/components/Emblema';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import type { DeDonde } from '@shared/services/storage/selectorDeArchivos';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { esAudio, esFoto, esNotaDeVoz, tamanoLegible, type Archivo } from '../models/archivo';
import { enPalabras } from '../models/notaDeVoz';
import { rotuloDe } from './rotulo';

/** Elegir algo que ya existe, o grabarlo ahora. */
export type FormaDeAnadir = DeDonde | 'voz';

export interface PropsAdjuntos {
  readonly adjuntos: readonly Archivo[];
  readonly sinAdjuntos?: CargaFallida | null;
  readonly alAnadir: (forma: FormaDeAnadir) => void;
  readonly anadiendo?: boolean;
  /** Se está grabando: hasta que termine no se añade otra cosa. */
  readonly ocupado?: boolean;
  /** Clave de i18n de lo último que no se pudo hacer aquí. */
  readonly error?: string | null;
  readonly alAbrir: (id: string) => void;
  /** En una hoja: se añaden desde la barra de abajo, y aquí solo está lo puesto. */
  readonly enLaHoja?: boolean;
}

export const ORIGENES: readonly {
  readonly deDonde: FormaDeAnadir;
  readonly icono: NombreIcono;
}[] = [
  { deDonde: 'fotos', icono: 'foto' },
  { deDonde: 'camara', icono: 'camara' },
  { deDonde: 'voz', icono: 'grabar' },
  { deDonde: 'documento', icono: 'adjuntar' },
];

/** Por debajo de esto, el nombre de un botón no cabe entero en su cuarto de línea. */
const COLUMNA_MINIMA = 62;

/** Cuántos botones van en cada línea. */
export function botonesPorLinea(ancho: number, separacion: number, fontScale: number): 4 | 2 {
  return (ancho - separacion * 3) / 4 / Math.max(1, fontScale) < COLUMNA_MINIMA ? 2 : 4;
}

export function Adjuntos({
  adjuntos,
  sinAdjuntos = null,
  alAnadir,
  anadiendo = false,
  ocupado = false,
  error = null,
  alAbrir,
  enLaHoja = false,
}: PropsAdjuntos) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const fotos = adjuntos.filter(esFoto);
  const otros = adjuntos.filter((archivo) => !esFoto(archivo));
  const inactivos = anadiendo || ocupado;
  const { width, height, fontScale } = useWindowDimensions();
  const porLinea = botonesPorLinea(
    medidaDe(width, height).anchoDeContenido,
    tema.espaciado.sm,
    fontScale,
  );

  const puesto = (
    <>
      {sinAdjuntos === null ? null : <AvisoDeCarga carga={sinAdjuntos} />}

      {fotos.length === 0 ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
          {fotos.map((foto) => (
            <Pulsable
              key={foto.id}
              onPress={() => alAbrir(foto.id)}
              accessibilityLabel={rotuloDe(t, foto, adjuntos)}
              accessibilityHint={t('archivos.verGrande')}
              estilo={{ width: '31%' }}
              estiloInterior={{
                aspectRatio: 1,
                borderRadius: tema.radios.md,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: tema.colores.tintes.neutro.fondo,
              }}
            >
              {foto.miniatura.length === 0 ? (
                <Emblema icono="foto" tinte="neutro" tamano="pequeno" />
              ) : (
                <Image
                  source={{ uri: `data:image/jpeg;base64,${foto.miniatura}` }}
                  style={{ width: '100%', height: '100%' }}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
              )}
            </Pulsable>
          ))}
        </View>
      )}

      {otros.length === 0 ? null : (
        <GrupoFilas>
          {otros.map((archivo) => (
            <Fila
              key={archivo.id}
              icono={esAudio(archivo) ? 'audio' : 'documento'}
              tinte="neutro"
              titulo={rotuloDe(t, archivo, adjuntos)}
              detalle={
                esNotaDeVoz(archivo)
                  ? enPalabras(t, archivo.segundos)
                  : tamanoLegible(archivo.tamanoBytes, i18n.language)
              }
              alPulsar={() => alAbrir(archivo.id)}
            />
          ))}
        </GrupoFilas>
      )}
    </>
  );
  const alAnadirlos = (
    <>
      {anadiendo ? (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {t('archivos.anadiendo')}
        </Texto>
      ) : null}
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </>
  );
  if (enLaHoja) {
    const hayAlgo = adjuntos.length > 0 || sinAdjuntos !== null || anadiendo || error !== null;
    return hayAlgo ? (
      <View style={{ gap: tema.espaciado.md }}>
        {puesto}
        {alAnadirlos}
      </View>
    ) : null;
  }

  return (
    <View style={{ gap: tema.espaciado.sm }}>
      <Rotulo texto={t('archivos.titulo')} opcional />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
        {ORIGENES.map(({ deDonde, icono }) => (
          <Pulsable
            key={deDonde}
            onPress={() => alAnadir(deDonde)}
            disabled={inactivos}
            accessibilityLabel={t(`archivos.origen.${deDonde}`)}
            accessibilityState={{ disabled: inactivos, busy: inactivos }}
            // Crece hasta llenar la línea: lo que se le pide es solo que no quepa otro.
            estilo={{ flexGrow: 1, flexBasis: porLinea === 4 ? 0 : '40%' }}
            estiloInterior={{
              minHeight: 70,
              alignItems: 'center',
              justifyContent: 'center',
              gap: tema.espaciado.xs + 2,
              paddingVertical: tema.espaciado.sm + tema.espaciado.xs,
              paddingHorizontal: tema.espaciado.xs,
              borderRadius: tema.radios.lg - 4,
              backgroundColor: tema.colores.fondoElevado,
              boxShadow: tema.colores.sombraTarjeta,
              opacity: inactivos ? 0.5 : 1,
            }}
          >
            <Icono
              nombre={icono}
              color={tema.tono === 'dorado' ? tema.colores.doradoContorno : tema.colores.acento}
              tamano={20}
            />
            <Texto nivel="etiqueta" style={{ textAlign: 'center' }}>
              {t(`archivos.deDonde.${deDonde}`)}
            </Texto>
          </Pulsable>
        ))}
      </View>
      {puesto}
      {alAnadirlos}
    </View>
  );
}
