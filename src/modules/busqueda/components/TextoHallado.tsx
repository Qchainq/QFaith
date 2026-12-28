// Un trozo de texto con lo que se buscaba señalado. En negrita y más oscuro: solo el color
// no lo distinguiría para todo el mundo.
import { Texto } from '@shared/components/Texto';
import type { Trozo } from '@shared/services/contenido/palabras';

export function TextoHallado({ trozos }: { readonly trozos: readonly Trozo[] }) {
  return (
    <Texto nivel="nota" tono="secundario">
      {trozos.map(({ texto, buscado }, posicion) =>
        buscado ? (
          // Mismo tamaño que lo de alrededor: la línea no salta.
          <Texto key={posicion} nivel="etiqueta">
            {texto}
          </Texto>
        ) : (
          texto
        ),
      )}
    </Texto>
  );
}
