// Que ningún módulo se deje la marca por el camino.
//
// La marca sale del formulario y cruza el caso de uso y el repositorio sin que nadie la
// mire. Si uno se la olvida, no falla nada: se vuelve a pisar en silencio lo que llegó de
// otro teléfono.
import { leerMarca } from '@shared/database/lecturaVigente';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import {
  CADA_FORMULARIO,
  LOS_QUE_PREGUNTAN,
  prepararCuenta,
  USUARIO,
  type Aparato,
} from './formulariosDePrueba';

let telefono: Aparato;
let tableta: Aparato;

beforeEach(async () => {
  const estrenar = await prepararCuenta();
  telefono = await estrenar('telefono');
  tableta = await estrenar('tableta');
});

const igualar = async (): Promise<void> => {
  await telefono.motor.sincronizar();
  await tableta.motor.sincronizar();
  await telefono.motor.sincronizar();
};

it.each(LOS_QUE_PREGUNTAN)(
  '%s: lo que llegó con el formulario abierto no se pisa',
  async (tipo, guardar) => {
    const id = await guardar(telefono, 'como estaba', undefined);
    await igualar();
    const marca = await leerMarca(telefono.almacen, tipo, id);
    await guardar(tableta, 'de la tableta', undefined);
    await tableta.motor.sincronizar();
    await telefono.motor.sincronizar();

    await guardar(telefono, 'del teléfono', marca);

    const conflictos = await telefono.motor.conflictosPendientes();
    expect(conflictos).toHaveLength(1);
    const loQueDice = (sobre: (typeof conflictos)[number]['sobreRemoto']) =>
      JSON.stringify(abrirContenido({ usuarioId: USUARIO, claveDeDominio }, { tipo, id, sobre }));
    expect(loQueDice(conflictos[0]!.sobreRemoto)).toContain('de la tableta');
    expect(loQueDice((await telefono.almacen.obtener(tipo, id))!.sobre)).toContain('del teléfono');
  },
);

it.each(CADA_FORMULARIO)(
  '%s: si no ha cambiado nada, se guarda sin preguntar',
  async (tipo, guardar) => {
    const id = await guardar(telefono, 'como estaba', undefined);
    await igualar();

    await guardar(telefono, 'del teléfono', await leerMarca(telefono.almacen, tipo, id));
    await igualar();

    expect(await telefono.motor.conflictosPendientes()).toEqual([]);
    expect((await tableta.almacen.obtener(tipo, id))?.sobre).toEqual(
      (await telefono.almacen.obtener(tipo, id))?.sobre,
    );
  },
);
