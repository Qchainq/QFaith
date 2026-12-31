// Lo que el grupo busca esta semana, poder decir que se ha hecho, y quién más lo ha contado.
//
// De quien no aparece no se dice nada: puede no haberlo hecho, no haberlo dicho o no compartirlo, y
// no se distingue, ni para quien organiza.
import { useTranslation } from 'react-i18next';

import { Casilla } from '@shared/components/Casilla';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import type { AlguienDelGrupo } from '../models/loDelGrupo';
import type { SemanaDelGrupo } from '../use-cases/guiaDelGrupo';

/** Cómo lo lleva quien mira. */
export interface MiObjetivo {
  readonly cumplido: boolean;
  /** Se comparte el avance: el grupo ve quién lo ha hecho. */
  readonly comparto: boolean;
  readonly alMarcar: (cumplido: boolean) => void;
}

export interface PropsFilaDelObjetivo {
  readonly texto: string;
  /** `null` si todavía no se puede marcar, o no está el plan en este teléfono. */
  readonly mio: MiObjetivo | null;
}

/** El objetivo, con su casilla. Debajo dice siempre quién lo va a ver. */
export function FilaDelObjetivo({ texto, mio }: PropsFilaDelObjetivo) {
  const { t } = useTranslation();
  if (mio === null) return <Fila icono="bandera" tinte="oliva" titulo={texto} />;
  const { cumplido, comparto, alMarcar } = mio;
  return (
    <Casilla
      etiqueta={texto}
      detalle={t(
        `planes.grupo.objetivo.${cumplido ? 'hecho' : 'marcar'}${comparto ? 'ElGrupo' : 'SoloTu'}`,
      )}
      marcada={cumplido}
      alCambiar={() => alMarcar(!cumplido)}
    />
  );
}

export interface PropsObjetivoDelGrupo {
  readonly semana: SemanaDelGrupo;
  readonly hoy: string;
  readonly mio: MiObjetivo | null;
  readonly hanCumplido: readonly AlguienDelGrupo[];
  readonly alVerTodos?: (() => void) | undefined;
  /** Solo para quien organiza, y solo se ofrece si esta semana no tiene ninguno. */
  readonly alPoner?: (() => void) | undefined;
}

export function ObjetivoDelGrupo({
  semana: { cual, de, titulo, objetivo },
  hoy,
  mio,
  hanCumplido,
  alVerTodos,
  alPoner,
}: PropsObjetivoDelGrupo) {
  const { t } = useTranslation();
  const frases = useFrasesDelGrupo(hoy);
  if (objetivo === null) {
    return alPoner === undefined ? null : (
      <GrupoFilas>
        <Fila
          icono="bandera"
          tinte="oliva"
          titulo={t('planes.grupo.objetivo.poner')}
          detalle={t('planes.grupo.objetivo.ponerDetalle')}
          alPulsar={alPoner}
        />
      </GrupoFilas>
    );
  }
  const otras = hanCumplido.filter(({ soyYo }) => !soyYo);
  return (
    <Seccion
      titulo={t('planes.grupo.objetivo.titulo')}
      {...(titulo !== null
        ? { descripcion: t('planes.grupo.objetivo.semanaConTitulo', { cual, titulo }) }
        : de > 1
          ? { descripcion: t('planes.grupo.objetivo.semana', { cual, de }) }
          : {})}
      {...(alVerTodos === undefined
        ? {}
        : {
            accion: {
              etiqueta: t('planes.grupo.objetivo.todos'),
              nombre: t('planes.grupo.objetivo.todosNombre'),
              alPulsar: alVerTodos,
            },
          })}
    >
      <GrupoFilas>
        <FilaDelObjetivo texto={objetivo.texto} mio={mio} />
      </GrupoFilas>
      {otras.length === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('planes.grupo.objetivo.cumplieron', {
            count: otras.length,
            nombres: frases.nombres(otras),
          })}
        </Texto>
      )}
    </Seccion>
  );
}
