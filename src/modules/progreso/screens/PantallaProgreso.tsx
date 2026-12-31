// Lo que se ha ido haciendo, en el Perfil. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import { diaDesdeHoy } from '@shared/i18n/fechas';
import { tituloDeCapitulo } from '@shared/services/contenido/referencia';

import { ArcoDeDias } from '../components/ArcoDeDias';
import { ASPECTO } from '../components/aspecto';
import type { CuentaConNombre } from '../hooks/useLoHecho';
import { diasDelPeriodo, PERIODOS, type CosaHecha, type Periodo } from '../models/progreso';

export interface PropsPantallaProgreso {
  readonly periodo: Periodo;
  /** `undefined` mientras no se sepa. */
  readonly cuentas: readonly CuentaConNombre[] | undefined;
  readonly dias: ReadonlySet<string> | undefined;
  readonly hoy: string;
  /** Si no se ha podido leer. */
  readonly alReintentar?: (() => void) | undefined;
  readonly alElegir: (periodo: Periodo) => void;
  /** Al módulo donde vive. */
  readonly alAbrir: (que: CosaHecha) => void;
  /** Lo que se propone, al lado de lo que ha hecho. */
  readonly alVerMetas?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaProgreso({
  periodo,
  cuentas,
  dias,
  hoy,
  alReintentar,
  alElegir,
  alAbrir,
  alVerMetas,
  alVolver,
}: PropsPantallaProgreso) {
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
    <PantallaBase
      titulo={t('progreso.titulo')}
      descripcion={t('progreso.descripcion')}
      conCandado
      // El arco es el de los días.
      sinArco
      alVolver={alVolver}
      bajoElTitulo={
        <Segmentos
          nombre={t('progreso.periodo')}
          opciones={PERIODOS.map((valor) => ({
            valor,
            etiqueta: t(`progreso.periodos.${valor}`),
          }))}
          valor={periodo}
          alElegir={alElegir}
        />
      }
    >
      {alReintentar === undefined ? (
        <Desplazable separacion="md">
          {cuentas === undefined || dias === undefined ? null : cuentas.length === 0 ? (
            <EstadoVacio
              loTuyo
              icono="progreso"
              tinte="oliva"
              mensaje={t(periodo === 'todo' ? 'progreso.vacio' : 'progreso.vacioEnEstosDias')}
            />
          ) : (
            <>
              <ArcoDeDias
                dias={periodo === 'todo' ? null : diasDelPeriodo(periodo, hoy)}
                conAlgo={dias}
              />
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
            </>
          )}
          {alVerMetas === undefined || cuentas === undefined ? null : (
            <GrupoFilas>
              <Fila
                icono="metas"
                tinte="oliva"
                titulo={t('metas.titulo')}
                detalle={t('metas.enElProgreso')}
                alPulsar={alVerMetas}
              />
            </GrupoFilas>
          )}
        </Desplazable>
      ) : (
        <ErrorDePantalla alReintentar={alReintentar} />
      )}
    </PantallaBase>
  );
}
