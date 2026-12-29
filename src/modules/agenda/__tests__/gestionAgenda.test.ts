// Apuntar, cambiar y quitar. Lo delicado es lo que se repite: que cambiar una vez no
// cambie las que ya pasaron.
import { AVISO_MAXIMO } from '@shared/services/contenido/agenda';

import type { BorradorApunte } from '../models/apunte';
import { acabaEl, estaHecha, serieDe } from '../models/apunte';
import { diasEnQueCae } from '../models/repeticion';
import {
  alternarHecha,
  cambiarDesde,
  guardarApunte,
  pasarA,
  prepararApunte,
  quitarApunte,
} from '../use-cases/gestionAgenda';

import { CADA_SEMANA, CITA, montarAgenda, TAREA } from './enMemoria';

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
