// Por qué capítulo se sigue una lectura.
import { minutosUnoAUno } from '../models/lectura';
import type { DiaPlan } from '../models/plan';
import { planDesdeLecturas } from '../use-cases/planDesdeLecturas';
import { porDondeVa } from '../use-cases/porDondeVa';
import { inicializarI18n } from '@shared/i18n';
import { inscripcionDePrueba, planPropioDePrueba } from './planesDePrueba';

const i18n = inicializarI18n();

function lectura(escrita: string): DiaPlan {
  const inscripcion = inscripcionDePrueba({ propio: planPropioDePrueba({ lecturas: [escrita] }) });
  const dia = planDesdeLecturas(i18n.t, 'es', inscripcion)?.dias[0];
  if (dia === undefined) throw new Error('tenía que haber una');
  return dia;
}

const capitulo = (libro: string, cual: number) => ({
  libro,
  capitulo: cual,
  versiculoInicio: null,
  versiculoFin: null,
});

it('sin empezar, por el primero, y lo que se tarda es lo de la lectura entera', () => {
  expect(porDondeVa(lectura('GEN 1-3|MAT 1'), [])).toEqual({
    pasaje: capitulo('GEN', 1),
    aMedias: false,
    acabada: false,
    minutos: minutosUnoAUno(['GEN 1', 'GEN 2', 'GEN 3', 'MAT 1']),
  });
});

it('a medias, por el primero que falta, y se cuenta solo lo que queda', () => {
  expect(porDondeVa(lectura('GEN 1-3|MAT 1'), ['GEN 1', 'GEN 2'])).toEqual({
    pasaje: capitulo('GEN', 3),
    aMedias: true,
    acabada: false,
    minutos: minutosUnoAUno(['GEN 3', 'MAT 1']),
  });
  // Se puede haber empezado por otro lado: se sigue por el hueco.
  expect(porDondeVa(lectura('GEN 1-3'), ['GEN 1', 'GEN 3'])?.pasaje).toEqual(capitulo('GEN', 2));
});

it('con todo marcado, ya no queda más que darla por leída', () => {
  expect(porDondeVa(lectura('RUT 1-2'), ['RUT 1', 'RUT 2'])).toMatchObject({
    aMedias: false,
    acabada: true,
  });
});

it('una con un texto que leer antes no se abre por la Biblia, ni una sin pasaje', () => {
  const dia = lectura('RUT 1');
  expect(porDondeVa({ ...dia, contenido: 'Rut llega a Belén.' }, [])).toBeNull();
  expect(porDondeVa({ ...dia, referencias: [] }, [])).toBeNull();
});
