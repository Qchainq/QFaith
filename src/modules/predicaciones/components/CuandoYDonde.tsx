// Cuándo es, dónde, cuánto dura y si se avisa. Todo se puede dejar para luego.
//
// Igual al empezar una que al cambiarla después.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { SituacionDelAviso } from '@modules/notificaciones/components/SituacionDelAviso';
import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { CampoHora } from '@shared/components/CampoHora';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Tramo } from '@shared/components/Desplazable';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { EL_PRIMER_DIA, mesDe } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { antelacionLegible, ANTELACIONES } from '@shared/services/contenido/agenda';
import { leerHora } from '@shared/services/notificaciones/programacion';

import { avisoDeLoEscrito, type CuandoEscrito } from '../use-cases/cuandoEscrito';
import { useCuando } from './cuando';
import { ElegirMinutos } from './HojasDelBosquejo';
import { MINUTOS_DE_UNA_PREDICACION } from './minutosQueSeOfrecen';

const ANOS_POR_DELANTE = 19;

export interface LoDeCuandoYDonde extends CuandoEscrito {
  readonly lugar: string;
  readonly minutos: number | null;
}

export interface PropsCuandoYDonde {
  readonly valores: LoDeCuandoYDonde;
  readonly alCambiar: (cambio: Partial<LoDeCuandoYDonde>) => void;
  /** Al dejar un campo de escribir: ya se puede guardar. */
  readonly alTerminar?: () => void;
  readonly avisos: AvisosDelFormulario;
}

type FilaAbierta = 'dia' | 'hora' | 'aviso' | 'lugar' | 'minutos';

export function CuandoYDonde({ valores, alCambiar, alTerminar, avisos }: PropsCuandoYDonde) {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const horaLegible = useHoraLegible();
  const [abierta, setAbierta] = useState<FilaAbierta | null>(null);
  const { fecha, hora, aviso, lugar, minutos } = valores;
  const ahora = new Date();
  const hoy = diaDe(ahora.toISOString());
  const cuando = useCuando(hoy);
  const horaLeida = leerHora(hora);
  const pedido = avisoDeLoEscrito(valores, ahora);
  const situacion = pedido === undefined ? null : avisos.situacionDe(pedido);

  const fila = (
    cual: FilaAbierta,
    icono: NombreIcono,
    nombre: string,
    valor: string | null,
    vacio: string,
    dentro: ReactNode,
  ) => (
    <FilaDesplegable
      key={cual}
      icono={icono}
      nombre={nombre}
      valor={valor ?? vacio}
      vacia={valor === null}
      abierta={abierta === cual}
      alAlternar={() => setAbierta(abierta === cual ? null : cual)}
    >
      {dentro}
    </FilaDesplegable>
  );

  return (
    <>
      {/* Aquí y no dentro de su fila: cerrada, nadie sabría que no va a sonar. */}
      {situacion === null && avisos.error === null ? null : (
        <Superficie relleno="md">
          <SituacionDelAviso situacion={situacion} avisos={avisos} />
        </Superficie>
      )}
      <Tramo>
        <GrupoFilas>
          {fila(
            'dia',
            'calendario',
            t('agenda.escribir.dia'),
            fecha === '' ? null : cuando({ fecha, hora: null }),
            t('predicaciones.grupos.sinFecha'),
            <>
              <Calendario
                tarjeta="sin"
                elegidos={fecha === '' ? [] : [fecha]}
                empezarEn={fecha === '' ? hoy : fecha}
                hoy={hoy}
                desde={EL_PRIMER_DIA}
                hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
                alElegir={(elegido) => {
                  alCambiar({ fecha: elegido });
                  setAbierta(null);
                  // El calendario desaparece: sin esto no se sabría si ha valido.
                  AccessibilityInfo.announceForAccessibility(legible(elegido));
                }}
              />
              {fecha === '' ? null : (
                <Boton
                  variante="texto"
                  etiqueta={t('predicaciones.formulario.quitarDia')}
                  onPress={() => {
                    // Sin día no hay a qué hora, ni de qué avisar.
                    alCambiar({ fecha: '', hora: '', aviso: null });
                    setAbierta(null);
                  }}
                />
              )}
            </>,
          )}
          {fecha === ''
            ? null
            : fila(
                'hora',
                'historial',
                t('agenda.escribir.hora'),
                hora === '' ? null : horaLeida === null ? hora : horaLegible(horaLeida),
                t('agenda.sinHora'),
                <>
                  <CampoHora
                    conAyuda
                    etiqueta={t('agenda.escribir.empieza')}
                    valor={hora}
                    alCambiar={(escrita) => alCambiar({ hora: escrita })}
                  />
                  {hora === '' ? null : (
                    <Boton
                      variante="texto"
                      etiqueta={t('agenda.sinHora')}
                      onPress={() => alCambiar({ hora: '' })}
                    />
                  )}
                </>,
              )}
          {fecha === ''
            ? null
            : fila(
                'aviso',
                'notificaciones',
                t('agenda.escribir.aviso'),
                aviso === null
                  ? null
                  : t('agenda.escribir.avisoDe', { cuando: antelacionLegible(t, aviso) }),
                t('agenda.escribir.sinAviso'),
                <>
                  <Opciones
                    opciones={[...new Set([...ANTELACIONES, aviso])].map((antes) => ({
                      valor: antes,
                      etiqueta:
                        antes === null
                          ? t('agenda.escribir.sinAviso')
                          : antelacionLegible(t, antes),
                    }))}
                    valor={aviso}
                    alElegir={(antes) => alCambiar({ aviso: antes })}
                  />
                  {aviso !== null && hora === '' ? (
                    <Texto nivel="nota" tono="secundario">
                      {t('agenda.escribir.avisoSinHora')}
                    </Texto>
                  ) : null}
                  <NotaPrivada
                    alineada="inicio"
                    texto={t('predicaciones.formulario.avisoPrivado')}
                  />
                </>,
              )}
          {fila(
            'lugar',
            'lugar',
            t('agenda.escribir.lugar'),
            lugar.trim() === '' ? null : lugar,
            t('agenda.escribir.sinLugar'),
            <CampoTexto
              etiqueta={t('agenda.escribir.lugar')}
              value={lugar}
              onChangeText={(escrito) => alCambiar({ lugar: escrito })}
              {...(alTerminar === undefined ? {} : { onBlur: alTerminar })}
              autoCapitalize="sentences"
            />,
          )}
          {fila(
            'minutos',
            'duracion',
            t('predicaciones.datos.duracion'),
            minutos === null ? null : t('contenido.minutos', { count: minutos }),
            t('predicaciones.datos.sinDuracion'),
            <ElegirMinutos
              titulo={t('predicaciones.porBloques.tiempo.pregunta')}
              minutos={minutos}
              ofrecidos={MINUTOS_DE_UNA_PREDICACION}
              sinPoner={t('predicaciones.porBloques.tiempo.sinDecidir')}
              alElegir={(cuantos) => alCambiar({ minutos: cuantos })}
            />,
          )}
        </GrupoFilas>
      </Tramo>
    </>
  );
}
