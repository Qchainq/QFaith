// Cómo se entra a las finanzas, y a dónde lleva cada clave.
import { screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

import {
  claveDe,
  claveDeParte,
  claveDeTema,
  leerClave,
  leerClaveDeParte,
  PARTES,
} from '../models/clave';
import { vistaDe, vistaDeClave } from '../models/vistas';
import { cuenta, deuda, finanzas, fijo, movimiento, presupuesto } from './datosDePrueba';
import { estrenar, montar } from './montado';

beforeEach(estrenar);

describe('las claves', () => {
  it.each([
    [claveDe('movimiento'), { que: 'movimiento', id: null, como: null, sobre: null }],
    [
      claveDe('movimiento', { como: 'pago', sobre: 'd1' }),
      { que: 'movimiento', id: null, como: 'pago', sobre: 'd1' },
    ],
    [
      claveDe('presupuesto', { id: '2026-08' }),
      { que: 'presupuesto', id: '2026-08', como: null, sobre: null },
    ],
  ])('%s se vuelve a leer igual', (clave, esperada) => {
    expect(leerClave(clave)).toEqual(esperada);
  });

  it('lo que no es de un formulario no lo parece', () => {
    expect(leerClave('ver:deudas')).toBeNull();
    expect(leerClave('0b3c')).toBeNull();
    expect(leerClaveDeParte('ver:otra')).toBeNull();
    expect(PARTES.map((parte) => leerClaveDeParte(claveDeParte(parte)))).toEqual([...PARTES]);
  });

  it('algo por su identificador se abre por lo que es, y en el día que se pide', () => {
    const mias = finanzas({
      cuentas: [cuenta('c')],
      movimientos: [movimiento('gasto', 1, '2026-08-01', { id: 'm' })],
      fijos: [fijo('f')],
      deudas: [deuda('d')],
      presupuestos: [presupuesto('2026-07')],
    });
    expect(vistaDe('m', mias)).toEqual({ nombre: 'movimiento', id: 'm' });
    expect(vistaDe('f', mias, '2026-08-05')).toEqual({
      nombre: 'pago',
      id: 'f',
      dia: '2026-08-05',
    });
    expect(vistaDe('d', mias)).toEqual({ nombre: 'deuda', id: 'd' });
    expect(vistaDe('p2026-07', mias)).toEqual({ nombre: 'presupuesto', mes: '2026-07' });
    expect(vistaDe('nada', mias)).toEqual({ nombre: 'noEsta' });
    expect(vistaDeClave(claveDeTema('deudas'), mias)).toEqual({ nombre: 'tema', tema: 'deudas' });
  });
});

it('de lo que ya no está se dice, sin asustar', async () => {
  montar({ clave: 'una-que-se-borro' });
  await screen.findByText(es.notificaciones.apertura.noExiste);
});
