// Poner una etiqueta: se escribe, o se toca una de las que ya se usan.
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Ficha, Fichas } from '@shared/components/Ficha';

import { useEtiquetas } from '../hooks/useDiario';
import { claveDeEtiqueta } from '../models/etiquetas';

const PROPUESTAS = 6;
const LARGO = 60;

export interface PropsPonerEtiqueta {
  readonly puestas: readonly string[];
  readonly escrita: string;
  readonly alEscribir: (escrita: string) => void;
  readonly alPoner: (etiqueta: string) => void;
}

export function PonerEtiqueta({ puestas, escrita, alEscribir, alPoner }: PropsPonerEtiqueta) {
  const { t } = useTranslation();
  const usadas = useEtiquetas().data?.etiquetas ?? [];
  const ya = new Set(puestas.map(claveDeEtiqueta));
  const buscada = escrita.trim() === '' ? '' : claveDeEtiqueta(escrita);
  const propuestas = usadas
    .filter(({ clave }) => !ya.has(clave) && clave.startsWith(buscada))
    .slice(0, PROPUESTAS);

  return (
    <>
      <CampoTexto
        etiqueta={t('diario.nuevaEtiqueta')}
        enPildora="etiqueta"
        placeholder={t('diario.nuevaEtiqueta')}
        value={escrita}
        onChangeText={alEscribir}
        maxLength={LARGO}
        autoFocus
        returnKeyType="done"
        // Se pueden poner varias seguidas.
        submitBehavior="submit"
        onSubmitEditing={() => alPoner(escrita)}
      />
      {propuestas.length === 0 ? null : (
        <Fichas enLinea>
          {propuestas.map(({ clave, nombre }) => (
            <Ficha
              key={clave}
              etiqueta={nombre}
              nombre={t('diario.ponerEtiqueta', { nombre })}
              alPulsar={() => alPoner(nombre)}
            />
          ))}
        </Fichas>
      )}
    </>
  );
}
