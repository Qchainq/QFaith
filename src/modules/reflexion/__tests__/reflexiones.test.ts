// Qué reflexiones hay, y con qué se abre la pantalla: el almacén y el cifrado son los de verdad.
import '@modules/biblia/__tests__/pestanaBiblia';

import type { EntradaDiario } from '@modules/diario/models/entradaDiario';
import { moverDia } from '@shared/i18n/calendario';

import type { QueReflexion } from '../models/clave';
import { esquemaDe, type FormularioReflexion } from '../models/reflexion';
import { comoSeAbre, leerReflexiones } from '../use-cases/reflexiones';
import {
  DE_JUAN,
  DE_LA_SEMANA,
  elDiario,
  HOY,
  JUAN,
  losBorradores,
  lugarDe,
  marcaDe,
  unaEntrada,
} from './cuentaDeReflexion';

const abrir = (que: QueReflexion, hoy = HOY) =>
  comoSeAbre({
    que,
    hoy,
    diario: elDiario(),
    leerLoAMedias: () => losBorradores().leer(lugarDe(que), esquemaDe(que)),
    quitarLoAMedias: () => losBorradores().quitar(lugarDe(que)),
    marcaDe,
  });
const aMedias = (que: QueReflexion, valores: FormularioReflexion) =>
  losBorradores().guardar(lugarDe(que), { partida: valores, valores });
const cuantosBorradores = async () => (await losBorradores().listar()).length;
const deLaSemana = (dia: string): Promise<EntradaDiario> =>
  unaEntrada({ titulo: 'Mi semana', tipo: 'learning', fecha: dia, reflexion: DE_LA_SEMANA });
const deJuan = { id: 'e-9', ensena: 'Que se puede preguntar de noche.', aprende: '', aplica: '' };

describe('las que hay', () => {
  it('las de esos días, la más reciente primero, y nada que no sea una reflexión', async () => {
    for (const dias of [0, -6, -7, 1]) await unaEntrada({ fecha: moverDia(HOY, dias) });
    await elDiario().guardar({
      titulo: 'Un día',
      cuerpo: '',
      etiquetas: [],
      tipo: 'general',
      fecha: HOY,
    });
    const leidas = await leerReflexiones(elDiario(), HOY, 7);
    expect(leidas.map(({ fecha }) => fecha)).toEqual([HOY, moverDia(HOY, -6)]);
  });

  it('las del Arca no salen', async () => {
    await unaEntrada({ protegidaConArca: true });
    expect(await leerReflexiones(elDiario(), HOY, 7)).toEqual([]);
  });

  it('solo se abre lo de esos días', async () => {
    await unaEntrada({ fecha: moverDia(HOY, -30) });
    const diario = { ...elDiario(), listar: jest.fn(elDiario().listar) };
    await leerReflexiones(diario, HOY, 7);
    expect(diario.listar).not.toHaveBeenCalled();
  });
});

describe('con qué se abre la de un pasaje', () => {
  it('sin nada de hoy se escribe una nueva, aunque ayer se escribiera sobre él', async () => {
    const ayer = await unaEntrada({ fecha: moverDia(HOY, -1) });
    await unaEntrada({ reflexion: { de: 'pasaje', pasaje: { ...JUAN, versiculoFin: 5 } } });
    const abierta = await abrir(DE_JUAN);
    expect(abierta).toEqual({ para: 'escribir', id: expect.any(String) });
    expect(abierta).not.toMatchObject({ id: ayer.id });
  });

  it('la de hoy se enseña', async () => {
    const { id } = await unaEntrada();
    expect(await abrir(DE_JUAN)).toMatchObject({ para: 'leer', entrada: { id } });
  });

  it('lo que quedó a medias va primero, con su identificador, haya otra hoy o no', async () => {
    await unaEntrada();
    await aMedias(DE_JUAN, { ...deJuan, aplica: 'Otra cosa que no está guardada.' });
    expect(await abrir(DE_JUAN)).toEqual({ para: 'escribir', id: 'e-9' });
  });

  it('si se cerró justo después de guardarla, se enseña y se quita la copia que sobra', async () => {
    await unaEntrada({ id: 'e-9' });
    await aMedias(DE_JUAN, deJuan);
    expect(await abrir(DE_JUAN)).toMatchObject({ para: 'leer', entrada: { id: 'e-9' } });
    expect(await cuantosBorradores()).toBe(0);
  });

  it.each<[string, () => Promise<unknown>]>([
    [
      'se cambió después en el diario',
      () => unaEntrada({ id: 'e-9', cuerpo: 'Escrito de nuevo en el diario.' }),
    ],
    [
      'se borró',
      async () => {
        await unaEntrada({ id: 'e-9' });
        await elDiario().eliminar('e-9');
      },
    ],
    ['se metió en el Arca', () => unaEntrada({ id: 'e-9', protegidaConArca: true })],
  ])('si aquella %s, lo escrito se guarda aparte', async (_que, preparar) => {
    await preparar();
    await aMedias(DE_JUAN, deJuan);
    const abierta = await abrir(DE_JUAN);
    expect(abierta.para).toBe('escribir');
    expect(abierta).not.toMatchObject({ id: 'e-9' });
    expect(await cuantosBorradores()).toBe(1);
  });
});

describe('con qué se abre la de la semana', () => {
  it('se corrige la que haya de los últimos siete días', async () => {
    const { id } = await deLaSemana(moverDia(HOY, -6));
    expect(await abrir(DE_LA_SEMANA)).toEqual({ para: 'escribir', id });
  });

  it('si la última es de hace más, se empieza otra', async () => {
    const { id } = await deLaSemana(moverDia(HOY, -7));
    const abierta = await abrir(DE_LA_SEMANA);
    expect(abierta.para).toBe('escribir');
    expect(abierta).not.toMatchObject({ id });
  });

  it('la que se corregía hace días se sigue corrigiendo', async () => {
    const { id, cuerpo } = await deLaSemana(moverDia(HOY, -10));
    await aMedias(DE_LA_SEMANA, { id, texto: `${cuerpo} Y algo más.` });
    expect(await abrir(DE_LA_SEMANA)).toEqual({ para: 'escribir', id });
  });
});
