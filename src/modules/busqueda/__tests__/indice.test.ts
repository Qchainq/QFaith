// Preparar lo escrito para buscar en ello, con el cifrado de verdad.
import type { Metadatos, RegistroLocal } from '@shared/database/tipos';
import es from '@shared/i18n/locales/es.json';
import { cifrar, crearClaveContenido } from '@shared/services/crypto/servicioCriptografia';
import {
  DOMINIO_POR_TIPO,
  TIPOS_DE_CONTENIDO,
  type TipoContenido,
} from '@shared/services/contenido/catalogo';

import { GRUPO_POR_TIPO } from '../models/busqueda';
import { prepararIndice, type Indice } from '../use-cases/indice';

const USUARIO = 'usuario';
const claves = Object.fromEntries(
  TIPOS_DE_CONTENIDO.map((tipo) => [
    DOMINIO_POR_TIPO[tipo],
    crearClaveContenido(DOMINIO_POR_TIPO[tipo]),
  ]),
);
const pedidas = jest.fn();
const claveDeDominio = (dominio: string) => {
  pedidas(dominio);
  return claves[dominio]!;
};

const CUANDO = '2026-08-01T10:00:00.000Z';
let guardado: RegistroLocal[];
const poner = (
  tipo: TipoContenido,
  id: string,
  contenido: unknown,
  metadatos: Metadatos = {},
  cambio: Partial<RegistroLocal> = {},
): void => {
  guardado = guardado.filter((otro) => otro.id !== id);
  guardado.push({
    id,
    usuarioId: USUARIO,
    tipoEntidad: tipo,
    sobre: cifrar({
      contenido: JSON.stringify(contenido),
      clave: claves[DOMINIO_POR_TIPO[tipo]]!,
      claveHash: new Uint8Array(32).fill(7),
      vinculo: { usuarioId: USUARIO, tipoEntidad: tipo, entidadId: id },
    }),
    metadatos,
    version: 1,
    revisionRemota: 0,
    estado: 'sincronizado',
    creadoEn: CUANDO,
    actualizadoEn: CUANDO,
    eliminadoEn: null,
    dispositivoId: null,
    ...cambio,
  });
};
const almacen = {
  listar: async (tipo: string) => guardado.filter(({ tipoEntidad }) => tipoEntidad === tipo),
};
const preparar = (anterior?: Indice) =>
  prepararIndice({ almacen, usuarioId: USUARIO, claveDeDominio }, anterior);

beforeEach(() => {
  guardado = [];
  pedidas.mockClear();
});

it('una entrada: título, texto, etiquetas, temas y su fecha', async () => {
  poner(
    'journal_entries',
    'd1',
    { titulo: 'Un día', cuerpo: 'Me angustia el viaje', etiquetas: ['Familia'] },
    { entry_date: '2026-07-20' },
  );
  const { documentos, ilegibles } = await preparar();
  expect(ilegibles).toBe(0);
  expect(documentos).toEqual([
    {
      id: 'journal_entries:d1',
      grupo: 'diario',
      clase: 'contenido.tipos.journal_entries',
      titulo: 'Un día',
      referencia: null,
      delPlan: null,
      textos: ['Me angustia el viaje', 'Familia'],
      temas: expect.arrayContaining(['ansiedad']),
      fecha: '2026-07-20',
      palabras: ' un dia me angustia el viaje familia',
      destino: { a: 'registro', tipo: 'journal_entries', clave: 'd1' },
    },
  ]);
});

it('una cita se encuentra por con quién es, dónde y lo anotado, con su día', async () => {
  poner('agenda_items', 'c1', {
    clase: 'cita',
    titulo: 'Café',
    fecha: '2026-12-30',
    hora: '17:00',
    lugar: 'La plaza',
    personas: ['Marta', 'Julián'],
    notas: 'Llevar el libro',
  });
  const [cita] = (await preparar()).documentos;
  expect(cita).toMatchObject({
    grupo: 'agenda',
    fecha: '2026-12-30',
    destino: { a: 'registro', tipo: 'agenda_items', clave: 'c1' },
  });
  for (const palabra of ['cafe', 'plaza', 'marta', 'julian', 'libro']) {
    expect(cita?.palabras).toContain(palabra);
  }
});

it('lo del Arca ni se encuentra ni se abre', async () => {
  poner(
    'journal_entries',
    'arca',
    { titulo: 'Solo mío', cuerpo: 'Secreto', etiquetas: [] },
    { is_ark_protected: true },
  );
  expect(await preparar()).toMatchObject({ documentos: [], ilegibles: 0 });
  expect(pedidas).not.toHaveBeenCalled();
});

it('un avance se encuentra en su petición, y sin ella no sale', async () => {
  poner('prayers', 'p1', { titulo: 'Por el viaje', detalle: '', personas: ['Ana'] });
  poner('prayers', 'p2', { titulo: 'Otra', detalle: '', personas: [] });
  poner('prayer_updates', 'a1', { texto: 'Ya llegó' }, { prayer_id: 'p1' });
  poner('prayer_updates', 'a2', { texto: 'Está bien' }, { prayer_id: 'p1' });
  poner('prayer_updates', 'a3', { texto: 'Suelto' }, { prayer_id: 'no está' });

  const { documentos } = await preparar();

  expect(documentos.map(({ id, textos, palabras }) => [id, textos, palabras])).toEqual([
    ['prayers:p1', ['Ana', 'Ya llegó', 'Está bien'], ' por el viaje ana ya llego esta bien'],
    ['prayers:p2', [], ' otra'],
  ]);
  expect(documentos[0]).toMatchObject({ grupo: 'oracion', fecha: CUANDO });
});

it('la nota se abre y el subrayado lleva a su versículo; sin nada escrito no hay qué encontrar', async () => {
  const en = { book_code: 'JHN', chapter_number: 3, verse_start: 16, verse_end: null };
  poner('bible_notes', 'n1', { texto: 'Una luz' }, { ...en, translation_id: null });
  poner('bible_highlights', 's1', { nota: 'Volver aquí' }, { ...en, translation_id: 't1' });
  poner('bible_highlights', 's2', { nota: '' }, { ...en, translation_id: 't1' });
  poner('bible_notes', 'n2', { texto: 'No se sabe de dónde' }, {});

  const { documentos } = await preparar();

  const pasaje = { a: 'pasaje', libro: 'JHN', capitulo: 3, versiculo: 16 };
  expect(documentos).toMatchObject([
    {
      id: 'bible_notes:n1',
      grupo: 'notas',
      titulo: '',
      referencia: { libro: 'JHN', capitulo: 3 },
      destino: { a: 'registro', tipo: 'bible_notes', clave: 'n1' },
    },
    { id: 'bible_highlights:s1', destino: { ...pasaje, traduccionId: 't1' } },
  ]);
});

it('sermones: la nota se abre, y la acción también, hecha o no', async () => {
  poner('sermon_notes', 'n1', { texto: 'Servir', destacados: ['mesa'] });
  poner(
    'sermon_actions',
    'a1',
    { texto: 'Llamar' },
    { completed_at: null, due_date: '2026-09-01' },
  );
  poner('sermon_actions', 'a2', { texto: 'Visitar' }, { completed_at: CUANDO });
  expect((await preparar()).documentos).toMatchObject([
    {
      textos: ['Servir', 'mesa'],
      destino: { a: 'registro', tipo: 'sermon_notes', clave: 'n1' },
    },
    {
      fecha: '2026-09-01',
      destino: { a: 'registro', tipo: 'sermon_actions', clave: 'accion:a1' },
    },
    { destino: { a: 'registro', tipo: 'sermon_actions', clave: 'accion:a2' } },
  ]);
});

it('la reflexión de un plan dice de qué día es, y un día sin ella no sale', async () => {
  const dia = { user_plan_id: 'i1', completed_at: CUANDO };
  poner('reading_progress', 'r1', { reflexion: 'Lo pequeño' }, { ...dia, day_number: 2 });
  poner('reading_progress', 'r2', { reflexion: '' }, { ...dia, day_number: 3 });
  poner('reading_progress', 'r3', { reflexion: 'Sin plan' }, { completed_at: CUANDO });
  expect((await preparar()).documentos).toMatchObject([
    {
      grupo: 'planes',
      delPlan: { inscripcionId: 'i1', numero: 2 },
      fecha: CUANDO,
      destino: { a: 'registro', tipo: 'reading_progress', clave: 'i1:2' },
    },
  ]);
});

it('un recuerdo sin fecha se queda sin ella: no se le inventa una', async () => {
  poner('memorials', 'm1', { titulo: 'Aquel verano', relato: '', personas: [] }, {});
  poner(
    'memorials',
    'm2',
    { titulo: 'La boda', relato: '', personas: [] },
    { occurred_on: '2020-05-02' },
  );
  const { documentos } = await preparar();
  expect(documentos.map(({ fecha }) => fecha)).toEqual([null, '2020-05-02']);
});

it('lo que no se puede abrir se cuenta, y la próxima vez se vuelve a intentar', async () => {
  poner('prayers', 'p1', { titulo: 'Por el viaje', detalle: '', personas: [] });
  const bueno = guardado[0]!;
  guardado = [{ ...bueno, sobre: { ...bueno.sobre, encryptedPayload: 'AAAA' } }];
  const antes = await preparar();
  expect(antes).toMatchObject({ documentos: [], ilegibles: 1 });

  guardado = [bueno];
  expect(await preparar(antes)).toMatchObject({ documentos: [{ id: 'prayers:p1' }], ilegibles: 0 });
});

it('lo que no ha cambiado no se vuelve a abrir', async () => {
  poner('prayers', 'p1', { titulo: 'Uno', detalle: '', personas: [] });
  poner('prayers', 'p2', { titulo: 'Dos', detalle: '', personas: [] });
  poner('prayers', 'p3', { titulo: 'Tres', detalle: '', personas: [] });
  const antes = await preparar();
  expect(pedidas).toHaveBeenCalledTimes(3);
  pedidas.mockClear();

  poner('prayers', 'p2', { titulo: 'Dos y medio', detalle: '', personas: [] });
  guardado = guardado.filter(({ id }) => id !== 'p3');
  // Solo han cambiado los datos de fuera: el contenido sigue cerrado con lo mismo.
  guardado = guardado.map((uno) =>
    uno.id === 'p1' ? { ...uno, actualizadoEn: '2026-08-02T10:00:00.000Z' } : uno,
  );
  const ahora = await preparar(antes);

  expect(pedidas).toHaveBeenCalledTimes(2);
  expect(ahora.documentos.map(({ titulo }) => titulo)).toEqual(['Uno', 'Dos y medio']);
  expect([...ahora.abiertos.keys()]).toEqual(['prayers:p1', 'prayers:p2']);
  pedidas.mockClear();
  await preparar(ahora);
  expect(pedidas).not.toHaveBeenCalled();
});

it('con mucho que abrir, deja que la pantalla responda entre medias', async () => {
  poner('prayers', 'p1', { titulo: 'Uno', detalle: '', personas: [] });
  poner('prayers', 'p2', { titulo: 'Dos', detalle: '', personas: [] });
  let reloj = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => (reloj += 50));
  const turnos = jest.spyOn(globalThis, 'setTimeout');
  await preparar();
  expect(turnos).toHaveBeenCalledTimes(2);
  jest.restoreAllMocks();
});

it('cada tipo se busca o se ha decidido que no', () => {
  expect(Object.keys(GRUPO_POR_TIPO).sort()).toEqual([...TIPOS_DE_CONTENIDO].sort());
  Object.values(GRUPO_POR_TIPO)
    .filter((grupo) => grupo !== null)
    .forEach((grupo) => expect(es.busqueda.grupos).toHaveProperty(grupo));
});
