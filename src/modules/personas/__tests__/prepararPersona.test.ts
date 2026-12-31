// Lo que se guarda de una ficha.
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { leerMarca } from '@shared/database/lecturaVigente';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import {
  cumpleDe,
  diasDelMes,
  esquemaContenidoPersona,
  formularioDe,
  NOMBRES_DE_ANTES,
  type ContenidoPersona,
} from '../models/persona';
import { crearRepositorioPersonas } from '../repositories/repositorioPersonas';
import { borradorDe, guardarPersona, prepararPersona } from '../use-cases/prepararPersona';

const VACIA = {
  nombre: 'Marta',
  cumple: null,
  avisoDeCumple: false,
  cadaCuanto: null,
  notas: '',
} as const;
const guardada = (mas: Partial<ContenidoPersona> = {}): ContenidoPersona => ({
  ...VACIA,
  nombresDeAntes: [],
  ...mas,
});
const alLlamarla = (nombre: string, antes: ContenidoPersona): ContenidoPersona =>
  prepararPersona({ ...VACIA, nombre }, antes);

describe('el nombre', () => {
  it('se limpia, y sin comas: separan a dos personas donde se escribe con quién', () => {
    expect(prepararPersona({ ...VACIA, nombre: '  Ruiz,  Marta ' }, null).nombre).toBe(
      'Ruiz Marta',
    );
  });

  it.each([
    ['   ', 'personas.errores.sinNombre'],
    ['a'.repeat(121), 'personas.errores.nombreLargo'],
  ])('«%s» no vale', (nombre, claveMensaje) => {
    expect(() => prepararPersona({ ...VACIA, nombre }, null)).toThrow(
      expect.objectContaining({ claveMensaje, categoria: 'validacion' }),
    );
  });

  it('ni unas notas que no caben', () => {
    expect(() => prepararPersona({ ...VACIA, notas: 'a'.repeat(10_001) }, null)).toThrow(
      expect.objectContaining({ claveMensaje: 'personas.errores.notasLargas' }),
    );
  });

  it('un fallo no dice nada de lo escrito', () => {
    try {
      prepararPersona({ ...VACIA, nombre: `Marta${'a'.repeat(200)}` }, null);
    } catch (causa) {
      expect(JSON.stringify(causa) + String(causa)).not.toContain('Marta');
    }
    expect.assertions(1);
  });
});

describe('los nombres de antes', () => {
  it('al corregirlo, el que tenía se recuerda', () => {
    expect(alLlamarla('Marta Ruiz', guardada()).nombresDeAntes).toEqual(['Marta']);
  });

  it('si no cambia, o solo cambian las mayúsculas, no hay ninguno nuevo', () => {
    expect(alLlamarla('MARTA', guardada()).nombresDeAntes).toEqual([]);
  });

  it('si vuelve al de antes, no se repite: queda el otro', () => {
    const corregida = alLlamarla('Marta Ruiz', guardada());
    const deVuelta = alLlamarla('Marta', corregida);
    expect(deVuelta.nombresDeAntes).toEqual(['Marta Ruiz']);
    expect(alLlamarla('Marta Ruiz', deVuelta).nombresDeAntes).toEqual(['Marta']);
  });

  it('de demasiados se sueltan los más viejos, y se puede guardar', () => {
    let va = guardada({ nombre: 'n0' });
    for (let cual = 1; cual <= 30; cual += 1) va = alLlamarla(`n${cual}`, va);
    expect(va.nombresDeAntes).toHaveLength(NOMBRES_DE_ANTES);
    expect(va.nombresDeAntes.at(-1)).toBe('n29');
    expect(esquemaContenidoPersona.safeParse(va).success).toBe(true);
  });
});

describe('el cumpleaños', () => {
  it('el 29 de febrero vale, y el 30 no se ofrece', () => {
    expect(diasDelMes(2)).toBe(29);
    expect([1, 4, 12].map(diasDelMes)).toEqual([31, 30, 31]);
    const cumple = cumpleDe({ mes: 2, dia: 29 });
    expect(cumple).toBe('02-29');
    expect(esquemaContenidoPersona.parse(guardada({ cumple })).cumple).toBe('02-29');
  });

  it('del formulario a lo guardado y de vuelta es el mismo', () => {
    const escrito = formularioDe(guardada({ cumple: '01-14', avisoDeCumple: true }));
    expect(escrito).toMatchObject({ mes: 1, dia: 14, avisoDeCumple: true });
    expect(borradorDe(escrito)).toMatchObject({ cumple: '01-14', avisoDeCumple: true });
    expect(formularioDe(undefined)).toMatchObject({ nombre: '', mes: null, dia: null });
  });

  it('con el mes y sin el día no se guarda callando', () => {
    expect(() => borradorDe({ ...formularioDe(guardada()), mes: 1 })).toThrow(
      expect.objectContaining({ claveMensaje: 'personas.errores.sinDia' }),
    );
  });

  it('sin fecha no hay de qué avisar', () => {
    expect(prepararPersona({ ...VACIA, avisoDeCumple: true }, null).avisoDeCumple).toBe(false);
  });
});

it('si se quitó en otro teléfono mientras se corregía, sigue respondiendo por su nombre de antes', async () => {
  const cuenta = crearSincronizacionDePrueba({
    usuarioId: 'usuario-1',
    remoto: crearServidorEnMemoria(),
  });
  const { claveHash } = derivarClaves(generarClaveMaestra());
  const clave = crearClaveContenido('agenda');
  const personas = crearRepositorioPersonas({
    ...cuenta,
    clave: () => clave,
    claveHash: () => claveHash,
  });
  const { id } = await guardarPersona(personas, VACIA);
  const marca = await leerMarca(cuenta.almacen, 'people', id);
  await personas.eliminar(id);

  await guardarPersona(personas, { ...VACIA, id, nombre: 'Marta Ruiz', marca });

  const [guardada] = (await personas.leer()).todos;
  expect(guardada).toMatchObject({ nombre: 'Marta Ruiz', nombresDeAntes: ['Marta'] });
});
