// Por dónde se ha pasado hoy. Solo sirve para volver donde se estaba.
import { z } from 'zod';

const claves = z.array(z.string().max(300)).max(40);

export const esquemaAndado = z.object({
  /** El día que es: lo de otro ya no cuenta. */
  dia: z.string(),
  pasados: claves,
  saltados: claves,
  /** Se llegó al final. */
  acabado: z.boolean(),
});

export type Andado = Readonly<z.infer<typeof esquemaAndado>>;

export const sinAndar = (dia: string): Andado => ({
  dia,
  pasados: [],
  saltados: [],
  acabado: false,
});

const con = (claves: readonly string[], clave: string): string[] => [
  ...claves.filter((una) => una !== clave),
  clave,
];
const sin = (claves: readonly string[], clave: string): string[] =>
  claves.filter((una) => una !== clave);

/** Quien vuelve a uno que dejó y lo hace, lo ha hecho. */
export const alPasar = (andado: Andado, clave: string): Andado => ({
  ...andado,
  pasados: con(andado.pasados, clave),
  saltados: sin(andado.saltados, clave),
});

/** Saltar uno ya hecho no lo deshace. */
export const alSaltar = (andado: Andado, clave: string): Andado =>
  andado.pasados.includes(clave) ? andado : { ...andado, saltados: con(andado.saltados, clave) };

export const alAcabar = (andado: Andado): Andado => ({ ...andado, acabado: true });
