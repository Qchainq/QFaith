// Con qué nombre se está en una iglesia, y qué más se ve de uno. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { QueSeVe } from '../components/QueSeVe';
import { MAXIMO_NOMBRE } from '../models/iglesia';

export interface PropsPantallaComoTeVen {
  /** El de ahora. `null` si no se ha puesto ninguno. */
  readonly nombre: string | null;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alGuardar: (nombre: string) => void;
  readonly alCerrar: () => void;
}

export function PantallaComoTeVen({
  nombre: antes,
  trabajando,
  fallo = null,
  alGuardar,
  alCerrar,
}: PropsPantallaComoTeVen) {
  const { t } = useTranslation();
  const [nombre, setNombre] = useState(antes ?? '');
  const cambiado = nombre.trim() !== (antes ?? '');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t('iglesia.comoTeVen')}
      alVolver={alCerrar}
      sinGuardar={cambiado}
      volverInactivo={trabajando}
      fallo={fallo}
      guardar={{
        etiqueta: t('comun.guardar'),
        alPulsar: () => alGuardar(nombre),
        cargando: trabajando,
        deshabilitado: nombre.trim().length === 0 || !cambiado,
      }}
    >
      <Desplazable separacion="lg">
        <CampoTexto
          etiqueta={t('iglesia.campoNombre')}
          ayuda={t(antes === null ? 'iglesia.sinNombrePropio' : 'iglesia.ayudaNombre')}
          value={nombre}
          onChangeText={setNombre}
          autoCapitalize="words"
          maxLength={MAXIMO_NOMBRE}
        />
        <QueSeVe />
      </Desplazable>
    </PantallaBase>
  );
}
