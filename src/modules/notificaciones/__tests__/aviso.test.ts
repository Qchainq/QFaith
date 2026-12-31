// De lo que se escribe en el formulario a lo que se guarda, y vuelta.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { EstadoPeticion } from '@modules/oracion/models/peticion';
import { CATEGORIAS_QUE_AVISAN } from '@shared/services/notificaciones/politica';

import {
  avisoParaGuardar,
  comoSeEscribe,
  esquemaAvisoEscrito,
  leerAviso,
  repeticionDeAviso,
  type AvisoEscrito,
} from '../models/aviso';
import { recordatorioDeAccion, recordatorioDePeticion } from '../use-cases/recordatoriosConAviso';

const ESCRITO: AvisoEscrito = {
  activo: true,
  hora: '8:30',
  cuando: 'cadaDia',
  dias: [],
  fecha: '',
};

it('lo que se dejó a medias antes de que hubiera recordatorios se abre con uno apagado', () => {
  expect(esquemaAvisoEscrito.parse(undefined)).toEqual(comoSeEscribe(null));
  expect(comoSeEscribe(null).activo).toBe(false);
});

it.each([
  ['cada día', { hora: '08:30', dias: [], fecha: null }, 'cadaDia', { tipo: 'diaria' }],
  [
    'algunos días',
    { hora: '20:15', dias: [2, 5], fecha: null },
    'algunosDias',
    { tipo: 'semanal', dias: [2, 5] },
  ],
  [
    'un día concreto',
    { hora: '06:00', dias: [], fecha: '2026-09-05' },
    'unDia',
    { tipo: 'unica', fecha: '2026-09-05' },
  ],
])('%s: se guarda y se vuelve a abrir igual', (_caso, aviso, cuando, repeticion) => {
  const escrito = comoSeEscribe(aviso);
  expect(escrito).toMatchObject({ activo: true, cuando });
  expect(avisoParaGuardar(escrito)).toEqual(aviso);
  expect(repeticionDeAviso(aviso)).toEqual(repeticion);
});

it('de lo que no está elegido no se guarda nada', () => {
  // Quien elige unos días y luego cambia de idea no quiere que sigan mandando.
  const todo = { ...ESCRITO, dias: [1, 2], fecha: '2026-09-05' };
  expect(leerAviso(todo)).toEqual({ hora: '08:30', dias: [], fecha: null });
  expect(leerAviso({ ...todo, cuando: 'algunosDias' })).toMatchObject({
    dias: [1, 2],
    fecha: null,
  });
  expect(leerAviso({ ...todo, cuando: 'unDia' })).toMatchObject({ dias: [], fecha: '2026-09-05' });
});

it('elegir los siete es cada día', () => {
  expect(leerAviso({ ...ESCRITO, cuando: 'algunosDias', dias: [1, 2, 3, 4, 5, 6, 7] })).toEqual({
    hora: '08:30',
    dias: [],
    fecha: null,
  });
});

describe('encendido y sin terminar no sonaría nunca: se dice qué falta', () => {
  it.each<[string, Partial<AvisoEscrito>]>([
    ['hora', { hora: '8:' }],
    ['dias', { cuando: 'algunosDias' }],
    ['fecha', { cuando: 'unDia' }],
    ['fecha', { cuando: 'unDia', fecha: '2026-02-30' }],
  ])('%s', (falta, cambio) => {
    const escrito = { ...ESCRITO, ...cambio };
    expect(leerAviso(escrito)).toBe(falta);
    expect(() => avisoParaGuardar(escrito)).toThrow(
      expect.objectContaining({ claveMensaje: `recordatorio.errores.${falta}` }),
    );
    // Apagado, lo que esté a medias no impide guardar lo demás.
    expect(avisoParaGuardar({ ...escrito, activo: false })).toBeNull();
  });
});

describe('de qué se avisa', () => {
  it('se puede apagar cada tipo del que se avisa, y ninguno más', () => {
    // Uno de más en Avisos sería un interruptor que no hace nada.
    const carpeta = join(__dirname, '../use-cases');
    const codigo = readdirSync(carpeta).map((uno) => readFileSync(join(carpeta, uno), 'utf8'));
    const tipos = codigo.join('').matchAll(/categoria: '(\w+)'/g);
    // De la agenda avisan dos cosas: lo apuntado en ella y organizarse.
    const cuales = new Set([...tipos].map(([, tipo]) => tipo));
    expect([...cuales].sort()).toEqual([...CATEGORIAS_QUE_AVISAN]);
  });

  const aviso = { hora: '08:30', dias: [], fecha: null };
  const recordatorio = { minutoDelDia: 510, repeticion: { tipo: 'diaria' } };

  it('de la oración que sigue activa', () => {
    const creadaEn = '2026-08-01T10:00:00.000Z';
    const pedir = (estado: EstadoPeticion, suyo: typeof aviso | null = aviso) =>
      recordatorioDePeticion({ id: 'a', estado, aviso: suyo, creadaEn });
    expect(pedir('active')).toEqual({
      entidadId: 'a',
      categoria: 'oracion',
      ruta: 'Oracion',
      recordatorio,
      creadoEn: creadaEn,
    });
    expect(pedir('answered')).toBeUndefined();
    expect(pedir('archived')).toBeUndefined();
    expect(pedir('active', null)).toBeUndefined();
  });

  it('de lo que está por hacer', () => {
    expect(recordatorioDeAccion({ id: 'b', completadaEn: null, aviso })).toEqual({
      entidadId: 'b',
      categoria: 'sermon',
      ruta: 'Sermones',
      recordatorio,
    });
    const completadaEn = '2026-09-01T10:00:00.000Z';
    expect(recordatorioDeAccion({ id: 'b', completadaEn, aviso })).toBeUndefined();
    expect(recordatorioDeAccion({ id: 'b', completadaEn: null, aviso: null })).toBeUndefined();
  });
});
