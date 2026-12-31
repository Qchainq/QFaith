// Lo que se guarda de la Biblioteca: los temas puestos a mano, que viajan, y lo ya leído, que
// se queda en el teléfono.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { ORIGENES } from '../models/biblioteca';
import {
  crearRepositorioBiblioteca,
  identificadorDeFicha,
  TIPO_ELEMENTO,
} from '../repositories/repositorioBiblioteca';
import { crearRepositorioIndice, TIPO_INDICE } from '../repositories/repositorioIndice';
import type { YaLeido } from '../use-cases/organizarBiblioteca';
import { CLAVE_HASH, claveDeDominio, USUARIO } from './piezasDePrueba';

const clave = claveDeDominio('bibliotecaVida');
const ENTRADA = { origen: 'diario', id: '11111111-1111-4111-8111-111111111111' } as const;
const FICHA = identificadorDeFicha(ENTRADA.origen, ENTRADA.id);

function montar() {
  const almacen = crearAlmacenEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: crearServidorEnMemoria(),
    usuarioId: USUARIO,
    dispositivoId: 'dispositivo-1',
  });
  const comunes = {
    almacen,
    usuarioId: USUARIO,
    claveBiblioteca: () => clave,
    claveHash: () => CLAVE_HASH,
  };
  const vinculo = { usuarioId: USUARIO, tipoEntidad: TIPO_ELEMENTO, entidadId: FICHA };
  return {
    almacen,
    fichas: crearRepositorioBiblioteca({ ...comunes, motor }),
    indice: (hechoCon = 'v1') => crearRepositorioIndice({ ...comunes, hechoCon }),
    /** Una ficha tal como la escribió otra versión de la aplicación. */
    poner: (contenido: object) =>
      motor.registrarCambioLocal({
        id: FICHA,
        tipoEntidad: TIPO_ELEMENTO,
        sobre: cifrar({
          contenido: JSON.stringify(contenido),
          clave,
          claveHash: CLAVE_HASH,
          vinculo,
        }),
        metadatos: { source_type: ENTRADA.origen, source_id: ENTRADA.id },
      }),
    abrir: async (): Promise<unknown> => {
      const { sobre } = (await almacen.obtener(TIPO_ELEMENTO, FICHA))!;
      return JSON.parse(descifrar({ sobre, clave, vinculo }));
    },
  };
}

describe('los temas puestos a mano', () => {
  it('se guardan, se cambian en la misma ficha y se pueden quitar', async () => {
    const { fichas, almacen } = montar();
    await fichas.corregir(ENTRADA, ['familia']);
    await fichas.corregir(ENTRADA, ['perdon', 'gozo']);
    expect(await fichas.listar()).toEqual({
      correcciones: [
        { id: FICHA, origen: 'diario', origenId: ENTRADA.id, temas: ['perdon', 'gozo'] },
      ],
      deAntes: [],
    });
    expect(await almacen.listar(TIPO_ELEMENTO)).toHaveLength(1);

    await fichas.volverALosSuyos(ENTRADA);
    expect(await fichas.listar()).toEqual({ correcciones: [], deAntes: [] });
    // Y otra vez a mano, si se arrepiente.
    await fichas.corregir(ENTRADA, ['fe']);
    expect((await fichas.listar()).correcciones).toMatchObject([{ temas: ['fe'] }]);
  });

  it('ninguno también es una elección', async () => {
    const { fichas } = montar();
    await fichas.corregir(ENTRADA, []);
    expect((await fichas.listar()).correcciones).toMatchObject([{ temas: [] }]);
  });

  it('van cerrados, y no llevan nada de lo escrito', async () => {
    const { fichas, almacen, abrir } = montar();
    await fichas.corregir(ENTRADA, ['familia']);
    expect(JSON.stringify(await almacen.listar(TIPO_ELEMENTO))).not.toContain('familia');
    expect(await abrir()).toEqual({ titulo: '', resumen: '', temas: [], temasAMano: ['familia'] });
  });

  it('dos teléfonos hablan de la misma ficha, y la de otra cosa es otra', () => {
    expect(identificadorDeFicha('diario', ENTRADA.id)).toBe(FICHA);
    expect(identificadorDeFicha('oracion', ENTRADA.id)).not.toBe(FICHA);
  });

  it('las fichas que se hacían solas, con un trozo del texto, se dan para retirar', async () => {
    const { fichas, poner } = montar();
    await poner({ titulo: 'La casa', resumen: 'Llegó.', temas: ['gozo'] });
    expect(await fichas.listar()).toEqual({ correcciones: [], deAntes: [FICHA] });
  });

  it('corregir una de esas la vacía, y conserva lo que haya puesto otra versión', async () => {
    const { fichas, poner, abrir } = montar();
    await poner({ titulo: 'La casa', resumen: 'Llegó.', temas: ['gozo'], lugar: 'En casa' });
    await fichas.corregir(ENTRADA, ['fe']);
    expect(await abrir()).toEqual({
      titulo: '',
      resumen: '',
      temas: [],
      temasAMano: ['fe'],
      lugar: 'En casa',
    });
  });

  it('un tema que esta versión no conoce no se toca', async () => {
    const { fichas, poner } = montar();
    await poner({ titulo: '', resumen: '', temas: [], temasAMano: ['descanso'] });
    expect(await fichas.listar()).toEqual({ correcciones: [], deAntes: [] });
  });
});

it('el servidor admite una corrección de todo lo que sale en la Biblioteca', () => {
  // Una que no admitiera se quedaría para siempre sin subir, y nadie se enteraría.
  const migraciones = join(process.cwd(), 'supabase/migrations');
  const admitidos = readdirSync(migraciones)
    .sort()
    .flatMap((uno) => [
      ...readFileSync(join(migraciones, uno), 'utf8').matchAll(
        /constraint life_library_origen_valido check \(\s*source_type in \(([^)]*)\)/g,
      ),
    ])
    .at(-1)?.[1];
  for (const origen of ORIGENES) expect(admitidos).toContain(`'${origen}'`);
});

describe('lo ya leído', () => {
  const LEIDO: YaLeido = new Map([
    [
      ENTRADA.id,
      {
        nonce: 'n1',
        conTexto: true,
        temas: ['familia'],
        pasajes: [{ libro: 'PSA', capitulo: 23, versiculoInicio: null, versiculoFin: null }],
      },
    ],
  ]);

  it('vuelve tal cual, y va cerrado y sin decir cuándo', async () => {
    const { indice, almacen } = montar();
    await indice().guardar(LEIDO);
    expect(await indice().leer()).toEqual(LEIDO);
    const [guardado] = await almacen.listarDescargas(TIPO_INDICE);
    expect(JSON.stringify(guardado)).not.toMatch(/familia|libro/);
    expect(guardado?.descargadoEn).toBe('');
  });

  it('con otras palabras, lo que se reconoció antes no vale', async () => {
    const { indice } = montar();
    await indice('v1').guardar(LEIDO);
    expect((await indice('v2').leer()).size).toBe(0);
  });

  it('sin haberse guardado, o roto, se empieza de cero', async () => {
    const { indice, almacen } = montar();
    expect((await indice().leer()).size).toBe(0);
    await indice().guardar(LEIDO);
    const [guardado] = await almacen.listarDescargas(TIPO_INDICE);
    await almacen.guardarDescargas([
      { ...guardado!, sobre: { ...guardado!.sobre, encryptedPayload: 'roto' } },
    ]);
    expect((await indice().leer()).size).toBe(0);
  });

  it('con la aplicación bloqueada falla, y no parece que no hubiera nada', async () => {
    const { almacen, indice } = montar();
    await indice().guardar(LEIDO);
    const bloqueado = crearRepositorioIndice({
      almacen,
      usuarioId: USUARIO,
      claveBiblioteca: () => {
        throw new Error('bloqueada');
      },
      claveHash: () => CLAVE_HASH,
      hechoCon: 'v1',
    });
    await expect(bloqueado.leer()).rejects.toThrow('bloqueada');
  });
});
