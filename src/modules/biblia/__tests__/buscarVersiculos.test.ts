// Buscar palabras en una traducción descargada.
import { prepararTexto } from '@shared/services/contenido/palabras';

import type { Traduccion, Versiculo } from '../models/biblia';
import type { BibliaGuardada } from '../models/bibliaGuardada';
import {
  MAXIMO_DE_VERSICULOS,
  prepararVersiculos,
  versiculosCon,
} from '../use-cases/buscarVersiculos';

const versiculo = (numero: number, texto: string): Versiculo => ({
  libro: 'LBR',
  capitulo: 1,
  numero,
  texto,
});
const preparado = (numero: number, texto: string) => ({
  ...versiculo(numero, texto),
  palabras: prepararTexto(texto),
});
const traduccion = (id: string, idioma = 'es'): Traduccion => ({
  id,
  codigo: id,
  nombre: id,
  idioma,
  editor: null,
  disponibleSinConexion: true,
  revision: '2026-07-01',
});
const guardada = (id: string, cambio: Partial<BibliaGuardada> = {}): BibliaGuardada => ({
  traduccion: traduccion(id),
  libros: [{ codigo: 'LBR', nombre: 'Libro', testamento: 'nuevo', orden: 1, capitulos: 2 }],
  traidos: ['LBR'],
  retirada: false,
  comprobadaEn: '2026-08-01T10:00:00.000Z',
  ...cambio,
});
it('prepara todos los capítulos, en el orden en que llegan', async () => {
  const capitulos = [[versiculo(1, 'El río')], [], [versiculo(2, 'La Calma')]];
  const preparados = await prepararVersiculos(
    {
      recorrer: async (_biblia, conCapitulo) => {
        for (const uno of capitulos) await conCapitulo(uno);
      },
    },
    guardada('t1'),
  );
  expect(preparados).toEqual([preparado(1, 'El río'), preparado(2, 'La Calma')]);
  expect(versiculosCon(preparados, ['calm'])).toMatchObject([{ numero: 2 }]);
});

it('tienen que estar todas las palabras; sin ninguna, no hay nada', () => {
  const todos = [preparado(1, 'río y monte'), preparado(2, 'río'), preparado(3, 'monte y río')];
  expect(versiculosCon(todos, ['rio', 'mon']).map(({ numero }) => numero)).toEqual([1, 3]);
  expect(versiculosCon(todos, [])).toEqual([]);
});

it('se detiene al llegar al máximo', () => {
  const muchos = Array.from({ length: MAXIMO_DE_VERSICULOS + 5 }, (_, i) => preparado(i, 'río'));
  expect(versiculosCon(muchos, ['rio'])).toHaveLength(MAXIMO_DE_VERSICULOS);
});
