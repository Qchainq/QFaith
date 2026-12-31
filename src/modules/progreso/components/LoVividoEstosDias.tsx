// Lo hecho en los últimos siete días en una frase, para acordarse mientras se escribe. Sin nada
// que contar no ocupa sitio: delante de una pregunta, un «todavía nada» desanima.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { Texto } from '@shared/components/Texto';
import { diaDe } from '@shared/i18n/fechas';

import { useHechosRecientes } from '../hooks/useHechosRecientes';
import { diasDelPeriodo } from '../models/progreso';
import { fraseDeLoVivido, loVivido } from '../use-cases/historiaDeLaSemana';

export function LoVividoEstosDias({
  ahora: elegida,
}: {
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}) {
  const { t, i18n } = useTranslation();
  const reloj = useAhora();
  const ahora = elegida ?? reloj;
  const { hechos } = useHechosRecientes(ahora);
  const frase = useMemo(() => {
    if (hechos === null) return null;
    const dias = diasDelPeriodo('semana', diaDe(ahora.toISOString()));
    const deEstosDias = hechos.filter(({ dia }) => dias.includes(dia));
    return fraseDeLoVivido(t, i18n.language, loVivido(deEstosDias));
  }, [hechos, ahora, t, i18n.language]);
  return frase === null ? null : (
    <Texto nivel="texto" tono="secundario">
      {frase}
    </Texto>
  );
}
