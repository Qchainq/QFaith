// Lo que se ha ido haciendo: la semana contada, y un mes o todo de un vistazo. Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';

import { ArcoDeDias } from '../components/ArcoDeDias';
import { LoHecho } from '../components/LoHecho';
import type { CuentaConNombre } from '../hooks/useLoHecho';
import { diasDelPeriodo, PERIODOS, type CosaHecha, type Periodo } from '../models/progreso';

export interface PropsPantallaProgreso {
  readonly periodo: Periodo;
  /** `undefined` mientras no se sepa. */
  readonly cuentas: readonly CuentaConNombre[] | undefined;
  readonly dias: ReadonlySet<string> | undefined;
  readonly hoy: string;
  /** «Mi semana», que va con todo lo suyo. En los demás periodos no sale. */
  readonly miSemana: ReactNode;
  /** Si no se ha podido leer. */
  readonly alReintentar?: (() => void) | undefined;
  readonly alElegir: (periodo: Periodo) => void;
  /** Al módulo donde vive. */
  readonly alAbrir: (que: CosaHecha) => void;
  /** Lo que se propone, al lado de lo que ha hecho. */
  readonly alVerMetas: () => void;
  readonly alVolver: () => void;
}

export function PantallaProgreso({
  periodo,
  cuentas,
  dias,
  hoy,
  miSemana,
  alReintentar,
  alElegir,
  alAbrir,
  alVerMetas,
  alVolver,
}: PropsPantallaProgreso) {
  const { t } = useTranslation();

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
      {alReintentar !== undefined ? (
        <ErrorDePantalla alReintentar={alReintentar} />
      ) : (
        <Desplazable separacion="md">
          {cuentas === undefined || dias === undefined ? null : periodo === 'semana' ? (
            miSemana
          ) : (
            <>
              {cuentas.length === 0 ? (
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
                  <LoHecho cuentas={cuentas} hoy={hoy} alAbrir={alAbrir} />
                </>
              )}
              <GrupoFilas>
                <Fila
                  icono="metas"
                  tinte="oliva"
                  titulo={t('metas.titulo')}
                  detalle={t('metas.enElProgreso')}
                  alPulsar={alVerMetas}
                />
              </GrupoFilas>
            </>
          )}
        </Desplazable>
      )}
    </PantallaBase>
  );
}
