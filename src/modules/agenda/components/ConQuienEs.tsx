// Con quién es una cita: de quien tiene ficha, se va a ella. Y, ya hablado, apuntar lo que ha
// avanzado, para quien camina con uno.
//
// Quien no está en Personas se queda en un nombre: aquí no se propone añadir a nadie.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Nombrado } from '@modules/personas/use-cases/enLaAgenda';
import { Fila } from '@shared/components/Fila';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';

/** Con más, la cita sería una lista de nombres: se pliegan en una línea. */
const A_LA_VISTA = 3;
/** De una reunión de muchos no se sale con un avance de cada uno. */
const CON_POCOS = 2;

export interface PropsConQuienEs {
  readonly quienes: readonly Nombrado[];
  readonly alAbrirPersona?: ((id: string) => void) | undefined;
}

/** Sus filas, para ponerlas entre las de un `GrupoFilas`: la raya va entre cada dos. */
export function filasDeQuienes({ quienes, alAbrirPersona }: PropsConQuienEs): readonly ReactNode[] {
  if (quienes.length === 0) return [];
  const sinFicha = quienes.filter(({ id }) => id === null).map(({ nombre }) => nombre);
  if (alAbrirPersona === undefined || sinFicha.length === quienes.length) {
    return [<Fila key="nombres" icono="perfil" titulo={juntos(quienes)} />];
  }
  if (quienes.length > A_LA_VISTA) {
    return [<Muchos key="nombres" quienes={quienes} alAbrirPersona={alAbrirPersona} />];
  }
  return [
    ...suyas(quienes, alAbrirPersona),
    ...(sinFicha.length === 0
      ? []
      : [<Fila key="nombres" icono="perfil" titulo={sinFicha.join(', ')} />]),
  ];
}

const juntos = (quienes: readonly Nombrado[]): string =>
  quienes.map(({ nombre }) => nombre).join(', ');

const suyas = (quienes: readonly Nombrado[], alAbrir: (id: string) => void) =>
  quienes.flatMap(({ nombre, id }) =>
    id === null
      ? []
      : [<Fila key={id} icono="perfil" titulo={nombre} alPulsar={() => alAbrir(id)} />],
  );

function Muchos({
  quienes,
  alAbrirPersona,
}: {
  readonly quienes: readonly Nombrado[];
  readonly alAbrirPersona: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [abierta, setAbierta] = useState(false);
  return (
    <FilaDesplegable
      icono="perfil"
      nombre={t('agenda.escribir.personas')}
      valor={juntos(quienes)}
      abierta={abierta}
      alAlternar={() => setAbierta((antes) => !antes)}
    >
      <View>{suyas(quienes, alAbrirPersona)}</View>
    </FilaDesplegable>
  );
}

export interface PropsAvancesDeQuienes {
  readonly quienes: readonly Nombrado[];
  readonly alApuntarAvance: (id: string) => void;
}

/** Al final de lo que se habló, y solo si se ha escrito algo: es una puerta, no una pregunta. */
export function AvancesDeQuienes({ quienes, alApuntarAvance }: PropsAvancesDeQuienes) {
  const { t } = useTranslation();
  if (quienes.length > CON_POCOS || !quienes.some(({ camina }) => camina)) return null;
  return (
    <GrupoFilas>
      {quienes.map(({ nombre, id, camina }) =>
        id === null || !camina ? null : (
          <Fila
            key={id}
            icono="diario"
            tinte="oliva"
            titulo={t('agenda.encuentro.avanceDe', { nombre })}
            alPulsar={() => alApuntarAvance(id)}
          />
        ),
      )}
    </GrupoFilas>
  );
}
