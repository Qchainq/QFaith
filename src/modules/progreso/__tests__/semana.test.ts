// «Tu semana»: qué sale, en qué orden y cuándo no sale nada.
import i18next from 'i18next';

import { CITA, montarAgenda, TAREA } from '@modules/agenda/__tests__/enMemoria';
import type { Apunte, BorradorApunte } from '@modules/agenda/models/apunte';
import { crearRepositorioMarcasBiblicas } from '@modules/biblia/repositories/repositorioMarcasBiblicas';
import { crearClaveContenido } from '@shared/services/crypto/servicioCriptografia';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { fingirHoy } from '@shared/testing/fingirHoy';

import type { CosaHecha, Hecho } from '../models/progreso';
import { contarLaSemana, COSAS_DE_LA_SEMANA, type LoDeEstosDias } from '../models/semana';
import { crearRepositorioProgreso } from '../repositories/repositorioProgreso';
import { fraseDeLaSemana, fraseDelIndicador } from '../use-cases/frasesDeLaSemana';
import { loHechoEnLaAgenda } from '../use-cases/loHechoEnLaAgenda';

const HOY = '2026-08-15';
const AYER = '2026-08-14';
const hechos = (que: CosaHecha, ...dias: string[]): readonly Hecho[] =>
  dias.map((dia) => ({ que, dia, cuando: `${dia}T10:00:00.000Z`, de: null }));
const hay = (cambio: Partial<LoDeEstosDias> = {}): LoDeEstosDias => ({
  hechos: [],
  capitulos: [],
  encuentros: [],
  tareas: [],
  ...cambio,
});
const cuentas = (de: LoDeEstosDias) =>
  contarLaSemana(de, HOY).indicadores.map(({ que, cuantos }) => [que, cuantos]);

afterEach(() => jest.useRealTimers());

describe('qué sale', () => {
  const deTodo = hay({
    hechos: [
      ...hechos('habitos', HOY, HOY),
      ...hechos('oraciones', HOY),
      ...hechos('diario', HOY),
      ...hechos('propositos', AYER),
    ],
    capitulos: [HOY],
    encuentros: [AYER],
    tareas: [HOY],
  });

  it('tres como mucho, y siempre en el mismo orden', () => {
    expect(cuentas(deTodo)).toEqual([
      ['habitos', 2],
      ['lectura', 1],
      ['personas', 1],
    ]);
  });

  it('lo que no hay no sale, y deja su sitio a lo siguiente', () => {
    const { hechos: todos, tareas } = deTodo;
    expect(cuentas(hay({ hechos: todos.filter(({ que }) => que !== 'habitos'), tareas }))).toEqual([
      // La de un sermón también es una tarea.
      ['tareas', 2],
      ['respondidas', 1],
      ['diario', 1],
    ]);
    expect(cuentas(hay())).toEqual([]);
  });

  it('de la lectura se cuentan días, y no lecturas', () => {
    const dosEnUnDia = hechos('lecturas', AYER, AYER, HOY);
    expect(cuentas(hay({ hechos: dosEnUnDia, capitulos: [AYER, '2026-08-10'] }))).toEqual([
      ['lectura', 3],
    ]);
  });

  it('siete días con hoy, y ni uno más por detrás ni por delante', () => {
    const deFuera = ['2026-08-08', '2026-08-16'];
    expect(
      cuentas(hay({ hechos: hechos('habitos', ...deFuera), encuentros: deFuera, tareas: deFuera })),
    ).toEqual([]);
    expect(cuentas(hay({ encuentros: ['2026-08-09'] }))).toEqual([['personas', 1]]);
  });

  it('los días con algo, contando también lo que no llega a salir', () => {
    const { dias } = contarLaSemana(
      hay({ hechos: hechos('memoriales', AYER), tareas: ['2026-08-09'], capitulos: [HOY] }),
      HOY,
    );
    expect(dias).toHaveLength(7);
    expect(dias.filter(({ conAlgo }) => conAlgo).map(({ dia }) => dia)).toEqual([
      '2026-08-09',
      AYER,
      HOY,
    ]);
    expect(dias.at(-1)?.dia).toBe(HOY);
  });
});

describe('cómo se dice', () => {
  const traductor = i18next.createInstance();
  beforeAll(async () => {
    await traductor.init({
      lng: 'es',
      resources: { es: { translation: es }, en: { translation: en } },
    });
  });

  it('cada cosa con su palabra, en singular y en plural', () => {
    for (const idioma of ['es', 'en']) {
      const t = traductor.getFixedT(idioma);
      for (const que of COSAS_DE_LA_SEMANA) {
        expect(fraseDelIndicador(t, { que, cuantos: 1 })).toMatch(/^1 [^{.]+$/);
        expect(fraseDelIndicador(t, { que, cuantos: 5 })).toMatch(/^5 [^{.]+$/);
      }
    }
  });

  it('todo seguido, para el lector de pantalla; y nada si no hay nada', () => {
    const t = traductor.getFixedT('es');
    const semana = contarLaSemana(
      hay({ hechos: hechos('habitos', HOY, AYER), encuentros: [HOY] }),
      HOY,
    );
    expect(fraseDeLaSemana(t, 'es', semana)).toBe(
      'Tu semana: 2 hábitos y 1 encuentro. 2 días con algo tuyo',
    );
    expect(fraseDeLaSemana(t, 'es', contarLaSemana(hay(), HOY))).toBe('');
  });
});

describe('lo de la agenda', () => {
  // Las tres de la tarde del 15 en Bogotá.
  const AHORA = new Date(`${HOY}T20:00:00.000Z`);
  const apunte = (cambio: Partial<BorradorApunte & Apunte>): Apunte => ({
    ...CITA,
    saltadas: [],
    hechas: [],
    completadaEn: null,
    creadoEn: '2026-08-01T10:00:00.000Z',
    actualizadoEn: '2026-08-01T10:00:00.000Z',
    ...cambio,
    id: 'a1',
  });
  const cita = (cambio: Partial<Apunte>) =>
    loHechoEnLaAgenda([apunte({ personas: ['Rosa'], fecha: HOY, ...cambio })], '2026-07-17', AHORA)
      .encuentros;

  it('una cita con alguien cuenta cuando ya ha acabado', () => {
    expect(cita({ hora: '14:00' })).toEqual([HOY]);
    expect(cita({ hora: '16:00' })).toEqual([]);
    expect(cita({ hora: '14:00', horaFin: '15:30' })).toEqual([]);
    expect(cita({ hora: '14:00', personas: [] })).toEqual([]);
  });

  it('sin hora, al día siguiente', () => {
    expect(cita({ hora: null })).toEqual([]);
    expect(cita({ hora: null, fecha: AYER })).toEqual([AYER]);
  });

  it('las que se repiten, cada vez que tocó, menos las que se quitaron', () => {
    const repeticion: Apunte['repeticion'] = {
      cada: 'semana',
      intervalo: 1,
      dias: [],
      orden: null,
      hasta: null,
    };
    const dias = cita({
      hora: '10:00',
      fecha: '2026-07-25',
      repeticion,
      saltadas: ['2026-08-08'],
    });
    expect(dias).toEqual(['2026-07-25', '2026-08-01', HOY]);
  });

  it('las tareas propias, el día en que se hicieron; las encargadas a otro, no', () => {
    const tarea = (cambio: Partial<Apunte>) =>
      loHechoEnLaAgenda(
        [apunte({ ...TAREA, clase: 'tarea', fecha: AYER, ...cambio })],
        '2026-07-17',
        AHORA,
      ).tareas;
    expect(tarea({})).toEqual([]);
    expect(tarea({ completadaEn: `${HOY}T18:00:00.000Z` })).toEqual([HOY]);
    expect(tarea({ completadaEn: `${HOY}T18:00:00.000Z`, encargadaA: 'Marta' })).toEqual([]);
    expect(tarea({ completadaEn: '2026-06-01T18:00:00.000Z' })).toEqual([]);
  });
});

it('los capítulos dados por leídos cuentan su día una vez; los favoritos, no', async () => {
  const { almacen, motor } = montarAgenda();
  const clave = crearClaveContenido('notaBiblica');
  const biblia = crearRepositorioMarcasBiblicas({
    motor,
    almacen,
    usuarioId: 'usuario-1',
    claveNotas: () => clave,
    claveHash: () => new Uint8Array(32).fill(7),
  });
  const capitulo = { traduccionId: 't', libro: 'JHN' };
  fingirHoy(`${AYER}T20:00:00.000Z`);
  await biblia.marcar({ ...capitulo, capitulo: 1 });
  await biblia.marcar({ ...capitulo, capitulo: 2 });
  fingirHoy(`${HOY}T20:00:00.000Z`);
  await biblia.marcar({ ...capitulo, capitulo: 3, versiculo: 16 });

  const progreso = crearRepositorioProgreso(almacen);
  expect(await progreso.diasConCapitulo('2026-08-09')).toEqual([AYER]);
  expect(await progreso.diasConCapitulo('2026-08-17')).toEqual([]);
  expect(await progreso.diasConCapitulo(null)).toEqual([AYER]);
  // En Progreso las lecturas son las de los planes: esto no las mueve.
  expect(await progreso.hechos(null)).toEqual([]);
});
