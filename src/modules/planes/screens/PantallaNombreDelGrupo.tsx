// Cambiar el nombre de una lectura en grupo. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { LARGO_DEL_TITULO } from '@shared/services/supabase/repositorioLecturaEnGrupo';

export interface PropsPantallaNombreDelGrupo {
  readonly titulo: string;
  readonly alGuardar: (titulo: string) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaNombreDelGrupo({
  titulo,
  alGuardar,
  alVolver,
}: PropsPantallaNombreDelGrupo) {
  const { t } = useTranslation();
  const [escrito, setEscrito] = useState(titulo);
  const { error, enMarcha, intentar } = useIntento();
  const limpio = escrito.trim();
  return (
    <PantallaBase
      forma="formulario"
      titulo={t('planes.grupo.renombrar.titulo')}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={limpio !== titulo}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        cargando: enMarcha,
        deshabilitado: limpio === '' || limpio === titulo,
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
