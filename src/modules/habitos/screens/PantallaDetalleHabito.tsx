// Un hábito por dentro: qué es y los días que se ha hecho.
//
// El calendario es el historial, y se corrige en él. Los días sin anotar no llevan
// marca ninguna ni se cuentan: no haberlo hecho no está mal (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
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
  /** En pausa, lo retoma. */
  readonly alPausar: () => void;
  readonly pausando?: boolean;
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
  alPausar,
  pausando = false,
  alVolver,
  alAbrirBiblia,
}: PropsPantallaDetalleHabito) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();

  const { titulo, descripcion, frecuencia, categoria } = habito;
  const comoEs = [
    t(`habitos.frecuencias.${frecuencia}`),
    ...(categoria === null ? [] : [t(`habitos.categorias.${categoria}`)]),
    ...(habito.activo ? [] : [t('habitos.pausado')]),
  ].join(' · ');
  const comun = { titulo, descripcion: comoEs, alVolver };

  if (alReintentar !== undefined) {
    return (
      <PantallaBase {...comun}>
        <ErrorDePantalla alReintentar={alReintentar} />
      </PantallaBase>
    );
  }
  // Sin saber qué días están, tocar uno podría quitarlo creyendo que se pone.
  if (dias === undefined) {
    return <PantallaBase {...comun} mensajeCargando={t('habitos.cargando')} />;
  }

  const primero = dias.at(-1);
  return (
    <PantallaBase
      {...comun}
      fallo={fallo}
      botones={[{ icono: 'editar', etiqueta: t('habitos.editar'), alPulsar: alEditar }]}
    >
      <Desplazable separacion="ml">
        {descripcion === '' ? null : <Texto>{descripcion}</Texto>}
        <Calendario
          tarjeta="fuera"
          elegidos={dias}
          empezarEn={hoy}
          hoy={hoy}
          desde={desdeCuandoSeAnota([habito.fechaInicio, hoy, ...dias])}
          hasta={hoy}
          contar={(count) => t('habitos.dias.anotados', { count })}
          alElegir={alAlternarDia}
        />
        <View style={{ gap: espaciado.xs, alignItems: 'center' }}>
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center', maxWidth: 230 }}>
            {t('habitos.dias.ayuda')}
          </Texto>
          {primero === undefined ? null : (
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('habitos.dias.enTotal', { count: dias.length, fecha: legible(primero) })}
            </Texto>
          )}
        </View>
        {alAbrirBiblia === undefined || categoria !== 'lectura' ? null : (
          <Boton
            variante="secundario"
            icono="biblia"
            etiqueta={t('habitos.abrirBiblia')}
            onPress={alAbrirBiblia}
          />
        )}
        <View style={{ gap: espaciado.xs, alignItems: 'center' }}>
          {habito.activo ? null : (
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('habitos.enPausa')}
            </Texto>
          )}
          <Boton
            variante={habito.activo ? 'texto' : 'secundario'}
            etiqueta={t(habito.activo ? 'habitos.pausar' : 'habitos.retomar')}
            deshabilitado={pausando}
            onPress={alPausar}
          />
        </View>
      </Desplazable>
    </PantallaBase>
  );
}
