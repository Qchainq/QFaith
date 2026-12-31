// Apuntarse una llamada o un mensaje desde la lista de personas, y deshacerlo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useDeshacerTodo, useGuardarTodo, type Hecho } from '@modules/agenda/hooks/useOrganizar';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { Persona } from '../models/persona';
import { tareaDeBuscarle, type SinVerse } from '../use-cases/buscarle';

/** Lo que se acaba de apuntar. */
export interface RecienApuntada {
  readonly nombre: string;
  readonly como: SinVerse;
  /** Qué puesto ocupaba entre las propuestas: ahí se dice. */
  readonly lugar: number;
  /** La tarea, para abrirla. */
  readonly id: string;
  readonly hecho: Hecho;
}

export interface Buscarle {
  readonly recien: RecienApuntada | null;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly apuntar: (persona: Pick<Persona, 'nombre'>, como: SinVerse, lugar: number) => void;
  readonly deshacer: () => void;
}

export function useBuscarle(hoy: string): Buscarle {
  const { t } = useTranslation();
  const guardar = useGuardarTodo();
  const quitar = useDeshacerTodo();
  const [recien, setRecien] = useState<RecienApuntada | null>(null);
  return {
    recien,
    trabajando: guardar.isPending || quitar.isPending,
    fallo: falloDeLoUltimo([guardar, 'errores.guardar'], [quitar, 'errores.cambio']),
    apuntar: ({ nombre }, como, lugar) => {
      const titulo = t(`personas.paraBuscar.tarea.${como}`, { nombre });
      const borrador = tareaDeBuscarle(como, { nombre, titulo });
      guardar.mutate(
        { vez: generarUuid(), hoy, porGuardar: [{ clave: como, borrador }] },
        {
          onSuccess: (hecho) => {
            const [id] = hecho.nuevos;
            setRecien(id === undefined ? null : { nombre, como, lugar, id, hecho });
          },
        },
      );
    },
    deshacer: () => {
      if (recien !== null) quitar.mutate(recien.hecho, { onSuccess: () => setRecien(null) });
    },
  };
}
