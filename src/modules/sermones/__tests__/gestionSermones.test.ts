// Casos de uso de Sermones: validación, composición y orden.
import type { FilaSermon } from '@shared/services/supabase/repositorioIglesia';

import type { RepositorioSermones } from '../repositories/repositorioNotasSermon';
import {
  conFechaLimite,
  formularioDeAccion,
  pendientesPrimero,
  repartirHechas,
  yaHechas,
  type AccionSermon,
  type NotaSermon,
  type Sermon,
} from '../models/sermon';
import { notaDe, sermonesQueEnlazar } from '../use-cases/enlazarSermon';
import { aSermon, componer, guardarAccion, sueltas } from '../use-cases/gestionSermones';

const accion = (
  id: string,
  fechaLimite: string | null,
  completadaEn: string | null = null,
): AccionSermon => ({
  id,
  notaId: null,
  texto: id,
  fechaLimite,
  completadaEn,
  aviso: null,
});

const nota = (id: string, sermonId: string | null): NotaSermon => ({
  id,
  sermonId,
  titulo: '',
  texto: id,
  destacados: [],
  pasajes: [],
  creadaEn: '2026-08-01T00:00:00.000Z',
  actualizadaEn: '2026-08-01T00:00:00.000Z',
});

it('un día que no existe se rechaza antes de guardar nada', async () => {
  const guardar = jest.fn();
  const repositorio = { guardarAccion: guardar } as unknown as RepositorioSermones;

  await expect(
    guardarAccion(repositorio, { texto: 'Llamar', fechaLimite: '2026-02-30' }),
  ).rejects.toMatchObject({ claveMensaje: 'sermones.errores.fechaInvalida' });
  expect(guardar).not.toHaveBeenCalled();
});

describe('orden de las acciones', () => {
  it('lo más urgente primero', () => {
    const orden = pendientesPrimero([
      accion('tarde', '2026-12-01'),
      accion('pronto', '2026-09-01'),
    ]);

    expect(orden.map((a) => a.id)).toEqual(['pronto', 'tarde']);
  });

  // Se prueban los dos órdenes de entrada a propósito. El comparador tiene dos
  // ramas simétricas —«a no tiene fecha» y «b no tiene fecha»— y con una sola
  // disposición la ordenación solo llega a una de ellas: romper la otra
  // pasaría desapercibido.
  it.each([
    ['la que no tiene fecha primero', ['sin-fecha', 'con-fecha']],
    ['la que no tiene fecha después', ['con-fecha', 'sin-fecha']],
  ])('las que no tienen fecha van al final, entrando con %s', (_caso, entrada) => {
    // Colarlas delante haría que lo indefinido pareciera lo más urgente, que
    // es justo al revés.
    const orden = pendientesPrimero(
      entrada.map((id) => accion(id, id === 'sin-fecha' ? null : '2026-12-01')),
    );

    expect(orden.map((a) => a.id)).toEqual(['con-fecha', 'sin-fecha']);
  });

  it('las hechas desaparecen de la lista: no se acumulan deudas', () => {
    const orden = pendientesPrimero([
      accion('hecha', '2026-09-01', '2026-09-02T10:00:00.000Z'),
      accion('pendiente', '2026-10-01'),
    ]);

    expect(orden.map((a) => a.id)).toEqual(['pendiente']);
  });
});

it('lo que ya se hizo va aparte, lo último primero', () => {
  const hechas = yaHechas([
    accion('antes', null, '2026-09-01T10:00:00.000Z'),
    accion('por hacer', null),
    accion('después', null, '2026-09-03T10:00:00.000Z'),
  ]);
  expect(hechas.map((a) => a.id)).toEqual(['después', 'antes']);
});

describe('lo que ya se hizo', () => {
  it('lo de esta semana sigue a la vista; lo de antes se recoge, y lo pendiente no es nada de eso', () => {
    const hecha = (id: string, completadaEn: string | null) => accion(id, null, completadaEn);
    const { recientes, anteriores } = repartirHechas(
      [
        hecha('pendiente', null),
        hecha('hoy', '2026-08-31T14:00:00.000Z'),
        // Las once de la noche del 25 en Bogotá: en Londres ya es 26.
        hecha('seisDias', '2026-08-26T04:00:00.000Z'),
        hecha('sieteDias', '2026-08-25T04:00:00.000Z'),
      ],
      '2026-08-31',
    );
    expect(recientes.map(({ id }) => id)).toEqual(['hoy', 'seisDias']);
    expect(anteriores.map(({ id }) => id)).toEqual(['sieteDias']);
  });
});

describe('el día que se elige y el del recordatorio', () => {
  const nueva = formularioDeAccion(undefined);

  it('al ponerle un día, se propone recordarlo ese día', () => {
    expect(conFechaLimite(nueva, '2026-09-05')).toEqual({
      fecha: '2026-09-05',
      aviso: { ...nueva.aviso, activo: false, cuando: 'unDia', fecha: '2026-09-05' },
    });
  });

  it('y al quitárselo queda como al principio', () => {
    const conDia = conFechaLimite(nueva, '2026-09-05');
    expect(conFechaLimite(conDia, '')).toEqual({ fecha: '', aviso: nueva.aviso });
  });

  it('si iba a sonar ese día, cambia con él', () => {
    const aviso = { ...nueva.aviso, activo: true, cuando: 'unDia' as const, fecha: '2026-09-05' };
    expect(conFechaLimite({ fecha: '2026-09-05', aviso }, '2026-09-07').aviso).toEqual({
      ...aviso,
      fecha: '2026-09-07',
    });
  });

  it('si se eligió otro, o cada día, se respeta', () => {
    const otro = { ...nueva.aviso, activo: true, cuando: 'unDia' as const, fecha: '2026-09-04' };
    expect(conFechaLimite({ fecha: '2026-09-05', aviso: otro }, '2026-09-07').aviso).toBe(otro);

    const cadaDia = { ...nueva.aviso, activo: true };
    expect(conFechaLimite({ fecha: '', aviso: cadaDia }, '2026-09-07').aviso.cuando).toBe(
      'cadaDia',
    );
  });

  it('una guardada sin recordatorio propone su día, y con él enseña el suyo', () => {
    const guardada = accion('a', '2026-09-05');
    expect(formularioDeAccion(guardada).aviso).toMatchObject({
      activo: false,
      cuando: 'unDia',
      fecha: '2026-09-05',
    });
    const aviso = { hora: '18:45', dias: [2], fecha: null };
    expect(formularioDeAccion({ ...guardada, aviso }).aviso).toEqual({
      activo: true,
      hora: '18:45',
      cuando: 'algunosDias',
      dias: [2],
      fecha: '',
    });
  });
});

const sermonPublicado = (id: string): FilaSermon => ({
  id,
  church_id: 'iglesia-1',
  title: id,
  speaker_name: null,
  sermon_date: null,
  public_summary: null,
  bible_references: null,
  audio_path: null,
  video_url: null,
  publication_status: 'published',
});

describe('composición', () => {
  const sermon = sermonPublicado;

  it('cada sermón recoge solo sus propias notas', () => {
    const compuesto = componer(
      [aSermon(sermon('s1')), aSermon(sermon('s2'))],
      [nota('n1', 's1'), nota('n2', 's2'), nota('n3', null)],
    );

    expect(compuesto[0]?.notas.map((n) => n.id)).toEqual(['n1']);
    expect(compuesto[1]?.notas.map((n) => n.id)).toEqual(['n2']);
  });

  it('las notas sueltas no se pierden por no tener sermón', () => {
    const notas = [nota('n1', 's1'), nota('n3', null)];
    expect(sueltas([aSermon(sermon('s1'))], notas).map((n) => n.id)).toEqual(['n3']);
  });

  it('ni por que el sermón no esté: sin conexión, o tras dejar esa iglesia', () => {
    const notas = [nota('n1', 's1'), nota('n2', 's2'), nota('n3', null)];
    expect(sueltas([aSermon(sermon('s1'))], notas).map((n) => n.id)).toEqual(['n2', 'n3']);
    expect(sueltas([], notas)).toEqual(notas);
  });
});

describe('de qué sermones se puede escribir en el diario', () => {
  const sermon = (id: string, fecha: string | null, titulo: string | null = id): Sermon => ({
    ...aSermon(sermonPublicado(id)),
    titulo,
    fecha,
  });
  const suelta = { ...nota('n3', null), texto: 'Sobre la espera\nY algo más' };

  it('los de la iglesia y las notas sueltas, lo más reciente primero', () => {
    const todos = sermonesQueEnlazar(
      [sermon('sin-fecha', null, null), sermon('viejo', '2026-07-01'), sermon('s1', '2026-09-01')],
      [nota('n1', 's1'), suelta],
    );
    expect(todos.map(({ enlace, titulo }) => [enlace, titulo])).toEqual([
      [{ sermonId: 's1', titulo: 's1' }, 's1'],
      [{ notaId: 'n3' }, 'Sobre la espera'],
      [{ sermonId: 'viejo', titulo: 'viejo' }, 'viejo'],
      [{ sermonId: 'sin-fecha', titulo: '' }, ''],
    ]);
  });

  it('de uno que ahora no se ve queda la nota que se tomó', () => {
    expect(sermonesQueEnlazar([], [nota('n1', 's1')]).map(({ enlace }) => enlace)).toEqual([
      { notaId: 'n1' },
    ]);
  });

  it('el enlace lleva a la nota, si la hay', () => {
    const notas = [nota('n1', 's1'), suelta];
    expect(notaDe({ notaId: 'n3' }, notas)).toEqual({ id: 'n3', rotulo: 'Sobre la espera' });
    expect(notaDe({ sermonId: 's1', titulo: 'x' }, notas)?.id).toBe('n1');
    expect(notaDe({ sermonId: 's2', titulo: 'x' }, notas)).toBeNull();
    expect(notaDe({ notaId: 's1' }, notas)).toBeNull();
  });
});

describe('lectura de un sermón', () => {
  const base: FilaSermon = {
    id: 's1',
    church_id: 'iglesia-1',
    title: 'Sobre el perdón',
    speaker_name: 'Pablo',
    sermon_date: '2026-08-30',
    public_summary: 'Mateo 18.',
    bible_references: ['Mateo 18:21-35', 42, null],
    audio_path: null,
    video_url: null,
    publication_status: 'published',
  };

  it('de las referencias solo se aceptan cadenas', () => {
    // El campo es JSON libre en el esquema; lo que llegue mal no puede acabar
    // pintándose como si fuera una referencia bíblica.
    expect(aSermon(base).referencias).toEqual(['Mateo 18:21-35']);
  });

  it('un estado desconocido se lee como borrador, no como publicado', () => {
    // Ante la duda, no se enseña.
    expect(aSermon({ ...base, publication_status: 'inventado' }).estado).toBe('draft');
  });

  it('unas referencias que no son lista no rompen nada', () => {
    expect(aSermon({ ...base, bible_references: 'Mateo 18' }).referencias).toEqual([]);
  });
});
