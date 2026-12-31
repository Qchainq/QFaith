// La clave con la que el servidor se habla a sí mismo, se llame como se llame en este proyecto.
//
// Supabase la ha cambiado. La de siempre es un JWT en `SUPABASE_SERVICE_ROLE_KEY`; las nuevas
// (`sb_secret_…`) van en `SUPABASE_SECRET_KEYS`, un objeto con un nombre para cada una. Un
// proyecto puede tener las dos cosas, o haber apagado ya la de siempre.
//
// Está separado para poder probarlo: aquí no hay nada de Deno. Ninguna clave se registra ni sale
// en un error (invariante 2).

/** Lo que pone Supabase en el entorno de una función. */
export interface EntornoDeClaves {
  readonly deSiempre: string | undefined;
  readonly nuevas: string | undefined;
}

/** Todas las que valen. La primera es con la que conviene llamar. */
export function clavesDeServicio({ deSiempre, nuevas }: EntornoDeClaves): readonly string[] {
  let porNombre: Readonly<Record<string, unknown>> = {};
  try {
    porNombre = JSON.parse(nuevas ?? '{}') ?? {};
  } catch {
    // Con la de siempre.
  }
  const { default: principal, ...otras } = porNombre;
  return [principal, ...Object.values(otras), deSiempre].filter(
    (clave): clave is string => typeof clave === 'string' && clave !== '',
  );
}

/**
 * ¿Trae quien llama una de ellas?
 *
 * Las nuevas no son un JWT y van en `apikey`. La de siempre la manda la tarea programada en
 * `Authorization`. Se miran las dos cabeceras: cuál use depende de cuándo se programó.
 */
export function traeClaveDeServicio(
  cabeceras: Pick<Headers, 'get'>,
  claves: readonly string[],
): boolean {
  const traidas = [
    cabeceras.get('apikey'),
    cabeceras.get('Authorization')?.replace(/^Bearer /, ''),
  ];
  return traidas.some((una) => typeof una === 'string' && claves.includes(una));
}
