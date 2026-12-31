// Un camino que ya terminó, para releerlo. Pantalla pura.
//
// Tranquila, como al cerrar un cuaderno: de cuándo a cuándo, por dónde se pasó y qué dejó. No
// cuenta cuánto duró ni cuánto se logró.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { ALTO_DE_SENDERO, Sendero } from '@shared/components/dibujos/Sendero';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Insignia } from '@shared/components/Insignia';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Proceso } from '../models/registros';
import { etapasDelCamino } from '../use-cases/enElCamino';
import { MandarPalabras } from './MandarPalabras';

/** Lo que deja el sol para el título, en un teléfono de los estrechos. */
const LIBRE = 244;

export interface PropsCaminoTerminado {
  readonly nombre: string;
  readonly proceso: Proceso;
  /** Hay otro en marcha: este ya no se reabre, y no hace falta empezar otro. */
  readonly hayOtro: boolean;
  /** Participa, y ve estas palabras en su aplicación. */
  readonly lasVe: boolean;
  readonly trabajando: boolean;
  readonly fallo: string | null;
  readonly sitio?: Sitio;
  readonly alCerrar: () => void;
  readonly alReabrir: () => void;
  readonly alEmpezarOtro: () => void;
  readonly alVolver: () => void;
}

export function CaminoTerminado({
  nombre,
  proceso,
  hayOtro,
  lasVe,
  trabajando,
  fallo,
  sitio,
  alCerrar,
  alReabrir,
  alEmpezarOtro,
  alVolver,
}: PropsCaminoTerminado) {
  const { t } = useTranslation();
  const { espaciado, escena } = useTema();
  const { width } = useWindowDimensions();
  const legible = useFechaLegible();
  const { inicio, puntoDePartida, objetivos, temas, cierre } = proceso;
  const etapas = etapasDelCamino(proceso);
  const logrados = objetivos.filter(({ estado }) => estado === 'logrado');
  const hablados = temas.filter(({ hasta }) => hasta !== null);

  return (
    <PantallaBase
      titulo={t('acompanamiento.proceso.terminado.titulo')}
      alVolver={alVolver}
      fallo={fallo}
      dibujo={{
        alto: ALTO_DE_SENDERO,
        pintado: <Sendero ancho={width} />,
        libre: LIBRE,
        tono: 'marino',
        color: escena.sendero.cielo.colores[0],
      }}
      {...(cierre === null
        ? {}
        : {
            botones: [
              {
                icono: 'editar' as const,
                etiqueta: t('acompanamiento.proceso.cierre.corregir'),
                alPulsar: alCerrar,
              },
            ],
          })}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        <View style={{ gap: espaciado.sm }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {t('acompanamiento.proceso.terminado.con', { nombre })}
          </Texto>
          <Texto tono="secundario">
            {cierre === null
              ? t('acompanamiento.proceso.terminado.sinCerrar', { desde: legible(inicio) })
              : inicio === cierre.dia
                ? t('calendario.eseDia', { dia: legible(inicio) })
                : t('acompanamiento.proceso.terminado.fechas', {
                    desde: legible(inicio),
                    hasta: legible(cierre.dia),
                  })}
          </Texto>
          {cierre === null ? null : (
            <Insignia tinte="arcilla" texto={t(`acompanamiento.cierres.${cierre.motivo}`)} />
          )}
        </View>

        {cierre === null ? (
          <Boton etiqueta={t('acompanamiento.proceso.terminado.cerrarlo')} onPress={alCerrar} />
        ) : null}

        {cierre === null || cierre.palabras === '' ? null : (
          <Seccion titulo={t('acompanamiento.proceso.terminado.palabras', { nombre })}>
            <Superficie separacion="md">
              <PunteoDorado>
                <Texto serif selectable>
                  {cierre.palabras}
                </Texto>
              </PunteoDorado>
              {lasVe ? (
                <Texto nivel="nota" tono="secundario">
                  {t('acompanamiento.proceso.terminado.lasVe', { nombre })}
                </Texto>
              ) : (
                <MandarPalabras texto={cierre.palabras} />
              )}
            </Superficie>
          </Seccion>
        )}

        {cierre === null || cierre.balance === '' ? null : (
          <Seccion titulo={t('acompanamiento.proceso.terminado.balance')}>
            <Superficie separacion="md">
              <Texto serif selectable>
                {cierre.balance}
              </Texto>
              <NotaPrivada
                alineada="inicio"
                texto={t('acompanamiento.proceso.terminado.soloTuyo')}
              />
            </Superficie>
          </Seccion>
        )}

        {logrados.length === 0 ? null : (
          <Seccion titulo={t('acompanamiento.proceso.terminado.logrados')}>
            <GrupoFilas>
              {logrados.map(({ id, texto, logradoEl }) => (
                <Fila
                  key={id}
                  icono="amanecer"
                  tinte="dorado"
                  titulo={texto}
                  {...(logradoEl === null ? {} : { detalle: legible(logradoEl) })}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}

        {etapas.length === 0 ? null : (
          <Seccion titulo={t('acompanamiento.proceso.terminado.etapas')}>
            <GrupoFilas>
              {etapas.map(({ etapa, dia }) => (
                <Fila
                  key={`${etapa} ${dia}`}
                  titulo={t(`acompanamiento.etapas.${etapa}.nombre`)}
                  detalle={t('acompanamiento.proceso.terminado.desde', { dia: legible(dia) })}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}

        {hablados.length === 0 ? null : (
          <Seccion titulo={t('acompanamiento.proceso.terminado.temas')}>
            <Superficie>
              <Texto>{hablados.map(({ texto }) => texto).join(' · ')}</Texto>
            </Superficie>
          </Seccion>
        )}

        {puntoDePartida === '' ? null : (
          <Seccion titulo={t('acompanamiento.proceso.terminado.partida')}>
            <Superficie>
              <Texto serif selectable>
                {puntoDePartida}
              </Texto>
            </Superficie>
          </Seccion>
        )}

        {hayOtro || cierre === null ? null : (
          <Tramo style={{ gap: espaciado.sm }}>
            <Boton
              variante="secundario"
              etiqueta={t('acompanamiento.proceso.terminado.otro')}
              deshabilitado={trabajando}
              onPress={alEmpezarOtro}
            />
            <Boton
              variante="texto"
              etiqueta={t('acompanamiento.proceso.terminado.reabrir')}
              deshabilitado={trabajando}
              onPress={alReabrir}
            />
          </Tramo>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
