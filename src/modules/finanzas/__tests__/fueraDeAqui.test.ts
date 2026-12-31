// Lo que se sabe de las finanzas fuera de ellas: al buscar, en la papelera y al decidir entre dos
// versiones. Y lo que deja de saberse cuando se les pone llave.
import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { prepararIndice } from '@modules/busqueda/use-cases/indice';
import { listarPapelera } from '@modules/papelera/use-cases/papelera';
import { listarPorDecidir, type DosVersiones } from '@modules/sincronizacion/use-cases/porDecidir';
import { textoDelDato } from '@shared/services/contenido/enPalabras';
import { inicializarI18n } from '@shared/i18n';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import type { ContenidoFinanzas, ContenidoMovimiento } from '../models/finanzas';
import {
  crearRepositorioFinanzas,
  type RepositorioFinanzas,
} from '../repositories/repositorioFinanzas';
import { guardarPresupuesto } from '../use-cases/apuntar';
import { contenido } from './montado';

type Telefono = Aparato & { readonly finanzas: RepositorioFinanzas };
let abrir: (nombre: string) => Promise<Telefono>;
let movil: Telefono;

beforeEach(async () => {
  const otro = await prepararCuenta();
  abrir = async (nombre) => {
    const aparato = await otro(nombre);
    return {
      ...aparato,
      finanzas: crearRepositorioFinanzas({
        ...aparato,
        usuarioId: USUARIO,
        clave: () => claveDeDominio('finanzas'),
      }),
    };
  };
  movil = await abrir('movil');
});

const llave = { usuarioId: USUARIO, claveDeDominio };
const poner = async (uno: ContenidoFinanzas): Promise<string> =>
  (await movil.finanzas.guardar({ contenido: uno })).id;
const conLlave = () => movil.finanzas.cambiarAjustes((los) => ({ ...los, conLlave: true }));
const enLaPapelera = () => listarPapelera({ ...movil, ...llave }, new Date());

const MERCADO = contenido.movimiento('gasto', 45_000, '2026-08-10', {
  descripcion: 'Mercado',
  nota: 'Con cebolla',
  persona: 'Marta',
});

it('se encuentra lo apuntado, por lo que dice; el presupuesto y los ajustes, no', async () => {
  await poner(MERCADO);
  await poner(contenido.deuda({ acreedor: 'Tía Rosa' }));
  await guardarPresupuesto(movil.finanzas, contenido.presupuesto());
  await movil.finanzas.cambiarAjustes((los) => ({ ...los, tapadas: true }));

  const { documentos } = await prepararIndice({ ...llave, almacen: movil.almacen });
  const cual = (titulo: string) => documentos.find((uno) => uno.titulo === titulo);
  expect(documentos).toHaveLength(2);
  expect(cual('Tía Rosa')?.fecha).toBeNull();
  const mercado = cual('Mercado');
  expect(mercado?.fecha).toBe('2026-08-10');
  expect(mercado?.palabras).toContain('marta');
  expect(mercado?.palabras).toContain('cebolla');
  // Con cuánto fue no se busca: un «45» lo traería todo.
  expect(mercado?.palabras).not.toContain('45');
});

it('con llave no se encuentra nada, ni la papelera dice qué era', async () => {
  const id = await poner(MERCADO);
  await poner(contenido.deuda({ acreedor: 'Tía Rosa' }));
  await movil.finanzas.eliminar(id);
  expect((await enLaPapelera()).map(({ contenido: uno }) => uno.protegida)).toEqual([false]);

  await conLlave();
  const { documentos } = await prepararIndice({ ...llave, almacen: movil.almacen });
  expect(documentos).toEqual([]);
  expect((await enLaPapelera()).map(({ contenido: uno }) => uno.protegida)).toEqual([true]);
});

it('un presupuesto eliminado se reconoce por su mes, y deja la papelera si se hace otro', async () => {
  const { id } = await guardarPresupuesto(movil.finanzas, contenido.presupuesto());
  await movil.finanzas.eliminar(id);
  const { mes } = contenido.presupuesto();
  expect((await enLaPapelera()).map(({ contenido: uno }) => uno.identidad)).toEqual([
    { campo: 'mes', valor: { clase: 'mes', mes } },
  ]);

  // El de cada mes es siempre el mismo registro: no puede haber dos.
  await guardarPresupuesto(movil.finanzas, contenido.presupuesto());
  expect(await enLaPapelera()).toEqual([]);
});

describe('dos versiones', () => {
  /** El mismo gasto, con otra cuenta en cada teléfono. */
  async function chocar(): Promise<DosVersiones> {
    const nequi = await poner(contenido.cuenta({ nombre: 'Nequi' }));
    const efectivo = await poner(contenido.cuenta({ nombre: 'Efectivo' }));
    const id = await poner(MERCADO);
    await movil.motor.sincronizar();
    const tableta = await abrir('tableta');
    await tableta.motor.sincronizar();
    const con = (cuenta: string) => (el: ContenidoMovimiento) => ({ ...el, cuenta });
    await tableta.finanzas.cambiar<ContenidoMovimiento>(id, 'movimiento', con(nequi));
    await tableta.motor.sincronizar();
    await movil.finanzas.cambiar<ContenidoMovimiento>(id, 'movimiento', con(efectivo));
    await movil.motor.sincronizar();
    const [primero] = await listarPorDecidir({ ...movil, ...llave });
    if (primero?.clase !== 'dosVersiones') throw new Error('Tenían que ser dos versiones');
    return primero;
  }

  it('dicen la cuenta por su nombre, y no se pueden quedar las dos', async () => {
    const { local, remota, puedenSerDos } = await chocar();
    const { t } = inicializarI18n();
    const dicho = ({ datosDistintos }: typeof local) =>
      datosDistintos.map((dato) => textoDelDato(t, 'es', dato));
    expect(dicho(local)).toEqual(['Cuenta: Efectivo']);
    expect(dicho(remota)).toEqual(['Cuenta: Nequi']);
    // El mismo gasto dos veces se restaría dos veces.
    expect(puedenSerDos).toBe(false);
  });

  it('con llave hay que identificarse antes de verlas', async () => {
    await conLlave();
    const { local, remota } = await chocar();
    expect([local.contenido.protegida, remota.contenido.protegida]).toEqual([true, true]);
  });
});
