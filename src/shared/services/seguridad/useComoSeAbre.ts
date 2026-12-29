// Con qué se identifica quien usa este teléfono, para decírselo por su nombre.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { NombreIcono } from '@shared/components/Icono';
import { conQueSeIdentifica } from '@shared/services/keys/almacenSeguro';

export interface ComoSeAbre {
  /** Clave de i18n del botón. */
  readonly clave: string;
  readonly icono: NombreIcono;
}

const SIN_SABERLO: ComoSeAbre = { clave: 'seguridad.abrir', icono: 'privacidad' };

export function useComoSeAbre(): ComoSeAbre {
  const [como, setComo] = useState(SIN_SABERLO);
  useEffect(() => {
    let vivo = true;
    void conQueSeIdentifica()
      .then((con) => {
        if (!vivo) return;
        // Android puede tener las dos y elige la persona, o el sistema: no se adivina.
        if (con.rostro && Platform.OS === 'ios') {
          setComo({ clave: 'seguridad.abrirConFaceId', icono: 'identificarse' });
        } else if (con.huella && Platform.OS === 'ios') {
          setComo({ clave: 'seguridad.abrirConTouchId', icono: 'privacidad' });
        } else if (con.huella && !con.rostro) {
          setComo({ clave: 'seguridad.abrirConHuella', icono: 'privacidad' });
        }
      })
      // Es solo el rótulo: si el teléfono no lo dice, se queda el de siempre.
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);
  return como;
}
