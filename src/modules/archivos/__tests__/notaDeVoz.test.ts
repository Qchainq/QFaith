// Lo que dura una nota y cómo se llama, que es lo que se ve y lo que se oye.
import { inicializarI18n } from '@shared/i18n';

import { botonesPorLinea } from '../components/Adjuntos';
import { rotuloDe } from '../components/rotulo';
import { esquemaContenidoArchivo, TAMANO_MAXIMO_BYTES, type Archivo } from '../models/archivo';
import { enPalabras, enReloj, MAXIMO_SEGUNDOS } from '../models/notaDeVoz';

const t = inicializarI18n().getFixedT('es');
const archivo = (cambios: Partial<Archivo>): Archivo =>
  ({ id: 'uno', tipo: 'audio/m4a', nombre: '', segundos: 0, ...cambios }) as Archivo;

it.each([
  [0, '0:00', '0 segundos'],
  [1.9, '0:01', '1 segundo'],
  [60, '1:00', '1 minuto'],
  [65, '1:05', '1 minuto y 5 segundos'],
  [121, '2:01', '2 minutos y 1 segundo'],
  [MAXIMO_SEGUNDOS, '20:00', '20 minutos'],
  // Lo que diga el teléfono mientras lo piensa.
  [-1, '0:00', '0 segundos'],
])('%s segundos se ve %s y se oye «%s»', (segundos, visto, oido) => {
  expect(enReloj(segundos)).toBe(visto);
  expect(enPalabras(t, segundos)).toBe(oido);
});

it('la más larga cabe con holgura en lo que se puede adjuntar', () => {
  // 32 kbps, y lo que ocupe de más el envoltorio.
  expect(MAXIMO_SEGUNDOS * (32_000 / 8) * 1.5).toBeLessThan(TAMANO_MAXIMO_BYTES / 5);
});

it('lo guardado antes de que hubiera notas se sigue leyendo', () => {
  expect(esquemaContenidoArchivo.parse({ nombre: 'charla.m4a' }).segundos).toBe(0);
});

describe('cómo se llama', () => {
  it('una nota sola no lleva número, y con más sí', () => {
    const [una, otra] = [archivo({ segundos: 3 }), archivo({ id: 'dos', segundos: 8 })];
    expect(rotuloDe(t, una, [una])).toBe('Nota de voz');
    expect(rotuloDe(t, otra, [una, otra])).toBe('Nota de voz 2 de 2');
  });

  it('un audio que se adjuntó lleva su nombre, y no cuenta como nota', () => {
    const nota = archivo({ segundos: 3 });
    const audio = archivo({ id: 'dos', nombre: 'charla.m4a' });
    expect(rotuloDe(t, audio, [audio, nota])).toBe('charla.m4a');
    expect(rotuloDe(t, nota, [audio, nota])).toBe('Nota de voz');
  });

  it('y uno sin nombre, lo que es', () => {
    const audio = archivo({});
    expect(rotuloDe(t, audio, [audio])).toBe(t('archivos.tipos.audio/m4a'));
  });
});

it.each([
  ['un teléfono normal', 350, 1, 4],
  ['uno estrecho', 288, 1, 4],
  ['uno estrecho con la letra grande', 288, 1.3, 2],
  ['uno normal con la letra muy grande', 350, 2, 2],
  // Con la letra pequeña el icono sigue ocupando lo mismo.
  ['la letra pequeña', 240, 0.8, 2],
])('en %s caben los botones que caben', (_, ancho, letra, cuantos) => {
  expect(botonesPorLinea(ancho, 8, letra)).toBe(cuantos);
});
