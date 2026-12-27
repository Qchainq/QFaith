// Por qué el formulario no está como se esperaba.
//
// Encontrarse el campo lleno sin saber de dónde sale desconcierta, y no saber
// que aún no está guardado es peor.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';

import type { Formulario } from '../hooks/useFormulario';

export interface PropsAvisoDeBorrador {
  readonly formulario: Pick<Formulario<unknown>, 'aviso' | 'sinGuardar' | 'descartar'>;
}

export function AvisoDeBorrador({ formulario }: PropsAvisoDeBorrador) {
  const { t } = useTranslation();
  const { aviso, sinGuardar, descartar } = formulario;
  if (aviso === null) return null;

  if (aviso === 'ilegible') {
    return (
      <Aviso texto={t('borradores.ilegible')}>
        {/* Sin esto, Inicio seguiría invitando a terminar algo que no se abre. */}
        <Boton
          variante="texto"
          destructivo
          etiqueta={t('borradores.descartar')}
          onPress={() => void descartar()}
        />
      </Aviso>
    );
  }

  // Se ha dejado como estaba: ya no hay nada recuperado que explicar.
  return sinGuardar ? <Aviso texto={t(`borradores.${aviso}`)} /> : null;
}
