// Un trozo de texto con lo que se buscaba señalado: en negrita y sobre amarillo, como quien
// pasa un rotulador. Solo el color no lo distinguiría para todo el mundo.
import { Texto, type NivelTexto } from '@shared/components/Texto';
import type { Trozo } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsTextoHallado {
  readonly trozos: readonly Trozo[];
  readonly nivel?: NivelTexto;
}

export function TextoHallado({ trozos, nivel = 'nota' }: PropsTextoHallado) {
  const { colores, tipografia } = useTema();
  const { escala } = tipografia;
  return (
    <Texto nivel={nivel} tono={nivel === 'nota' ? 'secundario' : 'principal'}>
      {trozos.map(({ texto, buscado }, posicion) =>
        buscado ? (
          <Texto
            key={posicion}
            nivel={nivel}
            style={{
              fontWeight: escala.etiqueta.peso,
              backgroundColor: colores.subrayados.amarillo,
            }}
          >
            {texto}
          </Texto>
        ) : (
          texto
        ),
      )}
    </Texto>
  );
}
