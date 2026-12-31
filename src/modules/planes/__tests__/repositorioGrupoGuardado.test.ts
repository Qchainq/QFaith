// Lo último que se vio del grupo: cifrado, en este teléfono, y sin guardar más de lo que hace
// falta de otras personas.
import {
  olvidarLoDeOtrasPersonas,
  TIPO_LECTURA_VISTA,
} from '@shared/services/contenido/loDeOtrasPersonas';

import type { LecturaDelGrupo, LecturasDelGrupo, LoDeUnaLectura } from '../models/loDelGrupo';
import { TIPO_LECTURAS_VISTAS } from '../repositories/repositorioGrupoGuardado';
import { crearGente } from './grupoDePrueba';

const lecturaDePrueba = (id: string, extra: Partial<LecturaDelGrupo> = {}): LecturaDelGrupo => ({
  id,
  iglesiaId: 'iglesia-1',
  grupoId: 'jueves',
  alcance: 'group',
  organizadorId: 'luis',
  titulo: 'Rut, sin prisa',
  lecturas: ['RUT 1', 'RUT 2'],
  empieza: '2026-12-28',
  dias: [1, 2, 3, 4, 5, 6, 7],
  descansos: [],
  cerrada: false,
  terminadaEn: null,
  creadaEn: '2026-12-27T10:00:00.000Z',
  codigo: null,
  personas: 3,
  participo: true,
  comparto: false,
  puedoRetirarla: false,
  iglesia: 'El Olivo',
  grupo: 'Los jueves en casa',
  organiza: 'Luis',
  seReune: null,
  guia: null,
  objetivos: [],
  ...extra,
});
const lista = (...lecturas: readonly LecturaDelGrupo[]): LecturasDelGrupo => ({
  lecturas,
  sitios: [{ alcance: 'group', id: 'jueves', nombre: 'Los jueves en casa', iglesia: 'El Olivo' }],
  esperando: null,
});
const LO: LoDeUnaLectura = {
  hanLeido: [{ usuarioId: 'luis', nombre: 'Luis', soyYo: false, animo: 'amen' }],
  pensamientos: [
    {
      usuarioId: 'luis',
      nombre: 'Luis',
      soyYo: false,
      id: 'p1',
      texto: 'Rut se quedó cuando podía irse.',
      enviadoEn: '2026-12-28T10:00:00.000Z',
    },
  ],
  ilegibles: 0,
  hanCumplido: [{ usuarioId: 'luis', nombre: 'Luis', soyYo: false }],
};

const telefono = () => crearGente().telefonoDe('ana');

it('se lee como se guardó, y en la base local no hay ni un nombre ni una frase en claro', async () => {
  const { guardado, almacen } = telefono();
  expect(await guardado.leerLista()).toBeNull();
  await guardado.guardarLista(lista(lecturaDePrueba('a')));
  await guardado.guardarUna({ lecturaId: 'a', numero: 1 }, LO);

  expect(await guardado.leerLista()).toEqual(lista(lecturaDePrueba('a')));
  expect(await guardado.leerUna({ lecturaId: 'a', numero: 1 })).toEqual(LO);
  const enClaro = JSON.stringify([
    await almacen.obtenerDescarga(TIPO_LECTURAS_VISTAS, 'lista'),
    await almacen.obtenerDescarga(TIPO_LECTURA_VISTA, 'a:1'),
  ]);
  for (const nada of ['Luis', 'jueves en casa', 'Olivo', 'Rut']) {
    expect(enClaro).not.toContain(nada);
  }
});

it('de cada plan se recuerdan las siete últimas que se miraron', async () => {
  const { guardado, almacen } = telefono();
  await guardado.guardarUna({ lecturaId: 'b', numero: 1 }, LO);
  for (let numero = 1; numero <= 9; numero += 1) {
    await guardado.guardarUna({ lecturaId: 'a', numero }, LO);
  }
  // Volver a mirar una la pone la última.
  await guardado.guardarUna({ lecturaId: 'a', numero: 3 }, LO);
  await guardado.guardarUna({ lecturaId: 'a', numero: 10 }, LO);
  const ids = (await almacen.listarDescargas(TIPO_LECTURA_VISTA)).map(({ id }) => id).sort();
  expect(ids).toEqual(['a:10', 'a:3', 'a:5', 'a:6', 'a:7', 'a:8', 'a:9', 'b:1']);
});

it('al dejar una lectura se olvida lo que otras personas escribieron en ella', async () => {
  const { guardado, almacen } = telefono();
  await guardado.guardarUna({ lecturaId: 'a', numero: 1 }, LO);
  await guardado.guardarUna({ lecturaId: 'b', numero: 1 }, LO);
  await guardado.guardarLista(
    lista(lecturaDePrueba('a', { participo: false }), lecturaDePrueba('b')),
  );
  expect((await almacen.listarDescargas(TIPO_LECTURA_VISTA)).map(({ id }) => id)).toEqual(['b:1']);
});

it('al dejar de recibir de alguien no queda nada suyo, tampoco de otras lecturas', async () => {
  const { guardado, almacen } = telefono();
  await guardado.guardarLista(lista(lecturaDePrueba('a'), lecturaDePrueba('b')));
  await guardado.guardarUna({ lecturaId: 'a', numero: 1 }, LO);
  await guardado.guardarUna({ lecturaId: 'b', numero: 2 }, LO);
  await olvidarLoDeOtrasPersonas(almacen);
  expect(await guardado.leerUna({ lecturaId: 'a', numero: 1 })).toBeNull();
  expect(await guardado.leerUna({ lecturaId: 'b', numero: 2 })).toBeNull();
  // Las lecturas en las que se está siguen viéndose sin red.
  expect((await guardado.leerLista())?.lecturas).toHaveLength(2);
});

it('lo que no se entiende es como no tenerlo: con red se vuelve a traer', async () => {
  const { guardado } = telefono();
  await guardado.guardarUna({ lecturaId: 'a', numero: 1 }, { ...LO, ilegibles: 'una' as never });
  expect(await guardado.leerUna({ lecturaId: 'a', numero: 1 })).toBeNull();
});
