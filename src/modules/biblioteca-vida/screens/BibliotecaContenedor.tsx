// Contenedor del módulo.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';

import { useBiblioteca, useOrganizar } from '../hooks/useBiblioteca';
import type { Tema } from '../models/biblioteca';
import {
  filtrarPorTema,
  temasConTextos,
  TIPO_DEL_ORIGINAL,
} from '../use-cases/organizarBiblioteca';
import { PantallaBiblioteca } from './PantallaBiblioteca';

export interface Original {
  readonly tipo: (typeof TIPO_DEL_ORIGINAL)[keyof typeof TIPO_DEL_ORIGINAL];
  readonly clave: string;
}

export interface PropsBibliotecaContenedor {
  /** Abre lo que se escribió, en su sitio. Al cerrarlo se sigue aquí. */
  readonly alAbrir?: (original: Original) => void;
  readonly alBuscar?: () => void;
}

export function BibliotecaContenedor({ alAbrir, alBuscar }: PropsBibliotecaContenedor = {}) {
  const { t } = useTranslation();
  const [elegido, setElegido] = useState<Tema | null>(null);
  const sitio = useRef(0);
  const consulta = useBiblioteca();
  const organizar = useOrganizar();

  const sinCargar = cargaFallida(consulta);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('biblioteca.titulo')} carga={sinCargar} />;
  }

  const elementos = consulta.data?.elementos ?? [];
  const temas = temasConTextos(elementos);
  // Al volver a organizar puede quedarse sin ninguno, y ya no habría dónde quitarlo.
  const tema = temas.some((uno) => uno.tema === elegido) ? elegido : null;
  return (
    <PantallaBiblioteca
      elementos={filtrarPorTema(elementos, tema)}
      temas={temas}
      temaActivo={tema}
      porOrganizar={consulta.data?.porOrganizar ?? 0}
      ilegibles={consulta.data?.ilegibles ?? 0}
      cargando={consulta.isPending}
      organizando={organizar.isPending}
      fallo={falloDeLoUltimo([organizar, 'biblioteca.sinOrganizar'])}
      sitio={sitio}
      alElegirTema={setElegido}
      alOrganizar={() => organizar.mutate()}
      alAbrir={
        alAbrir === undefined
          ? undefined
          : ({ origen, origenId }) => alAbrir({ tipo: TIPO_DEL_ORIGINAL[origen], clave: origenId })
      }
      alBuscar={alBuscar}
    />
  );
}
