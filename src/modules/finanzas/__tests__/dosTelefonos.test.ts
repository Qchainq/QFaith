// Lo mismo apuntado, o cambiado, en dos teléfonos.
import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import type { ContenidoMovimiento, ContenidoPresupuesto } from '../models/finanzas';
import { crearRepositorioFinanzas } from '../repositories/repositorioFinanzas';
import {
  guardarFijo,
  guardarMovimiento,
  guardarPresupuesto,
  marcarLeido,
  movimientoEnBlanco,
  pagarVez,
  saltarVeces,
} from '../use-cases/apuntar';
import { juntarFinanzasDeOtroTelefono } from '../use-cases/juntarFinanzas';
import { abrirLibro } from '../use-cases/libro';
import { vecesEntre } from '../use-cases/pagos';
import { presupuestoVacio } from '../use-cases/presupuesto';
import { repartir } from '../use-cases/repartir';
import { cuando, fijo } from './datosDePrueba';

const HOY = '2026-08-15';
let telefono: Aparato;
let tableta: Aparato;

const delAparato = (aparato: Aparato) => ({
  ...aparato,
  usuarioId: USUARIO,
  clave: () => claveDeDominio('finanzas'),
});
const repo = (aparato: Aparato) => crearRepositorioFinanzas(delAparato(aparato));
const ronda = async (aparato: Aparato): Promise<void> => {
  await aparato.motor.sincronizar();
  await juntarFinanzasDeOtroTelefono(delAparato(aparato));
};
const igualar = async (): Promise<void> => {
  for (const aparato of [telefono, tableta, tableta, telefono]) await ronda(aparato);
};
const enCadaUno = () =>
  Promise.all(
    [telefono, tableta].map(async (aparato) => repartir((await repo(aparato).leer()).todos)),
  );
const porDecidir = () =>
  Promise.all(
    [telefono, tableta].map(async ({ motor }) => (await motor.conflictosPendientes()).length),
  );

const MERCADO = movimientoEnBlanco('COP', HOY, {
  valor: 45_000,
  categoria: 'alimentacion',
  cuenta: 'banco',
  etiquetas: ['casa'],
});
const cambiar = (aparato: Aparato, id: string, cambio: Partial<ContenidoMovimiento>) =>
  repo(aparato).cambiar<ContenidoMovimiento>(id, 'movimiento', (habia) => ({
    ...habia,
    ...cambio,
  }));
async function enLosDos(): Promise<string> {
  const { id } = await guardarMovimiento(repo(telefono), { contenido: MERCADO, marca: null });
  await igualar();
  return id;
}

beforeEach(async () => {
  const estrenar = await prepararCuenta();
  telefono = await estrenar('telefono');
  tableta = await estrenar('tableta');
});

it('la nota en uno y la categoría en el otro se quedan las dos', async () => {
  const id = await enLosDos();
  await cambiar(telefono, id, { nota: 'Para la semana', etiquetas: ['casa', 'agosto'] });
  await cambiar(tableta, id, { categoria: 'familia', etiquetas: ['casa', 'niños'] });

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  const [enUno, enOtro] = await enCadaUno();
  expect(enUno?.movimientos[0]).toMatchObject({ nota: 'Para la semana', categoria: 'familia' });
  expect([...(enUno?.movimientos[0]?.etiquetas ?? [])].sort()).toEqual(['agosto', 'casa', 'niños']);
  expect(enOtro?.movimientos[0]?.etiquetas).toEqual(enUno?.movimientos[0]?.etiquetas);
});

it('el valor de uno con la cuenta del otro no lo apuntó nadie: se pregunta', async () => {
  const id = await enLosDos();
  await cambiar(telefono, id, { valor: 54_000 });
  await cambiar(tableta, id, { cuenta: 'nequi' });

  await ronda(telefono);
  await ronda(tableta);

  expect(await porDecidir()).toEqual([0, 1]);
});

it('los ajustes no preguntan nada, y lo leído en cada uno se suma', async () => {
  await marcarLeido(repo(telefono), 'deudas', true);
  await marcarLeido(repo(tableta), 'trabajo', true);
  await repo(tableta).cambiarAjustes((los) => ({ ...los, moneda: 'PEN', empezo: HOY }));

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  for (const { ajustes } of await enCadaUno()) {
    expect(ajustes).toMatchObject({ moneda: 'PEN', empezo: HOY, leidos: ['deudas', 'trabajo'] });
  }
});

it('dos presupuestos del mismo mes son uno, con las líneas de los dos', async () => {
  const vacio = presupuestoVacio('2026-08', 'COP');
  const con = (lineas: ContenidoPresupuesto['lineas']) => ({ ...vacio, lineas });
  await guardarPresupuesto(repo(telefono), con([{ categoria: 'vivienda', valor: 900_000 }]));
  await guardarPresupuesto(repo(tableta), con([{ categoria: 'transporte', valor: 200_000 }]));

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  for (const { presupuestos } of await enCadaUno()) {
    expect(presupuestos).toHaveLength(1);
    expect(presupuestos[0]?.lineas.map(({ categoria }) => categoria).sort()).toEqual([
      'transporte',
      'vivienda',
    ]);
  }
});

describe('un pago fijo', () => {
  async function conArriendo() {
    const { id, creadoEn, actualizadoEn, ...contenido } = fijo('Arriendo', {
      cuando: cuando('2026-08-05'),
    });
    void [id, creadoEn, actualizadoEn];
    await guardarFijo(repo(telefono), { contenido, marca: null });
    await igualar();
  }
  const veces = async (aparato: Aparato) => {
    const finanzas = repartir((await repo(aparato).leer()).todos);
    return vecesEntre(finanzas, abrirLibro(finanzas), {
      desde: '2026-08-01',
      hasta: '2026-09-30',
      hoy: HOY,
    });
  };
  const como = { valor: 1_000_000, dia: HOY, cuenta: 'banco' };

  it('pagado en los dos sin conexión es un pago, y no dos', async () => {
    await conArriendo();
    for (const aparato of [telefono, tableta]) {
      const [vez] = await veces(aparato);
      await pagarVez(repo(aparato), { vez: vez!, como, ahorros: [] });
    }

    await igualar();

    expect(await porDecidir()).toEqual([0, 0]);
    for (const { movimientos } of await enCadaUno()) expect(movimientos).toHaveLength(1);
  });

  it('si el pago se borra, se puede volver a pagar', async () => {
    await conArriendo();
    const pagar = async () => {
      const [vez] = await veces(telefono);
      return pagarVez(repo(telefono), { vez: vez!, como, ahorros: [] });
    };
    const { id } = await pagar();
    expect((await veces(telefono)).map(({ estado }) => estado)).toEqual(['pagada', 'pendiente']);
    await repo(telefono).eliminar(id);
    expect((await veces(telefono)).map(({ estado }) => estado)).toEqual(['vencida', 'pendiente']);
    await pagar();
    expect((await veces(telefono)).map(({ estado }) => estado)).toEqual(['pagada', 'pendiente']);
    await igualar();
    expect((await veces(tableta)).map(({ estado }) => estado)).toEqual(['pagada', 'pendiente']);
  });

  it('cada uno salta una vez distinta, y las dos quedan saltadas', async () => {
    await conArriendo();
    await saltarVeces(repo(telefono), [(await veces(telefono))[0]!]);
    await saltarVeces(repo(tableta), [(await veces(tableta))[1]!]);

    await igualar();

    expect(await porDecidir()).toEqual([0, 0]);
    for (const aparato of [telefono, tableta]) {
      expect((await veces(aparato)).map(({ estado }) => estado)).toEqual(['saltada', 'saltada']);
    }
  });
});
