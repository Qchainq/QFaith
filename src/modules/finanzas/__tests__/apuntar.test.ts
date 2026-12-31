// Lo que se guarda, y lo que queda dicho al cambiarlo.
import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import type { ContenidoCuenta, Cuenta } from '../models/finanzas';
import { crearRepositorioFinanzas, TIPO_FINANZAS } from '../repositories/repositorioFinanzas';
import {
  conSuHistoria,
  cuadrarCuenta,
  guardarCuenta,
  guardarDeuda,
  guardarMovimiento,
  movimientoEnBlanco,
  saltarVeces,
} from '../use-cases/apuntar';
import { abrirLibro, estaCuadrado } from '../use-cases/libro';
import { vecesEntre } from '../use-cases/pagos';
import { repartir } from '../use-cases/repartir';
import { cuando, cuenta, deuda } from './datosDePrueba';

const HOY = '2026-08-15';
let aparato: Aparato;
let repositorio: ReturnType<typeof crearRepositorioFinanzas>;
const mias = async () => {
  const finanzas = repartir((await repositorio.leer()).todos);
  return { finanzas, libro: abrirLibro(finanzas) };
};
const contenidoDe = <T extends object>(uno: T): Omit<T, 'id' | 'creadoEn' | 'actualizadoEn'> => {
  const { id, creadoEn, actualizadoEn, ...contenido } = uno as T & Record<string, unknown>;
  void [id, creadoEn, actualizadoEn];
  return contenido as unknown as Omit<T, 'id' | 'creadoEn' | 'actualizadoEn'>;
};

beforeEach(async () => {
  aparato = await (await prepararCuenta())('telefono');
  repositorio = crearRepositorioFinanzas({
    ...aparato,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('finanzas'),
  });
});

it('en la base no queda a la vista ni qué es ni cuánto', async () => {
  await guardarMovimiento(repositorio, {
    contenido: movimientoEnBlanco('COP', HOY, {
      valor: 98_765_432,
      descripcion: 'Diezmo de agosto',
      categoria: 'generosidad',
      dar: 'diezmo',
    }),
    marca: null,
  });
  const [registro] = await aparato.almacen.listar(TIPO_FINANZAS);
  const visto = JSON.stringify(registro);
  for (const algo of ['98765432', 'iezmo', 'generosidad', 'movimiento']) {
    expect(visto).not.toContain(algo);
  }
  expect(registro?.metadatos).toEqual({});
});

describe('cambiar un movimiento', () => {
  const base = movimientoEnBlanco('COP', HOY, { valor: 45_000, categoria: 'alimentacion' });

  it('deja dicho cómo estaba lo que mueve cuentas', () => {
    const una = conSuHistoria(base, { ...base, valor: 54_000 }, '2026-08-16T10:00:00Z');
    expect(una.cambios).toEqual([
      {
        cuando: '2026-08-16T10:00:00Z',
        tipo: 'gasto',
        valor: 45_000,
        dia: HOY,
        categoria: 'alimentacion',
        cuenta: null,
      },
    ]);
    // Una nota no mueve nada.
    expect(conSuHistoria(una, { ...una, nota: 'Con recibo' }, 'z').cambios).toEqual(una.cambios);
  });

  it('no olvida de qué pago era', () => {
    const origen = { fijoId: 'arriendo', dia: HOY };
    expect(conSuHistoria({ ...base, origen }, { ...base, valor: 1 }, 'z').origen).toEqual(origen);
  });

  it('guardado de verdad, y con lo que se escribió si mientras tanto se borró', async () => {
    const { id } = await guardarMovimiento(repositorio, { contenido: base, marca: null });
    const cambiado = await guardarMovimiento(repositorio, {
      id,
      contenido: { ...base, valor: 50_000 },
      marca: null,
    });
    expect(cambiado).toMatchObject({ id, valor: 50_000, cambios: [{ valor: 45_000 }] });
    await repositorio.eliminar(id);
    await guardarMovimiento(repositorio, { id, contenido: base, marca: null });
    expect((await mias()).finanzas.movimientos.map(({ valor }) => valor)).toEqual([45_000]);
  });
});

describe('cuadrar una cuenta', () => {
  async function conCuenta(): Promise<Cuenta> {
    const guardada = await guardarCuenta(repositorio, {
      contenido: contenidoDe(cuenta('Banco', { inicial: 100_000 })) as ContenidoCuenta,
      marca: null,
    });
    await guardarMovimiento(repositorio, {
      contenido: movimientoEnBlanco('COP', HOY, { valor: 30_000, cuenta: guardada.id }),
      marca: null,
    });
    return guardada;
  }

  it('lo olvidado cuenta como gasto, y todo queda cuadrado', async () => {
    const suya = await conCuenta();
    await cuadrarCuenta(repositorio, {
      cuenta: suya,
      loApuntado: 70_000,
      loQueHay: 62_000,
      dia: HOY,
      era: 'olvidado',
      descripcion: 'Sin apuntar',
    });
    const { finanzas, libro } = await mias();
    expect(libro.cuentas.get(suya.id)).toBe(62_000);
    // Se apuntan a la vez: cuál va antes da igual.
    expect(new Set(finanzas.movimientos.map(({ tipo, valor }) => `${tipo} ${valor}`))).toEqual(
      new Set(['gasto 30000', 'gasto 8000']),
    );
    for (const uno of finanzas.movimientos) expect(estaCuadrado(uno, finanzas.cuentas)).toBe(true);
  });

  it('un ajuste mueve el saldo sin ser gasto; y si coincide, no se apunta nada', async () => {
    const suya = await conCuenta();
    const comun = { cuenta: suya, dia: HOY, era: 'ajuste', descripcion: 'Ajuste' } as const;
    await cuadrarCuenta(repositorio, { ...comun, loApuntado: 70_000, loQueHay: 71_000 });
    await cuadrarCuenta(repositorio, { ...comun, loApuntado: 71_000, loQueHay: 71_000 });
    const { finanzas, libro } = await mias();
    expect(libro.cuentas.get(suya.id)).toBe(71_000);
    expect([...libro.gastos.values()]).toEqual([30_000]);
    expect(finanzas.movimientos).toHaveLength(2);
    expect(finanzas.cuentas[0]?.cuadres.map(({ diferencia }) => diferencia)).toEqual([1_000, 0]);
  });

  it('cambiar el nombre de la cuenta no borra sus cuadres', async () => {
    const suya = await conCuenta();
    await cuadrarCuenta(repositorio, {
      cuenta: suya,
      loApuntado: 70_000,
      loQueHay: 70_000,
      dia: HOY,
      era: 'ajuste',
      descripcion: '',
    });
    await guardarCuenta(repositorio, {
      id: suya.id,
      contenido: { ...(contenidoDe(suya) as ContenidoCuenta), nombre: 'Mi banco' },
      marca: null,
    });
    expect((await mias()).finanzas.cuentas[0]).toMatchObject({
      nombre: 'Mi banco',
      cuadres: [{ saldo: 70_000 }],
    });
  });
});

it('las cuotas que se saltaron siguen saltadas al cambiar la deuda, y se pueden recuperar', async () => {
  const contenido = contenidoDe(deuda('Banco', { cuota: 100_000, cuando: cuando('2026-06-10') }));
  const { id } = await guardarDeuda(repositorio, { contenido, marca: null });
  const veces = async () => {
    const { finanzas, libro } = await mias();
    return vecesEntre(finanzas, libro, { desde: '2026-06-01', hasta: HOY, hoy: HOY });
  };
  await saltarVeces(repositorio, await veces());
  await guardarDeuda(repositorio, { id, contenido: { ...contenido, nota: 'Ya' }, marca: null });
  expect((await veces()).map(({ estado }) => estado)).toEqual(['saltada', 'saltada', 'saltada']);
  await saltarVeces(repositorio, (await veces()).slice(1), false);
  expect((await veces()).map(({ estado }) => estado)).toEqual(['saltada', 'vencida', 'vencida']);
});

it('abrir y contar miles de movimientos cabe en un parpadeo', async () => {
  // Diez al día durante un año, y la vuelta entera: guardar uno y volver a contarlo todo.
  for (let i = 0; i < 1500; i += 1) {
    await repositorio.guardar({
      contenido: movimientoEnBlanco('COP', HOY, { valor: i + 1, categoria: 'alimentacion' }),
    });
  }
  const empieza = performance.now();
  const primera = await repositorio.leer();
  const abrir = performance.now() - empieza;
  await repositorio.guardar({ contenido: movimientoEnBlanco('COP', HOY, { valor: 9 }) });
  const otraVez = performance.now();
  const segunda = await repositorio.leer(primera);
  abrirLibro(repartir(segunda.todos));
  const releer = performance.now() - otraVez;
  if (process.env.MEDIR === '1') process.stdout.write(`abrir ${abrir} · releer ${releer}\n`);
  expect(segunda.todos).toHaveLength(1501);
  // Lo ya abierto no se vuelve a abrir: es lo que hace que cada gasto nuevo no cueste el año.
  expect(releer).toBeLessThan(abrir);
}, 60_000);
