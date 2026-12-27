// Contenedor del módulo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';

import { useBiblioteca, useOrganizar } from '../hooks/useBiblioteca';
import { filtrarPorTema } from '../use-cases/organizarBiblioteca';
import { PantallaBiblioteca } from './PantallaBiblioteca';

export function BibliotecaContenedor() {
  const { t } = useTranslation();
  const [tema, setTema] = useState<string | null>(null);
  const consulta = useBiblioteca();
  const organizar = useOrganizar();

  const sinCargar = cargaFallida(consulta);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('biblioteca.titulo')} carga={sinCargar} />;
  }

  return (
    <PantallaBiblioteca
      elementos={filtrarPorTema(consulta.data?.elementos ?? [], tema)}
      ilegibles={consulta.data?.ilegibles ?? 0}
      temaActivo={tema}
      cargando={consulta.isPending}
      organizando={organizar.isPending}
      fallo={falloDeLoUltimo([organizar, 'biblioteca.sinOrganizar'])}
      alElegirTema={setTema}
      alOrganizar={() => organizar.mutate()}
    />
  );
}
