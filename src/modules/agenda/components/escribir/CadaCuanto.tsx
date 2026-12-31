// Cada cuánto se repite, qué días y hasta cuándo.
import { useTranslation } from 'react-i18next';

import { CampoFecha } from '@shared/components/CampoFecha';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
import { Opciones } from '@shared/components/Opciones';
import { repeticionLegible, type Repeticion } from '@shared/services/contenido/agenda';

import { formaDe, FORMAS, repeticionDe, type Forma } from '../../use-cases/formularioApunte';

/** La que no es ninguna de las que se ofrecen: «cada 3 meses», dicho en la frase. */
type FormaElegida = Forma | 'otra';

export function CadaCuanto({
  repeticion,
  fecha,
  alCambiar,
}: {
  readonly repeticion: Repeticion | null;
  readonly fecha: string;
  readonly alCambiar: (repeticion: Repeticion | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const forma: FormaElegida = formaDe(repeticion) ?? 'otra';
  const hasta = repeticion?.hasta ?? null;
  const deCadaSemana = repeticion?.cada === 'semana';

  const decir = (una: Repeticion | null): string =>
    una === null
      ? t('agenda.escribir.noSeRepite')
      : repeticionLegible(t, i18n.language, { ...una, hasta: null }, fecha);
  const formas: readonly FormaElegida[] = forma === 'otra' ? [...FORMAS, 'otra'] : FORMAS;

  return (
    <>
      <Opciones<FormaElegida>
        opciones={formas.map((una) => ({
          valor: una,
          // La elegida, como está: «Cada martes y jueves».
          etiqueta: decir(una === forma || una === 'otra' ? repeticion : repeticionDe(una, fecha)),
        }))}
        valor={forma}
        alElegir={(elegida) => {
          if (elegida === 'otra' || elegida === forma) return;
          const nueva = repeticionDe(elegida, fecha);
          alCambiar(nueva === null ? null : { ...nueva, hasta });
        }}
      />
      {repeticion !== null && deCadaSemana ? (
        <DiasDeLaSemana
          titulo={t('agenda.escribir.queDias')}
          elegidos={repeticion.dias}
          // Sin ninguno no se repetiría: el último que queda no se quita.
          alElegir={(dias) => {
            if (dias.length > 0) alCambiar({ ...repeticion, dias });
          }}
        />
      ) : null}
      {repeticion === null ? null : (
        <CampoFecha
          etiqueta={t('agenda.escribir.hastaCuando')}
          valor={hasta ?? ''}
          desde={fecha}
          cuando="porVenir"
          alCambiar={(dia) => alCambiar({ ...repeticion, hasta: dia === '' ? null : dia })}
        />
      )}
    </>
  );
}
