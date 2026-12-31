// Lo que hoy pide atención: lo próximo, lo que más importa y con quién se tiene algo. En una sola
// tarjeta y con pocas líneas: el día entero está en la agenda.
import { Fragment, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';

import { RenglonDeAgenda } from '@modules/agenda/components/RenglonDeAgenda';
import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import { dePredicacion } from '@modules/agenda/use-cases/reunirDias';
import { PersonaEnInicio } from '@modules/personas/components/PersonaEnInicio';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import { cuantoFalta, type LoDeHoy } from '../use-cases/loSiguiente';
import { loQueCabe, type QueVaAntes } from '../use-cases/loQueCabe';
import { LoQuePredicas } from './LoQuePredicas';
import { YMas } from './YMas';

export interface PropsTuDia {
  readonly hoy: Omit<LoDeHoy, 'habitos'>;
  readonly personas: readonly EnInicio[];
  /** Lo que predica esta semana quien lidera. */
  readonly predica?: Predicacion | null;
  /** El día de hoy, `AAAA-MM-DD`. */
  readonly dia: string;
  /** Cuántas líneas caben en total. */
  readonly caben: number;
  /** Qué va primero, según para qué le ayude Inicio. */
  readonly antes: QueVaAntes;
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alMarcar: (renglon: Renglon) => void;
  readonly alAbrirPersona: (id: string) => void;
  readonly alVerAgenda: () => void;
}

/** Sin nada que atender no se dice: la agenda ya tiene su pestaña. */
export function TuDia({
  hoy,
  personas,
  predica = null,
  dia,
  caben,
  antes,
  alAbrir,
  alMarcar,
  alAbrirPersona,
  alVerAgenda,
}: PropsTuDia) {
  const { t } = useTranslation();
  const legible = useHoraLegible();
  const { lineas, mas } = loQueCabe({ hoy, personas, predica }, { caben, antes });
  if (lineas.length === 0) return null;

  const deLaLinea = (linea: (typeof lineas)[number]): ReactElement => {
    switch (linea.que) {
      case 'siguiente': {
        const { renglon } = linea.siguiente;
        return (
          <Fila
            detalleEnElNombre
            icono="duracion"
            tinte="azul"
            titulo={renglon.titulo}
            detalle={[
              cuantoFalta(t, linea.siguiente, legible),
              renglon.lugar,
              renglon.porTratar === undefined
                ? null
                : t('agenda.porTratar', { count: renglon.porTratar }),
            ]
              .filter(Boolean)
              .join(' · ')}
            alPulsar={() => alAbrir(renglon)}
          />
        );
      }
      case 'renglon':
        return (
          <RenglonDeAgenda
            renglon={linea.renglon}
            conHoras={false}
            // Con hora de acabar ya se dice entera.
            cuando={({ hora, horaFin }) =>
              [
                linea.importa ? t('agenda.ver.importa.hoy') : null,
                hora === null || horaFin !== null ? null : legible(hora),
              ]
                .filter((uno) => uno !== null)
                .join(' · ') || null
            }
            alAbrir={alAbrir}
            alMarcar={alMarcar}
          />
        );
      case 'predica':
        return (
          <LoQuePredicas
            predicacion={linea.predicacion}
            hoy={dia}
            alAbrir={() => alAbrir(dePredicacion(linea.predicacion))}
          />
        );
      case 'persona':
        return <PersonaEnInicio quien={linea.quien} alAbrir={alAbrirPersona} />;
    }
  };

  return (
    <Seccion
      titulo={t('inicio.tuDia')}
      accion={{ etiqueta: t('inicio.verAgenda'), alPulsar: alVerAgenda }}
    >
      <GrupoFilas>
        {lineas.map((linea) => (
          <Fragment key={claveDeLinea(linea)}>{deLaLinea(linea)}</Fragment>
        ))}
        {mas === 0 ? null : (
          <YMas texto={t('inicio.yMas', { count: mas })} alPulsar={alVerAgenda} />
        )}
      </GrupoFilas>
    </Seccion>
  );
}

const claveDeLinea = (linea: ReturnType<typeof loQueCabe>['lineas'][number]): string => {
  switch (linea.que) {
    case 'siguiente':
      return `siguiente:${claveDe(linea.siguiente.renglon)}`;
    case 'renglon':
      return claveDe(linea.renglon);
    case 'predica':
      return `predica:${linea.predicacion.id}`;
    case 'persona':
      return `persona:${linea.quien.persona.id}`;
  }
};
