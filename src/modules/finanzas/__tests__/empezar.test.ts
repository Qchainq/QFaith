// Las cuentas que salen de los primeros pasos, y por dónde se sigue.
import { SIN_FINANZAS, type Finanzas } from '../models/finanzas';
import {
  cuentasPorCrear,
  porDondeSeSigue,
  puestoEnOtraMoneda,
  sitiosParaEmpezar,
} from '../use-cases/empezar';
import { ahorro, deuda, presupuesto } from './datosDePrueba';

const HOY = '2026-08-15';
const NOMBRES = {
  efectivo: 'Efectivo',
  banco: 'Banco',
  nequi: 'Nequi',
  daviplata: 'Daviplata',
  billetera: 'Billetera digital',
  ahorros: 'Ahorros',
} as const;
const nombreDe = (sitio: keyof typeof NOMBRES): string => NOMBRES[sitio];
const ids = (...los: Parameters<typeof sitiosParaEmpezar>) =>
  sitiosParaEmpezar(...los).map(({ id }) => id);

describe('los sitios que se proponen', () => {
  it('Nequi y Daviplata, solo con pesos colombianos', () => {
    expect(ids('COP', [], nombreDe)).toEqual([
      'efectivo',
      'banco',
      'nequi',
      'daviplata',
      'ahorros',
    ]);
    expect(ids('MXN', [], nombreDe)).toEqual(['efectivo', 'banco', 'billetera', 'ahorros']);
  });

  it('el que ya está apuntado no se propone otra vez, se escriba como se escriba', () => {
    expect(ids('COP', [{ nombre: ' EFECTIVO' }, { nombre: 'nequi' }], nombreDe)).toEqual([
      'banco',
      'daviplata',
      'ahorros',
    ]);
  });
});

describe('las cuentas que se crean', () => {
  it('solo las elegidas; la que no se sabe empieza en cero', () => {
    const nuevas = cuentasPorCrear(
      sitiosParaEmpezar('COP', [], nombreDe),
      { nequi: 35_000, efectivo: null },
      { moneda: 'COP', hoy: HOY, nombreDe },
    );
    expect(nuevas).toMatchObject([
      { nombre: 'Efectivo', tipo: 'efectivo', inicial: 0, desde: HOY, espacio: 'personal' },
      { nombre: 'Nequi', tipo: 'billetera', inicial: 35_000, moneda: 'COP' },
    ]);
  });

  it('al cambiar de moneda, la cifra que se lee es la misma', () => {
    expect(puestoEnOtraMoneda({ banco: 500, efectivo: null }, 'COP', 'USD')).toEqual({
      banco: 50_000,
      efectivo: null,
    });
    expect(puestoEnOtraMoneda({ banco: 50_000 }, 'USD', 'COP')).toEqual({ banco: 500 });
  });
});

describe('por dónde se sigue', () => {
  const con = (suyo: Partial<Finanzas>): Finanzas => ({ ...SIN_FINANZAS, ...suyo });

  it('a poner lo primero, si no tiene nada de eso', () => {
    expect(porDondeSeSigue(null, SIN_FINANZAS, HOY)).toBeNull();
    expect(porDondeSeSigue('registrar', SIN_FINANZAS, HOY)).toEqual({
      nombre: 'escribir',
      clave: 'movimiento:nuevo-gasto',
    });
    expect(porDondeSeSigue('presupuesto', SIN_FINANZAS, HOY)).toEqual({
      nombre: 'escribir',
      clave: 'presupuesto:2026-08',
    });
    expect(porDondeSeSigue('deudas', SIN_FINANZAS, HOY)).toMatchObject({ clave: 'deuda:nuevo' });
    expect(porDondeSeSigue('ahorro', SIN_FINANZAS, HOY)).toMatchObject({ clave: 'ahorro:nuevo' });
  });

  it('y a verlo, si ya tiene', () => {
    const finanzas = con({
      presupuestos: [presupuesto('2026-07')],
      deudas: [deuda('Banco')],
      ahorros: [ahorro('Viaje')],
    });
    expect(porDondeSeSigue('presupuesto', finanzas, HOY)).toEqual({ nombre: 'presupuesto' });
    expect(porDondeSeSigue('deudas', finanzas, HOY)).toEqual({ nombre: 'deudas' });
    expect(porDondeSeSigue('ahorro', finanzas, HOY)).toEqual({ nombre: 'ahorros' });
  });
});
