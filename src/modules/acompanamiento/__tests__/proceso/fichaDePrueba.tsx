// Las vistas de un proceso abiertas como desde la ficha de Marta: cada una encima de la otra, y al
// cerrar la última se vuelve a la ficha. No es una suite.
import { screen } from '@testing-library/react-native';
import { useState } from 'react';

import { Texto } from '@shared/components/Texto';

import type { VistaDeAcompanar } from '../../models/vistas';
import { AcompanarContenedor } from '../../screens/AcompanarContenedor';
import type { DeDos } from '../deDosMontado';
import { HOY, MARTA, SIN_AGENDA } from '../dosPersonas';

export const LA_FICHA = 'La ficha de Marta';
export const alLeer = jest.fn();
export const alTocar = jest.fn();

function Ficha({ primera }: { readonly primera: VistaDeAcompanar }) {
  const [abiertas, setAbiertas] = useState<readonly VistaDeAcompanar[]>([primera]);
  const vista = abiertas.at(-1);
  if (vista === undefined) return <Texto>{LA_FICHA}</Texto>;
  return (
    <AcompanarContenedor
      key={abiertas.length}
      vista={vista}
      persona={{ id: MARTA, nombre: 'Marta' }}
      hoy={HOY}
      agenda={SIN_AGENDA}
      alAbrir={(otra) => setAbiertas((antes) => [...antes, otra])}
      alVolver={() => setAbiertas((antes) => antes.slice(0, -1))}
      alLeer={alLeer}
      alTocar={alTocar}
    />
  );
}

export const abrir = (deDos: DeDos, primera: VistaDeAcompanar) =>
  deDos.montar(<Ficha primera={primera} />);

export const enLaFicha = () => screen.findByText(LA_FICHA);
