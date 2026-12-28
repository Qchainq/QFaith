// Un hábito por dentro: qué es y los días que se ha hecho.
//
// El calendario es el historial, y se corrige en él. Los días sin anotar no llevan
// marca ninguna ni se cuentan: no haberlo hecho no está mal (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { desdeCuandoSeAnota, type Habito } from '../models/habito';

export interface PropsPantallaDetalleHabito {
  readonly habito: Habito;
  /** Del más reciente al más antiguo. `undefined` mientras no se sabe. */
  readonly dias: readonly string[] | undefined;
  readonly hoy: string;
  /** Si no se han podido leer. */
  readonly alReintentar?: (() => void) | undefined;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alAlternarDia: (dia: string) => void;
  readonly alEditar: () => void;
  readonly alVolver: () => void;
  /** Se ofrece en los de lectura. */
  readonly alAbrirBiblia?: (() => void) | undefined;
}

export function PantallaDetalleHabito({
  habito,
  dias,
  hoy,
  alReintentar,
  fallo = null,
  alAlternarDia,
  alEditar,
  alVolver,
  alAbrirBiblia,
}: PropsPantallaDetalleHabito) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();

  if (alReintentar !== undefined) {
    return (
      <PantallaBase titulo={t('habitos.detalle')} alVolver={alVolver}>
        <ErrorDePantalla alReintentar={alReintentar} />
      </PantallaBase>
    );
  }
  // Sin saber qué días están, tocar uno podría quitarlo creyendo que se pone.
  if (dias === undefined) {
    return (
      <PantallaBase
        titulo={t('habitos.detalle')}
        alVolver={alVolver}
        mensajeCargando={t('habitos.cargando')}
      />
    );
  }

  const primero = dias.at(-1);
  const comoEs = [
    t(`habitos.frecuencias.${habito.frecuencia}`),
    ...(habito.categoria === null ? [] : [t(`habitos.categorias.${habito.categoria}`)]),
    ...(habito.activo ? [] : [t('habitos.pausado')]),
  ];

  return (
    <PantallaBase titulo={t('habitos.detalle')} alVolver={alVolver} fallo={fallo}>
      <Desplazable separacion="lg">
        <Superficie separacion="md">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.md }}>
            <Emblema icono="habitos" tinte="oliva" />
            <View style={{ flex: 1 }}>
              <Texto nivel="subtitulo">{habito.titulo}</Texto>
              <Texto nivel="nota" tono="secundario">
                {comoEs.join(' · ')}
              </Texto>
            </View>
          </View>
          {habito.descripcion.length === 0 ? null : <Texto>{habito.descripcion}</Texto>}
          {alAbrirBiblia === undefined || habito.categoria !== 'lectura' ? null : (
            <Boton
              variante="secundario"
              icono="biblia"
              etiqueta={t('habitos.abrirBiblia')}
              onPress={alAbrirBiblia}
            />
          )}
          <Boton variante="secundario" etiqueta={t('habitos.editar')} onPress={alEditar} />
        </Superficie>

        <Seccion titulo={t('habitos.dias.titulo')} descripcion={t('habitos.dias.ayuda')}>
          <Calendario
            tinte="oliva"
            elegidos={dias}
            empezarEn={hoy}
            hoy={hoy}
            desde={desdeCuandoSeAnota([habito.fechaInicio, hoy, ...dias])}
            hasta={hoy}
            contar={(count) => t('habitos.dias.anotados', { count })}
            alElegir={alAlternarDia}
          />
          {primero === undefined ? null : (
            <Texto nivel="nota" tono="secundario">
              {t('habitos.dias.enTotal', { count: dias.length, fecha: legible(primero) })}
            </Texto>
          )}
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
