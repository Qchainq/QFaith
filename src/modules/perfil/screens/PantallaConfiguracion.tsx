// Configuración y seguridad. Pantalla pura.
//
// Los interruptores dicen lo que hacen y no prometen de más. El de analítica
// lleva su propia nota porque es el que más suspicacia despierta con razón:
// está apagado por defecto y nunca incluye nada de lo que la persona escribe.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { aHora } from '@shared/services/notificaciones/programacion';

import { TEMAS, type Ajustes } from '../models/perfil';
import type { CambioAjustes } from '../use-cases/gestionPerfil';
import { plazoEnPalabras } from './plazoEnPalabras';

/** Plazos ofrecidos. `0` es «no bloquear», y es una opción legítima. */
export const PLAZOS_BLOQUEO = [0, 30, 60, 300, 900] as const;

export interface PropsPantallaConfiguracion {
  /** `null` si este teléfono todavía no ha podido recibirlos. */
  readonly ajustes: Ajustes | null;
  readonly cargando?: boolean;
  /** Hay ajustes cambiados que solo están en este teléfono. */
  readonly sinEnviar?: boolean;
  readonly guardando?: boolean;
  /** Clave de i18n del último error, si lo hubo. */
  readonly error?: string | null;
  readonly alCambiar: (cambio: CambioAjustes) => void;
  readonly alVolver: () => void;
}

/**
 * Horas de inicio del silencio que se ofrecen, en minutos locales.
 *
 * Cuatro opciones y no un selector de hora: el Documento 10 pide
 * pantallas sencillas, y quien quiere silencio a las 22:15 exactas no existe.
 * Cuatro cubren a casi todo el mundo y se entienden de un vistazo.
 */
const INICIOS_DE_SILENCIO = [21 * 60, 22 * 60, 23 * 60, 0] as const;

/** Techos diarios que se ofrecen. Cero es válido: «no quiero ninguno». */
const TECHOS_DIARIOS = [3, 2, 1, 0] as const;

export function PantallaConfiguracion({
  ajustes,
  cargando = false,
  sinEnviar = false,
  guardando = false,
  error = null,
  alCambiar,
  alVolver,
}: PropsPantallaConfiguracion) {
  const { t } = useTranslation();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('perfil.configuracion')}
        mensajeCargando={t('perfil.cargando')}
        alVolver={alVolver}
      />
    );
  }

  // Enseñar los de partida como si fueran los suyos diría, por ejemplo, que no
  // hay bloqueo cuando sí lo hay.
  if (ajustes === null) {
    return (
      <PantallaBase titulo={t('perfil.configuracion')} alVolver={alVolver}>
        <EstadoVacio icono="sinConexion" tinte="neutro" mensaje={t('perfil.sinDatos')} />
      </PantallaBase>
    );
  }

  // Uno puesto desde otra versión puede no estar entre los que se ofrecen, y
  // esconderlo parecería que no hay ninguno.
  const conElActual = (ofrecidos: readonly number[], actual: number): readonly number[] =>
    ofrecidos.includes(actual) ? ofrecidos : [...ofrecidos, actual];

  return (
    <PantallaBase titulo={t('perfil.configuracion')} alVolver={alVolver}>
      <Desplazable separacion="lg">
        {sinEnviar ? <Aviso icono="sinConexion" texto={t('perfil.sinEnviar')} /> : null}

        <Superficie>
          <Opciones
            titulo={t('perfil.tema.titulo')}
            opciones={TEMAS.map((valor) => ({ valor, etiqueta: t(`perfil.tema.${valor}`) }))}
            valor={ajustes.tema}
            alElegir={(valor) => alCambiar({ tema: valor })}
            deshabilitado={guardando}
          />
        </Superficie>

        <Seccion titulo={t('perfil.secciones.avisos')}>
          <GrupoFilas>
            <Interruptor
              icono="notificaciones"
              etiqueta={t('perfil.ajustes.notificaciones')}
              valor={ajustes.notificaciones}
              alCambiar={(valor) => alCambiar({ notificaciones: valor })}
            />

            {/*
              El resto solo aparece con las notificaciones encendidas. Con el
              interruptor general apagado no hay nada que ajustar, y enseñar seis
              controles que no hacen nada es de las formas más rápidas de que
              alguien deje de fiarse de una pantalla de ajustes.
            */}
            {ajustes.notificaciones ? (
              <Interruptor
                icono="privacidad"
                etiqueta={t('perfil.ajustes.vistaPrevia')}
                detalle={t('perfil.ajustes.vistaPreviaNota')}
                valor={ajustes.detalleNotificacion === 'area'}
                alCambiar={(valor) =>
                  alCambiar({ detalleNotificacion: valor ? 'area' : 'generico' })
                }
              />
            ) : null}
            {ajustes.notificaciones ? (
              <Interruptor
                icono="correo"
                tinte="neutro"
                etiqueta={t('perfil.ajustes.promocionales')}
                valor={ajustes.aceptaPromocionales}
                alCambiar={(valor) => alCambiar({ aceptaPromocionales: valor })}
              />
            ) : null}
          </GrupoFilas>

          {ajustes.notificaciones ? (
            <Superficie separacion="lg">
              <Opciones
                titulo={t('perfil.ajustes.silencio')}
                nota={t('perfil.ajustes.silencioNota')}
                opciones={conElActual(INICIOS_DE_SILENCIO, ajustes.silencioDesde).map((valor) => ({
                  valor,
                  etiqueta: `${aHora(valor)} – ${aHora(ajustes.silencioHasta)}`,
                }))}
                valor={ajustes.silencioDesde}
                alElegir={(valor) => alCambiar({ silencioDesde: valor })}
                deshabilitado={guardando}
              />
              <Opciones
                titulo={t('perfil.ajustes.maxDiarios')}
                nota={t('perfil.ajustes.maxDiariosNota')}
                opciones={conElActual(TECHOS_DIARIOS, ajustes.maxEspiritualesAlDia).map(
                  (valor) => ({
                    valor,
                    etiqueta: valor === 0 ? t('perfil.ajustes.maxDiariosNinguno') : String(valor),
                  }),
                )}
                valor={ajustes.maxEspiritualesAlDia}
                alElegir={(valor) => alCambiar({ maxEspiritualesAlDia: valor })}
                deshabilitado={guardando}
              />
            </Superficie>
          ) : null}
        </Seccion>

        <Seccion titulo={t('perfil.bloqueo.titulo')} descripcion={t('perfil.bloqueo.explicacion')}>
          <GrupoFilas>
            <Interruptor
              icono="seguridad"
              etiqueta={t('perfil.bloqueo.biometrico')}
              valor={ajustes.bloqueoBiometrico}
              alCambiar={(valor) => alCambiar({ bloqueoBiometrico: valor })}
            />
          </GrupoFilas>

          {/* El error de biometría se muestra junto a su interruptor, no en
              lo alto de la pantalla: es donde la persona está mirando. */}
          {error === null ? null : <Aviso texto={t(error)} />}

          <Superficie>
            <Opciones
              titulo={t('perfil.bloqueo.espera')}
              nota={t('perfil.bloqueo.esperaNota')}
              opciones={conElActual(PLAZOS_BLOQUEO, ajustes.segundosBloqueo).map((valor) => ({
                valor,
                etiqueta: plazoEnPalabras(valor, t),
              }))}
              valor={ajustes.segundosBloqueo}
              alElegir={(valor) => alCambiar({ segundosBloqueo: valor })}
              deshabilitado={guardando}
            />
          </Superficie>
        </Seccion>

        <Seccion titulo={t('perfil.secciones.datos')}>
          <GrupoFilas>
            <Interruptor
              icono="nube"
              etiqueta={t('perfil.ajustes.respaldoEnNube')}
              detalle={t('perfil.ajustes.respaldoEnNubeNota')}
              valor={ajustes.respaldoEnNube}
              alCambiar={(valor) => alCambiar({ respaldoEnNube: valor })}
            />
            {/* Con la copia apagada sigue valiendo: también para las descargas. */}
            <Interruptor
              icono="wifi"
              tinte="neutro"
              etiqueta={t('perfil.ajustes.soloConWifi')}
              detalle={t('perfil.ajustes.soloConWifiNota')}
              valor={ajustes.soloConWifi}
              alCambiar={(valor) => alCambiar({ soloConWifi: valor })}
            />
            <Interruptor
              icono="medir"
              tinte="neutro"
              etiqueta={t('perfil.ajustes.analitica')}
              detalle={t('perfil.ajustes.analiticaNota')}
              valor={ajustes.analitica}
              alCambiar={(valor) => alCambiar({ analitica: valor })}
            />
          </GrupoFilas>
          {ajustes.respaldoEnNube ? null : (
            <Aviso icono="nube" texto={t('perfil.ajustes.respaldoApagado')} />
          )}
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
