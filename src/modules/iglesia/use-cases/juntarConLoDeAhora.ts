// Dos personas pueden organizar lo mismo a la vez. Al guardar se mira cómo está ahora: lo que
// aquí no se ha tocado se deja como lo dejó la otra, y si las dos han cambiado lo mismo, se dice
// en vez de pisarlo (invariante 5).
import type { Formulario } from '@modules/borradores/hooks/useFormulario';
import { ErrorApp } from '@shared/errores/erroresApp';

export async function juntarConLoDeAhora<V>(
  formulario: Pick<Formulario<V>, 'valores' | 'ponerAlDia'>,
  /** `null` si ya no está: lo dirá el servidor al guardar. En lo nuevo no hay con qué. */
  leerLoDeAhora: (() => Promise<V | null>) | undefined,
): Promise<V> {
  const actual = (await leerLoDeAhora?.()) ?? null;
  if (actual === null) return formulario.valores;
  const { valores, choca } = formulario.ponerAlDia(actual);
  if (!choca) return valores;
  // Si se vuelve a guardar, ya se sabe.
  throw new ErrorApp({
    codigo: 'IGLESIA_CAMBIADA',
    categoria: 'sincronizacion',
    claveMensaje: 'borradores.cambiado',
    puedeReintentarse: true,
  });
}
