// Con qué se entra, desde dónde, y cómo se sale. Pantalla pura.
//
// Cerrar la sesión pregunta antes: para volver hacen falta el correo y la contraseña, y un
// toque sin querer dejaría fuera a quien no la tenga a mano.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';

export type DestinoDeLaCuenta = 'correo' | 'contrasena' | 'dispositivos' | 'eliminar';

export interface PropsPantallaTuCuenta {
  readonly correo: string;
  /** Los que pueden sincronizar. `undefined` si no se ha podido preguntar. */
  readonly dispositivos: number | undefined;
  /** Hay algo escrito aquí que no ha llegado a la nube. */
  readonly quedaPorSubir: boolean;
  readonly alAbrir: (destino: DestinoDeLaCuenta) => void;
  readonly alCerrarSesion: () => void;
  readonly alVolver: () => void;
}

export function PantallaTuCuenta({
  correo,
  dispositivos,
  quedaPorSubir,
  alAbrir,
  alCerrarSesion,
  alVolver,
}: PropsPantallaTuCuenta) {
  const { t } = useTranslation();
  const [cerrando, setCerrando] = useState(false);

  return (
    <PantallaBase
      titulo={t('perfil.cuenta.titulo')}
      alVolver={alVolver}
      sinPestanas={cerrando}
      pie={
        cerrando ? (
          <HojaInferior
            titulo={t('perfil.cuenta.cerrarPregunta')}
            alCerrar={() => setCerrando(false)}
          >
            <Texto>{t('perfil.cuenta.cerrarQuePasa')}</Texto>
            {quedaPorSubir ? <Texto>{t('perfil.cuenta.cerrarSinSubir')}</Texto> : null}
            <Boton etiqueta={t('perfil.cerrarSesion')} onPress={alCerrarSesion} />
          </HojaInferior>
        ) : undefined
      }
    >
      <Desplazable separacion="md">
        <GrupoFilas>
          <Fila
            icono="correo"
            titulo={t('perfil.cuenta.correo')}
            detalle={correo}
            alPulsar={() => alAbrir('correo')}
          />
          <Fila
            icono="clave"
            titulo={t('perfil.cuenta.contrasena')}
            detalle={t('perfil.cuenta.contrasenaDetalle')}
            alPulsar={() => alAbrir('contrasena')}
          />
          <Fila
            icono="dispositivos"
            titulo={t('perfil.dispositivosPantalla.titulo')}
            detalle={
              dispositivos === undefined
                ? t('perfil.cuenta.dispositivosSinSaber')
                : t('perfil.cuenta.dispositivos', { count: dispositivos })
            }
            alPulsar={() => alAbrir('dispositivos')}
          />
        </GrupoFilas>
        <GrupoFilas>
          <Fila
            icono="salir"
            titulo={t('perfil.cerrarSesion')}
            detalle={t('perfil.cuenta.cerrarDetalle')}
            alPulsar={() => setCerrando(true)}
          />
        </GrupoFilas>
        <GrupoFilas>
          <Fila
            icono="eliminarCuenta"
            tinte="error"
            tono="error"
            titulo={t('perfil.eliminar.titulo')}
            detalle={t('perfil.cuenta.eliminarDetalle')}
            alPulsar={() => alAbrir('eliminar')}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
