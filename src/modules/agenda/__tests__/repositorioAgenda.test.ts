// La frontera entre lo que se apunta y lo que sale del teléfono.
import { guardarApunte, alternarHecha } from '../use-cases/gestionAgenda';

import { CADA_SEMANA, CITA, montarAgenda, TAREA } from './enMemoria';

describe('lo que sale del teléfono', () => {
  afterEach(() => jest.useRealTimers());

  it('no lleva nada de la cita: ni el día, ni la hora, ni cada cuánto', async () => {
    // Cuándo se guardó sí se ve, y si coincidiera con la cita parecería que se escapa.
    jest.useFakeTimers({ now: new Date('2026-03-04T08:09:10.111Z'), advanceTimers: true });
    const { repositorio, motor, servidor } = montarAgenda();
    await guardarApunte(repositorio, {
      ...CITA,
      lugar: 'Panadería de la plaza',
      personas: ['Marta'],
      notas: 'Llevar el cuaderno',
      aviso: 60,
      repeticion: CADA_SEMANA,
    });

    await motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    ['Marta', 'Panadería', 'cuaderno', '2026-12-30', '17:00', 'semana', 'cita'].forEach((suelto) =>
      expect(crudo).not.toContain(suelto),
    );
  });

  it('de una tarea se ve cuándo se marcó, y nada más', async () => {
    const { repositorio, motor, servidor } = montarAgenda();
    const { id } = await guardarApunte(repositorio, TAREA);
    await alternarHecha(repositorio, { id, dia: '2026-12-29' }, '2026-12-29T15:00:00.000Z');

    await motor.sincronizar();

    expect(servidor.filas()).toHaveLength(1);
    expect(servidor.filas()[0]?.metadatos).toEqual({ completed_at: '2026-12-29T15:00:00.000Z' });
  });
});

describe('leer', () => {
  it('vuelve entero en otro teléfono', async () => {
    const { repositorio, motor, enUnTelefono } = montarAgenda();
    const guardada = await guardarApunte(repositorio, {
      ...CITA,
      horaFin: '18:30',
      personas: ['Marta', 'Luis'],
      repeticion: CADA_SEMANA,
    });
    await motor.sincronizar();

    const otro = enUnTelefono('dispositivo-2');
    await otro.motor.sincronizar();

    const { apuntes, ilegibles } = await otro.repositorio.leer();
    expect(ilegibles).toBe(0);
    expect(apuntes).toEqual([
      { ...guardada, creadoEn: expect.any(String), actualizadoEn: expect.any(String) },
    ]);
  });

  it('solo se abre lo que ha cambiado desde la vez anterior', async () => {
    const { repositorio, claveAgenda } = montarAgenda();
    await guardarApunte(repositorio, CITA);
    const { id } = await guardarApunte(repositorio, TAREA);
    const antes = await repositorio.leer();

    claveAgenda.mockClear();
    const igual = await repositorio.leer(antes);
    expect(claveAgenda).not.toHaveBeenCalled();
    expect(igual.apuntes).toEqual(antes.apuntes);

    await alternarHecha(repositorio, { id, dia: '2026-12-29' });
    claveAgenda.mockClear();
    const { apuntes } = await repositorio.leer(antes);
    expect(claveAgenda).toHaveBeenCalledTimes(1);
    expect(apuntes.find((uno) => uno.id === id)?.completadaEn).not.toBeNull();
  });

  it('lo que no se puede abrir se cuenta, y no tapa lo demás', async () => {
    const { repositorio, almacen, motor } = montarAgenda();
    await guardarApunte(repositorio, CITA);
    const { id } = await guardarApunte(repositorio, TAREA);
    const registro = (await almacen.obtener('agenda_items', id))!;
    await motor.registrarCambioLocal({
      id,
      tipoEntidad: 'agenda_items',
      sobre: { ...registro.sobre, nonce: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' },
      metadatos: registro.metadatos,
    });

    const { apuntes, ilegibles, abiertos } = await repositorio.leer();
    expect(apuntes.map(({ titulo }) => titulo)).toEqual([CITA.titulo]);
    expect(ilegibles).toBe(1);
    // No se da por visto: quizá la aplicación se estaba bloqueando.
    expect(abiertos.has(id)).toBe(false);
    expect(await repositorio.obtener(id)).toBeNull();
  });

  it('una lista vacía no pide la clave', async () => {
    // En una cuenta de antes no está hasta que hay conexión.
    const { repositorio, claveAgenda } = montarAgenda();
    expect(await repositorio.leer()).toMatchObject({ apuntes: [], ilegibles: 0 });
    expect(claveAgenda).not.toHaveBeenCalled();
  });

  it('lo borrado no está, y marcarlo no lo trae de vuelta', async () => {
    const { repositorio } = montarAgenda();
    const { id } = await guardarApunte(repositorio, TAREA);
    await repositorio.eliminar(id);

    expect(await repositorio.obtener(id)).toBeNull();
    expect(await repositorio.marcar(id, '2026-12-29T15:00:00.000Z')).toBeNull();
    expect((await repositorio.leer()).apuntes).toEqual([]);
  });
});

it('marcarla en un teléfono y corregirla en otro: valen las dos cosas', async () => {
  const { repositorio, motor, enUnTelefono } = montarAgenda();
  const { id } = await guardarApunte(repositorio, TAREA);
  await motor.sincronizar();
  const otro = enUnTelefono('dispositivo-2');
  await otro.motor.sincronizar();

  await alternarHecha(repositorio, { id, dia: '2026-12-29' });
  await guardarApunte(otro.repositorio, { ...TAREA, id, titulo: 'Reservar el salón grande' });
  await motor.sincronizar();
  await otro.motor.sincronizar();
  await motor.sincronizar();

  for (const { repositorio: cual } of [{ repositorio }, otro]) {
    expect(await cual.obtener(id)).toMatchObject({
      titulo: 'Reservar el salón grande',
      completadaEn: expect.any(String),
    });
  }
});
