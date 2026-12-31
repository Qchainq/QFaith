// Una por dentro: el camino de la hoja en blanco al púlpito, con lo que ya hay en cada
// parada. Se entra por cualquiera.
//
// Donde no hay nada se dice para qué sirve, y no que falte (invariante 12).
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';

import { CaminoDelTaller } from '../components/CaminoDelTaller';
import { useCuando } from '../components/cuando';
import { useDiaDeUnPaso } from '../components/diaDeUnPaso';
import { HojaDeCompartir } from '../components/HojaDeCompartir';
import { LaUltimaVez } from '../components/LaUltimaVez';
import type { ParteDelTaller, Predicacion } from '../models/predicacion';
import { laUltimaVez, seQuedoSinContar } from '../use-cases/despues';
import { cuandoSeDio, vecesDe } from '../use-cases/gestionPredicaciones';
import type { Parada } from '../use-cases/paradas';
import { partesParaDar } from '../use-cases/pulpito';
import { pasosConDia } from '../use-cases/taller';

export interface PropsPantallaTaller {
  readonly predicacion: Predicacion;
  readonly ahora: Date;
  /** Algo que decir nada más abrirla: se acaba de sacar de otra, y se parecen mucho. */
  readonly recienSacada?: boolean;
  /** Se ha traído lo que se dejó escrito en el formulario de antes. */
  readonly recuperado?: boolean;
  /** Dónde hay algo escrito que no se pudo guardar. */
  readonly sinGuardar?: ParteDelTaller | undefined;
  /** Mientras se copia o se elimina. */
  readonly trabajando?: boolean;
  /** El tiempo apartado para prepararla, o la oferta de apartarlo. */
  readonly tiempo?: ReactNode;
  /** Los ratos que le quedan apartados en la agenda: al eliminarla se pregunta por ellos. */
  readonly ratos?: number;
  readonly alIr: (parada: Parada) => void;
  readonly alCambiarDatos: () => void;
  readonly alVerPasos: () => void;
  readonly alVerSerie: () => void;
  readonly alPredicar: () => void;
  readonly alLeerSeguido: () => void;
  /** «¿Cómo fue?», y las veces que se ha dado. */
  readonly alContar: () => void;
  readonly alUsarOtraVez: () => Promise<void>;
  readonly alEliminar: (conSusRatos: boolean) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaTaller({
  predicacion,
  ahora,
  recienSacada = false,
  recuperado = false,
  sinGuardar,
  trabajando = false,
  tiempo,
  ratos = 0,
  alIr,
  alCambiarDatos,
  alVerPasos,
  alVerSerie,
  alPredicar,
  alLeerSeguido,
  alContar,
  alUsarOtraVez,
  alEliminar,
  alVolver,
}: PropsPantallaTaller) {
  const { t } = useTranslation();
  const { titulo, clase, fecha, minutos, lugar, serie } = predicacion;
  const hoy = diaDe(ahora.toISOString());
  // Ya dada, el día que se dio, que puede no ser el que tuviera puesto.
  const dadaEl = cuandoSeDio(predicacion, ahora);
  const dada = dadaEl !== null;
  const cuando = useCuando(hoy)(dadaEl ?? predicacion);
  const diaDeUnPaso = useDiaDeUnPaso(hoy);
  const { error, intentar } = useIntento();
  const [hoja, setHoja] = useState<'eliminar' | 'compartir' | null>(null);

  const veces = vecesDe(predicacion, ahora);
  const sinContar = seQuedoSinContar(predicacion, ahora);
  const ultima = laUltimaVez(predicacion, ahora);
  const sePuedeDar = partesParaDar(predicacion).length > 0;
  const esHoy = fecha === hoy && !dada && sePuedeDar;
  const darla = t(`predicaciones.pulpito.darla.${clase}`);
  const siguiente = pasosConDia(predicacion).find(({ hecho }) => !hecho);
  const suDia = siguiente === undefined ? null : diaDeUnPaso(siguiente);

  const eliminar = (conSusRatos: boolean): void =>
    void intentar(() => alEliminar(conSusRatos), 'errores.eliminar').then((bien) => {
      // La hoja taparía el aviso.
      if (!bien) setHoja(null);
    });
  const usarOtraVez = (): void => {
    if (!trabajando) void intentar(alUsarOtraVez, 'errores.cambio');
  };

  return (
    <PantallaBase
      titulo={titulo}
      descripcion={[
        cuando ?? t('predicaciones.grupos.sinFecha'),
        lugar.trim(),
        // Con un espacio que no se parte: «25» en un renglón y «min» en otro no se entiende.
        minutos === null ? '' : t('contenido.minutos', { count: minutos }).replace(/ /g, '\u00A0'),
      ]
        .filter((parte) => parte !== '')
        .join('\u00A0· ')}
      alVolver={alVolver}
      volverInactivo={trabajando}
      fallo={error}
      botones={[
        {
          icono: 'editar',
          etiqueta: t('predicaciones.datos.titulo'),
          alPulsar: alCambiarDatos,
          inactivo: trabajando,
        },
      ]}
      menu={[
        ...(sePuedeDar
          ? [
              {
                icono: 'lectura' as const,
                etiqueta: t('predicaciones.bosquejo.leerSeguido'),
                alPulsar: alLeerSeguido,
              },
              {
                icono: 'compartir' as const,
                etiqueta: t('predicaciones.compartir.accion'),
                alPulsar: () => setHoja('compartir'),
              },
            ]
          : []),
        {
          icono: 'repetir',
          etiqueta: t('predicaciones.otraVez.accion'),
          alPulsar: usarOtraVez,
        },
        {
          icono: 'papelera',
          etiqueta: t('predicaciones.eliminar.accion'),
          destructivo: true,
          alPulsar: () => setHoja('eliminar'),
        },
      ]}
      sinPestanas={hoja !== null}
      pie={
        hoja === 'compartir' ? (
          <HojaDeCompartir predicacion={predicacion} alCerrar={() => setHoja(null)} />
        ) : hoja === 'eliminar' ? (
          <HojaInferior
            titulo={t('predicaciones.eliminar.pregunta')}
            alCerrar={() => {
              if (!trabajando) setHoja(null);
            }}
          >
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('predicaciones.eliminar.ayuda')}
            </Texto>
            {ratos === 0 ? null : (
              <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
                {t('predicaciones.preparar.alEliminar', { count: ratos })}
              </Texto>
            )}
            <Boton
              variante="secundario"
              destructivo
              etiqueta={t(
                ratos === 0
                  ? 'predicaciones.eliminar.accion'
                  : 'predicaciones.preparar.eliminarCon',
                { count: ratos },
              )}
              cargando={trabajando}
              onPress={() => eliminar(ratos > 0)}
            />
            {ratos === 0 ? null : (
              <Boton
                variante="secundario"
                destructivo
                etiqueta={t('predicaciones.preparar.eliminarSolo')}
                deshabilitado={trabajando}
                onPress={() => eliminar(false)}
              />
            )}
          </HojaInferior>
        ) : undefined
      }
    >
      <Desplazable separacion="lg">
        {recienSacada ? <Aviso clase="hecho" texto={t('predicaciones.otraVez.hecha')} /> : null}
        {recuperado ? <Aviso texto={t('predicaciones.taller.recuperado')} /> : null}
        {sinGuardar === undefined ? null : (
          <Aviso texto={t('predicaciones.camino.sinGuardar')}>
            <Boton
              variante="texto"
              compacto
              estilo={{ alignSelf: 'flex-start' }}
              etiqueta={t('predicaciones.camino.verSinGuardar')}
              onPress={() => {
                if (sinGuardar === 'datos') alCambiarDatos();
                else if (sinGuardar === 'pasos') alVerPasos();
                else if (sinGuardar === 'veces') alContar();
                else alIr(sinGuardar);
              }}
            />
          </Aviso>
        )}
        {sinContar ? (
          <TarjetaDestacada
            titulo={t('predicaciones.camino.comoFue')}
            detalle={t('predicaciones.camino.comoFueAyuda')}
            alPulsar={alContar}
          />
        ) : esHoy ? (
          <TarjetaDestacada
            titulo={darla}
            detalle={t('predicaciones.camino.esHoy')}
            alPulsar={alPredicar}
          />
        ) : null}

        {ultima === null ? null : <LaUltimaVez vez={ultima} previstos={minutos} hoy={hoy} />}

        {tiempo}

        <CaminoDelTaller
          predicacion={predicacion}
          hoy={hoy}
          // Una sola cosa llama la atención en la pantalla: ya lo hace la tarjeta de arriba.
          sinProponer={sinContar || esHoy || dada}
          alIr={alIr}
          darla={darla}
          {...(sePuedeDar ? { alPredicar } : {})}
        />

        <Seccion titulo={t('predicaciones.camino.ademas')}>
          <GrupoFilas>
            <Fila
              icono="tarea"
              tinte="azul"
              titulo={t('predicaciones.pasos.tuyos')}
              detalle={
                siguiente === undefined
                  ? t('predicaciones.pasos.ayuda')
                  : suDia === null
                    ? t('predicaciones.pasos.siguiente', { paso: siguiente.texto })
                    : t('predicaciones.pasos.siguienteCon', { paso: siguiente.texto, dia: suDia })
              }
              alPulsar={alVerPasos}
            />
            {serie.trim() === '' ? null : (
              <Fila
                icono="organizar"
                tinte="azul"
                titulo={t('predicaciones.serie.deCual', { serie: serie.trim() })}
                alPulsar={alVerSerie}
              />
            )}
            {veces.length === 0 || sinContar ? null : (
              <Fila
                icono="historial"
                tinte="azul"
                titulo={t('predicaciones.camino.veces', { count: veces.length })}
                detalle={t('predicaciones.camino.vecesAyuda')}
                alPulsar={alContar}
              />
            )}
            {dada ? (
              <Fila
                icono="repetir"
                tinte="azul"
                titulo={t('predicaciones.otraVez.accion')}
                detalle={t('predicaciones.otraVez.ayuda')}
                deshabilitada={trabajando}
                alPulsar={usarOtraVez}
              />
            ) : null}
          </GrupoFilas>
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
