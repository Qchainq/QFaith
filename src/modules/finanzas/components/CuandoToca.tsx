// Qué día toca, cada cuánto vuelve y con cuánto tiempo se avisa. Lo usan los pagos fijos, las cuotas
// de una deuda y lo que se aparta para un ahorro.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SituacionDelAviso } from '@modules/notificaciones/components/SituacionDelAviso';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoHora } from '@shared/components/CampoHora';
import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, esDia } from '@shared/i18n/calendario';
import { antelacionLegible, esquemaHora, type Repeticion } from '@shared/services/contenido/agenda';
import { useTema } from '@shared/theme/ProveedorTema';

import type { AvisoDePago } from '../hooks/useAvisoDePago';
import type { Cuando } from '../models/finanzas';

const CADA_CUANTO = [
  'unaVez',
  'semana',
  'dosSemanas',
  'mes',
  'dosMeses',
  'tresMeses',
  'seisMeses',
  'ano',
] as const;
type CadaCuanto = (typeof CADA_CUANTO)[number];

const MESES: Readonly<Partial<Record<CadaCuanto, number>>> = {
  mes: 1,
  dosMeses: 2,
  tresMeses: 3,
  seisMeses: 6,
};

/** Se dice con lo que se elige, y el día de la semana o del mes sale del de la primera vez. */
export function repeticionDe(cada: CadaCuanto, primera: string): Repeticion | null {
  const una = { intervalo: 1, dias: [], orden: null, hasta: null };
  const meses = MESES[cada];
  if (meses !== undefined) return { ...una, cada: 'mes', intervalo: meses };
  if (cada === 'ano') return { ...una, cada: 'ano' };
  if (cada === 'unaVez') return null;
  return {
    ...una,
    cada: 'semana',
    intervalo: cada === 'dosSemanas' ? 2 : 1,
    dias: [diaDeLaSemanaDe(primera)],
  };
}

/** `null` si es una que aquí no se ofrece. */
export function cadaCuantoEs(repeticion: Repeticion | null): CadaCuanto | null {
  if (repeticion === null) return 'unaVez';
  const { cada, intervalo, dias, orden } = repeticion;
  if (cada === 'mes' && orden === null) {
    return CADA_CUANTO.find((una) => MESES[una] === intervalo) ?? null;
  }
  if (cada === 'semana' && dias.length <= 1 && intervalo <= 2) {
    return intervalo === 2 ? 'dosSemanas' : 'semana';
  }
  return cada === 'ano' && intervalo === 1 ? 'ano' : null;
}

const LA_PRIMERA_DE_TODAS = '2000-01-01';
const DIA = 24 * 60;
const ANTELACIONES: readonly (number | null)[] = [null, 0, DIA, 3 * DIA, 7 * DIA];

/** Uno para empezar: cada mes, ese día, sin aviso. */
export const cadaMesDesde = (primera: string): Cuando => ({
  primera,
  repeticion: repeticionDe('mes', primera),
  aviso: null,
  hora: '09:00',
  saltadas: [],
});

export interface PropsCuandoToca {
  readonly cuando: Cuando;
  readonly alCambiar: (cuando: Cuando) => void;
  /** Ya traducida: «Cuándo se paga», «Próxima cuota». */
  readonly etiqueta: string;
  readonly aviso: AvisoDePago;
  /** Cuánto dura lo dice otra cosa: el número de cuotas. */
  readonly sinFinal?: boolean;
  /** Siempre vuelve: la cuota de una deuda. */
  readonly siempreVuelve?: boolean;
}

export function CuandoToca({
  cuando,
  alCambiar,
  etiqueta,
  aviso: { avisos, situacionDe },
  sinFinal = false,
  siempreVuelve = false,
}: PropsCuandoToca) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { primera, repeticion, aviso } = cuando;
  const cada = cadaCuantoEs(repeticion);
  // La que se va escribiendo no siempre es ya una hora, y no se guarda hasta que lo es.
  const [hora, setHora] = useState(cuando.hora);
  const con = (cambio: Partial<Cuando>): void => alCambiar({ ...cuando, ...cambio });
  const ofrecidas = CADA_CUANTO.filter((una) => una !== 'unaVez' || !siempreVuelve);

  return (
    <View style={{ gap: espaciado.md }}>
      <CampoFecha
        etiqueta={etiqueta}
        valor={primera}
        // Puede haber sido antes de apuntarlo: el arriendo no empieza hoy.
        cuando="porVenir"
        desde={LA_PRIMERA_DE_TODAS}
        obligatoria
        alCambiar={(dia) => {
          if (!esDia(dia)) return;
          const hasta = repeticion?.hasta ?? null;
          const nueva = cada === null || repeticion === null ? repeticion : repeticionDe(cada, dia);
          con({ primera: dia, repeticion: nueva === null ? null : { ...nueva, hasta } });
        }}
      />
      <Opciones<CadaCuanto | 'otra'>
        titulo={t('finanzas.cuando.cadaCuanto')}
        opciones={[...ofrecidas, ...(cada === null ? (['otra'] as const) : [])].map((valor) => ({
          valor,
          etiqueta: t(`finanzas.cuando.${valor}`),
        }))}
        valor={cada ?? 'otra'}
        alElegir={(elegida) => {
          if (elegida === 'otra') return;
          const nueva = repeticionDe(elegida, primera);
          con({
            repeticion: nueva === null ? null : { ...nueva, hasta: repeticion?.hasta ?? null },
          });
        }}
      />
      {repeticion === null || sinFinal ? null : (
        <CampoFecha
          etiqueta={t('finanzas.cuando.hasta')}
          valor={repeticion.hasta ?? ''}
          cuando="porVenir"
          desde={primera}
          opcional
          alCambiar={(dia) =>
            con({ repeticion: { ...repeticion, hasta: dia === '' ? null : dia } })
          }
        />
      )}
      <Opciones<number | null>
        titulo={t('finanzas.cuando.aviso')}
        opciones={[...new Set([...ANTELACIONES, aviso])].map((minutos) => ({
          valor: minutos,
          etiqueta:
            minutos === null
              ? t('finanzas.cuando.sinAviso')
              : minutos === 0
                ? t('finanzas.cuando.eseDia')
                : antelacionLegible(t, minutos),
        }))}
        valor={aviso}
        alElegir={(minutos) => con({ aviso: minutos })}
      />
      {aviso === null ? null : (
        <>
          <CampoHora
            conAyuda
            etiqueta={t('recordatorio.hora')}
            valor={hora}
            alCambiar={(escrita) => {
              setHora(escrita);
              const leida = esquemaHora.safeParse(escrita);
              if (leida.success) con({ hora: leida.data });
            }}
          />
          <SituacionDelAviso situacion={situacionDe(cuando)} avisos={avisos} />
          <Texto nivel="pie" tono="secundario">
            {t('finanzas.cuando.privacidad')}
          </Texto>
        </>
      )}
    </View>
  );
}
