// Encontrar una parte de la aplicación por su nombre o por como la llame cada quien.
import { claveDelNombre } from '@modules/inicio/components/aspectoDeModulos';
import { MODULOS, modulosQueHay, type Modulo } from '@modules/inicio/models/modulos';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import { loQueSeBusca } from '../use-cases/buscar';
import { sitiosQueSeEncuentran, SITIOS_A_LA_VISTA } from '../use-cases/sitios';

const buscarEn =
  (textos: typeof es) =>
  (escrito: string, hay: readonly Modulo[] = MODULOS): readonly Modulo[] =>
    sitiosQueSeEncuentran(hay, loQueSeBusca(escrito), {
      nombreDe: (modulo) =>
        claveDelNombre(modulo)
          .split('.')
          .reduce<unknown>(
            (donde, parte) => (donde as Record<string, unknown>)[parte],
            textos,
          ) as string,
      tambien: (modulo) => textos.explorar.tambien[modulo],
    });
const buscar = buscarEn(es);

it.each([
  ['hábitos', 'habitos'],
  ['HABITOS', 'habitos'],
  ['pendientes', 'tareas'],
  ['corazon', 'pulso'],
  ['mi horario', 'horario'],
  ['bosquejo', 'predicaciones'],
  ['testimonios', 'memorial'],
  ['finanzas', 'finanzas'],
  ['gastos', 'finanzas'],
  ['mayordomía', 'mayordomia'],
] as const)('«%s» lleva a su sitio', (escrito, modulo) => {
  expect(buscar(escrito)[0]).toBe(modulo);
});

it('primero el que se llama así, y después el que se busca por eso', () => {
  expect(buscar('sermones')[0]).toBe('sermones');
  expect(buscar('sermon')).toEqual(['sermones', 'predicaciones']);
});

it('todas las palabras cuentan, y pocos a la vez', () => {
  expect(buscar('mi horario secreto')).toEqual([]);
  expect(buscar('mi').length).toBeLessThanOrEqual(SITIOS_A_LA_VISTA);
  expect(buscar('')).toEqual([]);
  expect(buscar('h')).toEqual([]);
});

it('lo que no existe, o hoy no se puede abrir, no sale', () => {
  expect(buscar('acuarelas')).toEqual([]);
  const hay = modulosQueHay({ acompanante: false, leAcompanan: false });
  expect(buscar('asistente', hay)).toEqual([]);
  expect(buscar('mentor')).toEqual(['miProceso', 'personas']);
  expect(buscar('mentor', hay)).toEqual(['personas']);
});

it('en inglés, por sus nombres en inglés', () => {
  const find = buscarEn(en as typeof es);
  expect(find('journal')).toEqual(['diario']);
  expect(find('goals')[0]).toBe('metas');
  expect(find('finances')[0]).toBe('finanzas');
  expect(find('watercolors')).toEqual([]);
});
