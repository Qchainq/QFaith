// Cambiar un nombre: el de la lectura, o el mío en una que no es de una iglesia. Pantalla pura.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import {
  LARGO_DEL_NOMBRE,
  LARGO_DEL_TITULO,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';

export interface PropsPantallaNombreDelGrupo {
  /** De quién es. Sin decirlo, de la lectura. */
  readonly de?: 'lectura' | 'mi';
  /** El de ahora. */
  readonly nombre: string;
  readonly alGuardar: (nombre: string) => Promise<void>;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar?: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}

export function PantallaNombreDelGrupo({
  de = 'lectura',
  nombre,
  alGuardar,
  alTocar,
  alVolver,
}: PropsPantallaNombreDelGrupo) {
  const { t } = useTranslation();
  const [escrito, setEscrito] = useState(nombre);
  const { error, enMarcha, intentar } = useIntento();
  const limpio = escrito.trim();
  const sinGuardar = limpio !== nombre;
  useEffect(() => alTocar?.(sinGuardar), [alTocar, sinGuardar]);
  return (
    <PantallaBase
      forma="formulario"
      titulo={t(de === 'mi' ? 'planes.grupo.miNombre.titulo' : 'planes.grupo.renombrar.titulo')}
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
          etiqueta={t(
            de === 'mi' ? 'planes.grupo.proponer.miNombre' : 'planes.grupo.renombrar.campo',
          )}
          ayuda={t(
            de === 'mi' ? 'planes.grupo.proponer.miNombreAyuda' : 'planes.grupo.renombrar.ayuda',
          )}
          value={escrito}
          onChangeText={setEscrito}
          maxLength={de === 'mi' ? LARGO_DEL_NOMBRE : LARGO_DEL_TITULO}
          autoCapitalize={de === 'mi' ? 'words' : 'sentences'}
          autoFocus
        />
      </Desplazable>
    </PantallaBase>
  );
}
