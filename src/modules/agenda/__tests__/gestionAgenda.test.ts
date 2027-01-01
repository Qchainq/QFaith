// Apuntar, cambiar y quitar. Lo delicado es lo que se repite: que cambiar una vez no
// cambie las que ya pasaron.
import { AVISO_MAXIMO } from '@shared/services/contenido/agenda';
import { fingirHoy } from '@shared/testing/fingirHoy';

import type { BorradorApunte } from '../models/apunte';
import { acabaEl, estaHecha, serieDe } from '../models/apunte';
import { diasEnQueCae } from '../models/repeticion';
import {
  alternarHecha,
  cambiarDesde,
  guardarApunte,
  marcarLaAccion,
  pasarA,
  ponerDeNuevo,
  prepararApunte,
  quitarApunte,
} from '../use-cases/gestionAgenda';

import { CADA_SEMANA, CITA, montarAgenda, TAREA } from './enMemoria';

/** Miércoles, a mediodía en Bogotá: el día de la primera reunión. */
beforeEach(() => fingirHoy('2026-12-30T17:00:00.000Z'));
afterEach(() => jest.useRealTimers());

const errorDe = (cambios: Partial<BorradorApunte>): string => {
  try {
    prepararApunte({ ...CITA, ...cambios });
  } catch (error) {
    return (error as { claveMensaje: string }).claveMensaje;
  }
  return 'ninguno';
};

describe('lo que se sobrentiende', () => {
  it.each([
    [{ titulo: '   ' }, 'agenda.errores.sinTitulo'],
    [{ titulo: 'a'.repeat(201) }, 'agenda.errores.tituloLargo'],
    [{ lugar: 'a'.repeat(201) }, 'agenda.errores.lugarLargo'],
    [{ notas: 'a'.repeat(10_001) }, 'agenda.errores.notasLargas'],
    [{ fecha: null }, 'agenda.errores.sinDia'],
    [{ fechaFin: '2026-12-29' }, 'agenda.errores.acabaAntes'],
    [{ repeticion: { ...CADA_SEMANA, hasta: '2026-12-29' } }, 'agenda.errores.repiteAntes'],
    // Se acaba el jueves, y solo es los viernes.
    [
      { repeticion: { ...CADA_SEMANA, dias: [5], hasta: '2026-12-31' } },
      'agenda.errores.repiteAntes',
    ],
    [{ aviso: AVISO_MAXIMO }, 'ninguno'],
  ])('%j → %s', (cambios, error) => {
    expect(errorDe(cambios)).toBe(error);
  });

  it('más nombres de los que caben, o uno demasiado largo, se dicen: no se pierden', () => {
    const personas = Array.from({ length: 51 }, (_, i) => `Persona ${i}`);
    expect(errorDe({ personas })).toBe('agenda.errores.muchasPersonas');
    expect(errorDe({ personas: [...personas.slice(1), 'Persona 1 '] })).toBe('ninguno');
    const largo = 'a'.repeat(121);
    expect(errorDe({ personas: ['Ana', largo] })).toBe('agenda.errores.nombreLargo');
    expect(errorDe({ clase: 'tarea', encargadaA: largo })).toBe('agenda.errores.nombreLargo');
  });

  it('quita lo que sobra: espacios y nombres repetidos', () => {
    expect(
      prepararApunte({
        ...CITA,
        titulo: ' Café ',
        lugar: ' Plaza ',
        personas: [' Ana', 'Ana', ''],
      }),
    ).toMatchObject({ titulo: 'Café', lugar: 'Plaza', personas: ['Ana'] });
  });

  it('una tarea sin día no tiene hora, ni aviso, ni se repite', () => {
    expect(
      prepararApunte({ ...TAREA, hora: '10:00', aviso: 10, repeticion: CADA_SEMANA }),
    ).toMatchObject({ fecha: null, hora: null, aviso: null, repeticion: null });
  });

  it('una tarea sin día tampoco acaba ninguno', async () => {
    const apunte = await guardarApunte(montarAgenda().repositorio, TAREA);
    expect(acabaEl({ apunte, dia: '' })).toBe('');
  });

  it('lo que hace otra persona no avisa aquí, y a una cita se va: no se encarga', () => {
    const deMarta = { ...TAREA, fecha: '2026-12-30', aviso: 10, encargadaA: ' Marta ' };
    expect(prepararApunte(deMarta)).toMatchObject({ encargadaA: 'Marta', aviso: null });
    expect(prepararApunte({ ...deMarta, encargadaA: ' ' })).toMatchObject({ aviso: 10 });
    expect(prepararApunte({ ...CITA, encargadaA: 'Marta' })).toMatchObject({ encargadaA: '' });
  });

  it('de diez de la noche a dos de la mañana acaba al día siguiente', () => {
    expect(prepararApunte({ ...CITA, hora: '22:00', horaFin: '02:00' })).toMatchObject({
      fecha: '2026-12-30',
      fechaFin: '2026-12-31',
    });
    expect(prepararApunte({ ...CITA, horaFin: '18:00' }).fechaFin).toBeNull();
    // A la misma hora es que no se sabe cuándo acaba.
    expect(prepararApunte({ ...CITA, horaFin: '17:00' }).horaFin).toBeNull();
  });

  it('sin hora de empezar no hay hora de acabar, y una tarea no acaba', () => {
    expect(prepararApunte({ ...CITA, hora: null, horaFin: '18:00' }).horaFin).toBeNull();
    expect(
      prepararApunte({ ...CITA, clase: 'tarea', horaFin: '18:00', fechaFin: '2027-01-02' }),
    ).toMatchObject({ fechaFin: null, horaFin: null });
  });

  it('«cada viernes», apuntado un miércoles, empieza el viernes y dura lo mismo', () => {
    expect(
      prepararApunte({
        ...CITA,
        fechaFin: '2027-01-01',
        repeticion: { ...CADA_SEMANA, intervalo: 2, dias: [5] },
      }),
    ).toMatchObject({ fecha: '2027-01-01', fechaFin: '2027-01-03' });
  });
});

/** Una reunión de cada miércoles, con lo que queda de ella en la agenda. */
async function conReunion(cambios: Partial<BorradorApunte> = {}) {
  const montada = montarAgenda();
  const { repositorio } = montada;
  const reunion = await guardarApunte(repositorio, {
    ...CITA,
    titulo: 'Reunión',
    repeticion: CADA_SEMANA,
    ...cambios,
  });
  /** «Día título hora», de aquí a principios de febrero. */
  const queda = async () =>
    (await repositorio.leer()).apuntes
      .flatMap((uno) =>
        diasEnQueCae(serieDe(uno), '2026-12-01', '2027-01-31').map(
          (dia) => `${dia} ${uno.titulo} ${uno.hora}`,
        ),
      )
      .sort();
  return { ...montada, reunion, queda };
}

describe('cambiar lo que se repite', () => {
  it('solo esta vez: las demás siguen igual', async () => {
    const { repositorio, reunion, queda } = await conReunion();

    const suelta = await cambiarDesde(
      repositorio,
      { id: reunion.id, dia: '2027-01-06' },
      { ...reunion, fecha: '2027-01-07', hora: '19:00' },
      'soloEste',
    );

    expect(suelta).toMatchObject({ repeticion: null, fecha: '2027-01-07' });
    expect(await queda()).toEqual([
      '2026-12-30 Reunión 17:00',
      '2027-01-07 Reunión 19:00',
      '2027-01-13 Reunión 17:00',
      '2027-01-20 Reunión 17:00',
      '2027-01-27 Reunión 17:00',
    ]);
  });

  it('esta y las que vienen: las que ya pasaron se quedan como fueron', async () => {
    const { repositorio, reunion, queda } = await conReunion();

    await cambiarDesde(
      repositorio,
      { id: reunion.id, dia: '2027-01-13' },
      { ...reunion, fecha: '2027-01-13', hora: '20:00' },
      'siguientes',
    );

    expect(await queda()).toEqual([
      '2026-12-30 Reunión 17:00',
      '2027-01-06 Reunión 17:00',
      '2027-01-13 Reunión 20:00',
      '2027-01-20 Reunión 20:00',
      '2027-01-27 Reunión 20:00',
    ]);
  });

  it('desde la primera son todas, y sigue siendo la misma', async () => {
    const { repositorio, reunion, queda } = await conReunion();

    const cambiada = await cambiarDesde(
      repositorio,
      { id: reunion.id, dia: '2026-12-30' },
      { ...reunion, titulo: 'Equipo' },
      'siguientes',
    );

    expect(cambiada.id).toBe(reunion.id);
    expect(await queda()).toHaveLength(5);
    expect((await repositorio.leer()).apuntes).toHaveLength(1);
  });

  it('los días que ya se habían quitado siguen quitados', async () => {
    const { repositorio, reunion, queda } = await conReunion();
    await quitarApunte(repositorio, { id: reunion.id, dia: '2027-01-20' }, 'soloEste');
    await cambiarDesde(
      repositorio,
      { id: reunion.id, dia: '2027-01-06' },
      { ...reunion, fecha: '2027-01-06', hora: '20:00' },
      'siguientes',
    );
    expect(await queda()).toEqual([
      '2026-12-30 Reunión 17:00',
      '2027-01-06 Reunión 20:00',
      '2027-01-13 Reunión 20:00',
      '2027-01-27 Reunión 20:00',
    ]);
  });

  describe('al pasar la serie a otro día, los que se habían quitado van con ella', () => {
    /** De los miércoles, con uno ya quitado, a otro día desde una de sus veces. */
    async function sinUna(
      quitada: string,
      desde: string,
      cambios: Partial<BorradorApunte>,
      deEntrada: Partial<BorradorApunte> = {},
    ): Promise<string[]> {
      const { repositorio, reunion, queda } = await conReunion(deEntrada);
      await quitarApunte(repositorio, { id: reunion.id, dia: quitada }, 'soloEste');
      const cual = { id: reunion.id, dia: desde };
      await cambiarDesde(repositorio, cual, { ...reunion, ...cambios }, 'siguientes');
      return (await queda()).map((uno) => uno.slice(0, 10));
    }

    it('la que no hubo el miércoles tampoco la hay el jueves', async () => {
      expect(await sinUna('2027-01-20', '2027-01-06', { fecha: '2027-01-07' })).toEqual([
        '2026-12-30',
        '2027-01-07',
        '2027-01-14',
        '2027-01-28',
      ]);
      // Desde la primera, que sigue siendo la misma cita.
      expect(await sinUna('2027-01-20', '2026-12-30', { fecha: '2026-12-31' })).toEqual([
        '2026-12-31',
        '2027-01-07',
        '2027-01-14',
        '2027-01-28',
      ]);
    });

    it('el día que se acaba de elegir es que la hay, aunque se hubiera quitado', async () => {
      const desdeEl20 = ['2027-01-20', '2027-01-27'];
      expect(await sinUna('2027-01-20', '2027-01-13', { fecha: '2027-01-20' })).toEqual([
        '2026-12-30',
        '2027-01-06',
        ...desdeEl20,
      ]);
      expect(await sinUna('2027-01-20', '2026-12-30', { fecha: '2027-01-20' })).toEqual(desdeEl20);
    });

    it('no se quita otra en su lugar: ni la que sigue, ni la que ya había ese día', async () => {
      const cadaDos = { ...CADA_SEMANA, intervalo: 2 };
      expect(
        await sinUna('2027-01-13', '2027-01-06', { fecha: '2027-01-06', repeticion: cadaDos }),
      ).toEqual(['2026-12-30', '2027-01-06', '2027-01-20']);

      // De miércoles y viernes a solo los viernes: el viernes ya la había, y la sigue habiendo.
      const dosDias = { repeticion: { ...CADA_SEMANA, dias: [3, 5] } };
      const viernes = { fecha: '2027-01-08', repeticion: { ...CADA_SEMANA, dias: [5] } };
      expect(await sinUna('2027-01-20', '2027-01-06', viernes, dosDias)).toEqual([
        '2026-12-30',
        '2027-01-01',
        '2027-01-08',
        '2027-01-15',
        '2027-01-22',
        '2027-01-29',
      ]);
    });

    it('y lo hecho de una tarea sigue hecho', async () => {
      for (const [desde, fecha] of [
        ['2027-01-06', '2027-01-07'],
        ['2026-12-30', '2026-12-31'],
      ] as const) {
        const { repositorio, reunion } = await conReunion({ clase: 'tarea' });
        await alternarHecha(repositorio, { id: reunion.id, dia: '2027-01-13' });
        const nueva = await cambiarDesde(
          repositorio,
          { id: reunion.id, dia: desde },
          { ...reunion, fecha },
          'siguientes',
        );
        expect(nueva.hechas).toEqual(['2027-01-14']);
      }
    });
  });

  it('si mientras tanto se borró, lo escrito se guarda igual', async () => {
    const { repositorio, reunion } = await conReunion();
    await repositorio.eliminar(reunion.id);
    const guardada = await cambiarDesde(
      repositorio,
      { id: reunion.id, dia: '2027-01-06' },
      { ...reunion, titulo: 'Equipo' },
      'soloEste',
    );
    expect(guardada.titulo).toBe('Equipo');
  });

  it('deja de repetirse: vuelve a ser una sola, sin restos', async () => {
    const { repositorio, reunion } = await conReunion();
    await quitarApunte(repositorio, { id: reunion.id, dia: '2027-01-20' }, 'soloEste');
    expect(await guardarApunte(repositorio, { ...reunion, repeticion: null })).toMatchObject({
      saltadas: [],
      repeticion: null,
    });
  });
});

describe('desde un día que ya pasó', () => {
  /** Reunión de los miércoles desde el 30 de diciembre, y hoy es jueves 28 de enero. */
  async function yaEmpezada(cambios: Partial<BorradorApunte> = {}) {
    const montada = await conReunion(cambios);
    fingirHoy('2027-01-28T17:00:00.000Z');
    const { repositorio, reunion } = montada;
    const cambiar = (
      dia: string,
      cambio: Partial<BorradorApunte> = {},
      id = reunion.id,
    ): ReturnType<typeof cambiarDesde> =>
      cambiarDesde(
        repositorio,
        { id, dia },
        { ...reunion, fecha: dia, titulo: 'Equipo', ...cambio },
        'siguientes',
      );
    /** «Día título», de todo lo que hay, hasta mediados de febrero. */
    const queda = async () =>
      (await repositorio.leer()).apuntes
        .flatMap((uno) =>
          diasEnQueCae(serieDe(uno), '2026-12-01', '2027-02-15').map(
            (dia) => `${dia} ${uno.titulo}`,
          ),
        )
        .sort();
    return { ...montada, cambiar, queda };
  }

  it('cambia ese y los de hoy en adelante: los de en medio se quedan como fueron', async () => {
    const { cambiar, queda } = await yaEmpezada();
    await cambiar('2027-01-06');
    expect(await queda()).toEqual([
      '2026-12-30 Reunión',
      '2027-01-06 Equipo',
      '2027-01-13 Reunión',
      '2027-01-20 Reunión',
      '2027-01-27 Reunión',
      '2027-02-03 Equipo',
      '2027-02-10 Equipo',
    ]);
  });

  it('también desde la primera de todas', async () => {
    const { cambiar, queda } = await yaEmpezada();
    await cambiar('2026-12-30');
    expect(await queda()).toEqual([
      '2026-12-30 Equipo',
      '2027-01-06 Reunión',
      '2027-01-13 Reunión',
      '2027-01-20 Reunión',
      '2027-01-27 Reunión',
      '2027-02-03 Equipo',
      '2027-02-10 Equipo',
    ]);
  });

  it('la última que pasó, y la de hoy, como siempre: no hay ninguna en medio', async () => {
    const { cambiar, queda, repositorio } = await yaEmpezada();
    const nueva = await cambiar('2027-01-27');
    expect(nueva.saltadas).toEqual([]);
    expect((await queda()).slice(3)).toEqual([
      '2027-01-20 Reunión',
      '2027-01-27 Equipo',
      '2027-02-03 Equipo',
      '2027-02-10 Equipo',
    ]);
    expect((await repositorio.leer()).apuntes).toHaveLength(2);
  });

  it('al pasarla de día, o al cambiar cada cuánto, no aparece nada en días pasados', async () => {
    const alJueves = await yaEmpezada();
    await alJueves.cambiar('2027-01-06', { fecha: '2027-01-07' });
    expect(await alJueves.queda()).toEqual([
      '2026-12-30 Reunión',
      '2027-01-07 Equipo',
      '2027-01-13 Reunión',
      '2027-01-20 Reunión',
      '2027-01-27 Reunión',
      '2027-01-28 Equipo',
      '2027-02-04 Equipo',
      '2027-02-11 Equipo',
    ]);

    // De los miércoles a los lunes y miércoles, desde el último que pasó.
    const dosDias = await yaEmpezada();
    await dosDias.cambiar('2027-01-20', { repeticion: { ...CADA_SEMANA, dias: [1, 3] } });
    expect((await dosDias.queda()).slice(3)).toEqual([
      '2027-01-20 Equipo',
      '2027-01-27 Reunión',
      '2027-02-01 Equipo',
      '2027-02-03 Equipo',
      '2027-02-08 Equipo',
      '2027-02-10 Equipo',
      '2027-02-15 Equipo',
    ]);
  });

  it('si deja de repetirse, o acaba, lo pasado sigue ahí y lo que venía no', async () => {
    for (const repeticion of [null, { ...CADA_SEMANA, hasta: '2027-01-13' }]) {
      const { cambiar, queda } = await yaEmpezada();
      await cambiar('2027-01-06', { repeticion });
      expect(await queda()).toEqual([
        '2026-12-30 Reunión',
        '2027-01-06 Equipo',
        '2027-01-13 Reunión',
        '2027-01-20 Reunión',
        '2027-01-27 Reunión',
      ]);
    }
  });

  it('una que ya había acabado no revive', async () => {
    const { cambiar, queda } = await yaEmpezada({
      repeticion: { ...CADA_SEMANA, hasta: '2027-01-20' },
    });
    await cambiar('2027-01-06', { repeticion: { ...CADA_SEMANA, hasta: '2027-01-20' } });
    expect(await queda()).toEqual([
      '2026-12-30 Reunión',
      '2027-01-06 Equipo',
      '2027-01-13 Reunión',
      '2027-01-20 Reunión',
    ]);
  });

  it('de una tarea, lo hecho sigue hecho donde estaba', async () => {
    const { repositorio, reunion, cambiar } = await yaEmpezada({ clase: 'tarea' });
    for (const dia of ['2027-01-06', '2027-01-13']) {
      await alternarHecha(repositorio, { id: reunion.id, dia });
    }
    expect((await cambiar('2027-01-06')).hechas).toEqual(['2027-01-06']);
    expect((await repositorio.obtener(reunion.id))?.hechas).toContain('2027-01-13');
  });

  it('al quitar desde ella, se va esa y las de hoy en adelante', async () => {
    const { repositorio, reunion, queda } = await yaEmpezada();
    await quitarApunte(repositorio, { id: reunion.id, dia: '2027-01-13' }, 'siguientes');
    expect(await queda()).toEqual([
      '2026-12-30 Reunión',
      '2027-01-06 Reunión',
      '2027-01-20 Reunión',
      '2027-01-27 Reunión',
    ]);
  });

  it('desde la primera tampoco se lleva las que pasaron', async () => {
    const { repositorio, reunion, queda } = await yaEmpezada();
    await quitarApunte(repositorio, { id: reunion.id, dia: '2026-12-30' }, 'siguientes');
    expect(await queda()).toEqual([
      '2027-01-06 Reunión',
      '2027-01-13 Reunión',
      '2027-01-20 Reunión',
      '2027-01-27 Reunión',
    ]);
  });
});

describe('lo de cada 31, cambiado en un mes que no llega', () => {
  const EL_31 = { ...CADA_SEMANA, cada: 'mes' } as const;

  async function conCierre(cambios: Partial<BorradorApunte> = {}) {
    const { repositorio } = montarAgenda();
    const serie = await guardarApunte(repositorio, {
      ...CITA,
      titulo: 'Cierre',
      fecha: '2027-01-31',
      repeticion: EL_31,
      ...cambios,
    });
    const cambiar = (
      id: string,
      dia: string,
      cambio: Partial<BorradorApunte> = {},
    ): ReturnType<typeof cambiarDesde> =>
      cambiarDesde(
        repositorio,
        { id, dia },
        { ...serie, fecha: dia, titulo: 'Cierre nuevo', ...cambio },
        'siguientes',
      );
    /** «Día título», de todo lo que hay. */
    const queda = async (hasta = '2027-06-30') =>
      (await repositorio.leer()).apuntes
        .flatMap((uno) =>
          diasEnQueCae(serieDe(uno), '2027-01-01', hasta).map((dia) => `${dia} ${uno.titulo}`),
        )
        .sort();
    return { repositorio, serie, cambiar, queda };
  }

  it('sigue siendo del 31, y no del 28 para siempre', async () => {
    const { serie, cambiar, queda } = await conCierre();
    await cambiar(serie.id, '2027-02-28');

    expect(await queda()).toEqual([
      '2027-01-31 Cierre',
      '2027-02-28 Cierre nuevo',
      '2027-03-31 Cierre nuevo',
      '2027-04-30 Cierre nuevo',
      '2027-05-31 Cierre nuevo',
      '2027-06-30 Cierre nuevo',
    ]);
  });

  it('y otra vez, en la misma o en una de después', async () => {
    const { serie, cambiar, queda } = await conCierre();
    const nueva = await cambiar(serie.id, '2027-02-28');
    await cambiar(nueva.id, '2027-02-28', { titulo: 'Otra vez' });
    await cambiar(nueva.id, '2027-04-30', { titulo: 'La tercera' });

    expect(await queda()).toEqual([
      '2027-01-31 Cierre',
      '2027-02-28 Otra vez',
      '2027-03-31 Otra vez',
      '2027-04-30 La tercera',
      '2027-05-31 La tercera',
      '2027-06-30 La tercera',
    ]);
  });

  it('lo que se había quitado sigue quitado, y lo que dura dos días los dura', async () => {
    const { repositorio, serie, cambiar, queda } = await conCierre({ fechaFin: '2027-02-01' });
    await quitarApunte(repositorio, { id: serie.id, dia: '2027-04-30' }, 'soloEste');
    const nueva = await cambiar(serie.id, '2027-02-28', { fechaFin: '2027-03-01' });

    expect(acabaEl({ apunte: nueva, dia: '2027-02-28' })).toBe('2027-03-01');
    expect(await queda('2027-05-31')).toEqual([
      '2027-01-31 Cierre',
      '2027-02-28 Cierre nuevo',
      '2027-03-31 Cierre nuevo',
      '2027-05-31 Cierre nuevo',
    ]);
  });

  it('de una tarea, lo hecho sigue hecho', async () => {
    const { repositorio, serie, cambiar } = await conCierre({ clase: 'tarea' });
    await alternarHecha(repositorio, { id: serie.id, dia: '2027-01-31' });
    await alternarHecha(repositorio, { id: serie.id, dia: '2027-02-28' });
    const nueva = await cambiar(serie.id, '2027-02-28');

    expect(nueva.hechas).toEqual(['2027-02-28']);
    expect((await repositorio.obtener(serie.id))?.hechas).toContain('2027-01-31');
  });

  it('si se elige otro día, o deja de ser de cada mes, es de ese', async () => {
    const otroDia = await conCierre();
    await otroDia.cambiar(otroDia.serie.id, '2027-02-28', { fecha: '2027-02-27' });
    expect(await otroDia.queda('2027-03-31')).toEqual([
      '2027-01-31 Cierre',
      '2027-02-27 Cierre nuevo',
      '2027-03-27 Cierre nuevo',
    ]);

    const cadaAno = await conCierre();
    const nueva = await cadaAno.cambiar(cadaAno.serie.id, '2027-02-28', {
      repeticion: { ...EL_31, cada: 'ano' },
    });
    expect(nueva).toMatchObject({ fecha: '2027-02-28', saltadas: [] });
  });

  it('no puede acabar antes de la que se cambia, aunque empiece a contar desde antes', async () => {
    const { serie, cambiar, queda } = await conCierre();
    const repeticion = { ...EL_31, hasta: '2027-02-15' };
    await expect(cambiar(serie.id, '2027-02-28', { repeticion })).rejects.toMatchObject({
      claveMensaje: 'agenda.errores.repiteAntes',
    });
    expect(await queda('2027-02-28')).toEqual(['2027-01-31 Cierre', '2027-02-28 Cierre']);
  });

  it('el 29 de febrero vuelve a serlo cuando lo hay', async () => {
    const { serie, cambiar, queda } = await conCierre({
      titulo: 'Aniversario',
      fecha: '2028-02-29',
      repeticion: { ...EL_31, cada: 'ano' },
    });
    await cambiar(serie.id, '2030-02-28');
    expect(await queda('2032-12-31')).toEqual([
      '2028-02-29 Aniversario',
      '2029-02-28 Aniversario',
      '2030-02-28 Cierre nuevo',
      '2031-02-28 Cierre nuevo',
      '2032-02-29 Cierre nuevo',
    ]);
  });
});

describe('quitar', () => {
  it('una vez, o desde una en adelante', async () => {
    const { repositorio, reunion, queda } = await conReunion();
    await quitarApunte(repositorio, { id: reunion.id, dia: '2027-01-06' }, 'soloEste');
    await quitarApunte(repositorio, { id: reunion.id, dia: '2027-01-20' }, 'siguientes');
    expect(await queda()).toEqual(['2026-12-30 Reunión 17:00', '2027-01-13 Reunión 17:00']);
  });

  it('sin ninguna vez, va a la papelera entera y no se queda escondida', async () => {
    const { repositorio, reunion } = await conReunion();
    await quitarApunte(repositorio, { id: reunion.id, dia: '2026-12-30' }, 'siguientes');
    expect(await repositorio.obtener(reunion.id)).toBeNull();
  });

  it('lo que no se repite se quita entero', async () => {
    const { repositorio } = montarAgenda();
    const { id, fecha } = await guardarApunte(repositorio, CITA);
    await quitarApunte(repositorio, { id, dia: fecha! }, 'soloEste');
    expect(await repositorio.obtener(id)).toBeNull();
  });
});

describe('deshacer lo quitado', () => {
  it.each([
    ['solo una', '2027-01-06', 'soloEste', '2026-12-30T17:00:00.000Z'],
    ['desde una en adelante', '2027-01-13', 'siguientes', '2026-12-30T17:00:00.000Z'],
    ['desde una que ya pasó', '2027-01-06', 'siguientes', '2027-01-22T17:00:00.000Z'],
    ['todas, que van a la papelera', '2026-12-30', 'siguientes', '2026-12-30T17:00:00.000Z'],
  ] as const)('%s: vuelve a estar como estaba', async (_, dia, alcance, ahora) => {
    const hasta = '2027-03-31';
    const { repositorio, reunion, queda } = await conReunion({
      repeticion: { ...CADA_SEMANA, hasta },
    });
    await quitarApunte(repositorio, { id: reunion.id, dia: '2027-01-20' }, 'soloEste');
    const antes = await repositorio.obtener(reunion.id);
    const habia = await queda();
    fingirHoy(ahora);

    const quitado = (await quitarApunte(repositorio, { id: reunion.id, dia }, alcance))!;
    expect(await queda()).not.toEqual(habia);
    await ponerDeNuevo(repositorio, quitado);

    expect(await queda()).toEqual(habia);
    expect(await repositorio.obtener(reunion.id)).toMatchObject({
      saltadas: antes!.saltadas,
      repeticion: { hasta },
    });
  });

  it('lo que haya cambiado mientras tanto se queda', async () => {
    const { repositorio, reunion, queda } = await conReunion();
    const cual = { id: reunion.id, dia: '2027-01-06' };
    const quitado = (await quitarApunte(repositorio, cual, 'soloEste'))!;
    const llegado = (await repositorio.obtener(reunion.id))!;
    await guardarApunte(repositorio, { ...llegado, titulo: 'Equipo' });
    await ponerDeNuevo(repositorio, quitado);
    expect(await queda()).toHaveLength(5);
    expect((await repositorio.obtener(reunion.id))?.titulo).toBe('Equipo');
  });

  it('si ya no está, se dice', async () => {
    const { repositorio, reunion } = await conReunion();
    const cual = { id: reunion.id, dia: '2027-01-06' };
    const quitado = (await quitarApunte(repositorio, cual, 'soloEste'))!;
    await repositorio.eliminar(reunion.id);
    await expect(ponerDeNuevo(repositorio, quitado)).rejects.toMatchObject({
      claveMensaje: 'agenda.detalle.noExiste',
    });
  });

  it('lo que no se repite va a la papelera, y de ahí se recupera', async () => {
    const { repositorio } = montarAgenda();
    const { id, fecha } = await guardarApunte(repositorio, CITA);
    expect(await quitarApunte(repositorio, { id, dia: fecha! }, 'siguientes')).toBeNull();
  });
});

describe('marcar tareas', () => {
  const HOY = '2026-12-30';
  const AHORA = '2026-12-30T15:00:00.000Z';

  it('una suelta se marca y se desmarca', async () => {
    const { repositorio } = montarAgenda();
    const { id } = await guardarApunte(repositorio, TAREA);
    const hecha = (await alternarHecha(repositorio, { id, dia: HOY }, AHORA))!;
    expect(estaHecha({ apunte: hecha, dia: HOY })).toBe(true);
    const otraVez = (await alternarHecha(repositorio, { id, dia: HOY }))!;
    expect(estaHecha({ apunte: otraVez, dia: HOY })).toBe(false);
  });

  it('de una que se repite, solo ese día', async () => {
    const { repositorio, reunion } = await conReunion({ clase: 'tarea' });
    const marcada = (await alternarHecha(repositorio, { id: reunion.id, dia: HOY }))!;
    expect(estaHecha({ apunte: marcada, dia: HOY })).toBe(true);
    expect(estaHecha({ apunte: marcada, dia: '2027-01-06' })).toBe(false);
    expect((await alternarHecha(repositorio, { id: reunion.id, dia: HOY }))?.hechas).toEqual([]);
  });

  it('una cita no se marca, ni lo que ya no está', async () => {
    const { repositorio } = montarAgenda();
    const { id } = await guardarApunte(repositorio, CITA);
    expect(await alternarHecha(repositorio, { id, dia: HOY })).toBeNull();
    expect(await alternarHecha(repositorio, { id: 'otra', dia: HOY })).toBeNull();
  });

  it('lo hecho sigue hecho al empezar a repetirse, al dejar de hacerlo y al corregirla', async () => {
    const { repositorio } = montarAgenda();
    const suelta = await guardarApunte(repositorio, { ...TAREA, fecha: HOY });
    await alternarHecha(repositorio, { id: suelta.id, dia: HOY }, AHORA);

    const corregida = await guardarApunte(repositorio, { ...suelta, titulo: 'Otra' });
    expect(corregida.completadaEn).toBe(AHORA);

    const serie = await guardarApunte(repositorio, { ...corregida, repeticion: CADA_SEMANA });
    expect(serie).toMatchObject({ hechas: [HOY], completadaEn: null });

    const otra = await guardarApunte(repositorio, { ...serie, repeticion: null }, AHORA);
    expect(otra).toMatchObject({ hechas: [], completadaEn: AHORA });

    // Convertida en cita ya no es algo que se haga.
    expect(await guardarApunte(repositorio, { ...otra, clase: 'cita' })).toMatchObject({
      hechas: [],
      completadaEn: null,
    });
  });

  it('la acción de un plan se hace y se desdice desde él, y no toca las demás', async () => {
    const { repositorio } = montarAgenda();
    const suya = await guardarApunte(repositorio, { ...TAREA, accionDe: 'mi-plan:3' });
    const deOtroDia = await guardarApunte(repositorio, { ...TAREA, accionDe: 'mi-plan:4' });
    const suelta = await guardarApunte(repositorio, TAREA);
    const decir = async (hecha: boolean) => {
      const { apuntes } = await repositorio.leer();
      return marcarLaAccion(repositorio, apuntes, { accionDe: 'mi-plan:3', hecha }, AHORA);
    };
    const cuando = async (id: string) => (await repositorio.obtener(id))?.completadaEn;

    expect(await decir(true)).toBe(true);
    expect(await cuando(suya.id)).toBe(AHORA);
    expect(await cuando(deOtroDia.id)).toBeNull();
    expect(await cuando(suelta.id)).toBeNull();
    // Ya lo estaba: no se vuelve a guardar.
    expect(await decir(true)).toBe(false);
    expect(await decir(false)).toBe(true);
    expect(await cuando(suya.id)).toBeNull();
  });

  it('corregirla no la separa de su plan; hecha cita, el plan no la marca', async () => {
    const { repositorio } = montarAgenda();
    const suya = await guardarApunte(repositorio, { ...TAREA, accionDe: 'mi-plan:3' });
    const corregida = await guardarApunte(repositorio, { ...suya, titulo: 'Con otro nombre' });
    expect(corregida.accionDe).toBe('mi-plan:3');
    await guardarApunte(repositorio, { ...corregida, ...CITA, id: suya.id });
    const { apuntes } = await repositorio.leer();
    const dicho = { accionDe: 'mi-plan:3', hecha: true };
    expect(await marcarLaAccion(repositorio, apuntes, dicho, AHORA)).toBe(false);
    expect((await repositorio.obtener(suya.id))?.completadaEn).toBeNull();
  });

  it('pasarla a mañana: la misma tarea, y de una serie solo esa vez', async () => {
    const { repositorio } = montarAgenda();
    const suelta = await guardarApunte(repositorio, { ...TAREA, fecha: HOY });
    expect(await pasarA(repositorio, { id: suelta.id, dia: HOY }, '2026-12-31')).toMatchObject({
      id: suelta.id,
      fecha: '2026-12-31',
    });

    const { repositorio: otro, reunion, queda } = await conReunion({ clase: 'tarea' });
    await pasarA(otro, { id: reunion.id, dia: HOY }, '2026-12-31');
    expect((await queda()).slice(0, 2)).toEqual([
      '2026-12-31 Reunión 17:00',
      '2027-01-06 Reunión 17:00',
    ]);
    expect(await pasarA(otro, { id: 'otra', dia: HOY }, '2026-12-31')).toBeNull();
  });

  it('lo que dura varios días se mueve entero', async () => {
    const { repositorio } = montarAgenda();
    const retiro = await guardarApunte(repositorio, { ...CITA, fechaFin: '2027-01-01' });
    const movido = (await pasarA(repositorio, { id: retiro.id, dia: HOY }, '2027-02-05'))!;
    expect(acabaEl({ apunte: movido, dia: '2027-02-05' })).toBe('2027-02-07');
  });
});
