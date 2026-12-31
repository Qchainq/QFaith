// Quienes participan y no se sabe quiénes son de la lista.
import { registro, vinculoDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import {
  esquemaHojaDeQuienEsAcompanado,
  type ALaQueAcompano,
  type Acompanamiento,
  type QuienMeAcompana,
} from '@modules/acompanamiento/models/hojas';
import type { ContenidoVinculo } from '@modules/acompanamiento/models/registros';

import { quienesPorEnlazar } from '../use-cases/porEnlazar';
import { persona } from './deEjemplo';

const EN_MARCHA = {
  otraPersonaId: 'otra',
  iglesiaId: null,
  desde: '2026-12-01',
  publicaBase64: null,
  miResumen: null,
  ilegible: false,
};
const con = (id: string, nombre?: string, mas: Partial<ALaQueAcompano> = {}): Acompanamiento => ({
  ...EN_MARCHA,
  id,
  soyMentor: true,
  invitacionId: null,
  hoja: nombre === undefined ? null : esquemaHojaDeQuienEsAcompanado.parse({ nombre }),
  ...mas,
});
const MIO: QuienMeAcompana = { ...EN_MARCHA, id: 'mio', soyMentor: false, hoja: null };

const marta = persona('Marta');
const ver = (
  acompanamientos: readonly Acompanamiento[],
  vinculos: readonly ContenidoVinculo[] = [],
  ilegibles = 0,
) =>
  quienesPorEnlazar(
    acompanamientos,
    vinculos.map((uno) => registro(uno)),
    { personas: [marta], ilegibles },
  );

it('quien ya se sabe quién es, no sale', () => {
  expect(ver([con('a1', 'Marta G.')], [vinculoDe(marta.id, { acompanamientoId: 'a1' })])).toEqual(
    [],
  );
});

it('tampoco quien acaba de aceptar una invitación: al ponerse al día se enlaza sola', () => {
  const invitacion = { id: 'inv-1', codigo: 'ABCD2345', vence: '2027-01-12T00:00:00.000Z' };
  expect(
    ver([con('a1', 'Marta', { invitacionId: 'inv-1' })], [vinculoDe(marta.id, { invitacion })]),
  ).toEqual([]);
});

it('quien viene de la iglesia, con el nombre que usa, o sin él si aún no lo ha dicho', () => {
  expect(ver([con('a1', ' Elisa '), con('a2'), con('a3', '')])).toEqual([
    { acompanamientoId: 'a1', nombre: 'Elisa' },
    { acompanamientoId: 'a2', nombre: null },
    { acompanamientoId: 'a3', nombre: null },
  ]);
});

it('quien se quitó de la lista y sigue participando', () => {
  const deAntes = [vinculoDe('ya-no-esta', { acompanamientoId: 'a1' })];
  expect(ver([con('a1', 'Elisa')], deAntes)).toEqual([{ acompanamientoId: 'a1', nombre: 'Elisa' }]);
  // Con alguna que no se puede abrir, puede ser ella.
  expect(ver([con('a1', 'Elisa')], deAntes, 1)).toEqual([]);
});

it('quien me acompaña a mí no es de mi lista', () => {
  expect(ver([MIO])).toEqual([]);
});
