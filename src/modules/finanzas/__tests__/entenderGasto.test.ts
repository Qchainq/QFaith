import type { GastoEntendido } from '../use-cases/entenderGasto';
import { entenderGasto } from '../use-cases/entenderGasto';
import { AJUSTES_DE_SERIE } from '../models/finanzas';
import { ahorro, cuenta, deuda, finanzas, movimiento } from './datosDePrueba';

// Un jueves.
const HOY = '2026-03-12';
const suyas = finanzas({
  ajustes: {
    ...AJUSTES_DE_SERIE,
    categorias: [{ id: 'cafeteria', nombre: 'Cafetería', de: 'gasto', retirada: false }],
  },
  cuentas: [
    cuenta('efectivo', { nombre: 'Efectivo', tipo: 'efectivo' }),
    cuenta('banco', { nombre: 'Bancolombia' }),
    cuenta('nequi', { nombre: 'Nequi', tipo: 'billetera' }),
  ],
  deudas: [
    deuda('visa', { acreedor: 'Visa', tipo: 'tarjeta' }),
    deuda('coop', { acreedor: 'Cooperativa' }),
  ],
  ahorros: [ahorro('viaje', { nombre: 'Viaje a Israel', para: 'viaje' })],
  movimientos: [
    movimiento('gasto', 10, '2026-02-01', { descripcion: 'Donde Rosa', categoria: 'alimentacion' }),
  ],
});
const entender = (frase: string, idioma = 'es') =>
  entenderGasto(frase, { idioma, hoy: HOY, finanzas: suyas });

type Esperado = Partial<GastoEntendido>;

it.each<[string, Esperado]>([
  // El ejemplo del dueño.
  [
    'Gasté 45.000 pesos en mercado',
    { tipo: 'gasto', valor: 45_000, categoria: 'alimentacion', dia: null, descripcion: 'Mercado' },
  ],
  ['gasté 45 mil en mercado ayer', { valor: 45_000, dia: '2026-03-11', descripcion: 'Mercado' }],
  ['Gasté cuarenta y cinco mil pesos en almuerzo', { valor: 45_000, descripcion: 'Almuerzo' }],
  ['pagué $1.250.000 de arriendo', { tipo: 'gasto', valor: 1_250_000, categoria: 'vivienda' }],
  ['Pagué dos millones trescientos de arriendo', { valor: 2_300_000 }],
  ['millón y medio de matrícula de la universidad', { valor: 1_500_000 }],
  ['compré medio millón en ropa', { valor: 500_000, categoria: 'compras', descripcion: 'Ropa' }],
  ['1,5 millones en el colegio', { valor: 1_500_000, categoria: 'educacion' }],
  ['taxi 12k', { valor: 12_000, categoria: 'transporte', descripcion: 'Taxi' }],
  ['compré 2 libros por 80.000', { valor: 80_000, categoria: 'educacion' }],
  ['compré 2 libros', { valor: null, tipo: 'gasto' }],
  [
    'Pagué 90.000 de internet con Nequi',
    { valor: 90_000, categoria: 'servicios', cuenta: 'nequi', descripcion: 'Internet' },
  ],
  ['20 mil de gasolina en efectivo', { cuenta: 'efectivo', categoria: 'transporte' }],
  ['gasté 30.000 en Cafetería', { categoria: 'cafeteria' }],
  // Como lo puso la otra vez.
  ['18.000 donde Rosa', { tipo: 'gasto', valor: 18_000, categoria: 'alimentacion' }],
  ['pasé 50.000 a Marta', { tipo: 'gasto', valor: 50_000 }],
  ['gasté 18.000 en Donde Rosa', { categoria: 'alimentacion' }],
  // Lo que entra.
  [
    'Me pagaron 2.800.000 de salario en Bancolombia',
    { tipo: 'ingreso', valor: 2_800_000, categoria: 'salario', cuenta: 'banco' },
  ],
  ['vendí unas camisas por 120 mil', { tipo: 'ingreso', categoria: 'ventas', valor: 120_000 }],
  ['recibí 300.000 de honorarios el lunes', { tipo: 'ingreso', dia: '2026-03-09' }],
  // Dar.
  ['diezmo 200 mil', { tipo: 'gasto', categoria: 'generosidad', dar: 'diezmo', valor: 200_000 }],
  ['ofrendé 50.000', { tipo: 'gasto', categoria: 'generosidad', dar: 'ofrenda' }],
  ['di mi diezmo de 300.000', { categoria: 'generosidad', dar: 'diezmo', descripcion: 'Diezmo' }],
  ['di mi diezmo', { tipo: 'gasto', categoria: 'generosidad', dar: 'diezmo', valor: null }],
  // Aunque se nombre la iglesia: lo que se da va con lo que se da.
  ['di 300 mil de diezmo en la iglesia', { categoria: 'generosidad', dar: 'diezmo' }],
  ['ofrenda de 50 mil para la iglesia', { categoria: 'generosidad', dar: 'ofrenda' }],
  ['doné 100 mil a la iglesia', { categoria: 'generosidad', dar: 'donacion' }],
  [
    'doné 80.000 a una fundación',
    { categoria: 'generosidad', dar: 'donacion', descripcion: 'Fundación' },
  ],
  [
    'transferí mi diezmo de 200.000 desde Bancolombia',
    { tipo: 'gasto', dar: 'diezmo', cuenta: 'banco', descripcion: 'Diezmo' },
  ],
  // Sin decir qué es, puede ser otra cosa: se queda en iglesia, y la pantalla ofrece pasarlo.
  ['di 50.000 a la iglesia', { tipo: 'gasto', categoria: 'iglesia', dar: null }],
  ['le mandé 150.000 a mi mamá', { categoria: 'generosidad', dar: 'ayudaFamiliar' }],
  // Entre lo suyo.
  [
    'pasé 100.000 de Bancolombia a Nequi',
    { tipo: 'traspaso', cuenta: 'banco', cuentaDestino: 'nequi', valor: 100_000 },
  ],
  [
    'transferí a Nequi 100.000 desde Bancolombia',
    { tipo: 'traspaso', cuenta: 'banco', cuentaDestino: 'nequi' },
  ],
  [
    'retiré 200.000 del cajero de Bancolombia',
    { tipo: 'traspaso', cuenta: 'banco', cuentaDestino: 'efectivo' },
  ],
  // Deudas.
  ['aboné 300.000 a la Cooperativa', { tipo: 'pago', deudaId: 'coop', valor: 300_000 }],
  ['pagué 400.000 de la tarjeta de crédito', { tipo: 'pago', deudaId: 'visa' }],
  [
    'compré zapatos por 180.000 con la Visa',
    { tipo: 'gasto', deudaId: 'visa', cuenta: null, categoria: 'compras' },
  ],
  ['me prestaron 500.000', { tipo: 'prestamo', valor: 500_000 }],
  // Ahorro.
  ['ahorré 100.000 para el viaje', { tipo: 'aporte', ahorroId: 'viaje', valor: 100_000 }],
  // Días.
  ['15.000 de almuerzo el 5', { dia: '2026-03-05', valor: 15_000 }],
  ['15.000 de almuerzo el 20', { dia: '2026-02-20' }],
  ['15.000 de almuerzo el 5 de diciembre', { dia: '2025-12-05', valor: 15_000 }],
  ['15.000 de almuerzo hace tres días', { dia: '2026-03-09' }],
  ['15.000 de almuerzo el jueves', { dia: '2026-03-05' }],
  ['anteayer pagué 60.000 de luz', { dia: '2026-03-10', categoria: 'servicios' }],
  // Otra moneda.
  ['gasté 20 dólares en libros', { valor: 2000, moneda: 'USD' }],
  ['20,50 euros de café', { valor: 2050, moneda: 'EUR' }],
  // Nada que entender.
  ['', { tipo: null, valor: null, descripcion: '' }],
  ['hola', { tipo: null, valor: null, descripcion: 'Hola' }],
])('es: «%s»', (frase, esperado) => {
  expect(entender(frase)).toMatchObject(esperado);
});

it.each<[string, Esperado]>([
  [
    'Spent 45,000 on groceries',
    { tipo: 'gasto', valor: 45_000, categoria: 'alimentacion', descripcion: 'Groceries' },
  ],
  ['spent forty five thousand pesos on lunch yesterday', { valor: 45_000, dia: '2026-03-11' }],
  ['paid 1,200,000 for rent', { tipo: 'gasto', categoria: 'vivienda', valor: 1_200_000 }],
  ['got paid 2.8 million', { tipo: 'ingreso', valor: 2_800_000 }],
  ['tithe 200k', { tipo: 'gasto', categoria: 'generosidad', dar: 'diezmo', valor: 200_000 }],
  ['gave my tithe of 300,000', { categoria: 'generosidad', dar: 'diezmo', valor: 300_000 }],
  ['offering of 50,000 at church', { categoria: 'generosidad', dar: 'ofrenda' }],
  ['donated 100,000 to church', { categoria: 'generosidad', dar: 'donacion' }],
  [
    'moved 100,000 from Bancolombia to Nequi',
    { tipo: 'traspaso', cuenta: 'banco', cuentaDestino: 'nequi' },
  ],
  ['saved 50,000 for the trip', { tipo: 'aporte', ahorroId: 'viaje' }],
  ['paid 300,000 to Cooperativa loan', { tipo: 'pago', deudaId: 'coop' }],
  ['bought shoes for $20 dollars on March 3rd', { valor: 2000, moneda: 'USD', dia: '2026-03-03' }],
  ['12,000 taxi last monday', { dia: '2026-03-09', categoria: 'transporte' }],
])('en: «%s»', (frase, esperado) => {
  expect(entender(frase, 'en')).toMatchObject(esperado);
});
