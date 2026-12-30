// Las reglas del modelo de planes.
//
// Casi todas giran alrededor de una sola: **un plan avanza cuando alguien lee,
// nunca cuando pasa el tiempo.** Es lo que separa un acompañamiento de una
// deuda, y el invariante 12 no admite lo segundo.
import {
  comoReferencia,
  diasAtras,
  diasDelCamino,
  diasLeidos,
  posicionEnPlan,
  siguienteDia,
  terminaElPlan,
  type DiaCompletado,
  type Inscripcion,
} from '../models/plan';

const inscripcion = (extra: Partial<Inscripcion> = {}): Inscripcion => ({
  id: 'inscripcion-1',
  planId: 'plan-1',
  diaActual: 1,
  estado: 'active',
  empezadoEn: '2026-08-01',
  completadoEn: null,
  ...extra,
});

const dia = (numero: number, completado: string | null): DiaCompletado => ({
  inscripcionId: 'inscripcion-1',
  numero,
  completadoEn: completado,
  reflexion: '',
  ilegible: false,
});

describe('cómo avanza un plan', () => {
  it('completar el día en el que estás lo mueve uno adelante', () => {
    expect(siguienteDia({ diaActual: 3, diaCompletado: 3, totalDias: 30 })).toBe(4);
  });

  it('completar un día anterior no empuja el plan', () => {
    // Volver sobre el día 1 estando en el 5 —para releerlo o para rellenar un
    // hueco— no es avanzar. Si lo fuera, rellenar huecos saltaría contenido.
    expect(siguienteDia({ diaActual: 5, diaCompletado: 1, totalDias: 30 })).toBe(5);
  });

  it('completar un día posterior tampoco', () => {
    expect(siguienteDia({ diaActual: 2, diaCompletado: 9, totalDias: 30 })).toBe(2);
  });

  it('el último día no lleva a un día que no existe', () => {
    // Estar en el «día 31 de 30» sería una pantalla vacía y un plan que no
    // sabe que terminó.
    expect(siguienteDia({ diaActual: 30, diaCompletado: 30, totalDias: 30 })).toBe(30);
  });

  it('un plan de un solo día se resuelve en ese día', () => {
    expect(siguienteDia({ diaActual: 1, diaCompletado: 1, totalDias: 1 })).toBe(1);
    expect(terminaElPlan({ diaCompletado: 1, totalDias: 1 })).toBe(true);
  });

  it('el resultado solo depende de los tres números', () => {
    // Es la forma de decir que el calendario no interviene: la misma llamada
    // da lo mismo hoy, mañana y dentro de un año. Si algún día alguien metiera
    // aquí una resta de fechas, tendría que cambiar la firma para hacerlo, y
    // eso se ve.
    //
    // Que un plan abandonado meses atrás siga esperando en su día lo comprueba
    // la prueba del repositorio, con reloj controlado.
    const entradas = { diaActual: 3, diaCompletado: 3, totalDias: 30 };

    expect(siguienteDia(entradas)).toBe(siguienteDia({ ...entradas }));
    expect(siguienteDia(entradas)).toBe(4);
  });
});

describe('cuándo termina', () => {
  it('el último día lo termina', () => {
    expect(terminaElPlan({ diaCompletado: 30, totalDias: 30 })).toBe(true);
  });

  it('uno intermedio no', () => {
    expect(terminaElPlan({ diaCompletado: 29, totalDias: 30 })).toBe(false);
  });
});

describe('lo que se cuenta y lo que no', () => {
  it('cuenta los días leídos, no los que faltan', () => {
    const dias = [dia(1, '2026-08-01T09:00:00Z'), dia(2, null), dia(3, '2026-08-05T09:00:00Z')];

    // Dos leídos, no «uno perdido». La diferencia no es de redacción: un
    // recuento dice cuánto has recorrido, un porcentaje te compara con el
    // ideal (invariante 12).
    expect(diasLeidos(dias)).toBe(2);
  });

  it('sin ningún día leído devuelve cero sin ceremonia', () => {
    expect(diasLeidos([])).toBe(0);
  });
});

describe('cómo se dice dónde vas', () => {
  it('en curso enseña el día y el total', () => {
    const texto = posicionEnPlan(inscripcion({ diaActual: 4 }), 30);

    expect(texto).toEqual({ clave: 'planes.posicion.enCurso', valores: { dia: 4, total: 30 } });
  });

  it('si el plan se acortó no dice «día 6 de 5»', () => {
    expect(posicionEnPlan(inscripcion({ diaActual: 6 }), 5)).toEqual({
      clave: 'planes.posicion.sinTotal',
      valores: { dia: 6 },
    });
  });

  it('completado no habla de días', () => {
    // Al terminar, «día 30 de 30» sobra: lo que importa es que lo terminó.
    const texto = posicionEnPlan(inscripcion({ estado: 'completed' }), 30);

    expect(texto.clave).toBe('planes.posicion.completado');
    expect(JSON.stringify(texto)).not.toContain('dia');
  });

  it('siempre devuelve claves de i18n, nunca texto', () => {
    // Invariante 8: ningún literal visible sale de aquí.
    const enCurso = posicionEnPlan(inscripcion(), 30);
    expect(enCurso.clave.startsWith('planes.')).toBe(true);
  });
});

describe('el camino dibujado', () => {
  const visto = (total: number, vaPor: number): string =>
    diasDelCamino(total, vaPor)
      .map(({ numero, sitio }) => `${numero}@${sitio}`)
      .join(' ');

  it.each([
    [7, 1, '1@0 2@1 3@2 4@3 5@4 6@5 7@6'],
    // Uno corto se reparte: el último es siempre el final.
    [3, 2, '1@0 2@3 3@6'],
    [1, 1, '1@6'],
    // Uno largo enseña los de alrededor, con el de antes delante.
    [30, 1, '1@0 2@1 3@2 4@3 5@4 6@5 7@6'],
    [30, 12, '11@0 12@1 13@2 14@3 15@4 16@5 17@6'],
    // Y al llegar al final no se sale de él.
    [30, 29, '24@0 25@1 26@2 27@3 28@4 29@5 30@6'],
    [30, 31, '24@0 25@1 26@2 27@3 28@4 29@5 30@6'],
    [0, 1, ''],
  ])('de %i días, yendo por el %i', (total, vaPor, esperado) => {
    expect(visto(total, vaPor)).toBe(esperado);
  });

  it('lo que queda atrás son los días de antes, y terminado son todos', () => {
    expect(diasAtras(inscripcion({ diaActual: 1 }), 7)).toBe(0);
    expect(diasAtras(inscripcion({ diaActual: 4, estado: 'paused' }), 7)).toBe(3);
    expect(diasAtras(inscripcion({ diaActual: 7, estado: 'completed' }), 7)).toBe(7);
  });
});

it('un capítulo entero no lleva versículos, y uno concreto sí', () => {
  expect(comoReferencia({ libro: 'MAT', capitulo: 6 })).toEqual({
    libro: 'MAT',
    capitulo: 6,
    versiculoInicio: null,
    versiculoFin: null,
  });
  expect(
    comoReferencia({ libro: 'MAT', capitulo: 6, versiculoInicial: 25, versiculoFinal: 34 }),
  ).toMatchObject({ versiculoInicio: 25, versiculoFin: 34 });
});
