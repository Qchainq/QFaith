// La misma predicación en dos teléfonos: cada uno cambia lo suyo y no se pierde nada.
import { z } from 'zod';

import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { LARGO_DEL_BOSQUEJO } from '@shared/services/contenido/predicacion';
import { esquemaReferencia } from '@shared/services/contenido/referencia';
import { crearRepositorioCifrado } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import type { Taller } from '../models/predicacion';
import {
  crearRepositorioPredicaciones,
  TIPO_PREDICACION,
} from '../repositories/repositorioPredicaciones';
import { cambiarPredicacion, cambiarSegunHaya } from '../use-cases/cambiarPredicacion';
import { juntarLoDeOtroTelefono } from '../use-cases/juntarVersiones';
import { tallerDe } from '../use-cases/taller';
import { bloque, ilustracion, predicacion } from './predicacionDePrueba';

let telefono: Aparato;
let tableta: Aparato;

const delAparato = (aparato: Aparato) => ({
  ...aparato,
  usuarioId: USUARIO,
  clave: () => claveDeDominio('agenda'),
});
const repo = (aparato: Aparato) => crearRepositorioPredicaciones(delAparato(aparato));

/** Una ronda como las de la aplicación: trae, lleva y junta lo que se pueda. */
const ronda = async (aparato: Aparato): Promise<number> => {
  await aparato.motor.sincronizar();
  return juntarLoDeOtroTelefono(delAparato(aparato));
};
/** Las que hacen falta para que lo que junta uno suba y le llegue al otro. */
const igualar = async (): Promise<void> => {
  for (const aparato of [telefono, tableta, tableta, telefono]) await ronda(aparato);
};

const enElTaller = async (aparato: Aparato, id: string): Promise<Taller> =>
  tallerDe((await repo(aparato).obtener(id))!);

/** Escribe `ahora` en una parada, partiendo de lo que hay guardado en ese teléfono. */
const escribir = async (aparato: Aparato, id: string, ahora: Partial<Taller>) =>
  cambiarPredicacion(repo(aparato), id, { antes: await enElTaller(aparato, id), ahora });

const porDecidir = async (): Promise<readonly number[]> =>
  Promise.all(
    [telefono, tableta].map(async ({ motor }) => (await motor.conflictosPendientes()).length),
  );

/** Una con dos bloques, igual en los dos teléfonos. */
async function enLosDos(): Promise<string> {
  const {
    id: _,
    creadoEn: __,
    actualizadoEn: ___,
    ...contenido
  } = predicacion({
    bloques: [bloque('uno'), bloque('dos')],
  });
  const { id } = await repo(telefono).guardar({ contenido });
  await igualar();
  return id;
}

beforeEach(async () => {
  const estrenar = await prepararCuenta();
  telefono = await estrenar('telefono');
  tableta = await estrenar('tableta');
});

/** Lo que conoce de una predicación la aplicación de antes del taller. */
const esquemaDeAntes = z.object({
  titulo: z.string().min(1),
  clase: z.enum(['predicacion', 'ensenanza']),
  fecha: z.string().nullable(),
  hora: z.string().nullable(),
  lugar: z.string(),
  pasajes: z.array(esquemaReferencia),
  idea: z.string(),
  bosquejo: z.string(),
  pasos: z.array(z.object({ id: z.string(), texto: z.string(), hecho: z.boolean() })),
  aviso: z.number().nullable(),
});

it('un teléfono sin actualizar corrige lo suyo, y lo del taller sigue estando', async () => {
  const id = await enLosDos();
  await escribir(telefono, id, {
    serie: 'Yo soy',
    pasos: (await enElTaller(telefono, id)).pasos.map((paso) => ({ ...paso, dia: '2027-01-05' })),
  });
  await igualar();
  const deAntes = crearRepositorioCifrado({
    ...delAparato(tableta),
    tipo: TIPO_PREDICACION,
    esquema: esquemaDeAntes,
  });
  const { id: _, creadoEn: __, actualizadoEn: ___, ...leido } = (await deAntes.obtener(id))!;
  expect(leido).not.toHaveProperty('serie');
  await deAntes.guardar({
    id,
    contenido: {
      ...leido,
      titulo: 'Corregido en el de antes',
      pasos: leido.pasos.map((paso) => ({ ...paso, hecho: true })),
    },
  });
  await igualar();

  const { titulo, serie, bloques, pasos } = await enElTaller(telefono, id);
  expect({ titulo, serie }).toEqual({ titulo: 'Corregido en el de antes', serie: 'Yo soy' });
  expect(bloques.map(({ id: cual }) => cual)).toEqual(['uno', 'dos']);
  expect(pasos.map(({ hecho, dia }) => [hecho, dia])).toEqual([
    [true, '2027-01-05'],
    [true, '2027-01-05'],
  ]);
});

describe('cada uno cambia una parte, sin conexión', () => {
  it('se juntan solas, y los dos teléfonos acaban con todo', async () => {
    const id = await enLosDos();
    await escribir(telefono, id, { idea: 'Va a buscar a la que falta' });
    await cambiarSegunHaya(repo(tableta), id, ({ pasos }) => ({
      pasos: pasos.map((paso) => ({ ...paso, hecho: true })),
    }));
    await escribir(tableta, id, { serie: 'Yo soy' });

    await igualar();

    expect(await porDecidir()).toEqual([0, 0]);
    for (const aparato of [telefono, tableta]) {
      expect(await enElTaller(aparato, id)).toMatchObject({
        idea: 'Va a buscar a la que falta',
        serie: 'Yo soy',
        pasos: [{ hecho: true }, { hecho: true }],
      });
    }
  });

  it('también dos bloques distintos del mismo bosquejo, y uno nuevo en cada sitio', async () => {
    const id = await enLosDos();
    await escribir(telefono, id, {
      bloques: [
        bloque('uno', { texto: 'cambiado en el teléfono' }),
        bloque('dos'),
        bloque('final'),
      ],
    });
    await escribir(tableta, id, {
      bloques: [
        bloque('principio'),
        bloque('uno'),
        bloque('dos', { texto: 'cambiado en la tableta' }),
      ],
    });

    await igualar();

    expect(await porDecidir()).toEqual([0, 0]);
    const { bloques } = await enElTaller(telefono, id);
    expect(bloques.map(({ texto }) => texto)).toEqual([
      'principio',
      'cambiado en el teléfono',
      'cambiado en la tableta',
      'final',
    ]);
    expect((await enElTaller(tableta, id)).bloques).toEqual(bloques);
  });

  it('y una ilustración suelta: uno le pone título y el otro la acaba', async () => {
    const { id: _, creadoEn: __, actualizadoEn: ___, ...contenido } = ilustracion();
    const { id } = await repo(telefono).guardarIlustracion({ contenido });
    await igualar();
    await repo(telefono).guardarIlustracion({ id, contenido: { ...contenido, titulo: 'El faro' } });
    await repo(tableta).guardarIlustracion({ id, contenido: { ...contenido, texto: 'Entera.' } });

    await igualar();

    expect(await porDecidir()).toEqual([0, 0]);
    expect(await repo(tableta).obtenerIlustracion(id)).toMatchObject({
      titulo: 'El faro',
      texto: 'Entera.',
    });
  });
});

describe('los dos cambian lo mismo', () => {
  it('decide la persona, y ninguna de las dos se pierde', async () => {
    const id = await enLosDos();
    await escribir(telefono, id, { idea: 'La del teléfono' });
    await escribir(tableta, id, { idea: 'La de la tableta' });

    await ronda(telefono);
    expect(await ronda(tableta)).toBe(0);

    expect(await porDecidir()).toEqual([0, 1]);
    expect((await enElTaller(tableta, id)).idea).toBe('La de la tableta');
    expect((await enElTaller(telefono, id)).idea).toBe('La del teléfono');
  });

  it('escribir lo mismo en los dos no es un desacuerdo', async () => {
    const id = await enLosDos();
    await escribir(telefono, id, { idea: 'La misma', lugar: 'En casa' });
    await escribir(tableta, id, { idea: 'La misma', minutos: 25 });

    await igualar();

    expect(await porDecidir()).toEqual([0, 0]);
    expect(await enElTaller(tableta, id)).toMatchObject({ lugar: 'En casa', minutos: 25 });
  });
});

describe('llega algo mientras se está escribiendo', () => {
  it('lo de otra parte se queda, y lo escrito también', async () => {
    const id = await enLosDos();
    const alAbrir = await enElTaller(telefono, id);
    await escribir(tableta, id, { bloques: [bloque('uno'), bloque('dos'), bloque('tres')] });
    await ronda(tableta);
    await ronda(telefono);

    // La pantalla del teléfono todavía no sabe que ha llegado un bloque más.
    await cambiarPredicacion(repo(telefono), id, {
      antes: { idea: alAbrir.idea },
      ahora: { idea: 'Escrita con lo de antes delante' },
    });

    const queda = await enElTaller(telefono, id);
    expect(queda.idea).toBe('Escrita con lo de antes delante');
    expect(queda.bloques).toHaveLength(3);
    expect(await telefono.motor.conflictosPendientes()).toEqual([]);
  });

  it('si es lo mismo que se está escribiendo, se guardan las dos y se pregunta', async () => {
    const id = await enLosDos();
    const { idea } = await enElTaller(telefono, id);
    await escribir(tableta, id, { idea: 'La de la tableta' });
    await ronda(tableta);
    await ronda(telefono);

    const cambio = { antes: { idea }, ahora: { idea: 'La del teléfono' } };
    const queda = await cambiarPredicacion(repo(telefono), id, cambio);

    expect(queda.idea).toBe('La del teléfono');
    expect(await telefono.motor.conflictosPendientes()).toHaveLength(1);
    // Y se puede seguir escribiendo sin que haya una pregunta más por cada letra.
    await escribir(telefono, id, { idea: 'La del teléfono, y sigue' });
    expect(await telefono.motor.conflictosPendientes()).toHaveLength(1);
  });

  it('si se quitó en el otro, no vuelve sola: se dice', async () => {
    const id = await enLosDos();
    await repo(tableta).eliminar(id);
    await igualar();
    await expect(
      cambiarPredicacion(repo(telefono), id, { antes: { idea: '' }, ahora: { idea: 'Otra' } }),
    ).rejects.toMatchObject({ claveMensaje: 'notificaciones.apertura.noExiste' });
  });
});

it('dos partes que se guardan a la vez en el mismo teléfono no se pisan', async () => {
  const id = await enLosDos();
  const suyo = repo(telefono);
  await Promise.all([
    cambiarPredicacion(suyo, id, { antes: { idea: 'Conoce a cada una' }, ahora: { idea: 'A' } }),
    // Otra pantalla, con otro repositorio.
    cambiarPredicacion(repo(telefono), id, { antes: { serie: '' }, ahora: { serie: 'B' } }),
    cambiarSegunHaya(suyo, id, () => ({ minutos: 30 })),
  ]);
  expect(await enElTaller(telefono, id)).toMatchObject({ idea: 'A', serie: 'B', minutos: 30 });
});

it('si el bosquejo no cabe entero se dice, y lo de las otras partes se guarda igual', async () => {
  const id = await enLosDos();
  const libro = 'a'.repeat(LARGO_DEL_BOSQUEJO);
  await expect(
    escribir(telefono, id, {
      bloques: [bloque('uno', { texto: libro }), bloque('dos', { texto: 'Lo que sigo haciendo' })],
      minutos: 40,
    }),
  ).rejects.toMatchObject({ claveMensaje: 'predicaciones.errores.bosquejoLargo' });

  const { bloques, minutos } = await enElTaller(telefono, id);
  expect(bloques.map(({ texto }) => texto)).toEqual(['uno', 'Lo que sigo haciendo']);
  expect(minutos).toBe(40);
  // Se sigue escribiendo desde ahí: no se ha cambiado en ningún otro sitio.
  expect(await telefono.motor.conflictosPendientes()).toEqual([]);
});

it('guardar sin haber cambiado nada no la manda a los demás teléfonos', async () => {
  const id = await enLosDos();
  const antes = (await telefono.almacen.obtener('teachings', id))?.sobre;
  await escribir(telefono, id, await enElTaller(telefono, id));
  expect((await telefono.almacen.obtener('teachings', id))?.sobre).toEqual(antes);
  expect(await telefono.motor.quedaPorSubir()).toBe(false);
});
