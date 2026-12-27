// Borra de Storage los archivos de quien ya no tiene cuenta, y los que alguien
// tiró a la papelera hace más de 30 días. Cuáles son lo dice la base de datos.
//
// Está separado de la función Edge que lo llama para poder probarlo: aquí no
// hay nada de Deno. Va por la API de Storage y no con SQL porque borrar la
// fila con SQL deja el archivo donde estaba (migración 0021).
//
// Las rutas llevan el identificador de una persona: no se registran ni salen
// en ningún error (invariante 2).

const CUBO = 'archivos-privados';
const ARCHIVOS_POR_LOTE = 500;
/** Lo que quede se borra al día siguiente: una función Edge tiene su tiempo contado. */
const MAXIMO_DE_LOTES = 20;

export interface OpcionesLimpieza {
  readonly url: string;
  readonly claveServicio: string;
  readonly pedir?: typeof fetch;
}

export async function borrarArchivosSinCuenta({
  url,
  claveServicio,
  pedir = fetch,
}: OpcionesLimpieza): Promise<number> {
  const lista = async (metodo: string, ruta: string, cuerpo: unknown): Promise<unknown[]> => {
    const respuesta = await pedir(`${url}${ruta}`, {
      method: metodo,
      headers: {
        apikey: claveServicio,
        Authorization: `Bearer ${claveServicio}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cuerpo),
    });
    if (!respuesta.ok) throw new Error(`limpieza_${respuesta.status}`);
    const datos: unknown = await respuesta.json();
    return Array.isArray(datos) ? datos : [];
  };

  let borrados = 0;
  for (let lote = 0; lote < MAXIMO_DE_LOTES; lote += 1) {
    const rutas = await lista('POST', '/rest/v1/rpc/fn_archivos_sin_cuenta', {
      p_maximo: ARCHIVOS_POR_LOTE,
    });
    if (rutas.length === 0) break;

    const hechos = await lista('DELETE', `/storage/v1/object/${CUBO}`, { prefixes: rutas });
    // Storage contesta «bien» aunque no borre nada. Seguir pediría lo mismo
    // una y otra vez y acabaría diciendo que la limpieza ha ido bien.
    if (hechos.length === 0) throw new Error('limpieza_sin_efecto');
    borrados += hechos.length;
  }
  return borrados;
}
