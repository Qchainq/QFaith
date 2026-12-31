import { compromisosCon } from '../use-cases/compromisosCon';
import { repartir } from '../use-cases/repartir';
import { charla, cita, persona } from './deEjemplo';

const HOY = '2026-12-29';
const tarea = (titulo: string, mas: Parameters<typeof cita>[2] = {}) =>
  cita(titulo, [], { clase: 'tarea', fecha: null, ...mas });

const deMarta = (
  apuntes: readonly ReturnType<typeof cita>[],
  encuentros: readonly ReturnType<typeof charla>[] = [],
  dichos: readonly string[] = [],
) => {
  const reparto = repartir([persona('Marta')], { apuntes, encuentros, peticiones: [] });
  return compromisosCon(reparto.de('Marta'), apuntes, dichos, HOY);
};
const titulos = (cosas: readonly { readonly titulo: string }[]) => cosas.map((una) => una.titulo);

describe('lo que quedó pendiente entre los dos', () => {
  it('separa lo que se le encargó de lo que quedó de tu parte', () => {
    const { suyos, deTuParte } = deMarta(
      [
        tarea('Leer Marcos', { encargadaA: 'Marta', fecha: '2027-01-08' }),
        tarea('Llamar a Marta', { personas: ['Marta'] }),
        tarea('Mandarle el libro', { acuerdoDe: 'charla 2026-12-20' }),
        tarea('Pagar la luz'),
      ],
      [charla('2026-12-20', ['Marta'])],
    );
    expect(titulos(suyos)).toEqual(['Leer Marcos']);
    expect(titulos(deTuParte)).toEqual(['Llamar a Marta', 'Mandarle el libro']);
  });

  it('lo que uno se llevó de una reunión con más gente no es de ella', () => {
    const { deTuParte } = deMarta(
      [tarea('Reservar la sala', { acuerdoDe: 'charla 2026-12-20' })],
      [charla('2026-12-20', ['Marta', 'Luis', 'Ana'])],
    );
    expect(deTuParte).toEqual([]);
  });

  it('lo que tiene día va antes, y lo de antes de hoy sigue estando sin decir más', () => {
    const { suyos } = deMarta([
      tarea('Sin día', { encargadaA: 'Marta' }),
      tarea('Para enero', { encargadaA: 'Marta', fecha: '2027-01-08' }),
      tarea('De la semana pasada', { encargadaA: 'Marta', fecha: '2026-12-21' }),
    ]);
    expect(titulos(suyos)).toEqual(['De la semana pasada', 'Para enero', 'Sin día']);
  });

  it('dice lo que ella dice que ya hizo, sin darlo por hecho en la agenda', () => {
    const { suyos } = deMarta(
      [tarea('Leer Marcos', { encargadaA: 'Marta' }), tarea('Otra', { encargadaA: 'Marta' })],
      [],
      ['Leer Marcos'],
    );
    expect(suyos.map(({ titulo, hecho, diceQueYa }) => [titulo, hecho, diceQueYa])).toEqual([
      ['Leer Marcos', false, true],
      ['Otra', false, false],
    ]);
  });

  it('lo marcado hoy se queda donde estaba, y lo de otro día ya no sale', () => {
    const { suyos } = deMarta(
      [
        tarea('A', { encargadaA: 'Marta', completadaEn: '2026-12-29T09:00:00.000Z' }),
        tarea('B', { encargadaA: 'Marta' }),
        tarea('C', { encargadaA: 'Marta', completadaEn: '2026-12-01T09:00:00.000Z' }),
      ],
      [],
      ['A'],
    );
    expect(suyos.map(({ titulo, hecho, diceQueYa }) => [titulo, hecho, diceQueYa])).toEqual([
      ['A', true, false],
      ['B', false, false],
    ]);
  });
});
