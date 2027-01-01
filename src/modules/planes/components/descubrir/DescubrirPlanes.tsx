// La portada de lo que se puede empezar. No es una lista de cincuenta: se entra por el tiempo que
// se tiene, por lo que se está viviendo, o se deja que tres preguntas lo busquen.
import { useTranslation } from 'react-i18next';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

import type { PlanDeLaCasa } from '../../contenido/planesDeLaCasa';
import { COLECCIONES, MINUTOS, type Coleccion, type MinutosDeUnDia } from '../../models/guia';
import type { Plan } from '../../models/plan';
import { ASPECTO_DE_COLECCION } from '../aspectoDePlanes';
import { FilasDePlanes, type YaConocido } from './FilasDePlanes';

export interface PropsDescubrirPlanes {
  readonly deLaCasa: readonly PlanDeLaCasa[];
  /** Los que publican otros, como una iglesia. */
  readonly deOtros: readonly Plan[];
  readonly conocidos: ReadonlyMap<string, YaConocido>;
  readonly alAbrirColeccion: (coleccion: Coleccion) => void;
  readonly alVerTodos: () => void;
  readonly alAbrirPlan: (planId: string) => void;
}

export function DescubrirPlanes({
  deLaCasa,
  deOtros,
  conocidos,
  alAbrirColeccion,
  alVerTodos,
  alAbrirPlan,
}: PropsDescubrirPlanes) {
  const { t } = useTranslation();
  return (
    <>
      <Seccion
        titulo={t('planes.descubrir.colecciones')}
        accion={{
          etiqueta: t('planes.descubrir.verTodos', { count: deLaCasa.length }),
          alPulsar: alVerTodos,
        }}
      >
        <GrupoFilas>
          {COLECCIONES.map((coleccion) => (
            <Fila
              key={coleccion}
              {...ASPECTO_DE_COLECCION[coleccion]}
              titulo={t(`planes.colecciones.${coleccion}.titulo`)}
              detalle={t(`planes.colecciones.${coleccion}.detalle`)}
              alPulsar={() => alAbrirColeccion(coleccion)}
            />
          ))}
        </GrupoFilas>
      </Seccion>

      {deOtros.length === 0 ? null : (
        <Seccion titulo={t('planes.descubrir.deOtros')}>
          <FilasDePlanes planes={deOtros} conocidos={conocidos} alAbrir={alAbrirPlan} />
        </Seccion>
      )}
    </>
  );
}

/** «¿Cuánto tiempo tienes?». Es por donde más gente empieza a buscar. */
export function ElegirPorTiempo({
  alElegir,
}: {
  readonly alElegir: (minutos: MinutosDeUnDia) => void;
}) {
  const { t } = useTranslation();
  return (
    <Seccion titulo={t('planes.descubrir.tiempo')} descripcion={t('planes.descubrir.alDia')}>
      <Fichas>
        {MINUTOS.map((minutos) => (
          <Ficha
            key={minutos}
            accion
            icono="duracion"
            etiqueta={t('planes.propio.lectura.minutos', { count: minutos })}
            nombre={t('planes.descubrir.deTantosMinutos', { count: minutos })}
            alPulsar={() => alElegir(minutos)}
          />
        ))}
      </Fichas>
    </Seccion>
  );
}
