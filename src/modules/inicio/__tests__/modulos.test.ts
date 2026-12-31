// Que Inicio sea corto no puede costarle a nadie una función: lo que hay, está aquí.
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import { claveDelNombre } from '../components/aspectoDeModulos';
import {
  CATEGORIAS,
  esAcceso,
  MODULOS,
  modulosQueHay,
  PESTANA_DE,
  porCategorias,
  puedeSerAcceso,
} from '../models/modulos';

/** Lo que se alcanzaba desde Inicio antes de que fueran cuatro. */
const DE_SIEMPRE = [
  'personas',
  'miProceso',
  'predicaciones',
  'ia',
  'diario',
  'habitos',
  'memorial',
  'biblioteca',
  'planes',
  'sermones',
  'iglesia',
  'metas',
  'progreso',
  'pulso',
  'agenda',
  'biblia',
  'oracion',
] as const;

it('está todo lo que se alcanzaba desde Inicio, y cada cosa una sola vez', () => {
  expect(MODULOS).toEqual(expect.arrayContaining([...DE_SIEMPRE]));
  expect(new Set(MODULOS).size).toBe(MODULOS.length);
});

it('a las finanzas se entra por su sitio, y a lo que enseña la Biblia sobre ellas también', () => {
  const suya = porCategorias(MODULOS).find(({ categoria }) => categoria === 'finanzas');
  expect(suya?.modulos).toEqual(['finanzas', 'mayordomia']);
});

it('lo que no lleva a ninguna parte no sale', () => {
  const nada = modulosQueHay({ acompanante: false, leAcompanan: false });
  expect(MODULOS.filter((uno) => !nada.includes(uno)).sort()).toEqual(['ia', 'miProceso']);
  expect(modulosQueHay({ acompanante: true, leAcompanan: true })).toEqual(MODULOS);
});

it('por categorías, primero la fe, y ninguna vacía', () => {
  expect(porCategorias(MODULOS).map(({ categoria }) => categoria)).toEqual([...CATEGORIAS]);
  expect(porCategorias(['tareas', 'biblia'])).toEqual([
    { categoria: 'fe', modulos: ['biblia'] },
    { categoria: 'organizacion', modulos: ['tareas'] },
  ]);
  expect(porCategorias([])).toEqual([]);
});

it('cada uno cuelga de Inicio o de una pestaña, y lo de la barra no es un acceso', () => {
  for (const modulo of MODULOS) expect(esAcceso(modulo)).toBe(!(modulo in PESTANA_DE));
  expect(MODULOS.filter((uno) => !puedeSerAcceso(uno))).toEqual(['biblia', 'oracion', 'agenda']);
});

it.each([
  ['español', es],
  ['inglés', en],
])('en %s cada uno tiene nombre, para qué sirve y por qué más se busca', (_, textos) => {
  const texto = (clave: string): unknown =>
    clave
      .split('.')
      .reduce<unknown>((donde, parte) => (donde as Record<string, unknown>)[parte], textos);
  const { paraQue, tambien } = textos.explorar;
  for (const modulo of MODULOS) {
    expect([modulo, typeof texto(claveDelNombre(modulo))]).toEqual([modulo, 'string']);
    expect(paraQue[modulo]).toBeTruthy();
    expect(tambien[modulo]).toBeTruthy();
  }
  expect(Object.keys(paraQue).sort()).toEqual([...MODULOS].sort());
  expect(MODULOS.filter(puedeSerAcceso).filter((uno) => !(uno in textos.inicio.accesos))).toEqual(
    [],
  );
});
