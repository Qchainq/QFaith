// Ver solo el ministerio, la familia, lo propio o el trabajo, y lo que se deja fuera al hacerlo.
import { useTranslation } from 'react-i18next';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { Ambito } from '@shared/services/contenido/agenda';

import type { Filtro } from '../../use-cases/ver/filtro';
import { ICONO_DE_AMBITO } from '../organizar/aspecto';

export interface PropsQueVer {
  /** Las partes que tienen algo. */
  readonly entreCuales: readonly Ambito[];
  readonly filtro: Filtro;
  readonly alFiltrar: (filtro: Filtro) => void;
}

export function QueVer({ entreCuales, filtro, alFiltrar }: PropsQueVer) {
  const { t } = useTranslation();
  // La puesta sigue a la vista aunque lo último suyo se acabe de quitar: si no, no se podría
  // quitar.
  const cuales =
    filtro === null || entreCuales.includes(filtro) ? entreCuales : [...entreCuales, filtro];
  if (cuales.length === 0) return null;
  return (
    <Fichas enLinea>
      {[null, ...cuales].map((cual) => {
        const etiqueta = cual === null ? t('agenda.ver.filtro.todo') : t(`agenda.ambitos.${cual}`);
        return (
          <Ficha
            key={cual ?? 'todo'}
            etiqueta={etiqueta}
            nombre={`${t('agenda.ver.filtro.nombre')}: ${etiqueta}`}
            elegida={cual === filtro}
            alPulsar={() => alFiltrar(cual)}
          />
        );
      })}
    </Fichas>
  );
}

export interface PropsLoQueNoSeVe {
  readonly filtro: Ambito;
  readonly deOtras: number;
  /** Las que no dicen de qué son: puede que alguna sea de aquí. */
  readonly sinDecir: number;
  readonly alVerTodo: () => void;
  readonly alDecirDeQue: () => void;
}

export function LoQueNoSeVe({
  filtro,
  deOtras,
  sinDecir,
  alVerTodo,
  alDecirDeQue,
}: PropsLoQueNoSeVe) {
  const { t } = useTranslation();
  return (
    <GrupoFilas>
      <Fila
        icono={ICONO_DE_AMBITO[filtro]}
        titulo={t('agenda.ver.filtro.solo', { que: t(`agenda.ambitos.${filtro}`) })}
        detalle={
          deOtras === 0
            ? t('agenda.ver.filtro.verTodo')
            : t('agenda.ver.filtro.soloYMas', { count: deOtras })
        }
        alPulsar={alVerTodo}
      />
      {sinDecir === 0 ? null : (
        <Fila
          icono="etiqueta"
          titulo={t('agenda.ver.deQue.faltan', { count: sinDecir })}
          detalle={t('agenda.ver.deQue.comoVa')}
          alPulsar={alDecirDeQue}
        />
      )}
    </GrupoFilas>
  );
}
