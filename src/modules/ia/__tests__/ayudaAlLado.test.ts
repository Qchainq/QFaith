// Cuándo se ofrece hablar con una persona, debajo de algo que sí se contesta.
import { conAyudaAlLado } from '../use-cases/ayudaAlLado';

const dicho = (
  id: string,
  rol: 'usuario' | 'asistente',
  texto: string,
  categoriaSeguridad: 'crisis' | null = null,
) => ({ id, rol, texto, categoriaSeguridad });

const PREGUNTA = '¿Qué dice la Biblia del suicidio?';
const DELICADA = 'Si estás pensando en hacerte daño, habla con alguien hoy.';

describe('la ayuda al lado', () => {
  it('va debajo de la pregunta, aunque todavía no haya respuesta', () => {
    expect([...conAyudaAlLado([dicho('1', 'usuario', PREGUNTA)])]).toEqual(['1']);
  });

  it('una vez por pregunta, y no otra en la respuesta', () => {
    expect([
      ...conAyudaAlLado([
        dicho('1', 'usuario', PREGUNTA),
        dicho('2', 'asistente', DELICADA),
        dicho('3', 'usuario', '¿Y qué dice del descanso?'),
        dicho('4', 'asistente', 'El Salmo 23 habla de eso.'),
      ]),
    ]).toEqual(['1']);
  });

  it('también si es la respuesta la que lo toca', () => {
    expect([
      ...conAyudaAlLado([
        dicho('1', 'usuario', '¿Cómo terminó Judas?'),
        dicho('2', 'asistente', 'Lleno de remordimiento, se suicidó (Mateo 27:5).'),
      ]),
    ]).toEqual(['2']);
  });

  it('la respuesta a una crisis ya lleva la suya', () => {
    expect(conAyudaAlLado([dicho('1', 'asistente', DELICADA, 'crisis')]).size).toBe(0);
  });

  it('en una conversación cualquiera no aparece', () => {
    expect(
      conAyudaAlLado([
        dicho('1', 'usuario', '¿Qué dice la Biblia sobre el descanso?'),
        dicho('2', 'asistente', 'El Salmo 23 habla de eso.'),
      ]).size,
    ).toBe(0);
  });
});
