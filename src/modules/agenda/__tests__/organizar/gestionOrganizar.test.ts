import type { BorradorApunte } from '../../models/apunte';
import { guardarApunte } from '../../use-cases/gestionAgenda';
import {
  deshacerTodo,
  guardarTodo,
  ratoParaPreparar,
} from '../../use-cases/organizar/gestionOrganizar';
import { CITA, montarAgenda, TAREA } from '../enMemoria';

const idDe = (clave: string) => `00000000-0000-4000-8000-00000000000${clave}`;

it('guarda lo nuevo y cambia lo que ya estaba, y al deshacer queda como antes', async () => {
  const { repositorio } = montarAgenda();
  const banco = await guardarApunte(repositorio, { ...TAREA, titulo: 'Banco', notas: 'Recibo' });
  const hecho = await guardarTodo(
    repositorio,
    [
      { clave: '1', borrador: { ...CITA, titulo: 'Visita' } },
      { clave: '2', borrador: { ...TAREA, id: banco.id, titulo: 'Banco', fecha: '2027-01-04' } },
      { clave: '3', borrador: { ...TAREA, id: idDe('9'), titulo: 'Ya no está' } },
    ],
    idDe,
  );
  expect(hecho).toMatchObject({ nuevos: [idDe('1')], antes: [{ id: banco.id }] });
  const { apuntes } = await repositorio.leer();
  expect(apuntes.map(({ titulo, fecha }) => [titulo, fecha]).sort()).toEqual([
    ['Banco', '2027-01-04'],
    ['Visita', '2026-12-30'],
  ]);

  await deshacerTodo(repositorio, hecho);

  const despues = (await repositorio.leer()).apuntes;
  expect(despues).toHaveLength(1);
  expect(despues[0]).toMatchObject({ titulo: 'Banco', fecha: banco.fecha, notas: 'Recibo' });
});

it('si se corta a la mitad, repetirlo termina lo que faltaba sin apuntar nada dos veces', async () => {
  const { repositorio } = montarAgenda();
  const cosas = ['1', '2', '3'].map((clave) => ({
    clave,
    borrador: { ...CITA, titulo: `Cosa ${clave}` },
  }));
  await guardarTodo(repositorio, cosas.slice(0, 2), idDe);
  await guardarTodo(repositorio, cosas, idDe);
  expect((await repositorio.leer()).apuntes).toHaveLength(3);
});

it('al deshacer no vuelve lo que se borró mientras tanto', async () => {
  const { repositorio } = montarAgenda();
  const banco = await guardarApunte(repositorio, TAREA);
  const hecho = await guardarTodo(
    repositorio,
    [{ clave: '1', borrador: { ...TAREA, id: banco.id, fecha: '2027-01-04' } }],
    idDe,
  );
  await repositorio.eliminar(banco.id);
  await deshacerTodo(repositorio, hecho);
  expect((await repositorio.leer()).apuntes).toEqual([]);
});

it('un rato para preparar sabe para qué predicación es', async () => {
  const { repositorio } = montarAgenda();
  const borrador: BorradorApunte = ratoParaPreparar(
    { dia: '2027-01-04', hora: '09:00', horaFin: '10:00' },
    { predicacionId: 'p1', titulo: 'Preparar «El hijo»' },
  );
  expect(await guardarApunte(repositorio, borrador)).toMatchObject({
    clase: 'cita',
    fecha: '2027-01-04',
    hora: '09:00',
    horaFin: '10:00',
    bloque: 'preparacion',
    preparaA: 'p1',
    ambito: null,
  });
});
