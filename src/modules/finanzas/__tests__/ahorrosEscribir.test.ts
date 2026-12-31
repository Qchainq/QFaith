// Lo que se escribe de un ahorro, y de cuánto podría ser un fondo de emergencia.
import {
  ahorroEnBlanco,
  comoIria,
  contenidoDeAhorro,
  fondoPara,
  formularioDeAhorro,
  type FormularioAhorro,
} from '../use-cases/formularioDeAhorro';
import { aOjo } from '../use-cases/porMoneda';
import { ahorro, cuando } from './datosDePrueba';

const HOY = '2026-08-15';
const blanco = ahorroEnBlanco('viaje', 'COP', HOY);
const guardar = (valores: Partial<FormularioAhorro>) =>
  contenidoDeAhorro({ ...blanco, ...valores }, { comoSeLlama: 'Viajar', hoy: HOY, habia: null });
const queFalta = (valores: Partial<FormularioAhorro>): string => {
  try {
    guardar(valores);
    return '';
  } catch (fallo) {
    return (fallo as { claveMensaje: string }).claveMensaje;
  }
};

it('sin nombre se queda con el de para qué es', () => {
  expect(guardar({ objetivo: 1_000_000, inicial: null, fecha: '' })).toMatchObject({
    clase: 'ahorro',
    para: 'viaje',
    nombre: 'Viajar',
    inicial: 0,
    fecha: null,
    cerrado: false,
  });
});

it('para otra cosa, el nombre hace falta', () => {
  expect(queFalta({ para: 'otro' })).toBe('finanzas.ahorros.errores.sinNombre');
  expect(queFalta({ para: null })).toBe('finanzas.ahorros.errores.sinNombre');
  expect(queFalta({ nombre: 'x'.repeat(300) })).toBe('finanzas.pagos.errores.nombreLargo');
  expect(queFalta({ nota: 'x'.repeat(50_000) })).toBe('finanzas.pagos.errores.notaLarga');
  expect(queFalta({ para: 'otro', nombre: 'Piano' })).toBe('');
});

it('abrirlo y guardarlo sin tocar nada no cambia nada', () => {
  const suyo = ahorro('a', {
    cerrado: true,
    recuerdo: '4c1f8a52-6a0e-4c8b-9a52-1f0f3f2b7c11',
    aporte: 50_000,
    objetivo: 900_000,
    cuando: cuando('2026-01-31'),
  });
  const mostrado = { ...suyo.cuando!, primera: '2026-08-31' };
  const { id, creadoEn, actualizadoEn, ...contenido } = suyo;
  void [id, creadoEn, actualizadoEn];
  expect(
    contenidoDeAhorro(formularioDeAhorro(suyo, mostrado), {
      comoSeLlama: '',
      hoy: HOY,
      habia: { ahorro: suyo, mostrado },
    }),
  ).toEqual(contenido);
});

it('mientras se escribe, dice cuánto habría que apartar', () => {
  const valores = { ...blanco, objetivo: 1_200_000, fecha: '2027-08-15' };
  expect(comoIria(valores, null, HOY).haceFalta).toBe(100_000);
  // Con lo que ya tiene, o con lo que consta si ya existía.
  expect(comoIria({ ...valores, inicial: 600_000 }, null, HOY).haceFalta).toBe(50_000);
  expect(comoIria({ ...valores, inicial: 600_000 }, 1_200_000, HOY).cumplido).toBe(true);
});

it('el fondo se dice a ojo, y no con una exactitud que nadie tiene', () => {
  expect([3_703_701, 999, 1_234, 0].map(aOjo)).toEqual([3_700_000, 999, 1_230, 0]);
  expect(fondoPara(1_234_567, 3)).toBe(3_700_000);
});
