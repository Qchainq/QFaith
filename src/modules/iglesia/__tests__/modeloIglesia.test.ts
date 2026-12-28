// Modelo de Iglesia, y de lo que se comparte.
import {
  caducidad,
  esquemaContenidoCompartido,
  MAXIMO_DETALLE_COMPARTIDO,
  nombresEnElTexto,
} from '../models/compartir';
import { ROLES_IGLESIA, esLiderazgo } from '../models/iglesia';

describe('hasta cuándo se comparte', () => {
  const AHORA = new Date('2026-08-03T12:00:00.000Z');

  it.each([
    ['siempre', null],
    ['semana', '2026-08-10T12:00:00.000Z'],
    ['mes', '2026-09-02T12:00:00.000Z'],
  ] as const)('%s', (duracion, fecha) => {
    expect(caducidad(duracion, AHORA)).toBe(fecha);
  });
});

describe('lo que cabe en una copia', () => {
  it('solo el título y el texto: lo demás de la petición se queda fuera', () => {
    expect(
      esquemaContenidoCompartido.parse({
        titulo: ' Por el viaje ',
        detalle: 'Salen el martes.',
        personas: ['Ana'],
      }),
    ).toEqual({ titulo: 'Por el viaje', detalle: 'Salen el martes.' });
  });

  it.each([
    ['sin título', { titulo: '  ', detalle: '' }, 'oracion.errores.tituloVacio'],
    [
      'demasiado largo',
      { titulo: 'a', detalle: 'a'.repeat(MAXIMO_DETALLE_COMPARTIDO + 1) },
      'compartir.errores.textoLargo',
    ],
  ])('%s se dice qué le pasa', (_caso, contenido, mensaje) => {
    expect(esquemaContenidoCompartido.safeParse(contenido).error?.issues[0]?.message).toBe(mensaje);
  });
});

describe('a quién se nombra en lo que se va a enviar', () => {
  it.each([
    ['por su nombre de pila', ['Ana Ruiz'], 'Que a Ana le vaya bien.', ['Ana Ruiz']],
    ['sin mirar tildes ni mayúsculas', ['José'], 'por JOSE, que viaja', ['José']],
    ['al principio y al final', ['Eva', 'Leo'], 'Eva cuida de Leo', ['Eva', 'Leo']],
    ['no dentro de otra palabra', ['Ana'], 'Mañana sale la caravana', []],
    ['ni quien no aparece', ['Ana', 'Leo'], 'Por el viaje', []],
    ['ni una inicial suelta', ['A.'], 'a ver qué pasa', []],
    ['ni un nombre vacío', ['  '], 'Por el viaje', []],
  ])('%s', (_caso, personas, texto, esperados) => {
    expect(nombresEnElTexto(personas, texto)).toEqual(esperados);
  });
});

describe('roles de liderazgo', () => {
  it.each(['leader', 'pastor', 'administrator'] as const)('%s administra la iglesia', (rol) => {
    expect(esLiderazgo(rol)).toBe(true);
  });

  it.each(['visitor', 'member', 'mentor'] as const)('%s no administra nada', (rol) => {
    expect(esLiderazgo(rol)).toBe(false);
  });

  it('ningún rol nuevo se cuela como liderazgo sin decidirlo', () => {
    // Si alguien añade un rol al enum y olvida clasificarlo, cae del lado
    // seguro: no administra.
    const liderazgo = ROLES_IGLESIA.filter(esLiderazgo);
    expect(liderazgo).toEqual(['leader', 'pastor', 'administrator']);
  });
});
