// Juntar lo que dos teléfonos sin conexión hicieron con el mismo movimiento, cuenta o presupuesto.
//
// Ponerle una nota en uno y cambiarle la categoría en el otro no es un desacuerdo. Lo que mueve
// las cuentas sí va en bloque: el valor de un teléfono con la cuenta del otro sería un movimiento
// que nadie apuntó. Ante eso, decide la persona (invariante 5).
import {
  esLoMismo,
  juntarCampos,
  juntarLista,
  juntarValor,
  type Juntador,
  type Junto,
} from '@shared/services/contenido/juntar';
import { juntarPorDecidir, type Versiones } from '@shared/services/contenido/juntarPorDecidir';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';

import {
  AJUSTES_DE_SERIE,
  CAMBIOS_QUE_SE_RECUERDAN,
  CAMPOS_DE_FINANZAS,
  CUADRES_QUE_SE_RECUERDAN,
  esquemaFinanzas,
  MAXIMO_DE_ETIQUETAS,
  type Ajustes,
  type Cambio,
  type CategoriaPropia,
  type ContenidoAhorro,
  type ContenidoCuenta,
  type ContenidoDeuda,
  type ContenidoFijo,
  type ContenidoFinanzas,
  type ContenidoMovimiento,
  type ContenidoPresupuesto,
  type Cuadre,
  type Cuando,
  type Linea,
} from '../models/finanzas';
import { crearRepositorioFinanzas, TIPO_FINANZAS } from '../repositories/repositorioFinanzas';
import { presupuestoVacio } from './presupuesto';

/** Con campos que no se pueden separar: se quedan los de quien los cambió, todos. */
const enBloque =
  <T extends object>(
    bloques: readonly (readonly (keyof T & string)[])[],
    suyos: Parameters<typeof juntarCampos<T>>[0] = {},
  ): Juntador<T> =>
  (antes, aqui, alli) => {
    const deBloque = new Set<string>(bloques.flat());
    const partir = (de: T, dentro: (campo: string) => boolean): T =>
      Object.fromEntries(Object.entries(de).filter(([campo]) => dentro(campo))) as T;
    const juntarParte = (dentro: (campo: string) => boolean, juntar: Juntador<T>) =>
      juntar(partir(antes, dentro), partir(aqui, dentro), partir(alli, dentro));

    const partes = [
      juntarParte((campo) => !deBloque.has(campo), juntarCampos<T>(suyos)),
      ...bloques.map((campos) =>
        juntarParte((campo) => (campos as readonly string[]).includes(campo), juntarValor),
      ),
    ];
    return {
      valor: Object.assign({}, ...partes.map(({ valor }) => valor)) as T,
      choca: partes.some(({ choca }) => choca),
    };
  };

/** Los de los dos, por orden, y los últimos si no caben: es historia, no hay nada que elegir. */
const historia =
  <T>(claveDe: (uno: T) => string, cuantos: number): Juntador<T[]> =>
  (_antes, aqui, alli) => ({
    valor: [...new Map([...alli, ...aqui].map((uno) => [claveDe(uno), uno]))]
      .sort(([uno], [otro]) => uno.localeCompare(otro))
      .slice(-cuantos)
      .map(([, uno]) => uno),
    choca: false,
  });

/** Una lista con tope. Si con lo de los dos no cabe, que elija: quitar algo sería perderlo. */
const conTope =
  <T>(juntar: Juntador<readonly T[]>, cuantos: number): Juntador<T[]> =>
  (antes, aqui, alli) => {
    const { valor, choca } = juntar(antes, aqui, alli);
    return { valor: [...valor], choca: choca || valor.length > cuantos };
  };

const textos = juntarLista<string>((uno) => uno);
const dias: Juntador<string[]> = (antes, aqui, alli) => {
  const { valor } = textos(antes, aqui, alli);
  return { valor: [...valor].sort().slice(-400), choca: false };
};

const cuando: Juntador<Cuando> = enBloque<Cuando>([['primera', 'repeticion', 'hora']], {
  saltadas: dias,
});
const siLoTiene: Juntador<Cuando | null> = (antes, aqui, alli) =>
  antes === null || aqui === null || alli === null
    ? juntarValor(antes, aqui, alli)
    : cuando(antes, aqui, alli);

const lineas = conTope(
  juntarLista<Linea>(({ categoria }) => categoria),
  100,
);

/** De un ajuste vale uno, y no hay nada escrito que perder: volver a tocarlo es más corto. */
const sinPreguntar = <T>(antes: T, aqui: T, alli: T): Junto<T> => ({
  valor: juntarValor(antes, aqui, alli).valor,
  choca: false,
});

const JUNTADORES = {
  ajustes: juntarCampos<Ajustes>({
    moneda: sinPreguntar,
    // Empezó en los dos antes de verse: vale el primer día.
    empezo: (_antes, aqui, alli) => ({
      valor: [aqui, alli].filter((uno) => uno !== null).sort()[0] ?? null,
      choca: false,
    }),
    primero: sinPreguntar,
    categorias: conTope(
      juntarLista<CategoriaPropia>(({ id }) => id, juntarCampos<CategoriaPropia>()),
      60,
    ),
    escondidas: conTope(textos, 60),
    leidos: dias,
    metodo: sinPreguntar,
    extra: sinPreguntar,
  }),
  cuenta: enBloque<ContenidoCuenta>([['moneda', 'inicial', 'desde']], {
    cuadres: historia<Cuadre>((uno) => uno.cuando, CUADRES_QUE_SE_RECUERDAN),
  }),
  movimiento: enBloque<ContenidoMovimiento>(
    [
      [
        'tipo',
        'valor',
        'moneda',
        'cuenta',
        'cuentaDestino',
        'valorDestino',
        'deudaId',
        'interes',
        'ahorroId',
      ],
      // A qué se da solo se sabe de lo que se da.
      ['categoria', 'dar'],
    ],
    {
      etiquetas: conTope(textos, MAXIMO_DE_ETIQUETAS),
      cambios: historia<Cambio>((uno) => uno.cuando, CAMBIOS_QUE_SE_RECUERDAN),
    },
  ),
  fijo: enBloque<ContenidoFijo>(
    [
      ['valor', 'moneda', 'cuenta'],
      ['categoria', 'dar'],
    ],
    { cuando },
  ),
  presupuesto: enBloque<ContenidoPresupuesto>([['moneda', 'ingreso']], {
    lineas,
    soloEsteMes: lineas,
  }),
  deuda: enBloque<ContenidoDeuda>(
    [
      ['moneda', 'valorInicial', 'inicial', 'desde'],
      ['tasa', 'tasaEs'],
      ['cuotas', 'pagadasAntes'],
    ],
    { cuando: siLoTiene },
  ),
  ahorro: enBloque<ContenidoAhorro>([['moneda', 'cuenta', 'inicial', 'desde']], {
    cuando: siLoTiene,
  }),
} as const;

/** Las dos juntas, o `null` si tiene que decidir la persona. */
export function juntarFinanzas({
  antes,
  aqui,
  alli,
}: Versiones<ContenidoFinanzas>): ContenidoFinanzas | null {
  if (antes.clase !== aqui.clase || aqui.clase !== alli.clase) return null;
  const juntar = JUNTADORES[aqui.clase] as unknown as Juntador<ContenidoFinanzas>;
  const { valor, choca } = juntar(antes, aqui, alli);
  if (choca) return null;
  // Juntas pueden decir algo que ninguna decía por separado. Si no se puede guardar, que elija.
  return esquemaFinanzas.safeParse(valor).data ?? null;
}

/** De dónde partían dos que se crearon por su lado: los ajustes, el presupuesto o el mismo pago. */
function deLaNada(aqui: ContenidoFinanzas, alli: ContenidoFinanzas): ContenidoFinanzas | null {
  if (esLoMismo(aqui, alli)) return alli;
  if (aqui.clase === 'ajustes') return AJUSTES_DE_SERIE;
  if (aqui.clase === 'presupuesto' && alli.clase === 'presupuesto' && aqui.moneda === alli.moneda) {
    return presupuestoVacio(aqui.mes, aqui.moneda);
  }
  // El mismo pago, apuntado distinto en cada uno: solo quien pagó sabe cuál es.
  return null;
}

export function juntarFinanzasDeOtroTelefono(dependencias: DependenciasDeSesion): Promise<number> {
  const repositorio = crearRepositorioFinanzas(dependencias);
  return juntarPorDecidir<ContenidoFinanzas>(dependencias, {
    tipo: TIPO_FINANZAS,
    esquema: {
      shape: CAMPOS_DE_FINANZAS,
      safeParse: (valor) => esquemaFinanzas.safeParse(valor),
    },
    juntar: juntarFinanzas,
    deLaNada,
    porTurno: repositorio.porTurno,
    guardar: (id, contenido, marca) => repositorio.guardar({ id, contenido, marca }),
  });
}
