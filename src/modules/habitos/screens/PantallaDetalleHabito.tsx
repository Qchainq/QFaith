// Un hábito por dentro: qué es y los días que se ha hecho.
//
// El calendario es el historial, y se corrige en él. Los días sin anotar no llevan
// marca ninguna ni se cuentan: no haberlo hecho no está mal (invariante 12).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { ComoFue, type PropsComoFue } from '../components/ComoFue';
import { useCadaCuanto } from '../hooks/useCadaCuanto';
import { desdeCuandoSeAnota, type Habito } from '../models/habito';
import { estaTerminado } from '../use-cases/habitosDeHoy';

export interface PropsPantallaDetalleHabito extends Pick<
  PropsComoFue,
  'notas' | 'sinNotas' | 'alEscribir' | 'alVerAntes'
> {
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
  /** En pausa o terminado, lo retoma. */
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
  notas,
  sinNotas,
  alEscribir,
  alVerAntes,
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
  const cadaCuanto = useCadaCuanto();

  // De qué día se ofrece contar algo: el último que se ha tocado, y si no, hoy.
  const [tocado, setTocado] = useState(hoy);

  const { titulo, descripcion, categoria, fechaFin } = habito;
  const terminado = estaTerminado(habito, hoy);
  const enMarcha = habito.activo && !terminado;
  const comoEs = [
    cadaCuanto(habito, enMarcha),
    ...(categoria === null ? [] : [t(`habitos.categorias.${categoria}`)]),
    ...(terminado
      ? [t('habitos.terminado')]
      : habito.activo
        ? fechaFin === null
          ? []
          : [t('habitos.hasta', { fecha: legible(fechaFin) })]
        : [t('habitos.pausado')]),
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
  const elDia = [tocado, hoy].find((dia) => dias.includes(dia)) ?? null;
  return (
    <PantallaBase
      {...comun}
      fallo={fallo}
      botones={[{ icono: 'editar', etiqueta: t('habitos.editar'), alPulsar: alEditar }]}
    >
      <Desplazable separacion="ml">
        {descripcion === '' ? null : <Texto>{descripcion}</Texto>}
        {enMarcha ? (
          // Lo primero, que es a lo que se viene desde el aviso.
          <Superficie relleno="md">
            <Casilla
              etiqueta={t('habitos.hechoHoy')}
              marcada={dias.includes(hoy)}
              alCambiar={() => {
                setTocado(hoy);
                alAlternarDia(hoy);
              }}
            />
          </Superficie>
        ) : null}
        <Calendario
          tarjeta="fuera"
          elegidos={dias}
          empezarEn={hoy}
          hoy={hoy}
          desde={desdeCuandoSeAnota([habito.fechaInicio, hoy, ...dias])}
          hasta={hoy}
          contar={(count) => t('habitos.dias.anotados', { count })}
          alElegir={(dia) => {
            setTocado(dia);
            alAlternarDia(dia);
          }}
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
        <ComoFue
          notas={notas}
          {...(sinNotas === undefined ? {} : { sinNotas })}
          dia={elDia}
          hoy={hoy}
          alEscribir={alEscribir}
          alVerAntes={alVerAntes}
        />
        {alAbrirBiblia === undefined || categoria !== 'lectura' ? null : (
          <Boton
            variante="secundario"
            icono="biblia"
            etiqueta={t('habitos.abrirBiblia')}
            onPress={alAbrirBiblia}
          />
        )}
        <View style={{ gap: espaciado.xs, alignItems: 'center' }}>
          {enMarcha ? null : (
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {terminado
                ? t('habitos.alTerminar', { fecha: legible(fechaFin ?? hoy) })
                : t('habitos.enPausa')}
            </Texto>
          )}
          <Boton
            variante={enMarcha ? 'texto' : 'secundario'}
            etiqueta={t(enMarcha ? 'habitos.pausar' : 'habitos.retomar')}
            deshabilitado={pausando}
            onPress={alPausar}
          />
        </View>
      </Desplazable>
    </PantallaBase>
  );
}
