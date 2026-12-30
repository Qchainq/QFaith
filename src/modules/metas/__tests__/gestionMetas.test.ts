// Lo que se hace con una meta, con el almacén y el cifrado de verdad.
import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { leerMarca } from '@shared/database/lecturaVigente';
import { ErrorApp } from '@shared/errores/erroresApp';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import {
  EN_MARCHA_COMO_MUCHO,
  formularioDe,
  MARCAS_QUE_SE_GUARDAN,
  type FormularioMeta,
} from '../models/meta';
import {
  crearRepositorioMetas,
  TIPO_META,
  type RepositorioMetas,
} from '../repositories/repositorioMetas';
import {
  anotar,
  anotarRecuerdo,
  apuntar,
  cumplir,
  guardarMeta,
  pausar,
  quitarMarca,
  retomar,
} from '../use-cases/gestionMetas';
import { contenidoDeMeta, HOY, marcasDe } from './metaDePrueba';

const AYER = '2026-08-14';
let aparato: Aparato;
let metas: RepositorioMetas;

beforeEach(async () => {
  aparato = await (await prepararCuenta())('telefono');
  metas = crearRepositorioMetas({
    ...aparato,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('habito'),
  });
});

const poner = async (cambio: Partial<FormularioMeta> = {}): Promise<string> =>
  (
    await guardarMeta(
      metas,
      formularioDe({ clase: 'propia', titulo: 'Caminar', cuanto: 3, ...cambio }),
      HOY,
    )
  ).id;
const queDice = async (accion: Promise<unknown>): Promise<string | null> =>
  accion.then(
    () => null,
    (error: unknown) => (error instanceof ErrorApp ? error.claveMensaje : String(error)),
  );
const la = async (id: string) => (await metas.obtener(id))!;

describe('ponerla y cambiarla', () => {
  it('se guarda cifrada: ni de qué es ni cuánto se quiere van a la vista', async () => {
    const id = await poner({ titulo: 'Caminar con Rosa', porque: 'Porque está sola' });
    expect(await la(id)).toMatchObject({ titulo: 'Caminar con Rosa', empezada: HOY, marcas: [] });

    const registro = await aparato.almacen.obtener(TIPO_META, id);
    expect(registro?.metadatos).toEqual({});
    expect(JSON.stringify(registro)).not.toMatch(/Rosa|propia|semana|sola/);
  });

  it('cinco en marcha como mucho; en pausa o cumplidas no ocupan sitio', async () => {
    const ids: string[] = [];
    for (let i = 0; i < EN_MARCHA_COMO_MUCHO; i += 1) ids.push(await poner());
    expect(await queDice(poner())).toBe('metas.errores.yaHayCinco');
    // Corregir una de ellas, sí.
    expect(await queDice(guardarMeta(metas, { ...(await la(ids[0]!)), titulo: 'A' }, HOY))).toBe(
      null,
    );

    await pausar(metas, ids[0]!, HOY);
    await poner();
    expect(await queDice(retomar(metas, ids[0]!))).toBe('metas.errores.yaHayCinco');
    expect((await la(ids[0]!)).pausada).toBe(HOY);
    await cumplir(metas, { id: ids[1]!, dia: HOY });
    expect(await queDice(retomar(metas, ids[0]!))).toBeNull();
  });

  it('tampoco cabe una sexta por pedirle más a una cumplida', async () => {
    const id = await poner({ ventana: 'total', cuanto: 1 });
    await apuntar(metas, { id, dia: HOY });
    for (let i = 0; i < EN_MARCHA_COMO_MUCHO; i += 1) await poner();
    const cumplida = await la(id);
    expect(await queDice(guardarMeta(metas, { ...cumplida, cuanto: 9 }, HOY))).toBe(
      'metas.errores.yaHayCinco',
    );
    expect(await queDice(guardarMeta(metas, { ...cumplida, titulo: 'Andar' }, HOY))).toBeNull();
  });

  it('lo apuntado con el formulario abierto no se pierde al guardarlo', async () => {
    const id = await poner();
    const marca = await leerMarca(aparato.almacen, TIPO_META, id);
    const formulario = formularioDe(await la(id));
    await apuntar(metas, { id, dia: HOY });

    await guardarMeta(metas, { ...formulario, id, titulo: 'Andar', marca }, HOY);

    expect(await la(id)).toMatchObject({ titulo: 'Andar', marcas: [{ dia: HOY }] });
    expect(await aparato.motor.conflictosPendientes()).toEqual([]);
  });

  it('si mientras tanto le cambiaron lo mismo, se queda lo escrito y se pregunta', async () => {
    const id = await poner();
    const marca = await leerMarca(aparato.almacen, TIPO_META, id);
    const formulario = formularioDe(await la(id));
    await guardarMeta(metas, { ...formulario, id, titulo: 'Correr' }, HOY);

    await guardarMeta(metas, { ...formulario, id, titulo: 'Andar', marca }, HOY);

    expect((await la(id)).titulo).toBe('Andar');
    expect(await aparato.motor.conflictosPendientes()).toHaveLength(1);
  });
});

describe('apuntar', () => {
  it('dos toques seguidos: por días es uno, hasta un total son dos', async () => {
    const porDias = await poner();
    const enTotal = await poner({ ventana: 'total', cuanto: 9 });
    await Promise.all(
      [porDias, porDias, enTotal, enTotal].map((id) => apuntar(metas, { id, dia: HOY })),
    );
    expect((await la(porDias)).marcas).toHaveLength(1);
    expect((await la(enTotal)).marcas).toHaveLength(2);
  });

  it('el que se apunta aparte de una cita se guarda diciéndolo', async () => {
    const id = await poner({ clase: 'personas', titulo: '' });
    await apuntar(metas, { id, dia: AYER });
    await apuntar(metas, { id, dia: HOY, ademas: true });
    const { marcas } = await la(id);
    expect(marcas.map(({ dia, ademas }) => [dia, ademas])).toEqual([
      [AYER, undefined],
      [HOY, true],
    ]);
  });

  it('la última que faltaba la cumple, y quitarla la deja como estaba', async () => {
    const id = await poner({ ventana: 'total', cuanto: 2 });
    await apuntar(metas, { id, dia: AYER });
    const { marcas, cumplida } = await apuntar(metas, { id, dia: HOY });
    expect(cumplida).toBe(HOY);

    await quitarMarca(metas, { id, marcaId: marcas[1]!.id });
    expect(await la(id)).toMatchObject({ cumplida: null, marcas: [{ dia: AYER }] });
    // Quitar otra vez la misma no toca nada.
    const antes = await aparato.almacen.obtener(TIPO_META, id);
    await quitarMarca(metas, { id, marcaId: marcas[1]!.id });
    expect(await aparato.almacen.obtener(TIPO_META, id)).toEqual(antes);
  });

  it('si dos teléfonos apuntaron el mismo día, al quitarlo se va entero', async () => {
    const dosVeces = { marcas: marcasDe(HOY, AYER, HOY) };
    const { id: porDias } = await metas.guardar({ contenido: contenidoDeMeta(dosVeces) });
    await quitarMarca(metas, { id: porDias, marcaId: `${HOY}-0` });
    expect((await la(porDias)).marcas.map(({ dia }) => dia)).toEqual([AYER]);

    // Hasta un total, cada una es una vez.
    const { id: enTotal } = await metas.guardar({
      contenido: contenidoDeMeta({ ...dosVeces, ventana: 'total', cuanto: 9 }),
    });
    await quitarMarca(metas, { id: enTotal, marcaId: `${HOY}-0` });
    expect((await la(enTotal)).marcas).toHaveLength(2);
  });

  it('quitar una marca no abre la que se dio por cumplida a mano', async () => {
    const id = await poner();
    const { marcas } = await apuntar(metas, { id, dia: HOY });
    await cumplir(metas, { id, dia: HOY });
    await quitarMarca(metas, { id, marcaId: marcas[0]!.id });
    expect((await la(id)).cumplida).toBe(HOY);
  });

  it('no crece sin fin: se sueltan las más viejas', async () => {
    const { id } = await metas.guardar({
      contenido: contenidoDeMeta({
        cuanto: 7,
        marcas: marcasDe(...Array.from({ length: MARCAS_QUE_SE_GUARDAN }, () => '2024-01-01')),
      }),
    });
    const { marcas } = await apuntar(metas, { id, dia: HOY });
    expect([marcas.length, marcas.at(-1)?.dia]).toEqual([MARCAS_QUE_SE_GUARDAN, HOY]);
  });
});

describe('dejarla, cumplirla y volver a ella', () => {
  it('en pausa conserva lo que llevaba, y al volver sigue por ahí', async () => {
    const id = await poner();
    await apuntar(metas, { id, dia: AYER });
    await pausar(metas, id, HOY);
    // Otra vez, un día después: sigue siendo desde el primero.
    await pausar(metas, id, '2026-08-16');
    expect(await la(id)).toMatchObject({ pausada: HOY, marcas: [{ dia: AYER }] });

    await retomar(metas, id);
    await retomar(metas, id);
    expect(await la(id)).toMatchObject({ pausada: null, marcas: [{ dia: AYER }] });
  });

  it('el recuerdo que se guardó de ella se queda anotado, hasta que se retoma', async () => {
    const id = await poner();
    await cumplir(metas, { id, dia: HOY });
    await anotarRecuerdo(metas, { id, recuerdo: 'recuerdo-1' });
    expect(await la(id)).toMatchObject({ cumplida: HOY, recuerdo: 'recuerdo-1' });
    // Cambiarle el nombre no lo suelta.
    await guardarMeta(metas, { ...(await la(id)), titulo: 'Andar' }, HOY);
    expect((await la(id)).recuerdo).toBe('recuerdo-1');

    // Cuando se vuelva a cumplir será otra vez, y se podrá guardar otro.
    await retomar(metas, id);
    expect(await la(id)).toMatchObject({ cumplida: null, recuerdo: null });
  });

  it('cumplida se queda con su primer día', async () => {
    const id = await poner();
    await pausar(metas, id, AYER);
    await cumplir(metas, { id, dia: AYER });
    await cumplir(metas, { id, dia: HOY });
    expect(await la(id)).toMatchObject({ cumplida: AYER, pausada: null });
    await retomar(metas, id);
    expect((await la(id)).cumplida).toBeNull();
  });

  it('lo que se anotó solo se quita solo; lo que decidió la persona, no', async () => {
    const id = await poner();
    await anotar(metas, { id, dia: AYER });
    await anotar(metas, { id, dia: HOY });
    expect(await la(id)).toMatchObject({ cumplida: AYER, cumplidaAMano: false });
    await anotar(metas, { id, dia: null });
    expect((await la(id)).cumplida).toBeNull();

    await cumplir(metas, { id, dia: HOY });
    await anotar(metas, { id, dia: null });
    expect(await la(id)).toMatchObject({ cumplida: HOY, cumplidaAMano: true });
    // Al volver a ponerla en marcha se empieza de limpio.
    await retomar(metas, id);
    expect(await la(id)).toMatchObject({ cumplida: null, cumplidaAMano: false });
  });

  it('va a la papelera, y desde ahí nada la trae de vuelta sin querer', async () => {
    const id = await poner();
    await metas.eliminar(id);
    expect(await metas.obtener(id)).toBeNull();
    for (const accion of [
      () => apuntar(metas, { id, dia: HOY }),
      () => quitarMarca(metas, { id, marcaId: 'x' }),
      () => pausar(metas, id, HOY),
      () => retomar(metas, id),
      () => cumplir(metas, { id, dia: HOY }),
    ]) {
      expect(await queDice(accion())).toBe('notificaciones.apertura.noExiste');
    }
    expect(await metas.obtener(id)).toBeNull();
    // Y el turno no se queda atascado por un fallo.
    expect(await queDice(poner())).toBeNull();
  });
});
