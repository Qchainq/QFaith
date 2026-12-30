// Repartir la Biblia. Lo que se prueba con muchos casos es lo que no puede fallar nunca: que
// cada capítulo elegido salga una vez y en su orden, que ningún día quede vacío, y que ninguno
// sea una paliza.
import { capitulosDe, pesoDe, trozosDe } from '../models/lectura';
import {
  esquemaPlanPropio,
  FORMA_DE_UNA_LECTURA,
  LARGO_DE_UNA_LECTURA,
  ORDENES,
  type Orden,
} from '../models/planPropio';
import {
  contarCapitulos,
  eleccionDeLecturas,
  eleccionDeLibros,
  libroDeCadaLectura,
  LIBROS_DE,
  LIBROS_EN_ORDEN,
  maximoDeLecturas,
  ordenDeLecturas,
  ordenesPara,
  ponerEnOrden,
  repartir,
  repartirDeNuevo,
} from '../models/reparto';
import { azarCon, planPropioDePrueba } from './planesDePrueba';

const peso = (capitulos: readonly string[]): number =>
  capitulos.reduce((suma, clave) => suma + pesoDe(clave), 0);

const NUEVO = new Set(LIBROS_DE.nuevo);
/** Por qué camino va un capítulo, dicho otra vez y de otra manera que en el reparto. */
function caminoDe(clave: string, orden: Orden): string {
  const libro = clave.slice(0, 3);
  if (orden === 'seguido') return 'único';
  if (NUEVO.has(libro)) return 'nuevo';
  return orden === 'conSalmos' && (libro === 'PSA' || libro === 'PRO') ? 'salmos' : 'antiguo';
}

function comprobar(libros: readonly string[], orden: Orden, cuantas: number): void {
  const lecturas = repartir({ libros, orden, cuantas });
  const todos = ponerEnOrden(libros).flatMap((libro) => capitulosDe(enteroDe(libro)));
  const leidos = lecturas.flatMap(capitulosDe);
  const caso = `${libros.length} libros, ${orden}, ${cuantas}`;

  // Tantas como se piden, o las que caben.
  expect([caso, lecturas.length]).toEqual([
    caso,
    Math.min(cuantas, maximoDeLecturas(libros, orden)),
  ]);
  // Ninguna vacía, y todas se pueden guardar.
  for (const lectura of lecturas) {
    expect(lectura).toMatch(FORMA_DE_UNA_LECTURA);
    expect(lectura.length).toBeLessThanOrEqual(LARGO_DE_UNA_LECTURA);
  }
  // Cada capítulo una vez, y no falta ninguno.
  expect(new Set(leidos).size).toBe(leidos.length);
  expect([...leidos].sort()).toEqual([...todos].sort());

  for (const camino of new Set(todos.map((clave) => caminoDe(clave, orden)))) {
    const deEse = (clave: string): boolean => caminoDe(clave, orden) === camino;
    const suyos = todos.filter(deEse);
    // Dentro de cada camino, como vienen en la Biblia.
    expect(leidos.filter(deEse)).toEqual(suyos);
    // Ni la más larga pasa de la media en más de lo que mide un capítulo: es lo que cuesta
    // no partirlos.
    const largas = lecturas.map((lectura) => peso(capitulosDe(lectura).filter(deEse)));
    const media = peso(suyos) / lecturas.length;
    const elMasLargo = Math.max(...suyos.map(pesoDe));
    expect(Math.max(...largas)).toBeLessThanOrEqual(media + elMasLargo);
  }
}

const enteroDe = (libro: string): string => `${libro} 1-${contarCapitulos([libro])}`;

describe('invariantes', () => {
  it.each(ORDENES)('las tarjetas, en los tiempos que se ofrecen: %s', (orden) => {
    for (const libros of Object.values(LIBROS_DE)) {
      for (const cuantas of [1, 7, 30, 60, 90, 182, 260, 365, 730, 1095, 1189, 5000]) {
        comprobar(libros, orden, cuantas);
      }
    }
  });

  it('doscientos planes al azar', () => {
    const azar = azarCon(20260801);
    for (let i = 0; i < 200; i += 1) {
      comprobar(azar.algunas(LIBROS_EN_ORDEN), azar.deEntre(ORDENES), azar.entero(1, 1300));
    }
  });

  it('cada libro por separado, de un capítulo al día a todo de una vez', () => {
    for (const libro of LIBROS_EN_ORDEN) {
      const capitulos = contarCapitulos([libro]);
      for (const cuantas of new Set([1, 2, Math.ceil(capitulos / 2), capitulos])) {
        comprobar([libro], 'seguido', cuantas);
      }
    }
  });

  it('el mismo pedido da siempre lo mismo, se marquen los libros en el orden que se marquen', () => {
    const uno = repartir({ libros: ['MAT', 'GEN', 'RUT'], orden: 'antiguoYNuevo', cuantas: 20 });
    const otro = repartir({
      libros: ['RUT', 'MAT', 'GEN', 'MAT'],
      orden: 'antiguoYNuevo',
      cuantas: 20,
    });
    expect(otro).toEqual(uno);
  });

  it('lo que sale se puede guardar en un plan', () => {
    const lecturas = repartir({ libros: LIBROS_DE.biblia, orden: 'conSalmos', cuantas: 1 });
    // Todo en un día no lo va a pedir nadie, pero tiene que caber.
    expect(esquemaPlanPropio.safeParse(planPropioDePrueba({ lecturas })).success).toBe(true);
  });
});

describe('casos que se pueden mirar', () => {
  it('la Biblia en un año empieza por Génesis y acaba en Apocalipsis', () => {
    const lecturas = repartir({ libros: LIBROS_DE.biblia, orden: 'seguido', cuantas: 365 });
    expect(lecturas[0]).toMatch(/^GEN 1-/);
    expect(lecturas.at(-1)).toMatch(/REV (\d+-)?22$/);
  });

  it('el Salmo 119 se lee solo, y los cortos van juntos', () => {
    const lecturas = repartir({ libros: ['PSA'], orden: 'seguido', cuantas: 60 });
    const conEl119 = lecturas.find((lectura) => capitulosDe(lectura).includes('PSA 119'));
    expect(capitulosDe(conEl119 ?? '').length).toBeLessThanOrEqual(2);
    expect(Math.max(...lecturas.map((una) => capitulosDe(una).length))).toBeGreaterThan(4);
  });

  it('con los dos Testamentos a la vez, el primer día trae de los dos', () => {
    const [primera = ''] = repartir({
      libros: LIBROS_DE.biblia,
      orden: 'antiguoYNuevo',
      cuantas: 365,
    });
    expect(trozosDe(primera).map(({ libro }) => libro)).toEqual(['GEN', 'MAT']);
  });

  it('si el Nuevo no llega a cada día, los días sin él se reparten', () => {
    const lecturas = repartir({
      libros: LIBROS_DE.biblia,
      orden: 'antiguoYNuevo',
      cuantas: 365,
    });
    const sinNuevo = lecturas.map((lectura) => !trozosDe(lectura).some((t) => NUEVO.has(t.libro)));
    expect(sinNuevo.filter(Boolean)).toHaveLength(365 - 260);
    // Nunca dos seguidos, y el último día se acaba el Apocalipsis.
    expect(sinNuevo.some((falta, i) => falta && sinNuevo[i + 1] === true)).toBe(false);
  });

  it('con los Salmos aparte, son tres a la vez', () => {
    const [primera = ''] = repartir({ libros: LIBROS_DE.biblia, orden: 'conSalmos', cuantas: 150 });
    expect(trozosDe(primera).map(({ libro }) => libro)).toEqual(['GEN', 'PSA', 'MAT']);
  });

  it('más días que capítulos: los que hay', () => {
    expect(repartir({ libros: ['RUT'], orden: 'seguido', cuantas: 30 })).toEqual([
      'RUT 1',
      'RUT 2',
      'RUT 3',
      'RUT 4',
    ]);
  });

  it('sin libros, o con uno que no existe, nada', () => {
    expect(repartir({ libros: [], orden: 'seguido', cuantas: 10 })).toEqual([]);
    expect(repartir({ libros: ['XXX'], orden: 'conSalmos', cuantas: 10 })).toEqual([]);
    expect(maximoDeLecturas([], 'seguido')).toBe(0);
  });

  it('pedir cero, menos que cero o medio día es pedir uno', () => {
    for (const cuantas of [0, -3, 0.4, 1.2]) {
      expect(repartir({ libros: ['JUD'], orden: 'seguido', cuantas })).toEqual(['JUD 1']);
    }
  });
});

describe('los órdenes que se ofrecen', () => {
  it.each([
    [LIBROS_DE.biblia, ['seguido', 'antiguoYNuevo', 'conSalmos']],
    [LIBROS_DE.nuevo, ['seguido']],
    // Los Salmos se pueden llevar aparte aunque no haya Nuevo Testamento.
    [LIBROS_DE.antiguo, ['seguido', 'conSalmos']],
    [LIBROS_DE.evangelios, ['seguido']],
    [LIBROS_DE.salmosYProverbios, ['seguido']],
    // Llevar los Salmos aparte es aquí lo mismo que mezclar los dos Testamentos.
    [
      ['PSA', 'MAT'],
      ['seguido', 'antiguoYNuevo'],
    ],
    [['RUT'], ['seguido']],
    [[], ['seguido']],
  ])('con estos libros, solo los que cambian algo', (libros, esperados) => {
    expect(ordenesPara(libros)).toEqual(esperados);
  });
});

describe('volver a repartir lo que queda', () => {
  it('son los mismos capítulos en el mismo orden, en más o en menos lecturas', () => {
    const azar = azarCon(7);
    for (let i = 0; i < 100; i += 1) {
      const orden = azar.deEntre(ORDENES);
      const lecturas = repartir({
        libros: azar.algunas(LIBROS_EN_ORDEN),
        orden,
        cuantas: azar.entero(5, 400),
      });
      const quedan = lecturas.slice(azar.entero(0, lecturas.length - 1));
      const cuantas = azar.entero(1, 500);
      const nuevas = repartirDeNuevo({ lecturas: quedan, orden, cuantas });
      expect(nuevas.length).toBeLessThanOrEqual(cuantas);
      expect(nuevas.length).toBeGreaterThan(0);
      for (const camino of ['único', 'antiguo', 'salmos', 'nuevo']) {
        const suyos = (cuales: readonly string[]) =>
          cuales.flatMap(capitulosDe).filter((clave) => caminoDe(clave, orden) === camino);
        expect(suyos(nuevas)).toEqual(suyos(quedan));
      }
    }
  });
});

describe('de unas lecturas que vienen de otro sitio', () => {
  it('se sabe qué se lee y en qué orden', () => {
    for (const orden of ORDENES) {
      const lecturas = repartir({ libros: LIBROS_DE.biblia, orden, cuantas: 365 });
      expect(eleccionDeLecturas(lecturas).tipo).toBe('biblia');
      expect(ordenDeLecturas(lecturas)).toBe(orden);
    }
  });

  it('unos cuantos capítulos de los Evangelios no son «los Evangelios»', () => {
    expect(eleccionDeLecturas(['MAT 26-28', 'MRK 14-16', 'LUK 22-24', 'JHN 18-21'])).toEqual({
      tipo: 'libros',
      libros: ['MAT', 'MRK', 'LUK', 'JHN'],
    });
  });

  it('marcar a mano los veintisiete es elegir el Nuevo Testamento', () => {
    expect(eleccionDeLibros([...LIBROS_DE.nuevo].reverse()).tipo).toBe('nuevo');
    expect(eleccionDeLibros(['MAT']).tipo).toBe('libros');
  });
});

describe('de qué libro es cada una', () => {
  it('con dos caminos, del que está en todas', () => {
    const lecturas = repartir({ libros: ['RUT', 'MAT'], orden: 'antiguoYNuevo', cuantas: 28 });
    // Rut solo está en cuatro: agrupar por él las partiría en ocho trozos.
    expect(new Set(libroDeCadaLectura(lecturas, 'antiguoYNuevo'))).toEqual(new Set(['MAT']));
  });

  it('la que acaba uno y empieza otro es del que acaba', () => {
    expect(libroDeCadaLectura(['GEN 1-50', 'GEN 50|EXO 1-2', 'EXO 3'], 'seguido')).toEqual([
      'GEN',
      'GEN',
      'EXO',
    ]);
  });
});
