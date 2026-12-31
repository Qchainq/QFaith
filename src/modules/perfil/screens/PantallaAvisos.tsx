// Qué avisos llegan, cuándo y qué dicen. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PermitirAvisos } from '@modules/notificaciones/components/PermitirAvisos';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Interruptor } from '@shared/components/Interruptor';
import { Rotulo } from '@shared/components/Rotulo';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import {
  CATEGORIAS_QUE_AVISAN,
  SILENCIO_POR_DEFECTO,
  type CategoriaQueAvisa,
} from '@shared/services/notificaciones/politica';
import { aHora } from '@shared/services/notificaciones/programacion';
import type { Permiso } from '@shared/services/notificaciones/puertoNotificaciones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { EleccionDeAjuste } from '../components/EleccionDeAjuste';
import { PantallaDeAjustes, type PropsDeAjustes } from '../components/PantallaDeAjustes';
import { VistaDelAviso } from '../components/VistaDelAviso';
import { hayHorasSinAvisos, type Ajustes, type DetalleNotificacion } from '../models/perfil';

export interface PropsPantallaAvisos extends PropsDeAjustes {
  /** Si el teléfono no deja, encenderlos aquí no serviría de nada. */
  readonly permiso?: Permiso | undefined;
  readonly alPermitir: () => void;
  readonly alAbrirAjustesDelTelefono: () => void;
  /** Hace llegar uno de muestra, para verlo y oírlo sin esperar a una cita. */
  readonly alProbar: (detalle: DetalleNotificacion) => void;
  /** Qué ha sido del último que se pidió. */
  readonly muestra?: 'enviada' | 'fallida' | undefined;
  /** Con las horas y el máximo antes que los tipos, si es a lo que se viene. */
  readonly primeroLasHoras?: boolean;
}

/**
 * Horas de inicio del silencio que se ofrecen, en minutos locales.
 *
 * Cuatro opciones y no un selector de hora: el Documento 10 pide
 * pantallas sencillas, y quien quiere silencio a las 22:15 exactas no existe.
 * Cuatro cubren a casi todo el mundo y se entienden de un vistazo.
 */
const INICIOS_DE_SILENCIO = [21 * 60, 22 * 60, 23 * 60, 0] as const;

/** Y cuándo acaba. Quien ora a las seis necesita que a esa hora ya suene. */
const FINALES_DE_SILENCIO = [5 * 60, 6 * 60, 7 * 60, 8 * 60] as const;

type Horas = Pick<Ajustes, 'silencioDesde' | 'silencioHasta'>;

/** Ver `hayHorasSinAvisos`. Se queda desde cuándo era, por si se vuelve a querer. */
const sinHoras = ({ silencioDesde }: Horas): Horas => ({
  silencioDesde,
  silencioHasta: silencioDesde,
});

/** Las que había, con lo que se sepa de ellas. */
const conHoras = ({ silencioDesde }: Horas, hasta: number): Horas =>
  silencioDesde === hasta
    ? { silencioDesde: SILENCIO_POR_DEFECTO.desdeMinuto, silencioHasta: hasta }
    : { silencioDesde, silencioHasta: hasta };

/** Techos diarios que se ofrecen. Cero es válido: «no quiero ninguno». */
const TECHOS_DIARIOS = [3, 2, 1, 0] as const;

/** Cada tipo, con el icono y el color de su módulo. */
const ASPECTO: Readonly<
  Record<CategoriaQueAvisa, { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
> = {
  agenda: { icono: 'calendario', tinte: 'azul' },
  habito: { icono: 'habitos', tinte: 'oliva' },
  lectura: { icono: 'planes', tinte: 'oliva' },
  oracion: { icono: 'oracion', tinte: 'arcilla' },
  sermon: { icono: 'sermones', tinte: 'azul' },
  finanzas: { icono: 'finanzas', tinte: 'oliva' },
};

export function PantallaAvisos({
  permiso,
  alPermitir,
  alAbrirAjustesDelTelefono,
  alProbar,
  muestra,
  primeroLasHoras = false,
  alCambiar,
  ...resto
}: PropsPantallaAvisos) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useHoraLegible();
  const corta = useHoraLegible(true);
  // Quien las quita y se arrepiente las encuentra como las tenía.
  const [hastaDeAntes, recordarHasta] = useState<number>(SILENCIO_POR_DEFECTO.hastaMinuto);

  const horas = (ajustes: Ajustes) => (
    <>
      <GrupoFilas>
        <Interruptor
          icono="silencio"
          etiqueta={t('perfil.ajustes.silencio')}
          detalle={
            hayHorasSinAvisos(ajustes)
              ? t('perfil.ajustes.silencioNota', {
                  desde: legible(aHora(ajustes.silencioDesde)),
                  hasta: legible(aHora(ajustes.silencioHasta)),
                })
              : t('perfil.ajustes.silencioNinguno')
          }
          valor={hayHorasSinAvisos(ajustes)}
          alCambiar={(valor) => {
            if (!valor) recordarHasta(ajustes.silencioHasta);
            alCambiar(valor ? conHoras(ajustes, hastaDeAntes) : sinHoras(ajustes));
          }}
        />
      </GrupoFilas>
      {hayHorasSinAvisos(ajustes) ? (
        <>
          <EleccionDeAjuste
            titulo={t('perfil.ajustes.silencioDesde')}
            ofrecidos={INICIOS_DE_SILENCIO}
            valor={ajustes.silencioDesde}
            etiquetaDe={(minuto) => corta(aHora(minuto))}
            nombreDe={(minuto) => `${t('perfil.ajustes.silencioDesde')} ${legible(aHora(minuto))}`}
            alElegir={(valor) => alCambiar({ silencioDesde: valor })}
          />
          <EleccionDeAjuste
            titulo={t('perfil.ajustes.silencioHasta')}
            ofrecidos={FINALES_DE_SILENCIO}
            valor={ajustes.silencioHasta}
            etiquetaDe={(minuto) => corta(aHora(minuto))}
            nombreDe={(minuto) => `${t('perfil.ajustes.silencioHasta')} ${legible(aHora(minuto))}`}
            alElegir={(valor) => alCambiar({ silencioHasta: valor })}
          />
        </>
      ) : null}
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
  );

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
              interruptor general apagado no hay nada que ajustar, y enseñar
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
          </GrupoFilas>

          {ajustes.notificaciones && (permiso === 'sinDecidir' || permiso === 'aplazado') ? (
            <PermitirAvisos alPermitir={alPermitir} />
          ) : null}
          {ajustes.notificaciones && permiso === 'denegado' ? (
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
              {primeroLasHoras ? horas(ajustes) : null}
              <View style={{ gap: espaciado.sm + 2 }}>
                <Rotulo texto={t('perfil.ajustes.tipos.titulo')} />
                <GrupoFilas>
                  {CATEGORIAS_QUE_AVISAN.map((tipo) => (
                    <Interruptor
                      key={tipo}
                      {...ASPECTO[tipo]}
                      etiqueta={t(`perfil.ajustes.tipos.${tipo}.nombre`)}
                      detalle={t(`perfil.ajustes.tipos.${tipo}.deQue`)}
                      valor={!ajustes.avisosApagados.includes(tipo)}
                      alCambiar={(valor) => alCambiar({ avisos: { [tipo]: valor } })}
                    />
                  ))}
                </GrupoFilas>
              </View>
              <View style={{ gap: espaciado.sm + 2 }}>
                <Rotulo texto={t('perfil.ajustes.asiSeVe')} />
                <VistaDelAviso detalle={ajustes.detalleNotificacion} />
                {permiso === 'concedido' ? (
                  <Boton
                    variante="secundario"
                    icono="notificaciones"
                    etiqueta={t('perfil.ajustes.probar')}
                    onPress={() => alProbar(ajustes.detalleNotificacion)}
                  />
                ) : null}
                {muestra === 'enviada' ? <Aviso texto={t('perfil.ajustes.probando')} /> : null}
                {muestra === 'fallida' ? (
                  <Aviso clase="error" texto={t('perfil.ajustes.probarFallo')} />
                ) : null}
              </View>
              {primeroLasHoras ? null : horas(ajustes)}
            </>
          ) : null}
        </>
      )}
    </PantallaDeAjustes>
  );
}
