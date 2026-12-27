// Lo que hay dentro de un registro cualquiera, para poder reconocerlo.
//
// Lo comparten los cambios por decidir y la papelera. No sabe de tipos: pinta
// una descripción ya hecha.
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { fechaLegible } from '@shared/i18n/fechas';
import type { Dato, Descripcion } from '@shared/services/contenido/describirContenido';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

/** «Categoría: Familia», en el idioma de la persona. */
export function textoDelDato(t: TFunction, idioma: string, { campo, valor }: Dato): string {
  const leido =
    valor.clase === 'literal'
      ? valor.texto
      : valor.clase === 'fecha'
        ? fechaLegible(valor.dia, idioma)
        : valor.clase === 'vacio'
          ? t('contenido.sinPoner')
          : t(valor.clave, { defaultValue: valor.siFalta });
  return t('contenido.dato', { campo: t(`contenido.campos.${campo}`), valor: leido });
}

export interface PropsContenidoDescrito {
  readonly contenido: Descripcion;
  readonly datos: readonly Dato[];
}

export function ContenidoDescrito({ contenido, datos }: PropsContenidoDescrito) {
  const { t, i18n } = useTranslation();
  const tema = useTema();

  if (!contenido.legible) {
    return (
      <Texto nivel="texto" tono="secundario">
        {t('contenido.ilegible')}
      </Texto>
    );
  }

  return (
    <View style={{ gap: tema.espaciado.xs }}>
      {contenido.titulo === '' ? null : <Texto nivel="subtitulo">{contenido.titulo}</Texto>}
      {contenido.referencia === null ? null : (
        <Texto nivel="nota" tono="secundario">
          {referenciaLegible(t, contenido.referencia)}
        </Texto>
      )}
      {contenido.texto === '' ? null : <Texto nivel="texto">{contenido.texto}</Texto>}
      {contenido.lista.length === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {contenido.lista.join(' · ')}
        </Texto>
      )}
      {datos.map((dato) => (
        <Texto key={dato.campo} nivel="nota" tono="secundario">
          {textoDelDato(t, i18n.language, dato)}
        </Texto>
      ))}
    </View>
  );
}
