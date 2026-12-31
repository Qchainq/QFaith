// Un objetivo en una lista: lo que dice, en qué está, cuándo mirarlo y de quién salió.
//
// Vale para los dos lados: quien acompaña y quien es acompañado ven lo mismo, dicho cada uno
// desde su sitio. Va dentro de un `GrupoFilas`.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { diaEnFrase } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { estaEnPie, type Objetivo } from '../models/registros';
import { InsigniaDeEstado } from './InsigniaDeEstado';

export interface PropsFilaDeObjetivo {
  readonly objetivo: Pick<Objetivo, 'texto' | 'estado' | 'revisar'> &
    Partial<Pick<Objetivo, 'logradoEl'>>;
  /** Donde está el teléfono. */
  readonly hoy: string;
  /** Quién lo propuso, ya traducido: «Lo propuso Marta». Sin decirlo no se pone nada. */
  readonly quien?: string | undefined;
  /** En qué está, si desde ese lado se dice de otra manera. Ya traducido. */
  readonly textoDeEstado?: string | undefined;
  /** Sin esto solo se lee. */
  readonly alPulsar?: (() => void) | undefined;
  /** Debajo, y fuera de lo que se toca: sus botones para contestar, o lo que dijo. */
  readonly children?: ReactNode;
}

export function FilaDeObjetivo({
  objetivo,
  hoy,
  quien,
  textoDeEstado,
  alPulsar,
  children,
}: PropsFilaDeObjetivo) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const cuando = useCuandoMirarlo(objetivo, hoy);
  const estado = textoDeEstado ?? t(`acompanamiento.estados.${objetivo.estado}`);
  const detalles = [cuando, quien].filter((uno) => uno !== undefined && uno !== null);

  const cuerpo = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        minHeight: AREA_TACTIL_MINIMA + espaciado.sm,
        paddingVertical: espaciado.sm + espaciado.xs,
      }}
    >
      <View style={{ flex: 1, gap: espaciado.sm - 2 }}>
        <Texto>{objetivo.texto}</Texto>
        <InsigniaDeEstado estado={objetivo.estado} texto={textoDeEstado} />
        {detalles.map((detalle) => (
          <Texto key={detalle} nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        ))}
      </View>
      {alPulsar === undefined ? null : (
        <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
      )}
    </View>
  );
  return (
    <View>
      {alPulsar === undefined ? (
        cuerpo
      ) : (
        <Pulsable
          onPress={alPulsar}
          accessibilityLabel={objetivo.texto}
          accessibilityHint={[estado, ...detalles].join('. ')}
        >
          {cuerpo}
        </Pulsable>
      )}
      {children === undefined || children === null ? null : (
        <View style={{ gap: espaciado.sm, paddingBottom: espaciado.sm + espaciado.xs }}>
          {children}
        </View>
      )}
    </View>
  );
}

/** El día en que quedaron en mirarlo, o el que se logró. Si ya pasó, no se dice cuánto hace. */
function useCuandoMirarlo(objetivo: PropsFilaDeObjetivo['objetivo'], hoy: string): string | null {
  const { t, i18n } = useTranslation();
  const { estado, revisar, logradoEl = null } = objetivo;
  if (estado === 'logrado') {
    if (logradoEl === null) return null;
    const visto = diaEnFrase(logradoEl, i18n.language, hoy);
    return visto.cual === 'otro'
      ? t('calendario.eseDia', { dia: visto.escrito })
      : t(`calendario.desdeHoy.${visto.cual}`);
  }
  if (revisar === null || !estaEnPie(objetivo)) return null;
  const visto = diaEnFrase(revisar, i18n.language, hoy);
  if (revisar < hoy || visto.cual === 'ayer') return t('acompanamiento.proceso.fila.mirar.ya');
  return visto.cual === 'otro'
    ? t('acompanamiento.proceso.fila.mirar.otro', { dia: visto.escrito })
    : t(`acompanamiento.proceso.fila.mirar.${visto.cual}`);
}
