// La política de privacidad y las condiciones de uso, que se leen en el navegador.
//
// Las tiendas piden que se pueda llegar a ellas desde dentro. De la que no tiene dirección no
// se dice nada: nombrar algo que no se puede leer sería peor que callarlo.
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { configuracion } from '@shared/constants/configuracion';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

const DOCUMENTOS = [
  { cual: 'condiciones', icono: 'documento' },
  { cual: 'privacidad', icono: 'privacidad' },
] as const satisfies readonly {
  readonly cual: keyof typeof configuracion.legal;
  readonly icono: NombreIcono;
}[];

/** Los que se pueden leer, y qué pasó si el teléfono no pudo abrir el último. */
function useDocumentos() {
  const { error, intentar } = useIntento();
  const documentos = DOCUMENTOS.flatMap(({ cual, icono }) => {
    const enlace = configuracion.legal[cual];
    if (enlace === null) return [];
    const abrir = () => void intentar(() => Linking.openURL(enlace), 'legal.sinAbrir');
    return [{ cual, icono, abrir }];
  });
  return { documentos, error };
}

/**
 * Lo que se acepta al crear la cuenta. Va antes del botón: se lee antes de pulsarlo, y vale
 * también para Google y Apple, que están más abajo.
 *
 * Los enlaces no van dentro de la frase: ahí son demasiado pequeños para el dedo, y el lector
 * de pantalla la lee de una vez sin decir que se puedan pulsar.
 */
export function AlCrearLaCuenta({ deshabilitado }: { readonly deshabilitado: boolean }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { documentos, error } = useDocumentos();
  if (documentos.length === 0) return null;

  return (
    <View>
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {documentos.map(({ cual }) => t(`legal.${cual}.alCrear`)).join(' ')}
      </Texto>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'center',
          columnGap: espaciado.lg,
        }}
      >
        {documentos.map(({ cual, abrir }) => (
          <Boton
            key={cual}
            compacto
            variante="texto"
            etiqueta={t(`legal.${cual}.titulo`)}
            accessibilityHint={t('legal.enElNavegador')}
            deshabilitado={deshabilitado}
            onPress={abrir}
          />
        ))}
      </View>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </View>
  );
}

/** Para volver a leerlas cuando se quiera. */
export function SeccionLegal() {
  const { t } = useTranslation();
  const { documentos, error } = useDocumentos();
  if (documentos.length === 0) return null;

  return (
    <Seccion titulo={t('legal.titulo')} descripcion={t('legal.enElNavegador')}>
      <GrupoFilas>
        {documentos.map(({ cual, icono, abrir }) => (
          <Fila
            key={cual}
            icono={icono}
            titulo={t(`legal.${cual}.titulo`)}
            detalle={t(`legal.${cual}.detalle`)}
            alPulsar={abrir}
          />
        ))}
      </GrupoFilas>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </Seccion>
  );
}
