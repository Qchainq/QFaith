// La copia que alguien se lleva, con sus fotos y sus archivos al lado.
import type {
  CarpetaElegida,
  CarpetaNueva,
  SelectorDeCarpeta,
} from '@shared/services/storage/guardarEnCarpeta';

import type { Exportacion, RegistroExportado } from '../models/exportacion';
import { guardarCopia } from '../use-cases/guardarCopia';

const ficha = (id: string, nombre: string, mime = 'application/pdf'): RegistroExportado => ({
  id,
  creadoEn: '2026-08-01T10:00:00.000Z',
  actualizadoEn: '2026-08-01T10:00:00.000Z',
  contenido: { nombre },
  datos: { mime_type: mime },
});

const copiaCon = (archivos: readonly RegistroExportado[]): Exportacion => ({
  version: 1,
  generadaEn: '2026-08-05T09:00:00.000Z',
  usuarioId: 'usuario-1',
  aplicacion: 'Agenda de Líder',
  cuenta: { perfil: null, ajustes: null } as unknown as Exportacion['cuenta'],
  modulos: [
    { tipo: 'journal_entries', registros: [], ilegibles: 0 },
    { tipo: 'private_media', registros: archivos, ilegibles: 0 },
  ],
  resumen: {},
  ilegiblesEnTotal: 0,
});

/** Un disco que cabe en la mano: de la ruta a lo que hay escrito. */
function disco(opciones: { cogidos?: readonly string[]; noDeja?: (ruta: string) => boolean } = {}) {
  const escrito = new Map<string, string>();
  const cogidos = new Set(opciones.cogidos ?? []);
  const dentroDe = (ruta: string): CarpetaElegida => ({
    crear: (nombre) => {
      const suya = `${ruta}${nombre}`;
      if (cogidos.has(suya)) return null;
      cogidos.add(suya);
      return {
        escribir: (contenido) => {
          escrito.set(suya, typeof contenido === 'string' ? contenido : `bytes:${contenido[0]}`);
          if (opciones.noDeja?.(suya) === true) throw new Error('lleno');
        },
        borrar: () => void escrito.delete(suya),
      };
    },
    crearCarpeta: (nombre): CarpetaNueva | null => {
      const suya = `${ruta}${nombre}`;
      if (cogidos.has(suya)) return null;
      cogidos.add(suya);
      return {
        ...dentroDe(`${suya}/`),
        borrar: () => {
          for (const otra of [...escrito.keys()]) {
            if (otra.startsWith(`${suya}/`)) escrito.delete(otra);
          }
        },
      };
    },
  });
  const selector: SelectorDeCarpeta = { elegir: async () => dentroDe('') };
  return { escrito, selector };
}

const fichasEn = (json: string | undefined) => {
  const { modulos } = JSON.parse(json ?? '') as Exportacion;
  return modulos.find(({ tipo }) => tipo === 'private_media')?.registros;
};
const abrirArchivo = jest.fn(async (id: string) => new Uint8Array([Number(id)]));

beforeEach(() => abrirArchivo.mockClear());

it('sin archivos es un solo documento, sin carpeta que lo envuelva', async () => {
  const { escrito, selector } = disco();

  await expect(guardarCopia({ selector, abrirArchivo }, copiaCon([]))).resolves.toEqual({
    resultado: 'guardado',
    sinIncluir: 0,
  });

  expect([...escrito.keys()]).toEqual(['agenda-de-lider-2026-08-05.json']);
});

it('con archivos, cada uno va al lado y su ficha dice cuál es', async () => {
  const { escrito, selector } = disco();
  const suyos = [ficha('1', 'carta.pdf'), ficha('2', '', 'image/jpeg'), ficha('3', 'carta.pdf')];

  const { sinIncluir } = await guardarCopia({ selector, abrirArchivo }, copiaCon(suyos));

  expect(sinIncluir).toBe(0);
  // Dos se llamaban igual: el número de delante los distingue.
  expect([...escrito.keys()]).toEqual([
    'agenda-de-lider-2026-08-05/1-carta.pdf',
    'agenda-de-lider-2026-08-05/2-agenda-de-lider-foto-2026-08-01.jpg',
    'agenda-de-lider-2026-08-05/3-carta.pdf',
    'agenda-de-lider-2026-08-05/agenda-de-lider-2026-08-05.json',
  ]);
  expect(escrito.get('agenda-de-lider-2026-08-05/2-agenda-de-lider-foto-2026-08-01.jpg')).toBe(
    'bytes:2',
  );
  expect(
    fichasEn(escrito.get('agenda-de-lider-2026-08-05/agenda-de-lider-2026-08-05.json'))?.map(
      (x) => x.archivo,
    ),
  ).toEqual(['1-carta.pdf', '2-agenda-de-lider-foto-2026-08-01.jpg', '3-carta.pdf']);
});

it('la foto de perfil va al lado y no escrita en letras en medio del texto', async () => {
  const { escrito, selector } = disco();
  const foto = Buffer.from('una cara cualquiera').toString('base64');
  const suelta = (contenido: object): RegistroExportado => ({
    ...ficha('1', ''),
    contenido,
    datos: {},
  });
  const sinFotos = copiaCon([]);
  const conRetrato = (retrato: string | null): Exportacion => ({
    ...sinFotos,
    modulos: [
      ...sinFotos.modulos,
      {
        tipo: 'agenda_plans',
        registros: [suelta({ clase: 'horario' }), suelta({ clase: 'retrato', foto: retrato })],
        ilegibles: 0,
      },
    ],
  });

  await expect(guardarCopia({ selector, abrirArchivo }, conRetrato(foto))).resolves.toEqual({
    resultado: 'guardado',
    sinIncluir: 0,
  });

  const carpeta = 'agenda-de-lider-2026-08-05';
  expect([...escrito.keys()]).toEqual([
    `${carpeta}/foto-de-perfil.jpg`,
    `${carpeta}/agenda-de-lider-2026-08-05.json`,
  ]);
  expect(escrito.get(`${carpeta}/foto-de-perfil.jpg`)).toBe(`bytes:${'u'.charCodeAt(0)}`);
  const json = escrito.get(`${carpeta}/agenda-de-lider-2026-08-05.json`) ?? '';
  expect(json).not.toContain(foto);
  expect((JSON.parse(json) as Exportacion).modulos.at(-1)?.registros).toMatchObject([
    { contenido: { clase: 'horario' } },
    { contenido: { clase: 'retrato' }, archivo: 'foto-de-perfil.jpg' },
  ]);

  // Quien la quitó no tiene ninguna que llevarse, y le basta un solo documento.
  const otro = disco();
  await guardarCopia({ selector: otro.selector, abrirArchivo }, conRetrato(null));
  expect([...otro.escrito.keys()]).toEqual(['agenda-de-lider-2026-08-05.json']);
});

it('se abren de uno en uno: todos a la vez no caben en un teléfono', async () => {
  let abiertos = 0;
  let aLaVez = 0;
  const { selector } = disco();
  await guardarCopia(
    {
      selector,
      abrirArchivo: async () => {
        abiertos += 1;
        aLaVez = Math.max(aLaVez, abiertos);
        await Promise.resolve();
        abiertos -= 1;
        return new Uint8Array([1]);
      },
    },
    copiaCon([ficha('1', 'a'), ficha('2', 'b'), ficha('3', 'c')]),
  );

  expect(aLaVez).toBe(1);
});

it('uno que no llega no deja a la persona sin los demás, y se dice', async () => {
  const { escrito, selector } = disco();
  abrirArchivo.mockRejectedValueOnce(new Error('sin red'));

  await expect(
    guardarCopia({ selector, abrirArchivo }, copiaCon([ficha('1', 'a.pdf'), ficha('2', 'b.pdf')])),
  ).resolves.toEqual({ resultado: 'guardado', sinIncluir: 1 });

  expect(
    fichasEn(escrito.get('agenda-de-lider-2026-08-05/agenda-de-lider-2026-08-05.json'))?.map(
      (x) => x.archivo,
    ),
  ).toEqual([null, '2-b.pdf']);
});

it('uno que no cabe tampoco se queda a medias', async () => {
  const { escrito, selector } = disco({ noDeja: (ruta) => ruta.endsWith('1-a.pdf') });

  const { sinIncluir } = await guardarCopia(
    { selector, abrirArchivo },
    copiaCon([ficha('1', 'a.pdf'), ficha('2', 'b.pdf')]),
  );

  expect(sinIncluir).toBe(1);
  expect(escrito.has('agenda-de-lider-2026-08-05/1-a.pdf')).toBe(false);
});

it('la carpeta de ayer no se toca: la de hoy se numera', async () => {
  const { escrito, selector } = disco({ cogidos: ['agenda-de-lider-2026-08-05'] });

  await guardarCopia({ selector, abrirArchivo }, copiaCon([ficha('1', 'a.pdf')]));

  expect(
    [...escrito.keys()].every((ruta) => ruta.startsWith('agenda-de-lider-2026-08-05-2/')),
  ).toBe(true);
});

it('sin poder escribir el documento no queda una carpeta que parezca una copia', async () => {
  const { escrito, selector } = disco({ noDeja: (ruta) => ruta.endsWith('.json') });

  await expect(
    guardarCopia({ selector, abrirArchivo }, copiaCon([ficha('1', 'a.pdf')])),
  ).rejects.toMatchObject({ codigo: 'ARCHIVO_NO_GUARDADO' });

  expect(escrito.size).toBe(0);
});

it('si cierra el selector no se abre nada', async () => {
  await expect(
    guardarCopia(
      { selector: { elegir: async () => null }, abrirArchivo },
      copiaCon([ficha('1', 'a.pdf')]),
    ),
  ).resolves.toEqual({ resultado: 'cancelado', sinIncluir: 0 });

  expect(abrirArchivo).not.toHaveBeenCalled();
});
