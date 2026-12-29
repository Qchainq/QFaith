// Por quién se está orando: se guarda cifrado en este teléfono, y no se cuenta a nadie.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import { crearRepositorioOrando, TIPO_ORANDO } from '../repositories/repositorioOrando';

const UNA = '11111111-1111-4111-8111-111111111111';
const OTRA = '22222222-2222-4222-8222-222222222222';
const YA_RETIRADA = '33333333-3333-4333-8333-333333333333';

const { claveHash } = derivarClaves(generarClaveMaestra());
const CLAVE = crearClaveContenido('oracion');
const deLaCuenta = (
  almacen = crearAlmacenEnMemoria(),
  { usuarioId = 'marta', clave = CLAVE }: { usuarioId?: string; clave?: ClaveContenido } = {},
) => ({
  almacen,
  orando: crearRepositorioOrando({
    almacen,
    usuarioId,
    claveOracion: () => clave,
    claveHash: () => claveHash,
  }),
});

it('se pone y se quita, y sin ninguna no queda nada guardado', async () => {
  const { almacen, orando } = deLaCuenta();
  expect(await orando.listar()).toEqual([]);
  await orando.alternar(UNA, [UNA, OTRA]);
  await orando.alternar(OTRA, [UNA, OTRA]);
  expect(await orando.listar()).toEqual([UNA, OTRA]);
  await orando.alternar(UNA, [UNA, OTRA]);
  expect(await orando.listar()).toEqual([OTRA]);
  await orando.alternar(OTRA, [UNA, OTRA]);
  expect(await almacen.listarDescargas(TIPO_ORANDO)).toEqual([]);
});

it('las que retiró quien las compartió se olvidan de paso', async () => {
  const { orando } = deLaCuenta();
  await orando.alternar(YA_RETIRADA, [UNA, YA_RETIRADA]);
  await orando.alternar(UNA, [UNA]);
  expect(await orando.listar()).toEqual([UNA]);
});

it('en claro no se ve cuáles son, ni cuántas, ni cuándo', async () => {
  const { almacen, orando } = deLaCuenta();
  await orando.alternar(UNA, [UNA, OTRA]);
  await orando.alternar(OTRA, [UNA, OTRA]);

  const guardado = await almacen.listarDescargas(TIPO_ORANDO);
  expect(guardado).toHaveLength(1);
  expect(JSON.stringify(guardado)).not.toContain(UNA);
  expect(guardado[0]?.descargadoEn).toBe('');
});

it('lo de otra cuenta, o con otra clave, no se abre', async () => {
  const { almacen, orando } = deLaCuenta();
  await orando.alternar(UNA, [UNA]);
  expect(await deLaCuenta(almacen, { usuarioId: 'ana' }).orando.listar()).toEqual([]);
  const otraClave = crearClaveContenido('oracion');
  expect(await deLaCuenta(almacen, { clave: otraClave }).orando.listar()).toEqual([]);
});

it('con la aplicación bloqueada no se dice que no haya ninguna', async () => {
  const { almacen, orando } = deLaCuenta();
  await orando.alternar(UNA, [UNA]);
  const bloqueado = crearRepositorioOrando({
    almacen,
    usuarioId: 'marta',
    claveOracion: () => {
      throw new Error('bloqueado');
    },
    claveHash: () => claveHash,
  });
  await expect(bloqueado.listar()).rejects.toThrow('bloqueado');
});
