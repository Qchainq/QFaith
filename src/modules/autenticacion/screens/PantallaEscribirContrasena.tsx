// Google o Apple ya han dicho quién es, pero este teléfono no tiene con qué abrir lo que
// escribió. Eso lo hace su contraseña, y se comprueba aquí mismo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoContrasena } from '@shared/components/CampoContrasena';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { Espera } from '../components/Espera';
import type { Puerta } from '../use-cases/entrarPorPuerta';

export interface PropsPantallaEscribirContrasena {
  readonly puerta: Puerta;
  readonly correo: string;
  readonly alAbrir: (contrasena: string) => Promise<void>;
  readonly alNoRecordarla: () => void;
  /** Cierra esta sesión y vuelve al principio. */
  readonly alDejarlo: () => void;
}

export function PantallaEscribirContrasena({
  puerta,
  correo,
  alAbrir,
  alNoRecordarla,
  alDejarlo,
}: PropsPantallaEscribirContrasena) {
  const { t } = useTranslation();
  const [contrasena, setContrasena] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const { error, intentar } = useIntento();

  const abrir = async (): Promise<void> => {
    setOcupado(true);
    await intentar(() => alAbrir(contrasena), 'errores.generico');
    setOcupado(false);
  };

  return (
    <PantallaBase
      titulo={t('seguridad.restaurarTitulo')}
      enHoja
      sinPestanas
      alVolver={alDejarlo}
      volverInactivo={ocupado}
    >
      <Desplazable separacion="md">
        <Texto nivel="texto">
          {t('autenticacion.puertas.escribir.paraQue', {
            correo,
            puerta: t(`autenticacion.puertas.nombre.${puerta}`),
          })}
        </Texto>

        <CampoContrasena
          etiqueta={t('autenticacion.contrasena')}
          value={contrasena}
          onChangeText={setContrasena}
          deshabilitado={ocupado}
        />

        {error === null ? null : <Aviso clase="error" texto={t(error)} />}

        <Boton
          etiqueta={t('seguridad.restaurar')}
          deshabilitado={contrasena.length === 0}
          cargando={ocupado}
          onPress={() => void abrir()}
        />
        {ocupado ? <Espera /> : null}

        <Boton
          variante="texto"
          etiqueta={t('autenticacion.olvideContrasena')}
          deshabilitado={ocupado}
          onPress={alNoRecordarla}
        />
        <Boton
          variante="texto"
          etiqueta={t('autenticacion.puertas.escribir.otraCuenta')}
          deshabilitado={ocupado}
          onPress={alDejarlo}
        />
      </Desplazable>
    </PantallaBase>
  );
}
