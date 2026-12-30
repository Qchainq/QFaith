// Entrar en una iglesia con su código. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { QueSeVe } from '../components/QueSeVe';
import { UnirsePorCodigo, type PropsUnirsePorCodigo } from '../components/UnirsePorCodigo';

export interface PropsPantallaUnirse extends PropsUnirsePorCodigo {
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Lo que se ve al buscarla puede hacer daño, sin haber entrado. */
  readonly alAvisar: () => void;
  readonly alCerrar: () => void;
}

export function PantallaUnirse({
  fallo = null,
  alAvisar,
  alCerrar,
  ...unirse
}: PropsPantallaUnirse) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={t('iglesia.puertas.codigo.titulo')}
      descripcion={t('iglesia.puertas.codigo.texto')}
      fallo={fallo}
      alVolver={alCerrar}
    >
      <Desplazable>
        <UnirsePorCodigo {...unirse} />
        <QueSeVe />
        {unirse.encontrada === null ? null : (
          <Boton
            variante="texto"
            etiqueta={t('iglesia.avisar.titulo')}
            onPress={alAvisar}
            deshabilitado={unirse.trabajando}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
