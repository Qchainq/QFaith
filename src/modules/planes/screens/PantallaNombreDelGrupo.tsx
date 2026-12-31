// Cambiar el nombre de una lectura en grupo. Pantalla pura.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { LARGO_DEL_TITULO } from '@shared/services/supabase/repositorioLecturaEnGrupo';

export interface PropsPantallaNombreDelGrupo {
  readonly titulo: string;
  readonly alGuardar: (titulo: string) => Promise<void>;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar?: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}

export function PantallaNombreDelGrupo({
  titulo,
  alGuardar,
  alTocar,
  alVolver,
}: PropsPantallaNombreDelGrupo) {
  const { t } = useTranslation();
  const [escrito, setEscrito] = useState(titulo);
  const { error, enMarcha, intentar } = useIntento();
  const limpio = escrito.trim();
  const sinGuardar = limpio !== titulo;
  useEffect(() => alTocar?.(sinGuardar), [alTocar, sinGuardar]);
  return (
    <PantallaBase
      forma="formulario"
      titulo={t('planes.grupo.renombrar.titulo')}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        cargando: enMarcha,
        deshabilitado: limpio === '' || !sinGuardar,
        alPulsar: () => void intentar(() => alGuardar(limpio), 'errores.guardar'),
      }}
    >
      <Desplazable>
        <CampoTexto
          etiqueta={t('planes.grupo.renombrar.campo')}
          ayuda={t('planes.grupo.renombrar.ayuda')}
          value={escrito}
          onChangeText={setEscrito}
          maxLength={LARGO_DEL_TITULO}
          autoCapitalize="sentences"
          autoFocus
        />
      </Desplazable>
    </PantallaBase>
  );
}
