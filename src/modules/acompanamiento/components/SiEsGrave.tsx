// La guía al lado de lo que se escribe de alguien, si puede tratarse de algo grave. No impide
// guardar ni dice que lo sea.
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';

import { puedeSerGrave } from '../use-cases/loGrave';

export function SiEsGrave({
  texto,
  alAbrirGuia,
}: {
  readonly texto: string;
  readonly alAbrirGuia: () => void;
}) {
  const { t } = useTranslation();
  const ahora = puedeSerGrave(useDeferredValue(texto));
  // Se queda mientras se escribe: ir y venir con cada palabra distraería de lo que importa.
  const [salio, setSalio] = useState(ahora);
  if (ahora && !salio) setSalio(true);
  if (!salio || texto.trim() === '') return null;
  return (
    <Aviso texto={t('acompanamiento.grave.texto')} tinte="arcilla">
      <Boton variante="texto" etiqueta={t('acompanamiento.grave.guia')} onPress={alAbrirGuia} />
    </Aviso>
  );
}
