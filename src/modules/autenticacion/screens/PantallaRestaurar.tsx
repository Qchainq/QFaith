// La contraseña ya es la nueva, pero el contenido sigue cerrado con la de antes.
//
// Solo se llega aquí tras cambiarla con «Olvidé mi contraseña» en un teléfono
// que no tenía la clave. Quien está aquí probablemente **no** recuerda la
// anterior, así que lo importante de esta pantalla es la otra salida: entrar en
// el teléfono que ya usaba QFaith, que lo arregla sin necesitarla.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoContrasena } from '@shared/components/CampoContrasena';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { esErrorApp } from '@shared/errores/erroresApp';

import { Espera } from '../components/Espera';

export interface PropsPantallaRestaurar {
  readonly alAbrir: (anterior: string) => Promise<void>;
  readonly alEmpezarDeNuevo: () => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaRestaurar({
  alAbrir,
  alEmpezarDeNuevo,
  alCancelar,
}: PropsPantallaRestaurar) {
  const { t } = useTranslation();
  const [anterior, setAnterior] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState<'abriendo' | 'empezando' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const intentar = async (
    que: 'abriendo' | 'empezando',
    accion: () => Promise<void>,
  ): Promise<void> => {
    setError(null);
    setOcupado(que);
    try {
      await accion();
    } catch (causa) {
      setError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico');
    } finally {
      setOcupado(null);
    }
  };

  const aviso = error === null ? null : <Aviso clase="error" texto={t(error)} />;

  return (
    <PantallaBase
      titulo={t('seguridad.restaurarTitulo')}
      alVolver={alCancelar}
      volverInactivo={ocupado !== null}
    >
      <Desplazable separacion="ml">
        <Texto nivel="texto" tono="secundario">
          {t('seguridad.restaurarDescripcion')}
        </Texto>

        <CampoContrasena
          etiqueta={t('seguridad.restaurarCampo')}
          value={anterior}
          onChangeText={setAnterior}
          deshabilitado={ocupado !== null}
        />

        {confirmando ? null : aviso}

        <Boton
          etiqueta={t('seguridad.restaurar')}
          deshabilitado={anterior.length === 0 || ocupado === 'empezando'}
          cargando={ocupado === 'abriendo'}
          onPress={() => void intentar('abriendo', () => alAbrir(anterior))}
        />
        {ocupado === 'abriendo' ? <Espera /> : null}

        <Superficie separacion="md">
          <Texto nivel="subtitulo">{t('seguridad.noLaRecuerdas')}</Texto>
          <Texto nivel="texto" tono="secundario">
            {t('seguridad.enElOtroTelefono')}
          </Texto>

          {confirmando ? (
            <>
              <Texto nivel="texto">{t('seguridad.empezarDeNuevoQuePasa')}</Texto>
              {aviso}
              <Boton
                variante="secundario"
                destructivo
                etiqueta={t('seguridad.empezarDeNuevoConfirmar')}
                deshabilitado={ocupado === 'abriendo'}
                cargando={ocupado === 'empezando'}
                onPress={() => void intentar('empezando', alEmpezarDeNuevo)}
              />
              <Boton
                variante="texto"
                etiqueta={t('comun.cancelar')}
                deshabilitado={ocupado !== null}
                onPress={() => {
                  setError(null);
                  setConfirmando(false);
                }}
              />
            </>
          ) : (
            <Boton
              variante="texto"
              etiqueta={t('seguridad.empezarDeNuevo')}
              deshabilitado={ocupado !== null}
              onPress={() => {
                setError(null);
                setConfirmando(true);
              }}
            />
          )}
        </Superficie>
      </Desplazable>
    </PantallaBase>
  );
}
