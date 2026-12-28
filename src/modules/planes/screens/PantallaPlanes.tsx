// Planes de lectura. Pantalla pura.
//
// Tres cosas de esta pantalla son decisiones, no estética:
//
//   · **Un plan en pausa o abandonado se enseña igual de bien que uno en
//     curso.** Sin gris apagado, sin aviso, sin «retomarlo». Dejar algo a
//     medias es una decisión legítima y la pantalla no opina sobre ella.
//
//   · **Se cuenta lo leído, nunca lo que falta.** «4 días leídos» y no «26
//     días pendientes»: lo primero dice cuánto has recorrido, lo segundo te
//     compara con un ideal (invariante 12).
//
//   · **«Tu plan te espera donde lo dejaste»** aparece en los que llevan
//     tiempo parados. Es lo contrario de una racha rota, y es literalmente
//     cierto: el esquema no puede hacer avanzar un plan sin que alguien lo lea.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { posicionEnPlan, type Inscripcion, type Plan } from '../models/plan';

export interface InscripcionConPlan {
  readonly inscripcion: Inscripcion;
  readonly plan: Plan | null;
  readonly diasLeidos: number;
  /** Terminado, y sin otra vuelta empezada después. */
  readonly sePuedeRepetir: boolean;
}

export interface PropsPantallaPlanes {
  readonly mios: readonly InscripcionConPlan[];
  /** `null` mientras se está pidiendo, que no es lo mismo que vacío. */
  readonly catalogo: readonly Plan[] | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** El catálogo se pide por la red; los planes propios están en el teléfono. */
  readonly sinCatalogo?: CargaFallida | null;
  /** Aún están llegando planes de los que se siguen. */
  readonly bajando?: boolean;
  readonly cargando?: boolean;
  readonly empezando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alEmpezar: (planId: string) => void;
  readonly alRepetir: (inscripcionId: string) => void;
  readonly alAbrir: (inscripcionId: string) => void;
  readonly alCambiarEstado?: (
    inscripcionId: string,
    accion: 'pausar' | 'retomar' | 'abandonar',
  ) => void;
}

export function PantallaPlanes({
  mios,
  catalogo,
  fallo = null,
  sinCatalogo = null,
  bajando = false,
  cargando = false,
  empezando = false,
  sitio,
  alEmpezar,
  alRepetir,
  alAbrir,
  alCambiarEstado,
}: PropsPantallaPlanes) {
  const { t } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('planes.titulo')} mensajeCargando={t('comun.cargando')} />;
  }

  // Los que ya se siguen no vuelven a ofrecerse como novedad.
  const seguidos = new Set(mios.map((entrada) => entrada.inscripcion.planId));
  const porDescubrir = (catalogo ?? []).filter((plan) => !seguidos.has(plan.id));

  return (
    <PantallaBase titulo={t('planes.titulo')} fallo={fallo}>
      <Desplazable separacion="lg" sitio={sitio}>
        <Seccion titulo={t('planes.mios')}>
          {mios.length === 0 ? (
            <Texto nivel="nota" tono="secundario">
              {t('planes.sinPlanes')}
            </Texto>
          ) : (
            mios.map(({ inscripcion, plan, diasLeidos, sePuedeRepetir }) => {
              const posicion = posicionEnPlan(inscripcion, plan?.dias ?? null);
              return (
                <Superficie key={inscripcion.id} separacion="sm">
                  <Insignia
                    tinte={inscripcion.estado === 'active' ? 'acento' : 'neutro'}
                    texto={t(`planes.estado.${inscripcion.estado}`)}
                  />
                  {plan === null ? (
                    // Mientras llega no se dice nada: es un momento.
                    bajando ? null : (
                      <Texto nivel="nota" tono="secundario">
                        {t('planes.sinBajar')}
                      </Texto>
                    )
                  ) : (
                    <Texto nivel="subtitulo" espiritual>
                      {plan.titulo}
                    </Texto>
                  )}
                  {/* Lo leído, nunca lo que falta. */}
                  <Texto nivel="nota" tono="secundario">
                    {`${t(posicion.clave, posicion.valores)} · ${t('planes.leidos', {
                      count: diasLeidos,
                    })}`}
                  </Texto>
                  {(inscripcion.estado === 'paused' || inscripcion.estado === 'abandoned') && (
                    <Texto nivel="nota" tono="secundario">
                      {t('planes.teEspera')}
                    </Texto>
                  )}
                  {sePuedeRepetir && (
                    <Boton
                      variante="secundario"
                      etiqueta={empezando ? t('planes.empezando') : t('planes.volverAEmpezar')}
                      onPress={() => alRepetir(inscripcion.id)}
                      deshabilitado={empezando}
                    />
                  )}
                  {inscripcion.estado === 'completed' ? (
                    <Boton
                      variante="texto"
                      etiqueta={t('planes.verDiasLeidos')}
                      onPress={() => alAbrir(inscripcion.id)}
                    />
                  ) : (
                    <Boton
                      variante="secundario"
                      etiqueta={t('planes.continuar')}
                      onPress={() => alAbrir(inscripcion.id)}
                    />
                  )}

                  {/* Pausar y dejarlo a un lado están a la vista, no escondidos
                      tras un menú. Que cueste encontrarlos empuja a seguir por
                      inercia, y eso es justo lo contrario de acompañar. */}
                  {alCambiarEstado !== undefined && inscripcion.estado === 'active' && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                      <Boton
                        variante="texto"
                        etiqueta={t('planes.pausar')}
                        onPress={() => alCambiarEstado(inscripcion.id, 'pausar')}
                      />
                      <Boton
                        variante="texto"
                        etiqueta={t('planes.abandonar')}
                        onPress={() => alCambiarEstado(inscripcion.id, 'abandonar')}
                      />
                    </View>
                  )}

                  {alCambiarEstado !== undefined &&
                    (inscripcion.estado === 'paused' || inscripcion.estado === 'abandoned') && (
                      <Boton
                        variante="texto"
                        etiqueta={t('planes.retomar')}
                        onPress={() => alCambiarEstado(inscripcion.id, 'retomar')}
                      />
                    )}
                </Superficie>
              );
            })
          )}
        </Seccion>

        <Seccion titulo={t('planes.descubrir')}>
          {sinCatalogo !== null ? (
            <AvisoDeCarga carga={sinCatalogo} />
          ) : catalogo === null ? (
            <Texto nivel="nota" tono="secundario">
              {t('comun.cargando')}
            </Texto>
          ) : porDescubrir.length === 0 ? (
            <EstadoVacio
              icono="planes"
              tinte="oliva"
              mensaje={t(catalogo.length === 0 ? 'planes.sinCatalogo' : 'planes.todosSeguidos')}
            />
          ) : (
            porDescubrir.map((plan) => (
              <Superficie key={plan.id} separacion="sm">
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
                  <Insignia texto={t('planes.duracion', { dias: plan.dias })} />
                  {plan.esDePago && <Insignia tinte="dorado" texto={t('planes.dePago')} />}
                </View>
                <Texto nivel="subtitulo" espiritual>
                  {plan.titulo}
                </Texto>
                {plan.descripcion.length > 0 && (
                  <Texto nivel="nota" tono="secundario">
                    {plan.descripcion}
                  </Texto>
                )}
                <Boton
                  variante="secundario"
                  etiqueta={empezando ? t('planes.empezando') : t('planes.empezar')}
                  onPress={() => alEmpezar(plan.id)}
                  deshabilitado={empezando}
                />
              </Superficie>
            ))
          )}
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
