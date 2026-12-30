// Lo que hay desde el ensayo hasta «¿Cómo fue?», con lector de pantalla, con teclado y con un
// dedo cualquiera, en los dos idiomas.
import { act, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { useEstadoLectura } from '@shared/services/seguridad/lectura';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { usarIdioma } from '@shared/testing/renderizar';

import { HojaDeCompartir } from '../components/HojaDeCompartir';
import { CLAVE_DEL_CRONOMETRO } from '../models/clave';
import { empezar, type Cronometro } from '../models/cronometro';
import type { Predicacion } from '../models/predicacion';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { PantallaDespues } from '../screens/PantallaDespues';
import { PantallaEnsayo } from '../screens/PantallaEnsayo';
import { PantallaPulpito } from '../screens/PantallaPulpito';
import { losBorradores, montarCon, pararElReloj, yaPreparada } from './tallerEnMarcha';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const nada = jest.fn();
const DOS_VECES = [
  { id: 'v0', fecha: '2026-11-15', minutos: 40, comoFue: 'Con calma.' },
  { id: 'v1', fecha: '2027-01-10', minutos: 34, comoFue: '' },
].map((una) => ({ lugar: 'Salón de arriba', cambiaria: '', ...una }));
const DOS_ENSAYOS = ['2027-01-08T15:00:00.000Z', '2027-01-09T15:00:00.000Z'].map((fecha) => ({
  fecha,
  segundos: 900,
  porBloque: [{ id: 'uno', segundos: 300 }],
}));

const pulpito = (una: Predicacion) => (
  <PantallaPulpito
    predicacion={una}
    letra={1}
    alCambiarLetra={nada}
    alTerminar={nada}
    alLeerSeguido={nada}
    alVolver={nada}
  />
);
const enMarcha = async (id: string): Promise<void> => {
  const valores: Cronometro = empezar(
    { predicacionId: id, para: 'pulpito', bloqueId: 'dos' },
    Date.now(),
  );
  await losBorradores().guardar(
    { tipo: TIPO_PREDICACION, clave: CLAVE_DEL_CRONOMETRO },
    { partida: valores, valores },
  );
};
type Caso = readonly [
  string,
  (una: Predicacion) => ReactElement,
  /** Algo que ya se ve cuando ha terminado de abrirse. */
  RegExp,
];
const CASOS: readonly Caso[] = [
  ['antes de predicar', pulpito, /Cuántas voces/],
  ['predicando', pulpito, /No llama al rebaño/],
  [
    'el ensayo',
    (una) => (
      <PantallaEnsayo
        predicacion={una}
        letra={1}
        alCambiarLetra={nada}
        alTocar={nada}
        alIr={nada}
        alVolver={nada}
      />
    ),
    /Cuántas voces/,
  ],
  [
    'cómo fue',
    (una) => (
      <PantallaDespues
        predicacion={una}
        segundos={null}
        alTocar={nada}
        alCitar={nada}
        alRecordar={nada}
        alUsarOtraVez={nada}
        alVolver={nada}
      />
    ),
    /El buen pastor/,
  ],
  ['compartir', (una) => <HojaDeCompartir predicacion={una} alCerrar={nada} />, /El buen pastor/],
];

beforeEach(() => {
  pararElReloj();
  act(() => useEstadoLectura.setState({ sinApagarse: false, leyendo: false }));
});
afterEach(() => usarIdioma('es'));

describe.each(['es', 'en'] as const)('en %s', (idioma) => {
  it.each(CASOS)('%s', async (cual, pantalla, yaEsta) => {
    await usarIdioma(idioma);
    const id = await yaPreparada({ veces: DOS_VECES, ensayos: DOS_ENSAYOS });
    if (cual === 'predicando') await enMarcha(id);
    montarCon(id, pantalla);
    await screen.findAllByText(yaEsta);
    const interactivos = interactivosDe(screen.UNSAFE_root);
    expect(interactivos.length).toBeGreaterThan(2);
    expect({
      sinNombre: sinNombre(interactivos).map(({ rol }) => rol),
      sinPapel: sinRol(interactivos).map(({ nombre }) => nombre),
      pequenos: demasiadoPequenos(interactivos).map(({ nombre }) => nombre),
      // Un texto que falte se vería con el nombre de su clave.
      sinTraducir: screen.queryAllByText(/(predicaciones|biblia|comun)\.\w+/).length,
    }).toEqual({ sinNombre: [], sinPapel: [], pequenos: [], sinTraducir: 0 });
  });
});
