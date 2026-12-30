// Casos de uso de Iglesia: pertenecer, grupos y acompañamiento.
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import type { FilaEvento, RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import {
  crearIglesiaEnMemoria,
  errorDeRed,
  type IglesiaEnMemoria,
} from '@shared/testing/iglesiaEnMemoria';

import {
  aMembresia,
  buscarIglesia,
  eventosDe,
  gruposDe,
  hacerEnLaIglesia,
  misIglesias,
  misMentorias,
  proximos,
  quienesPuedenAcompanar,
  solicitudesPara,
} from '../use-cases/gestionIglesia';

const MARTA = 'marta';
const IGLESIA = 'iglesia-1';

let iglesia: IglesiaEnMemoria;
const repo = (quien = MARTA) => iglesia.para(quien).iglesia;

beforeEach(() => {
  iglesia = crearIglesiaEnMemoria();
});

describe('buscar una iglesia', () => {
  it('un código con forma incorrecta se rechaza antes de llegar al servidor', async () => {
    const buscarPorCodigo = jest.fn(async () => null);
    await expect(buscarIglesia({ ...repo(), buscarPorCodigo }, '¿¡!?')).rejects.toMatchObject({
      claveMensaje: 'iglesia.errores.codigoInvalido',
    });
    expect(buscarPorCodigo).not.toHaveBeenCalled();
  });

  it('se normaliza a minúsculas antes de consultar', async () => {
    expect(await buscarIglesia(repo(), '  IGLESIA-DE-PRUEBA  ')).toMatchObject({ id: IGLESIA });
    expect(await buscarIglesia(repo(), 'otra')).toBeNull();
  });

  it.each([
    ['dictado', 'Iglesia de Prueba'],
    ['con tildes y sin guiones', 'iglésia  de prueba.'],
    [
      'dentro de la invitación, pegada entera',
      es.iglesia.invitar.mensaje
        .replace('{{nombre}}', 'La Paz: centro')
        .replace('{{codigo}}', 'iglesia-de-prueba'),
    ],
    [
      'dentro de la invitación en inglés',
      en.iglesia.invitar.mensaje.replace('{{codigo}}', 'iglesia-de-prueba'),
    ],
  ])('se encuentra también con el código %s', async (_como, escrito) => {
    expect(await buscarIglesia(repo(), escrito)).toMatchObject({ id: IGLESIA });
  });
});

describe('mis iglesias', () => {
  it('las abandonadas no aparecen', async () => {
    iglesia.entra(MARTA, 'Marta');
    expect(await misIglesias(repo(), MARTA)).toHaveLength(1);

    iglesia.datos.membresias[0]!.membership_status = 'left';
    expect(await misIglesias(repo(), MARTA)).toEqual([]);
  });

  it('un rol o un estado desconocidos se quedan en lo mínimo', () => {
    const fila = {
      id: 'm',
      church_id: IGLESIA,
      user_id: MARTA,
      role: 'emperador',
      membership_status: 'vitalicio',
      joined_at: null,
      display_name: null,
    };
    expect(aMembresia(fila)).toMatchObject({ rol: 'visitor', estado: 'pending' });
  });
});

describe('el nombre con el que le ven', () => {
  it.each(['pedirEntrar', 'cambiarNombre'] as const)('%s lo exige', async (hacer) => {
    const accion = (nombre: string) =>
      hacer === 'pedirEntrar'
        ? ({ hacer, iglesiaId: IGLESIA, nombre } as const)
        : ({ hacer, membresiaId: 'm', nombre } as const);
    await expect(hacerEnLaIglesia(repo(), MARTA, accion('   '))).rejects.toMatchObject({
      claveMensaje: 'iglesia.errores.nombreVacio',
    });
    await expect(hacerEnLaIglesia(repo(), MARTA, accion('a'.repeat(81)))).rejects.toMatchObject({
      claveMensaje: 'iglesia.errores.nombreLargo',
    });
  });

  it('se guarda sin los espacios de alrededor', async () => {
    await hacerEnLaIglesia(repo(), MARTA, {
      hacer: 'pedirEntrar',
      iglesiaId: IGLESIA,
      nombre: ' Marta ',
    });
    const [mia] = iglesia.datos.membresias;
    expect(mia).toMatchObject({ display_name: 'Marta', membership_status: 'pending' });

    await hacerEnLaIglesia(repo(), MARTA, {
      hacer: 'cambiarNombre',
      membresiaId: mia!.id,
      nombre: 'Marta R. ',
    });
    expect(mia?.display_name).toBe('Marta R.');
  });
});

describe('grupos y eventos', () => {
  it('de cada grupo se sabe si se está dentro, si se ha pedido o ninguna', async () => {
    iglesia.entra(MARTA, 'Marta');
    iglesia.grupo('g1', 'Jóvenes', MARTA);
    iglesia.grupo('g2', 'Música');
    iglesia.grupo('g3', 'Cocina');
    await hacerEnLaIglesia(repo(), MARTA, { hacer: 'pedirGrupo', grupoId: 'g2' });

    const grupos = await gruposDe(repo(), { iglesiaId: IGLESIA, usuarioId: MARTA });
    expect(grupos.map(({ id, mio }) => [id, mio?.dentro ?? null])).toEqual([
      ['g1', true],
      ['g2', false],
      ['g3', null],
    ]);
  });

  it('apuntarse y desapuntarse', async () => {
    iglesia.datos.eventos.push({
      id: 'e1',
      church_id: IGLESIA,
      title: 'Vigilia',
      description: null,
      location: null,
      starts_at: '2026-09-01T19:00:00.000Z',
      ends_at: null,
      capacity: null,
      registration_required: true,
      status: 'scheduled',
    });
    const voy = async () =>
      (await eventosDe(repo(), { iglesiaId: IGLESIA, usuarioId: MARTA }))[0]?.inscrito;

    await hacerEnLaIglesia(repo(), MARTA, { hacer: 'apuntarse', eventoId: 'e1' });
    expect(await voy()).toBe(true);
    await hacerEnLaIglesia(repo(), MARTA, { hacer: 'desapuntarse', eventoId: 'e1' });
    expect(await voy()).toBe(false);
  });

  describe('con aforo', () => {
    const vigilia = (extra: Partial<FilaEvento> = {}): FilaEvento => ({
      id: 'e1',
      church_id: IGLESIA,
      title: 'Vigilia',
      description: null,
      location: null,
      starts_at: '2026-09-01T19:00:00.000Z',
      ends_at: null,
      capacity: 2,
      registration_required: true,
      status: 'scheduled',
      ...extra,
    });
    beforeEach(() => iglesia.entra(MARTA, 'Marta'));
    const eventos = (de: RepositorioIglesia = repo()) =>
      eventosDe(de, { iglesiaId: IGLESIA, usuarioId: MARTA });

    it('se sabe cuántas quedan, y en la última que se ocupa se dice', async () => {
      iglesia.datos.eventos.push(vigilia());
      expect((await eventos())[0]?.plazasLibres).toBe(2);
      for (const quien of ['ana', 'elisa']) {
        await hacerEnLaIglesia(repo(), quien, { hacer: 'apuntarse', eventoId: 'e1' });
      }
      expect((await eventos())[0]).toMatchObject({ aforo: 2, plazasLibres: 0, inscrito: false });
      await expect(
        hacerEnLaIglesia(repo(), MARTA, { hacer: 'apuntarse', eventoId: 'e1' }),
      ).rejects.toMatchObject({ claveMensaje: 'iglesia.errores.eventoLleno' });
    });

    it('otro fallo no se cuenta como que esté lleno', async () => {
      const sinRed = { ...repo(), inscribirse: () => Promise.reject(errorDeRed()) };
      await expect(
        hacerEnLaIglesia(sinRed, MARTA, { hacer: 'apuntarse', eventoId: 'e1' }),
      ).rejects.toMatchObject({ codigo: 'RED_NO_DISPONIBLE' });
    });

    it('si no se puede saber cuántas quedan, los eventos se ven igual', async () => {
      iglesia.datos.eventos.push(vigilia());
      const sinPlazas = { ...repo(), plazasLibres: () => Promise.reject(errorDeRed()) };
      expect((await eventos(sinPlazas))[0]).toMatchObject({ aforo: 2, plazasLibres: null });
    });

    it('sin ninguno con aforo no se pregunta', async () => {
      iglesia.datos.eventos.push(vigilia({ capacity: null }));
      const plazasLibres = jest.fn(async () => []);
      await eventos({ ...repo(), plazasLibres });
      expect(plazasLibres).not.toHaveBeenCalled();
    });
  });

  it('de lo cancelado solo se entera quien iba a ir', async () => {
    for (const id of ['e1', 'e2']) {
      iglesia.datos.eventos.push({
        id,
        church_id: IGLESIA,
        title: id,
        description: null,
        location: null,
        starts_at: '2026-09-01T19:00:00.000Z',
        ends_at: null,
        capacity: null,
        registration_required: true,
        status: 'cancelled',
      });
    }
    iglesia.datos.inscripciones.push({
      id: 'i1',
      event_id: 'e1',
      user_id: MARTA,
      status: 'registered',
    });
    const vistos = await eventosDe(repo(), { iglesiaId: IGLESIA, usuarioId: MARTA });
    expect(vistos.map(({ id, estado }) => [id, estado])).toEqual([['e1', 'cancelled']]);
  });

  it('los próximos son los que no han terminado; sin hora de fin, los de hoy en adelante', () => {
    const evento = (id: string, comienzaEn: string, terminaEn: string | null = null) => ({
      id,
      iglesiaId: IGLESIA,
      titulo: id,
      descripcion: null,
      grupo: null,
      lugar: null,
      comienzaEn,
      terminaEn,
      aforo: null,
      plazasLibres: null,
      requiereInscripcion: false,
      estado: 'scheduled' as const,
      inscrito: false,
    });
    // En Bogotá son las ocho de la tarde del día 1.
    const ahora = new Date('2026-09-02T01:00:00.000Z');
    expect(
      proximos(
        [
          evento('ayer', '2026-08-31T19:00:00.000Z'),
          evento('esta mañana', '2026-09-01T14:00:00.000Z'),
          evento('terminado', '2026-09-01T14:00:00.000Z', '2026-09-01T16:00:00.000Z'),
          evento('retiro en marcha', '2026-08-30T14:00:00.000Z', '2026-09-03T16:00:00.000Z'),
          evento('mañana', '2026-09-02T14:00:00.000Z'),
        ],
        ahora,
      ).map(({ id }) => id),
    ).toEqual(['esta mañana', 'retiro en marcha', 'mañana']);
  });
});

describe('acompañamiento', () => {
  beforeEach(() => {
    iglesia.entra(MARTA, 'Marta');
    iglesia.entra('elisa', 'Elisa', 'mentor');
    iglesia.entra('ana', 'Ana');
  });

  it('se le puede pedir a quien tiene un encargo, y no a uno mismo', async () => {
    const aQuien = (quien: string) =>
      quienesPuedenAcompanar(repo(quien), { iglesiaId: IGLESIA, usuarioId: quien });
    expect(await aQuien(MARTA)).toEqual([{ usuarioId: 'elisa', nombre: 'Elisa', rol: 'mentor' }]);
    expect(await aQuien('elisa')).toEqual([]);
  });

  it('cada una ve el nombre de la otra, y lo terminado deja de verse', async () => {
    await hacerEnLaIglesia(repo(), MARTA, {
      hacer: 'pedirAcompanamiento',
      iglesiaId: IGLESIA,
      mentorId: 'elisa',
    });
    expect((await misMentorias(repo(), MARTA)).map((una) => una.nombre)).toEqual(['Elisa']);
    const [deMarta] = await misMentorias(repo('elisa'), 'elisa');
    expect(deMarta).toMatchObject({ nombre: 'Marta', estado: 'pending' });

    await hacerEnLaIglesia(repo(), MARTA, {
      hacer: 'terminarAcompanamiento',
      mentoriaId: deMarta!.id,
    });
    expect(await misMentorias(repo(), MARTA)).toEqual([]);
  });
});

describe('lo que toca contestar', () => {
  beforeEach(async () => {
    iglesia.entra('elisa', 'Elisa', 'leader');
    iglesia.entra('ana', 'Ana');
    iglesia.grupo('g1', 'Jóvenes');
    await hacerEnLaIglesia(repo(), MARTA, {
      hacer: 'pedirEntrar',
      iglesiaId: IGLESIA,
      nombre: 'Marta',
    });
    await hacerEnLaIglesia(repo('ana'), 'ana', { hacer: 'pedirGrupo', grupoId: 'g1' });
    await hacerEnLaIglesia(repo('ana'), 'ana', {
      hacer: 'pedirAcompanamiento',
      iglesiaId: IGLESIA,
      mentorId: 'elisa',
    });
  });

  it('dice quién y para qué', async () => {
    const pedidas = await solicitudesPara(repo('elisa'), 'elisa');
    expect(pedidas.map(({ clase, nombre, donde }) => [clase, nombre, donde])).toEqual([
      ['iglesia', 'Marta', 'Iglesia de prueba'],
      ['grupo', 'Ana', 'Jóvenes'],
      ['acompanamiento', 'Ana', ''],
    ]);
  });

  it('a quien no lidera nada no le llega ninguna, ni pregunta por ellas', async () => {
    const solicitudesDeIngreso = jest.fn(async () => []);
    // Ni siquiera la suya: pedir algo no es tener que contestarlo.
    expect(await solicitudesPara({ ...repo('ana'), solicitudesDeIngreso }, 'ana')).toEqual([]);
    expect(solicitudesDeIngreso).not.toHaveBeenCalled();

    // Ni quien lo lideró y ya no está.
    iglesia.datos.membresias[0]!.membership_status = 'inactive';
    await solicitudesPara({ ...repo('elisa'), solicitudesDeIngreso }, 'elisa');
    expect(solicitudesDeIngreso).not.toHaveBeenCalled();
  });

  it.each([
    [true, 'active', 'active', 'active'],
    [false, 'inactive', 'left', 'rejected'],
  ])('contestar %s llega a cada sitio', async (aceptar, enIglesia, enGrupo, acompanada) => {
    for (const solicitud of await solicitudesPara(repo('elisa'), 'elisa')) {
      await hacerEnLaIglesia(repo('elisa'), 'elisa', { hacer: 'contestar', solicitud, aceptar });
    }
    const { membresias, deGrupo, mentorias } = iglesia.datos;
    expect(membresias.find((una) => una.user_id === MARTA)?.membership_status).toBe(enIglesia);
    expect(deGrupo[0]?.status).toBe(enGrupo);
    expect(mentorias[0]?.status).toBe(acompanada);
    expect(await solicitudesPara(repo('elisa'), 'elisa')).toEqual([]);
  });
});
