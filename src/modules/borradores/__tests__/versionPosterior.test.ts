// Que corregir algo en un teléfono sin actualizar no recorte lo que añadió otro más nuevo.
//
// Lo que esta versión no conoce lo deja fuera al leer. Si al guardar volviera a escribir
// solo lo que leyó, con corregir una coma se perdería lo demás en los dos teléfonos.
import { leerMarca } from '@shared/database/lecturaVigente';
import type { Metadatos } from '@shared/database/tipos';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { DOMINIO_POR_TIPO, type TipoContenido } from '@shared/services/contenido/catalogo';
import { cifrar } from '@shared/services/crypto/servicioCriptografia';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import { CADA_FORMULARIO, prepararCuenta, USUARIO, type Aparato } from './formulariosDePrueba';

let telefono: Aparato;

beforeEach(async () => {
  telefono = await (await prepararCuenta())('telefono');
});

const guardado = async (tipo: TipoContenido, id: string) => {
  const registro = (await telefono.almacen.obtener(tipo, id))!;
  const abierto = abrirContenido(
    { usuarioId: USUARIO, claveDeDominio },
    { tipo, id, sobre: registro.sobre },
  );
  if (!abierto.legible) throw new Error('debería abrirse');
  return { ...registro, contenido: abierto.contenido as Record<string, unknown> };
};

/** Lo que habría mandado una versión posterior. */
async function comoLaDejaOtraVersion(
  tipo: TipoContenido,
  id: string,
  deMas: { readonly contenido?: object; readonly metadatos?: Metadatos },
): Promise<void> {
  const { contenido, metadatos } = await guardado(tipo, id);
  await telefono.motor.registrarCambioLocal({
    id,
    tipoEntidad: tipo,
    sobre: cifrar({
      contenido: JSON.stringify({ ...contenido, ...deMas.contenido }),
      // Las dos versiones comparan igual: lo que anota la aplicación no cuenta.
      ...(tipo === 'reading_progress'
        ? {
            paraComparar: JSON.stringify({
              reflexion: (contenido as { reflexion?: string }).reflexion,
              ...deMas.contenido,
            }),
          }
        : tipo === 'user_reading_plans'
          ? { paraComparar: JSON.stringify({ ...contenido, ...deMas.contenido, grupo: undefined }) }
          : {}),
      clave: claveDeDominio(DOMINIO_POR_TIPO[tipo]),
      claveHash: telefono.claveHash(),
      vinculo: { usuarioId: USUARIO, tipoEntidad: tipo, entidadId: id },
    }),
    metadatos: { ...metadatos, ...deMas.metadatos },
  });
}

describe.each(CADA_FORMULARIO)('%s', (tipo, guardar) => {
  it.each([
    ['con el formulario abierto', true],
    ['sin haber abierto ninguno', false],
  ])('un campo que aquí no se conoce sigue estando al corregir, %s', async (_como, conMarca) => {
    const deMas = { deDespues: { quienes: ['Marta', 'Luis'] } };
    const id = await guardar(telefono, 'como estaba', undefined);
    await comoLaDejaOtraVersion(tipo, id, { contenido: deMas });

    await guardar(
      telefono,
      'corregido',
      conMarca ? await leerMarca(telefono.almacen, tipo, id) : undefined,
    );

    const { contenido } = await guardado(tipo, id);
    expect(contenido).toMatchObject(deMas);
    expect(Object.values(contenido)).toContain('corregido');
  });

  it('guardar sin haber cambiado nada no lo da por cambiado', async () => {
    const id = await guardar(telefono, 'como estaba', undefined);
    await comoLaDejaOtraVersion(tipo, id, { contenido: { deDespues: 1 } });
    const antes = await guardado(tipo, id);

    await guardar(telefono, 'como estaba', await leerMarca(telefono.almacen, tipo, id));

    const { contenido, sobre } = await guardado(tipo, id);
    expect(contenido).toEqual(antes.contenido);
    expect(sobre.contentHash).toBe(antes.sobre.contentHash);
  });
});

const guardarEn = new Map(CADA_FORMULARIO);

it.each<[string, TipoContenido, { contenido?: object; metadatos?: Metadatos }]>([
  ['un tipo de entrada', 'journal_entries', { metadatos: { entry_type: 'testimonio_breve' } }],
  ['el estado de una petición', 'prayers', { metadatos: { status: 'en_espera' } }],
  ['su categoría', 'prayers', { metadatos: { category_code: 'misiones' } }],
  [
    'su recordatorio',
    'prayers',
    { contenido: { aviso: { cada: 'mes' } }, metadatos: { reminder_enabled: true } },
  ],
  [
    'cada cuánto es un hábito',
    'habits',
    { metadatos: { frequency: 'monthly', schedule_config: { diaDelMes: 15 }, sort_order: 3 } },
  ],
  [
    'el recordatorio de lo que uno se propone',
    'sermon_actions',
    { contenido: { aviso: { cada: 'mes' } }, metadatos: { reminder_enabled: true } },
  ],
  ['cómo se repite algo de la agenda', 'agenda_items', { contenido: { repeticion: { luna: 1 } } }],
])('%s que no está en la lista no pasa a ser otra cosa', async (_que, tipo, deOtra) => {
  const guardar = guardarEn.get(tipo)!;
  const id = await guardar(telefono, 'como estaba', undefined);
  await comoLaDejaOtraVersion(tipo, id, deOtra);

  await guardar(telefono, 'corregido', await leerMarca(telefono.almacen, tipo, id));

  const { contenido, metadatos } = await guardado(tipo, id);
  expect(contenido).toMatchObject(deOtra.contenido ?? {});
  expect(metadatos).toMatchObject(deOtra.metadatos ?? {});
  expect(Object.values(contenido)).toContain('corregido');
});
