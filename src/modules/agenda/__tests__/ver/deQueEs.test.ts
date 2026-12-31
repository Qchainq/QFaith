import { decirDeQueEs, porDecir } from '../../use-cases/ver/deQueEs';
import { CADA_SEMANA, CITA, montarAgenda, TAREA } from '../enMemoria';
import { guardarApunte, cambiarDesde } from '../../use-cases/gestionAgenda';
import { apunte } from '../organizar/deEjemplo';

it('se pregunta una vez por cada cosa, y solo por las que no lo dicen', () => {
  const sinDecir = apunte({ titulo: 'Llamar a Luis' });
  const dicha = apunte({ ambito: 'familia' });
  // Orar es de lo propio, y no hace falta preguntarlo.
  const seSobrentiende = apunte({ clase: 'cita', bloque: 'oracion' });
  const serie = apunte({ clase: 'cita', titulo: 'Líderes' });
  const separada = apunte({ clase: 'cita', titulo: 'Líderes', sigueA: serie.id });
  const todos = [sinDecir, dicha, seSobrentiende, serie, separada];
  const ids = todos.map(({ id }) => id);

  const preguntas = porDecir(todos, ids);
  expect(preguntas.map(({ apunte: { titulo } }) => titulo)).toEqual(['Llamar a Luis', 'Líderes']);
  expect(preguntas[1]?.ids).toEqual([serie.id, separada.id]);
  expect(porDecir(todos, [])).toEqual([]);
  expect(porDecir(todos, [dicha.id])).toEqual([]);
});

it('decirlo cambia solo eso, y en una serie vale para todas sus veces', async () => {
  const { repositorio } = montarAgenda();
  const serie = await guardarApunte(repositorio, {
    ...CITA,
    titulo: 'Líderes',
    repeticion: CADA_SEMANA,
    traslado: 20,
  });
  await cambiarDesde(
    repositorio,
    { id: serie.id, dia: '2027-01-06' },
    { ...serie, fecha: '2027-01-06', hora: '19:00' },
    'soloEste',
  );
  const tarea = await guardarApunte(repositorio, { ...TAREA, prioridad: 'urgente' });
  const { apuntes } = await repositorio.leer();
  const suyas = porDecir(apuntes, [serie.id])[0]?.ids ?? [];
  expect(suyas).toHaveLength(2);

  await decirDeQueEs(repositorio, { ids: suyas, ambito: 'ministerio' });

  const despues = (await repositorio.leer()).apuntes;
  expect(despues).toHaveLength(3);
  for (const antes of apuntes.filter(({ id }) => suyas.includes(id))) {
    const { actualizadoEn: _, ...igual } = antes;
    expect(despues.find(({ id }) => id === antes.id)).toMatchObject({
      ...igual,
      ambito: 'ministerio',
    });
  }
  expect(despues.find(({ id }) => id === tarea.id)?.ambito).toBeNull();
});

it('lo que se ha borrado mientras tanto no vuelve', async () => {
  const { repositorio } = montarAgenda();
  const tarea = await guardarApunte(repositorio, TAREA);
  await repositorio.eliminar(tarea.id);
  await decirDeQueEs(repositorio, { ids: [tarea.id], ambito: 'trabajo' });
  expect((await repositorio.leer()).apuntes).toEqual([]);
});
