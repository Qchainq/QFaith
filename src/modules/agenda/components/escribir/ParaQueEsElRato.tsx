// Para qué se aparta un rato, y si es de todos los días: con esto y la hora ya está apuntado.
import { useTranslation } from 'react-i18next';

import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import {
  BLOQUES,
  repeticionLegible,
  type ClaseDeBloque,
  type Repeticion,
} from '@shared/services/contenido/agenda';

import { formaDe, repeticionDe, type Forma } from '../../use-cases/formularioApunte';

export interface PropsParaQueEsElRato {
  readonly bloque: ClaseDeBloque;
  /** La predicación que se prepara en él. */
  readonly predicacion: string | null;
  /** Se apartó para una predicación, aunque ya no se sepa cuál. */
  readonly esDePreparar: boolean;
  readonly alElegir: (bloque: ClaseDeBloque) => void;
}

export function ParaQueEsElRato({
  bloque,
  predicacion,
  esDePreparar,
  alElegir,
}: PropsParaQueEsElRato) {
  const { t } = useTranslation();
  // El de preparar se aparta desde la predicación: aquí no se sabría para cuál.
  const cuales = BLOQUES.filter((uno) => uno !== 'preparacion' || uno === bloque || esDePreparar);
  return (
    <>
      <Opciones
        titulo={t('agenda.escribir.paraQue')}
        opciones={cuales.map((valor) => ({ valor, etiqueta: t(`agenda.bloques.${valor}`) }))}
        valor={bloque}
        alElegir={alElegir}
      />
      {bloque !== 'preparacion' || predicacion === null ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('agenda.detalle.paraPreparar', { titulo: predicacion })}
        </Texto>
      )}
    </>
  );
}

/** Las de un rato que se aparta. Las demás están donde siempre, en su línea. */
const LAS_DE_UN_RATO: readonly Forma[] = ['nunca', 'dia', 'laborables', 'semana'];

export function CadaCuantoElRato({
  repeticion,
  fecha,
  alCambiar,
}: {
  readonly repeticion: Repeticion | null;
  readonly fecha: string;
  readonly alCambiar: (repeticion: Repeticion | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const forma = formaDe(repeticion);
  return (
    <Opciones<Forma | null>
      titulo={t('agenda.escribir.cadaCuanto')}
      opciones={LAS_DE_UN_RATO.map((una) => {
        // La elegida, como está: «Cada martes y jueves».
        const suya = una === forma ? repeticion : repeticionDe(una, fecha);
        return {
          valor: una,
          etiqueta:
            suya === null
              ? t('agenda.escribir.noSeRepite')
              : repeticionLegible(t, i18n.language, { ...suya, hasta: null }, fecha),
        };
      })}
      valor={forma}
      alElegir={(elegida) => {
        if (elegida !== null && elegida !== forma) alCambiar(repeticionDe(elegida, fecha));
      }}
    />
  );
}
