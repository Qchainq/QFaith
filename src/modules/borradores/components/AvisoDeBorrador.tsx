// Por qué el formulario no está como se esperaba.
//
// Encontrarse el campo lleno sin saber de dónde sale desconcierta, y no saber
// que aún no está guardado es peor.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';

import type { Formulario } from '../hooks/useFormulario';

export interface PropsAvisoDeBorrador {
  readonly formulario: Pick<
    Formulario<unknown>,
    'aviso' | 'sinGuardar' | 'descartar' | 'dejarComoEstaba'
  >;
  /**
   * Lo que se dejó escrito, cuando aquí no hay campo donde ponerlo: lo guardado no
   * se abre, o lo que se leía ya no está. Se enseña para no perderlo de vista.
   */
  readonly sinCampo?: string | undefined;
}

export function AvisoDeBorrador({ formulario, sinCampo }: PropsAvisoDeBorrador) {
  const { t } = useTranslation();
  const { aviso, sinGuardar, descartar, dejarComoEstaba } = formulario;
  if (aviso === null) return null;

  if (aviso === 'ilegible' || sinCampo !== undefined) {
    return (
      <Aviso texto={t(aviso === 'ilegible' ? 'borradores.ilegible' : 'borradores.recuperado')}>
        {aviso === 'ilegible' ? null : <Texto selectable>{sinCampo}</Texto>}
        {/* Sin esto, Inicio seguiría invitando a terminar algo que no se puede. */}
        <Boton
          variante="texto"
          destructivo
          etiqueta={t('borradores.descartar')}
          onPress={() => (sinCampo === undefined ? void descartar() : dejarComoEstaba())}
        />
      </Aviso>
    );
  }

  // Se ha dejado como estaba: ya no hay nada recuperado que explicar.
  return sinGuardar ? <Aviso texto={t(`borradores.${aviso}`)} /> : null;
}
