// Cada cuánto se quiere ver a alguien. Es para acordarse: casi nunca se dice, y se quita igual
// que se pone.
import { useTranslation } from 'react-i18next';

import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { Opciones } from '@shared/components/Opciones';
import { CADA_CUANTO, type CadaCuanto } from '@shared/services/contenido/lider';

export interface PropsCampoDeCadaCuanto {
  readonly valor: CadaCuanto | null;
  readonly alCambiar: (cadaCuanto: CadaCuanto | null) => void;
  readonly abierto: boolean;
  readonly alAlternar: () => void;
}

/** Va en un `GrupoFilas`, como cualquier `FilaDesplegable`. */
export function CampoDeCadaCuanto({
  valor,
  alCambiar,
  abierto,
  alAlternar,
}: PropsCampoDeCadaCuanto) {
  const { t } = useTranslation();
  const nombre = t('personas.escribir.cadaCuanto');
  return (
    <FilaDesplegable
      icono="repetir"
      nombre={nombre}
      valor={valor === null ? nombre : t(`personas.cadaCuanto.${valor}`)}
      detalle={t('personas.escribir.paraQueEs')}
      vacia={valor === null}
      abierta={abierto}
      alAlternar={alAlternar}
    >
      <Opciones<CadaCuanto | null>
        titulo={nombre}
        opciones={[
          { valor: null, etiqueta: t('personas.escribir.cuandoSurja') },
          ...CADA_CUANTO.map((cual) => ({
            valor: cual,
            etiqueta: t(`personas.cadaCuanto.${cual}`),
          })),
        ]}
        valor={valor}
        alElegir={alCambiar}
      />
    </FilaDesplegable>
  );
}
