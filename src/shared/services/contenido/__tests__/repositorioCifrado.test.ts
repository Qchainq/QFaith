// Lo que se guarda entero dentro de lo cifrado: que vuelva igual, que no se lea de más y que
// nada se pierda en silencio.
import { z } from 'zod';

import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  cifrar,
  crearClaveContenido,
  derivarClaves,
  descifrar,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import { crearRepositorioCifrado } from '../repositorioCifrado';

const USUARIO = 'usuario-1';
const esquema = z.object({ nombre: z.string().min(1), notas: z.string() });

function montar() {
  const servidor = crearServidorEnMemoria();
  const { claveHash } = derivarClaves(generarClaveMaestra());
  const clave = crearClaveContenido('agenda');
  const enUnTelefono = (dispositivoId: string) => {
    const almacen = crearAlmacenEnMemoria();
    const motor = crearMotorSincronizacion({
      almacen,
      remoto: servidor,
      usuarioId: USUARIO,
      dispositivoId,
    });
    const deps = {
      motor,
      almacen,
      usuarioId: USUARIO,
      clave: () => clave,
      claveHash: () => claveHash,
      tipo: 'people',
    } as const;
    return { motor, almacen, deps, repositorio: crearRepositorioCifrado({ ...deps, esquema }) };
  };
  const vinculo = (entidadId: string) => ({ usuarioId: USUARIO, tipoEntidad: 'people', entidadId });
  const poner = (motor: ReturnType<typeof enUnTelefono>['motor'], id: string, contenido: unknown) =>
    motor.registrarCambioLocal({
      id,
      tipoEntidad: 'people',
      sobre: cifrar({
        contenido: JSON.stringify(contenido),
        clave,
        claveHash,
        vinculo: vinculo(id),
      }),
      metadatos: {},
    });
  return { servidor, clave, vinculo, poner, enUnTelefono, ...enUnTelefono('uno') };
}

const ROSA = { nombre: 'Rosa', notas: 'Le operan en marzo.' };

it('vuelve como se guardó, y fuera de lo cifrado no va nada', async () => {
  const { repositorio, almacen } = montar();
  const { id } = await repositorio.guardar({ contenido: ROSA });

  expect(await repositorio.obtener(id)).toMatchObject({ id, ...ROSA });
  const registro = await almacen.obtener('people', id);
  expect(registro?.metadatos).toEqual({});
  expect(JSON.stringify(registro)).not.toMatch(/Rosa|marzo/);
});

it('al releer solo se abre lo que ha cambiado', async () => {
  const { repositorio } = montar();
  const { id } = await repositorio.guardar({ contenido: ROSA });
  await repositorio.guardar({ contenido: { nombre: 'Julián', notas: '' } });
  const antes = await repositorio.leer();
  await repositorio.guardar({ id, contenido: { ...ROSA, notas: 'Ya está en casa.' } });
  const ahora = await repositorio.leer(antes);

  const julian = (lectura: typeof antes) => lectura.todos.find(({ nombre }) => nombre === 'Julián');
  // El mismo objeto: no se ha vuelto a descifrar.
  expect(julian(ahora)).toBe(julian(antes));
  expect(ahora.todos.find((uno) => uno.id === id)?.notas).toBe('Ya está en casa.');
});

it('lo que no se puede abrir se cuenta, y no se sustituye', async () => {
  const { repositorio, poner, motor, almacen } = montar();
  await poner(motor, 'rota', { otra: 'cosa' });

  expect(await repositorio.leer()).toMatchObject({ todos: [], ilegibles: 1 });
  expect(await repositorio.obtener('rota')).toBeNull();
  const antes = await almacen.obtener('people', 'rota');
  await expect(repositorio.guardar({ id: 'rota', contenido: ROSA })).rejects.toMatchObject({
    codigo: 'CONTENIDO_ILEGIBLE',
  });
  expect(await almacen.obtener('people', 'rota')).toEqual(antes);
});

it('lo que puso una versión más nueva sigue ahí al corregir lo demás', async () => {
  const { repositorio, poner, motor, almacen, clave, vinculo } = montar();
  await poner(motor, 'rosa', { ...ROSA, telefono: 'de otra versión' });

  await repositorio.guardar({ id: 'rosa', contenido: { ...ROSA, nombre: 'Rosa Gil' } });

  const { sobre } = (await almacen.obtener('people', 'rosa'))!;
  expect(JSON.parse(descifrar({ sobre, clave, vinculo: vinculo('rosa') }))).toEqual({
    ...ROSA,
    nombre: 'Rosa Gil',
    telefono: 'de otra versión',
  });
});

it('llega a otro teléfono, y lo que se quita se quita en los dos', async () => {
  const { repositorio, motor, enUnTelefono } = montar();
  const otro = enUnTelefono('dos');
  const { id } = await repositorio.guardar({ contenido: ROSA });
  await motor.sincronizar();
  await otro.motor.sincronizar();
  expect((await otro.repositorio.leer()).todos).toMatchObject([ROSA]);

  await otro.repositorio.eliminar(id);
  await otro.motor.sincronizar();
  await motor.sincronizar();
  expect((await repositorio.leer()).todos).toEqual([]);
});

it('no guarda lo que no se podría volver a leer', async () => {
  const { repositorio } = montar();
  await expect(repositorio.guardar({ contenido: { nombre: '', notas: '' } })).rejects.toThrow();
  expect((await repositorio.leer()).todos).toEqual([]);
});
