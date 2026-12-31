// La base del teléfono, cifrada entera con SQLCipher.
//
// Lo que se escribe ya va en su sobre, pero las fechas, los estados y de qué es cada cosa se
// leían con abrir el archivo. Ahora no se lee nada sin una clave que guarda el almacén seguro
// (`claveDeLaBase`).
//
// ── De la base en claro a la cifrada ─────────────────────────────────────
//
// Las versiones anteriores la dejaban en claro, quizá con cambios que aún no se han subido.
// Se pasa a cifrada la primera vez que se abre, y la aplicación se puede cerrar en cualquier
// momento:
//
//   1. Se hace una copia cifrada en otro archivo.
//   2. Se comprueba, abriéndola con su clave, que dentro está todo.
//   3. Se borra la que está en claro, con lo que SQLite deja a su lado.
//   4. La copia ocupa su sitio.
//
// **Mientras exista la que está en claro, manda ella**: una copia que se encuentre al lado
// quedó a medias, se tira y se hace otra. Si falta y hay copia, es que ya se comprobó —solo
// se borra después—, y queda por hacer desde el 3.
//
// ── Cuando no se puede abrir ─────────────────────────────────────────────
//
// Nunca se borra ni se empieza otra por cuenta propia: ahí puede estar lo único que hay de
// lo que alguien escribió. Tampoco se abre en claro. Falla, y lo cuenta `PantallaSinBase`.
//
// Con uno de los fallos no sirve de nada volver a probar: la base está cifrada y su clave no
// está en el teléfono. Pasa al estrenar un iPhone con la copia del anterior, que trae los
// archivos y no las claves. No la abre nadie, nunca. Entonces se le cuenta a la persona, y si
// lo decide se descarta (`descartarBaseSinClave`).
//
// Aquí no se toca ni la librería ni el disco: eso lo da `ejecutorExpo`.
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';

import type { EjecutorSql } from './ejecutorSql';

const BASE = 'qfaith.db';
const COPIA = 'qfaith.cifrando.db';

/** Lo que SQLite deja junto a una base, que es parte de ella. */
const restosDe = (nombre: string): readonly string[] =>
  ['-wal', '-shm', '-journal'].map((final) => `${nombre}${final}`);

/** Así empieza cualquier base de SQLite. Una cifrada, por bytes al azar. */
const COMIENZO_EN_CLARO = 'SQLite format 3\0';

export interface PiezasDeLaBase {
  readonly archivos: {
    /** Los primeros bytes, o menos si no hay tantos. `null` si no existe. */
    readonly leerComienzo: (nombre: string, cuantos: number) => Promise<Uint8Array | null>;
    /** Que no esté no es un fallo. */
    readonly borrar: (nombre: string) => Promise<void>;
    /** De una vez: o está con un nombre o con el otro. Falla si el sitio está ocupado. */
    readonly mover: (de: string, a: string) => Promise<void>;
  };
  /** La abre tal cual, sin decirle nada todavía. La crea si no existe. */
  readonly abrir: (nombre: string) => Promise<EjecutorSql>;
  /** Dónde está, dicho como lo entiende SQLite. */
  readonly rutaDe: (nombre: string) => string;
  /** En hexadecimal, de 256 bits. */
  readonly clave: {
    readonly leer: () => Promise<string | null>;
    readonly estrenar: () => Promise<string>;
  };
}

const SIN_CLAVE = 'BASE_SIN_CLAVE';

const noSeAbre = (codigo: string): ErrorApp =>
  new ErrorApp({
    codigo,
    categoria: 'cifrado',
    claveMensaje: 'sincronizacion.sinBase.mensaje',
    puedeReintentarse: codigo !== SIN_CLAVE,
  });

/** La base está cifrada y en este teléfono no está su clave. */
export const esBaseSinClave = (causa: unknown): boolean =>
  esErrorApp(causa) && causa.codigo === SIN_CLAVE;

/** Quien la llame no puede hacerlo dos veces a la vez: ver el turno de `ejecutorExpo`. */
export async function abrirBaseCifrada(piezas: PiezasDeLaBase): Promise<EjecutorSql> {
  if ((await comoEsta(piezas, BASE)) === 'falta' && (await comoEsta(piezas, COPIA)) === 'cifrada') {
    await ocuparElSitio(piezas);
  }

  const estado = await comoEsta(piezas, BASE);
  const guardada = await piezas.clave.leer();
  if (guardada === null && estado === 'cifrada') throw noSeAbre(SIN_CLAVE);

  const clave = guardada ?? (await piezas.clave.estrenar());
  if (estado === 'clara') await pasarACifrada(piezas, clave);
  return abrirConClave(piezas, BASE, clave);
}

/**
 * Tira la base que nadie puede abrir, para poder empezar otra. **Solo lo decide la persona**,
 * después de saber que lo que no se hubiera subido no vuelve.
 *
 * Si la clave ha vuelto, no hace nada: el almacén pudo fallar un momento.
 */
export async function descartarBaseSinClave(piezas: PiezasDeLaBase): Promise<void> {
  if ((await piezas.clave.leer()) !== null || (await comoEsta(piezas, BASE)) !== 'cifrada') return;
  // La base, la última: mientras esté, se sabe que falta por terminar.
  await borrarTodos(piezas, [...restosDe(BASE), BASE]);
}

async function comoEsta(
  { archivos }: PiezasDeLaBase,
  nombre: string,
): Promise<'falta' | 'vacia' | 'clara' | 'cifrada'> {
  const comienzo = await archivos.leerComienzo(nombre, COMIENZO_EN_CLARO.length);
  if (comienzo === null) return 'falta';
  // SQLite crea el archivo al abrirlo y no escribe nada hasta la primera tabla.
  if (comienzo.length === 0) return 'vacia';
  return String.fromCharCode(...comienzo) === COMIENZO_EN_CLARO ? 'clara' : 'cifrada';
}

async function pasarACifrada(piezas: PiezasDeLaBase, clave: string): Promise<void> {
  const tirarLaCopia = () => borrarTodos(piezas, [COPIA, ...restosDe(COPIA)]);

  await tirarLaCopia();
  try {
    await copiarYComprobar(piezas, clave);
  } catch (causa) {
    // A medias no sirve, y si lo que falta es espacio ocupa el que hace falta.
    await tirarLaCopia().catch(() => undefined);
    throw causa;
  }
  // A partir de aquí la copia puede ser la única que quede: ya no se tira pase lo que pase.
  await ocuparElSitio(piezas);
}

async function copiarYComprobar(piezas: PiezasDeLaBase, clave: string): Promise<void> {
  let habia: string;
  const clara = await piezas.abrir(BASE);
  try {
    await exigirQueSepaCifrar(clara);
    // Lo último que se escribió puede estar todavía en el `-wal`. Esto lo recoge y lo quita, y
    // no se deja si alguien más la tiene abierta.
    const modo = await clara.primero<{ journal_mode: string }>('pragma journal_mode = delete');
    if (modo?.journal_mode !== 'delete') throw noSeAbre('BASE_OCUPADA');

    await conLaClave(() =>
      clara.correr('attach database ? as cifrada key ?', [piezas.rutaDe(COPIA), enCrudo(clave)]),
    );
    // Desde aquí nadie más escribe en ella: lo que se cuenta es lo que se copia.
    await clara.ejecutar('begin immediate');
    habia = await loQueHay(clara);
    await clara.ejecutar("select sqlcipher_export('cifrada')");
    await clara.ejecutar('commit');
  } finally {
    await clara.cerrar();
  }

  // Abierta otra vez y desde el disco, que es como se va a encontrar.
  const copia = await abrirConClave(piezas, COPIA, clave, { aPrueba: true });
  try {
    const rotas = await copia.todos('pragma cipher_integrity_check');
    const estado = await copia.primero<{ integrity_check: string }>('pragma integrity_check');
    if (rotas.length > 0 || estado?.integrity_check !== 'ok' || (await loQueHay(copia)) !== habia) {
      throw noSeAbre('COPIA_INCOMPLETA');
    }
  } finally {
    await copia.cerrar();
  }
}

/** Qué tablas hay, cómo son y cuántas filas tiene cada una. */
async function loQueHay(base: EjecutorSql): Promise<string> {
  const piezas = await base.todos<{ type: string; name: string; sql: string | null }>(
    'select type, name, sql from sqlite_master order by type, name',
  );
  const lista: unknown[] = [];
  for (const { type, name, sql } of piezas) {
    // Contando por la tabla y no por un índice, que es lo que se copia.
    const filas =
      type === 'table'
        ? await base.primero<{ n: number }>(
            `select count(*) as n from "${name.replaceAll('"', '""')}" not indexed`,
          )
        : null;
    lista.push([type, name, sql, filas?.n ?? null]);
  }
  return JSON.stringify(lista);
}

/** La que esté en claro, fuera, y la copia en su lugar. Se puede repetir desde cualquier punto. */
async function ocuparElSitio(piezas: PiezasDeLaBase): Promise<void> {
  // La base, la primera: con ella delante se volvería a empezar.
  await borrarTodos(piezas, [BASE, ...restosDe(BASE)]);
  await piezas.archivos.mover(COPIA, BASE);
}

async function borrarTodos(
  { archivos }: PiezasDeLaBase,
  nombres: readonly string[],
): Promise<void> {
  for (const nombre of nombres) await archivos.borrar(nombre);
}

async function abrirConClave(
  piezas: PiezasDeLaBase,
  nombre: string,
  clave: string,
  { aPrueba = false } = {},
): Promise<EjecutorSql> {
  const base = await piezas.abrir(nombre);
  try {
    // Antes que ninguna otra: con la primera que lea el archivo ya es tarde.
    await conLaClave(() => base.ejecutar(`pragma key = "${enCrudo(clave)}"`));
    await exigirQueSepaCifrar(base);
    // `pragma key` no dice si es la suya. Se sabe al leer algo.
    await base.primero('select count(*) from sqlite_master');
    if (!aPrueba) {
      // `WAL` mejora la concurrencia entre la interfaz y las tareas de fondo, que escriben a
      // la vez durante la sincronización. `foreign_keys` no viene activado en SQLite.
      await base.ejecutar('pragma journal_mode = WAL; pragma foreign_keys = ON;');
    }
    return base;
  } catch (causa) {
    // Abierta se quedaría para el intento siguiente, que se encontraría la misma.
    await base.cerrar().catch(() => undefined);
    throw causa;
  }
}

/**
 * La clave tal cual, sin contraseña de la que sacarla: ya son 256 bits al azar, y derivarla
 * costaría un cuarto de millón de vueltas cada vez que se abre.
 */
const enCrudo = (clave: string): string => `x'${clave}'`;

/**
 * Si SQLite falla con una orden que lleva la clave, lo que diga no sale de aquí: podría
 * repetir la orden.
 */
async function conLaClave(orden: () => Promise<void>): Promise<void> {
  try {
    await orden();
  } catch {
    throw noSeAbre('BASE_NO_ADMITE_LA_CLAVE');
  }
}

/**
 * SQLite a secas no conoce `pragma key` y no se queja: guardaría todo en claro sin que nadie
 * lo notara. Es lo que haría una aplicación compilada sin `useSQLCipher` (`app.config.ts`).
 */
async function exigirQueSepaCifrar(base: EjecutorSql): Promise<void> {
  const fila = await base.primero<{ cipher_version: string }>('pragma cipher_version');
  if (!fila?.cipher_version) throw noSeAbre('BASE_SIN_CIFRADO');
}
