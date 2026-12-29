// Qué avisos llegan, cuándo y qué dicen. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Rotulo } from '@shared/components/Rotulo';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { aHora } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { EleccionDeAjuste } from '../components/EleccionDeAjuste';
import { PantallaDeAjustes, type PropsDeAjustes } from '../components/PantallaDeAjustes';
import { VistaDelAviso } from '../components/VistaDelAviso';

export interface PropsPantallaAvisos extends PropsDeAjustes {
  /** El teléfono no deja: encenderlos aquí no serviría de nada. */
  readonly sinPermiso?: boolean;
  readonly alAbrirAjustesDelTelefono: () => void;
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

export function PantallaAvisos({
  sinPermiso = false,
  alAbrirAjustesDelTelefono,
  alCambiar,
  ...resto
}: PropsPantallaAvisos) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useHoraLegible();
  const corta = useHoraLegible(true);

  return (
    <PantallaDeAjustes {...resto} titulo={t('perfil.ajustes.titulo')}>
      {(ajustes) => (
        <>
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
                icono="novedades"
                tinte="dorado"
                etiqueta={t('perfil.ajustes.promocionales')}
                detalle={t('perfil.ajustes.promocionalesNota')}
                valor={ajustes.aceptaPromocionales}
                alCambiar={(valor) => alCambiar({ aceptaPromocionales: valor })}
              />
            ) : null}
          </GrupoFilas>

          {ajustes.notificaciones && sinPermiso ? (
            <Aviso
              tinte="dorado"
              icono="notificaciones"
              texto={t('recordatorio.situacion.denegado')}
            >
              <Boton
                compacto
                variante="texto"
                color="dorado"
                etiqueta={t('recordatorio.abrirAjustes')}
                onPress={alAbrirAjustesDelTelefono}
              />
            </Aviso>
          ) : null}

          {ajustes.notificaciones ? (
            <>
              <View style={{ gap: espaciado.sm + 2 }}>
                <Rotulo texto={t('perfil.ajustes.asiSeVe')} />
                <VistaDelAviso detalle={ajustes.detalleNotificacion} />
              </View>
              <EleccionDeAjuste
                titulo={t('perfil.ajustes.silencio')}
                nota={t('perfil.ajustes.silencioNota', {
                  desde: legible(aHora(ajustes.silencioDesde)),
                  hasta: legible(aHora(ajustes.silencioHasta)),
                })}
                ofrecidos={INICIOS_DE_SILENCIO}
                valor={ajustes.silencioDesde}
                etiquetaDe={(minuto) => corta(aHora(minuto))}
                nombreDe={(minuto) =>
                  `${t('perfil.ajustes.silencioDesde')} ${legible(aHora(minuto))}`
                }
                alElegir={(valor) => alCambiar({ silencioDesde: valor })}
              />
              <EleccionDeAjuste
                titulo={t('perfil.ajustes.maxDiarios')}
                nota={t('perfil.ajustes.maxDiariosNota')}
                ofrecidos={TECHOS_DIARIOS}
                valor={ajustes.maxEspiritualesAlDia}
                etiquetaDe={(cuantos) =>
                  cuantos === 0 ? t('perfil.ajustes.maxDiariosNinguno') : String(cuantos)
                }
                alElegir={(valor) => alCambiar({ maxEspiritualesAlDia: valor })}
              />
            </>
          ) : null}
        </>
      )}
    </PantallaDeAjustes>
  );
}
