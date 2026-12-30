// A quién se le encarga una tarea. Es una sola persona, o nadie: entonces la hace uno mismo.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { igualar } from '@shared/services/contenido/palabras';

import { LARGO_DE_UN_NOMBRE } from '../models/apunte';

const CUANTOS_SE_PROPONEN = 6;

export interface PropsAQuienSeEncarga {
  readonly valor: string;
  /** Los que se proponen: con quién es, y las personas que ya se conocen. */
  readonly conocidos: readonly string[];
  readonly alCambiar: (nombre: string) => void;
  /** Vuelve a ser de uno mismo. Sin esto, se elige en otro sitio. */
  readonly alQuitar?: () => void;
}

export function AQuienSeEncarga({ valor, conocidos, alCambiar, alQuitar }: PropsAQuienSeEncarga) {
  const { t } = useTranslation();
  const escrito = igualar(valor.trim());
  const propuestos = [...new Map(conocidos.map((nombre) => [igualar(nombre), nombre]))]
    .filter(([suyo]) => suyo !== '' && suyo !== escrito && suyo.startsWith(escrito))
    .map(([, nombre]) => nombre)
    .slice(0, CUANTOS_SE_PROPONEN);
  return (
    <>
      <CampoTexto
        etiqueta={t('agenda.escribir.aQuien')}
        value={valor}
        onChangeText={alCambiar}
        maxLength={LARGO_DE_UN_NOMBRE}
        autoCapitalize="words"
      />
      {propuestos.length === 0 ? null : (
        <Fichas>
          {propuestos.map((nombre) => (
            <Ficha key={nombre} accion etiqueta={nombre} alPulsar={() => alCambiar(nombre)} />
          ))}
        </Fichas>
      )}
      {valor === '' || alQuitar === undefined ? null : (
        <Boton variante="texto" etiqueta={t('agenda.escribir.quitarEncargo')} onPress={alQuitar} />
      )}
    </>
  );
}
