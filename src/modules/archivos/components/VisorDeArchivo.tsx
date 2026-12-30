// Un archivo abierto, encima del formulario del que cuelga.
//
// Encima y no en otra pantalla: lo que se estuviera escribiendo sigue debajo.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Emblema } from '@shared/components/Emblema';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { esAudio, esFoto, tamanoLegible, type Archivo } from '../models/archivo';

export interface PropsVisorDeArchivo {
  readonly archivo: Archivo;
  /** La foto entera, cuando ya se ha abierto. Mientras, se ve la miniatura. */
  readonly foto: string | null;
  /** De un audio. */
  readonly reproductor?: ReactNode;
  readonly sinAbrir?: CargaFallida | null;
  readonly alGuardarCopia: () => void;
  readonly guardando?: boolean;
  readonly guardada?: boolean;
  readonly alRetirar: () => void;
  readonly retirando?: boolean;
  /** Clave de i18n de lo último que no se pudo hacer. */
  readonly error?: string | null;
}

export function VisorDeArchivo({
  archivo,
  foto,
  reproductor = null,
  sinAbrir = null,
  alGuardarCopia,
  guardando = false,
  guardada = false,
  alRetirar,
  retirando = false,
  error = null,
}: PropsVisorDeArchivo) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const enPequeno =
    archivo.miniatura.length === 0 ? null : `data:image/jpeg;base64,${archivo.miniatura}`;
  const imagen = foto ?? enPequeno;

  return (
    <View style={{ flex: 1, gap: tema.espaciado.md }}>
      {esFoto(archivo) && imagen !== null ? (
        <View style={{ flex: 1 }}>
          <Image
            source={{ uri: imagen }}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel={t('archivos.tipos.image/jpeg')}
            style={{ width: '100%', height: '100%' }}
          />
        </View>
      ) : (
        // Con la letra grande, un audio y sus botones no caben sin desplazarse.
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: tema.espaciado.sm,
          }}
        >
          <Emblema
            icono={esFoto(archivo) ? 'foto' : esAudio(archivo) ? 'audio' : 'documento'}
            tinte="neutro"
          />
          <Texto nivel="nota" tono="secundario">
            {tamanoLegible(archivo.tamanoBytes, i18n.language)}
          </Texto>
          {reproductor}
        </ScrollView>
      )}

      {sinAbrir === null ? null : <AvisoDeCarga carga={sinAbrir} />}
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      {guardada ? <Aviso clase="hecho" texto={t('archivos.copiaGuardada')} /> : null}

      <View style={{ gap: tema.espaciado.xs }}>
        <Boton
          variante="secundario"
          icono="exportar"
          etiqueta={t('archivos.guardarCopia')}
          onPress={alGuardarCopia}
          cargando={guardando}
        />
        <Texto nivel="nota" tono="tenue" style={{ textAlign: 'center' }}>
          {t('archivos.guardarCopiaAviso')}
        </Texto>
        <Boton
          variante="texto"
          destructivo
          etiqueta={t('archivos.retirar')}
          accessibilityHint={t('archivos.retirarAyuda')}
          onPress={alRetirar}
          cargando={retirando}
        />
      </View>
    </View>
  );
}
