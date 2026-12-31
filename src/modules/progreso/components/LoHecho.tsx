// Lo que se ha hecho, una línea por cada cosa. Lleva a donde se hizo.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { diaDesdeHoy } from '@shared/i18n/fechas';
import { tituloDeCapitulo } from '@shared/services/contenido/referencia';

import type { CuentaConNombre } from '../hooks/useLoHecho';
import type { CosaHecha } from '../models/progreso';
import { ASPECTO } from './aspecto';

export interface PropsLoHecho {
  /** Una por lo menos. */
  readonly cuentas: readonly CuentaConNombre[];
  readonly hoy: string;
  /** Al módulo donde vive. */
  readonly alAbrir: (que: CosaHecha) => void;
}

export function LoHecho({ cuentas, hoy, alAbrir }: PropsLoHecho) {
  const { t, i18n } = useTranslation();

  /** Cuál fue lo último, o cuándo si no se puede decir su nombre. */
  const detalleDe = ({ veces, ultimo, ...suyo }: CuentaConNombre): string => {
    const nombre =
      ultimo.capitulo === undefined ? suyo.nombre : tituloDeCapitulo(t, ultimo.capitulo);
    if (nombre !== null) return veces === 1 ? nombre : t('progreso.loUltimo', { nombre });
    const dia = diaDesdeHoy(ultimo.dia, i18n.language, hoy);
    return dia.cual === 'otro'
      ? t('progreso.ultimaVez.otro', { dia: dia.escrito })
      : // Mañana solo puede salir de un reloj que se cambió.
        t(`progreso.ultimaVez.${dia.cual === 'ayer' ? 'ayer' : 'hoy'}`);
  };

  return (
    <GrupoFilas>
      {cuentas.map((cuenta) => (
        <Fila
          key={cuenta.que}
          {...ASPECTO[cuenta.que]}
          titulo={t(`progreso.hecho.${cuenta.que}`, { count: cuenta.veces })}
          detalle={detalleDe(cuenta)}
          alPulsar={() => alAbrir(cuenta.que)}
        />
      ))}
    </GrupoFilas>
  );
}
