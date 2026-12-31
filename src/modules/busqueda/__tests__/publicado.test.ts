// Lo que publican QFaith y la iglesia, junto a lo propio.
import { inscripcionDePrueba, planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { idDePlanDeLaCasa, planesDeLaCasa } from '@modules/planes/contenido/planesDeLaCasa';
import type { Inscripcion, Plan } from '@modules/planes/models/plan';
import { conLosPropios } from '@modules/planes/use-cases/planDesdeLecturas';
import type { Sermon } from '@modules/sermones/models/sermon';
import { inicializarI18n } from '@shared/i18n';

import { planesQueSeEncuentran, sermonesQueSeEncuentran } from '../use-cases/publicado';

const plan = (id: string, titulo = id): Plan => ({
  id,
  autor: 'qfaith',
  titulo,
  descripcion: 'Una semana en calma',
  idioma: 'es',
  dias: 7,
  esDePago: false,
});
const inscripcion = (id: string, cambio: Partial<Inscripcion> = {}): Inscripcion =>
  inscripcionDePrueba({ id, planId: 'p1', diaActual: 3, empezadoEn: '2026-01-01', ...cambio });
const destinoCon = (...inscripciones: Inscripcion[]) =>
  planesQueSeEncuentran([plan('p1')], inscripciones)[0]?.destino;

it('un plan que se sigue se abre por dentro; los demás, en su lista', () => {
  expect(destinoCon(inscripcion('i1'))).toEqual({
    a: 'registro',
    tipo: 'reading_progress',
    clave: 'i1',
  });
  expect(destinoCon(inscripcion('de otro', { planId: 'p2' }))).toEqual({
    a: 'modulo',
    modulo: 'planes',
  });
});

it('si se empezó varias veces, la que está en marcha; y si ninguna, la última', () => {
  const vieja = inscripcion('vieja', { estado: 'paused' });
  const nueva = inscripcion('nueva', { estado: 'completed', empezadoEn: '2026-06-01' });
  const media = inscripcion('media', { estado: 'abandoned', empezadoEn: '2026-03-01' });
  expect(destinoCon(media, nueva, vieja)).toMatchObject({ clave: 'vieja' });
  expect(destinoCon(media, nueva)).toMatchObject({ clave: 'nueva' });
});

it('el mismo plan, del catálogo y del teléfono, sale una vez', () => {
  const vistos = planesQueSeEncuentran([plan('p1'), plan('p2'), plan('p1', 'Guardado')], []);
  expect(vistos.map(({ titulo }) => titulo)).toEqual(['Guardado', 'p2']);
  expect(vistos[1]).toMatchObject({ palabras: ' p2 una semana en calma', grupo: 'planes' });
});

it('uno de la casa que no se sigue abre su ficha; si se sigue, el suyo, y sale una vez', () => {
  const oracion = planesDeLaCasa('es').filter(({ guia }) => guia.numero === 19);
  expect(planesQueSeEncuentran(oracion, [])[0]).toMatchObject({
    titulo: oracion[0]?.titulo,
    destino: { a: 'registro', tipo: 'user_reading_plans', clave: 'casa:19' },
  });

  // Al empezarlo se guarda con otro identificador, y en el teléfono hay las dos fichas.
  const mia = inscripcion('mia', {
    planId: 'mia',
    propio: planPropioDePrueba({ guia: 19 }),
  });
  const guardada = { ...oracion[0]!, id: 'mia' };
  const vistos = planesQueSeEncuentran([...oracion, guardada], [mia]);
  expect(vistos).toHaveLength(1);
  expect(vistos[0]?.destino).toEqual({ a: 'registro', tipo: 'reading_progress', clave: 'mia' });

  // Y uno empezado antes, cuando los publicaba el servidor, es el mismo.
  const deAntes = inscripcion('de antes', { planId: idDePlanDeLaCasa(1, 'es') });
  const ansiedad = planesDeLaCasa('es').filter(({ guia }) => guia.numero === 1);
  expect(planesQueSeEncuentran(ansiedad, [deAntes])[0]?.destino).toMatchObject({
    clave: 'de antes',
  });
});

it('lo que se sigue va delante, y después lo que ya se terminó', () => {
  const planes = planesDeLaCasa('es').filter(({ guia }) => [1, 2, 19].includes(guia.numero));
  const suya = (id: string, guia: number, estado: Inscripcion['estado']) =>
    inscripcion(id, { planId: id, estado, propio: planPropioDePrueba({ guia }) });
  const vistos = planesQueSeEncuentran(planes, [
    suya('terminado', 2, 'completed'),
    suya('en marcha', 19, 'active'),
  ]);
  expect(vistos.map(({ destino }) => ('clave' in destino ? destino.clave : null))).toEqual([
    'en marcha',
    'terminado',
    'casa:1',
  ]);
});

it('uno a medida se encuentra por su nombre y por lo que se lee, y se abre por dentro', () => {
  const propia = inscripcionDePrueba({
    id: 'mio',
    planId: 'mio',
    diaActual: 2,
    propio: planPropioDePrueba({ nombre: 'Con mi madre' }),
  });
  const t = inicializarI18n().getFixedT('es');
  const planes = [...conLosPropios(t, 'es', new Map(), [propia]).values()].map((uno) => uno.plan);
  expect(planesQueSeEncuentran(planes, [propia])).toMatchObject([
    {
      titulo: 'Con mi madre',
      palabras: ' con mi madre rut y judas',
      destino: { a: 'registro', tipo: 'reading_progress', clave: 'mio' },
    },
  ]);
});

it('un sermón se encuentra por quien predicó aunque no tenga título', () => {
  const sermon: Sermon = {
    id: 's1',
    iglesiaId: 'i',
    titulo: null,
    predicador: 'Marta Ruiz',
    fecha: '2026-02-01',
    resumen: null,
    referencias: [],
    audio: null,
    video: null,
    estado: 'published',
  };
  expect(sermonesQueSeEncuentran([sermon])).toMatchObject([
    {
      titulo: '',
      clase: 'sermones.titulo',
      fecha: '2026-02-01',
      textos: ['Marta Ruiz'],
      palabras: ' marta ruiz',
      destino: { a: 'modulo', modulo: 'sermones' },
    },
  ]);
});
