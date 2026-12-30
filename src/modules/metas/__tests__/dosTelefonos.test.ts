// La misma meta en dos teléfonos: lo que se apunta en cada uno se suma.
import { z } from 'zod';

import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { crearRepositorioCifrado } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import { esquemaContenidoMeta, type ContenidoMeta } from '../models/meta';
import { crearRepositorioMetas, TIPO_META } from '../repositories/repositorioMetas';
import { apuntar, cumplir, pausar, quitarMarca } from '../use-cases/gestionMetas';
import { juntarMetas, juntarMetasDeOtroTelefono } from '../use-cases/juntarMetas';
import { contenidoDeMeta, HOY, marcasDe } from './metaDePrueba';

const AYER = '2026-08-14';
let telefono: Aparato;
let tableta: Aparato;

const delAparato = (aparato: Aparato) => ({
  ...aparato,
  usuarioId: USUARIO,
  clave: () => claveDeDominio('habito'),
});
const repo = (aparato: Aparato) => crearRepositorioMetas(delAparato(aparato));
const ronda = async (aparato: Aparato): Promise<number> => {
  await aparato.motor.sincronizar();
  return juntarMetasDeOtroTelefono(delAparato(aparato));
};
const igualar = async (): Promise<void> => {
  for (const aparato of [telefono, tableta, tableta, telefono]) await ronda(aparato);
};
const enCadaUno = (id: string) =>
  Promise.all(
    [telefono, tableta].map(async (aparato) =>
      esquemaContenidoMeta.parse(await repo(aparato).obtener(id)),
    ),
  );
const porDecidir = () =>
  Promise.all(
    [telefono, tableta].map(async ({ motor }) => (await motor.conflictosPendientes()).length),
  );
async function enLosDos(cambio: Partial<ContenidoMeta> = {}): Promise<string> {
  const { id } = await repo(telefono).guardar({ contenido: contenidoDeMeta(cambio) });
  await igualar();
  return id;
}
const cambiar = async (aparato: Aparato, id: string, cambio: Partial<ContenidoMeta>) => {
  const { contenido, marca } = (await repo(aparato).loVigente(id))!;
  await repo(aparato).guardar({ id, contenido: { ...contenido, ...cambio }, marca });
};

beforeEach(async () => {
  const estrenar = await prepararCuenta();
  telefono = await estrenar('telefono');
  tableta = await estrenar('tableta');
});

it('lo apuntado sin conexión en cada uno se suma, y los dos acaban iguales', async () => {
  const id = await enLosDos({ marcas: marcasDe('2026-08-10') });
  await apuntar(repo(telefono), { id, dia: HOY });
  await apuntar(repo(tableta), { id, dia: AYER });

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  const [enUno, enOtro] = await enCadaUno(id);
  expect(enUno?.marcas.map(({ dia }) => dia)).toEqual(['2026-08-10', AYER, HOY]);
  expect(enOtro).toEqual(enUno);
});

it('la que se quita en uno no la devuelve el otro', async () => {
  const id = await enLosDos({ marcas: marcasDe('2026-08-10', AYER) });
  await quitarMarca(repo(telefono), { id, marcaId: '2026-08-10-0' });
  await apuntar(repo(tableta), { id, dia: HOY });

  await igualar();

  expect((await enCadaUno(id)).map(({ marcas }) => marcas.map(({ dia }) => dia))).toEqual([
    [AYER, HOY],
    [AYER, HOY],
  ]);
});

it('entre los dos llegan al total sin saberlo: al juntarse queda cumplida', async () => {
  const id = await enLosDos({ ventana: 'total', cuanto: 2 });
  await apuntar(repo(telefono), { id, dia: HOY });
  await apuntar(repo(tableta), { id, dia: AYER });

  await igualar();

  expect((await enCadaUno(id)).map(({ cumplida }) => cumplida)).toEqual([HOY, HOY]);
});

it('uno la cumple y el otro le cambia el nombre: las dos cosas', async () => {
  const id = await enLosDos();
  await cumplir(repo(telefono), { id, dia: HOY });
  await cambiar(tableta, id, { titulo: 'Andar' });

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  expect((await enCadaUno(id))[0]).toMatchObject({ titulo: 'Andar', cumplida: HOY });
});

it('dos nombres distintos los decide la persona, y no se pierde ninguno', async () => {
  const id = await enLosDos();
  await cambiar(telefono, id, { titulo: 'Correr' });
  await cambiar(tableta, id, { titulo: 'Andar' });

  await ronda(telefono);
  expect(await ronda(tableta)).toBe(0);

  expect(await porDecidir()).toEqual([0, 1]);
  expect((await enCadaUno(id)).map(({ titulo }) => titulo)).toEqual(['Correr', 'Andar']);
});

it('si uno la quitó, no se junta nada: se pregunta', async () => {
  const id = await enLosDos();
  await repo(telefono).eliminar(id);
  await apuntar(repo(tableta), { id, dia: HOY });

  await ronda(telefono);
  expect(await ronda(tableta)).toBe(0);
  expect(await porDecidir()).toEqual([0, 1]);
});

describe('lo que no se sabe juntar, se pregunta', () => {
  /** Como la guardaría una versión posterior, con un campo que esta no conoce. */
  const conAlgoMas = async (aparato: Aparato, id: string, lugar: string) => {
    const { contenido, marca } = (await repo(aparato).loVigente(id))!;
    await crearRepositorioCifrado({
      ...delAparato(aparato),
      tipo: TIPO_META,
      esquema: esquemaContenidoMeta.extend({ lugar: z.string().catch('') }),
    }).guardar({ id, contenido: { ...contenido, lugar }, marca });
  };

  it('dos versiones con campos que aquí no se conocen', async () => {
    const id = await enLosDos();
    await conAlgoMas(telefono, id, 'El parque');
    await apuntar(repo(tableta), { id, dia: HOY });
    await ronda(telefono);
    expect(await ronda(tableta)).toBe(0);
    expect(await porDecidir()).toEqual([0, 1]);
  });

  it('si ese campo dice lo mismo en las dos, no estorba y se conserva', async () => {
    const id = await enLosDos();
    await conAlgoMas(telefono, id, 'El parque');
    await igualar();
    await apuntar(repo(telefono), { id, dia: HOY });
    await apuntar(repo(tableta), { id, dia: AYER });
    await igualar();

    expect(await porDecidir()).toEqual([0, 0]);
    const registro = await telefono.almacen.obtener(TIPO_META, id);
    const abierto = abrirContenido(
      { usuarioId: USUARIO, claveDeDominio },
      { tipo: TIPO_META, id, sobre: registro!.sobre },
    );
    expect(abierto).toMatchObject({
      legible: true,
      contenido: { lugar: 'El parque', marcas: [{ dia: AYER }, { dia: HOY }] },
    });
  });

  it('lo que ya se preguntaba por dos cambios hechos aquí mismo', async () => {
    const id = await enLosDos();
    const alAbrir = (await repo(telefono).loVigente(id))!;
    await cambiar(telefono, id, { titulo: 'Correr' });
    await repo(telefono).guardar({
      id,
      contenido: { ...alAbrir.contenido, porque: 'Por salud' },
      marca: alAbrir.marca,
    });
    expect(await telefono.motor.conflictosPendientes()).toHaveLength(1);
    expect(await ronda(telefono)).toBe(0);
    expect(await telefono.motor.conflictosPendientes()).toHaveLength(1);
  });
});

describe('sin los teléfonos', () => {
  const antes = contenidoDeMeta();
  const juntar = (aqui: Partial<ContenidoMeta>, alli: Partial<ContenidoMeta>) =>
    juntarMetas({ antes, aqui: { ...antes, ...aqui }, alli: { ...antes, ...alli } });

  it('dejarla en los dos es dejarla desde el primer día', () => {
    expect(juntar({ pausada: HOY }, { pausada: AYER })?.pausada).toBe(AYER);
    expect(juntar({ cumplida: AYER }, { cumplida: HOY })?.cumplida).toBe(AYER);
  });

  it('cuánto y la ventana cambiados en los dos, a preguntar', () => {
    expect(juntar({ cuanto: 4 }, { cuanto: 5 })).toBeNull();
    expect(juntar({ cuanto: 4 }, { cuanto: 4 })?.cuanto).toBe(4);
  });

  it('se queda igual se mire desde el teléfono que se mire', () => {
    const uno = { marcas: marcasDe(HOY) };
    const otro = { marcas: [{ id: 'a', dia: HOY }] };
    expect(juntar(uno, otro)).toEqual(juntar(otro, uno));
  });
});

it('cada una por su lado: la pausa no espera a que se decida otra', async () => {
  const una = await enLosDos();
  const otra = await enLosDos();
  await cambiar(telefono, una, { titulo: 'Correr' });
  await cambiar(tableta, una, { titulo: 'Andar' });
  await pausar(repo(telefono), otra, HOY);
  await apuntar(repo(tableta), { id: otra, dia: HOY });

  await ronda(telefono);
  expect(await ronda(tableta)).toBe(1);
  expect((await tableta.motor.conflictosPendientes()).map(({ entidadId }) => entidadId)).toEqual([
    una,
  ]);
  expect((await tableta.almacen.obtener(TIPO_META, otra))?.estado).not.toBe('sincronizado');
});
