// Cambiar el código con el que se entra en la iglesia. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import type { CambioDeCodigo } from '../use-cases/datosDeIglesia';

/** El que admite el servidor. */
const LARGO_MAXIMO = 60;

export interface PropsPantallaCodigo {
  /** El de ahora. */
  readonly codigo: string;
  readonly alGuardar: (codigo: string) => Promise<CambioDeCodigo>;
  readonly alCerrar: () => void;
}

export function PantallaCodigo({ codigo: antes, alGuardar, alCerrar }: PropsPantallaCodigo) {
  const { t } = useTranslation();
  const [codigo, setCodigo] = useState(antes);
  /** El que se ha pedido y ya tiene otra iglesia. */
  const [cogido, setCogido] = useState<string | null>(null);
  const { error, enMarcha, intentar } = useIntento();
  const cambiado = codigo.trim() !== antes;

  const guardar = () =>
    intentar(async () => {
      const cambio = await alGuardar(codigo);
      if (!cambio.cogido) return alCerrar();
      setCogido(codigo.trim());
      setCodigo(cambio.propuesta);
    }, 'errores.guardar');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t('iglesia.datos.cambiarCodigo')}
      alVolver={alCerrar}
      sinGuardar={cambiado}
      volverInactivo={enMarcha}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: !cambiado || codigo.trim() === '',
        alPulsar: () => {
          Keyboard.dismiss();
          void guardar();
        },
      }}
    >
      <Desplazable separacion="lg">
        <CampoTexto
          etiqueta={t('iglesia.campoCodigo')}
          ayuda={
            cogido === null
              ? t('iglesia.datos.codigoAyuda')
              : t('iglesia.datos.codigoCogido', { codigo: cogido })
          }
          value={codigo}
          onChangeText={setCodigo}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={LARGO_MAXIMO}
        />
        <Texto nivel="nota" tono="secundario">
          {t('iglesia.datos.codigoQuePasa')}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}
