// Una Biblia publicada, de mentira. El proyecto no incrusta texto bíblico: aquí cada
// versículo solo dice cuál es. Se usa en lugar del cliente REST:
//
//   jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));
import { ErrorApp } from '@shared/errores/erroresApp';

export interface TraduccionPublicada {
  readonly id: string;
  readonly [campo: string]: unknown;
}

export const traduccion = (
  id: string,
  cambio: Record<string, unknown> = {},
): TraduccionPublicada => ({
  id,
  code: id,
  name: `Traducción ${id}`,
  language_code: 'es',
  publisher: `Editorial ${id}`,
  offline_available: false,
  ...cambio,
});

interface LibroPublicado {
  readonly codigo: string;
  readonly nombre: string;
  readonly testamento: 'antiguo' | 'nuevo';
  readonly capitulos: number;
}
const LIBROS: readonly LibroPublicado[] = [
  { codigo: 'RUT', nombre: 'Rut', testamento: 'antiguo', capitulos: 4 },
  { codigo: 'OBA', nombre: 'Abdías', testamento: 'antiguo', capitulos: 1 },
  { codigo: 'JHN', nombre: 'Juan', testamento: 'nuevo', capitulos: 5 },
  { codigo: 'JUD', nombre: 'Judas', testamento: 'nuevo', capitulos: 1 },
];

const deSiempre = () => ({
  traducciones: [traduccion('t1')] as readonly TraduccionPublicada[],
  libros: LIBROS,
  /** Los versículos que trae cada una. Doce, si no se dice. */
  versiculos: {} as Readonly<Record<string, readonly number[]>>,
  hayRed: true,
  /** Se llega a él, pero no contesta lo que se le pide. */
  averiado: false,
  /** Las traducciones de las que no llega el texto. */
  sinTexto: [] as readonly string[],
  /** Las que hay en API.Bible y todavía no están en la lista. */
  porPoner: [] as readonly TraduccionPublicada[],
  /** Lo que tarda en contestar. */
  antes: async (_ruta: string): Promise<void> => undefined,
});
/** Lo que hay publicado, y si contesta. */
export const fuera = deSiempre();
/** El texto que se ha pedido: «t1 RUT 3». Si es a API.Bible, «fuera: t1 RUT 3». */
export const pedidos: string[] = [];

export function empezarDeNuevo(): void {
  Object.assign(fuera, deSiempre());
  pedidos.length = 0;
}

function sinConexion(): ErrorApp {
  return new ErrorApp({
    codigo: 'SIN_CONEXION',
    categoria: 'conectividad',
    claveMensaje: 'errores.sinConexion',
    puedeReintentarse: true,
  });
}

/** La función `Biblia`, que es quien pregunta a API.Bible. */
async function funcion(
  _nombre: string,
  cuerpo: {
    readonly pide: string;
    readonly traduccion?: string;
    readonly libro?: string;
    readonly capitulo?: number;
  },
) {
  const { pide, traduccion: suya = '', libro = '', capitulo = 0 } = cuerpo;
  pedidos.push(
    ['fuera:', pide === 'capitulo' ? suya : pide, libro, capitulo || ''].join(' ').trim(),
  );
  if (!fuera.hayRed) throw sinConexion();
  if (fuera.averiado || fuera.sinTexto.includes(suya)) {
    return { estado: 429, datos: { error: 'sin_cupo' } };
  }
  if (pide === 'catalogo') {
    const cambios = fuera.porPoner.length > 0;
    fuera.traducciones = [...fuera.traducciones, ...fuera.porPoner];
    fuera.porPoner = [];
    return { estado: 200, datos: { cambios } };
  }
  return {
    estado: 200,
    datos: { versiculos: [{ numero: 1, texto: `Texto de fuera ${suya} ${libro} ${capitulo}.` }] },
  };
}

async function peticion({ ruta }: { readonly ruta: string }) {
  const responder = (filas: readonly unknown[]) => ({ estado: 200, codigo: null, filas });
  const de = (campo: string): string => new RegExp(`${campo}=eq\\.(\\w+)`).exec(ruta)?.[1] ?? '';
  const noContesta = { estado: 503, codigo: null, filas: [] };

  await fuera.antes(ruta);
  if (!fuera.hayRed) throw sinConexion();
  if (fuera.averiado) return noContesta;
  if (ruta.includes('bible_translations')) return responder(fuera.traducciones);
  if (ruta.includes('bible_books')) {
    return responder(
      fuera.libros.map(({ codigo, nombre, testamento, capitulos }, orden) => ({
        book_code: codigo,
        book_name: nombre,
        testament: testamento,
        book_order: orden,
        chapter_count: capitulos,
      })),
    );
  }
  // Lo demás es de la cuenta: aquí basta con lo que hay en el teléfono.
  if (!ruta.includes('bible_verses')) return noContesta;
  const suya = de('translation_id');
  const libro = de('book_code');
  const capitulo = Number(de('chapter_number'));
  pedidos.push(`${suya} ${libro} ${capitulo}`);
  if (fuera.sinTexto.includes(suya)) return noContesta;
  const hay = fuera.libros.some(
    ({ codigo, capitulos }) => codigo === libro && capitulo <= capitulos,
  );
  const numeros = fuera.versiculos[suya] ?? Array.from({ length: 12 }, (_, i) => i + 1);
  return responder(
    (hay ? numeros : []).map((numero) => ({
      book_code: libro,
      chapter_number: capitulo,
      verse_number: numero,
      verse_text: `Texto ${suya} ${libro} ${capitulo} v${numero}.`,
    })),
  );
}

export const crearClienteRest = () => ({
  peticion,
  funcion,
  comoError: () =>
    new ErrorApp({
      codigo: 'REST_503',
      categoria: 'servidor',
      claveMensaje: 'errores.servidor',
      puedeReintentarse: true,
    }),
});
