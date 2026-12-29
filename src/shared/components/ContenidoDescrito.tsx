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
import { antelacionLegible, repeticionLegible } from '@shared/services/contenido/agenda';
import type {
  Dato,
  Descripcion,
  ValorVisible,
} from '@shared/services/contenido/describirContenido';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

/** Más días seguidos no los lee nadie. */
const DIAS_A_LA_VISTA = 5;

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
    case 'fechas': {
      // Los últimos: son los que se acaban de tocar.
      const escritos = valor.dias
        .slice(-DIAS_A_LA_VISTA)
        .map((dia) => fechaLegible(dia, idioma))
        .join(' · ');
      const mas = valor.dias.length - DIAS_A_LA_VISTA;
      return mas > 0 ? t('contenido.yMas', { count: mas, escritos }) : escritos;
    }
    case 'repeticion':
      return repeticionLegible(t, idioma, valor.repeticion, valor.fecha);
    case 'antelacion':
      return antelacionLegible(t, valor.minutos);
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
