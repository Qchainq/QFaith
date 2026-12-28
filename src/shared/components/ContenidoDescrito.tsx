// Lo que hay dentro de un registro cualquiera, para poder reconocerlo.
//
// Lo comparten los cambios por decidir y la papelera. No sabe de tipos: pinta
// una descripción ya hecha.
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { fechaLegible } from '@shared/i18n/fechas';
import type {
  Dato,
  Descripcion,
  ValorVisible,
} from '@shared/services/contenido/describirContenido';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

/** «Categoría: Familia», en el idioma de la persona. */
export function textoDelDato(t: TFunction, idioma: string, { campo, valor }: Dato): string {
  return t('contenido.dato', {
    campo: t(`contenido.campos.${campo}`),
    valor: valorLegible(t, idioma, valor),
  });
}

function valorLegible(t: TFunction, idioma: string, valor: ValorVisible): string {
  switch (valor.clase) {
    case 'literal':
      return valor.texto;
    case 'fecha':
      return fechaLegible(valor.dia, idioma);
    case 'vacio':
      return t('contenido.sinPoner');
    case 'dias':
      return valor.dias.length === 0
        ? t('recordatorio.cuando.cadaDia')
        : valor.dias.map(escrituraDelCalendario(idioma).diaDeLaSemana).join(', ');
    case 'pasajes':
      return valor.pasajes.map((uno) => referenciaLegible(t, uno)).join(', ');
    case 'clave':
      return t(valor.clave, { defaultValue: valor.siFalta });
  }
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
