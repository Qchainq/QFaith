// Segunda parada: mirar el pasaje despacio. Observa, entiende, aplica, y los apuntes.
//
// Las preguntas ayudan a pensar. Ninguna es obligatoria y no se cuenta cuántas quedan.
import { useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';

import { useLetraAlLeer } from '@modules/biblia/hooks/useLetraAlLeer';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { enumerar } from '@shared/i18n/enumerar';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

import type { PropsDeParada } from '../components/deParada';
import { HojaDelPasaje, SIN_LEER, type PorDondeSeLee } from '../components/HojaDelPasaje';
import { MarcoDeParada } from '../components/MarcoDeParada';
import { PreguntaQueSeAbre } from '../components/PreguntaQueSeAbre';
import { useParteDelTaller } from '../hooks/useParteDelTaller';
import {
  estaEnLosApuntes,
  ETAPAS_DEL_ESTUDIO,
  llevarALosApuntes,
  PREGUNTAS_DEL_ESTUDIO,
  responder,
  respuestaA,
  sacarDeLosApuntes,
  type Pregunta,
} from '../use-cases/estudio';
import { textoParaLosApuntes } from '../use-cases/loQueYaTienes';

export interface PropsPantallaEstudio extends PropsDeParada {
  /** Por dónde se iba leyendo, para seguir ahí al volver. */
  readonly porDondeSeLee?: RefObject<PorDondeSeLee>;
}

export function PantallaEstudio({
  predicacion,
  alTocar,
  alLeer,
  alIr,
  alVolver,
  porDondeSeLee,
}: PropsPantallaEstudio) {
  const { t, i18n } = useTranslation();
  const [letra] = useLetraAlLeer();
  const parte = useParteDelTaller(predicacion, 'estudio');
  const {
    valores: { estudio },
    cambiar,
    asentar,
  } = parte;
  const [abierta, setAbierta] = useState<Pregunta | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const aqui = useRef(SIN_LEER());
  const { pasajes } = predicacion;
  const citas = enumerar(
    pasajes.map((uno) => referenciaLegible(t, uno)),
    i18n.language,
  );
  const leer = (): void => setLeyendo(true);
  const paraLosApuntes = (pasaje: Referencia, texto: string): string =>
    textoParaLosApuntes(t, { texto, pasaje });
  const alternar = (versiculo: Referencia, texto: string): void => {
    const suyo = paraLosApuntes(versiculo, texto);
    cambiar(({ estudio: antes }) => ({
      estudio: (estaEnLosApuntes(antes, suyo) ? sacarDeLosApuntes : llevarALosApuntes)(antes, suyo),
    }));
    void asentar();
  };

  return (
    <MarcoDeParada
      parada="estudio"
      predicacion={predicacion}
      guardado={parte}
      alTocar={alTocar}
      alIr={alIr}
      alVolver={alVolver}
      // Más abajo, con una pregunta abierta, la fila de arriba ya no se ve.
      botones={
        pasajes.length === 0 || leyendo
          ? []
          : [{ icono: 'biblia', etiqueta: t('predicaciones.pasaje.leerlo'), alPulsar: leer }]
      }
      compartido={leyendo}
      {...(leyendo && pasajes.length > 0
        ? {
            pie: (
              <HojaDelPasaje
                pasajes={pasajes}
                letra={letra}
                porDonde={porDondeSeLee ?? aqui}
                estaEnLosApuntes={(versiculo, texto) =>
                  estaEnLosApuntes(estudio, paraLosApuntes(versiculo, texto))
                }
                alTocar={alternar}
                alLeer={alLeer}
                alCerrar={() => setLeyendo(false)}
              />
            ),
          }
        : {})}
    >
      {(seguir) => (
        <Desplazable separacion="lg">
          <GrupoFilas>
            {pasajes.length === 0 ? (
              <Fila
                icono="biblia"
                tinte="azul"
                titulo={t('predicaciones.pasaje.elegir')}
                alPulsar={() => {
                  void asentar().then((aSalvo) => {
                    if (aSalvo) alIr('pasaje');
                  });
                }}
              />
            ) : (
              <Fila
                icono="biblia"
                tinte="azul"
                titulo={citas}
                detalle={t('predicaciones.pasaje.leerAqui')}
                alPulsar={leer}
              />
            )}
          </GrupoFilas>
          {ETAPAS_DEL_ESTUDIO.map((etapa) => (
            <Tramo key={etapa}>
              <Seccion
                titulo={t(`predicaciones.estudio.etapas.${etapa}.titulo`)}
                descripcion={t(`predicaciones.estudio.etapas.${etapa}.ayuda`)}
              >
                {/* Otro tramo: la pregunta sabe dónde está de su tarjeta, que va tras el título. */}
                <Tramo>
                  <GrupoFilas>
                    {PREGUNTAS_DEL_ESTUDIO[etapa].map((pregunta) => (
                      <PreguntaQueSeAbre
                        key={pregunta}
                        pregunta={t(`predicaciones.estudio.preguntas.${pregunta}`)}
                        texto={respuestaA(estudio, pregunta)}
                        abierta={abierta === pregunta}
                        alAlternar={() => setAbierta(abierta === pregunta ? null : pregunta)}
                        alEscribir={(texto) =>
                          cambiar(({ estudio: suyo }) => ({
                            estudio: responder(suyo, pregunta, texto),
                          }))
                        }
                        alTerminar={() => void asentar()}
                      />
                    ))}
                  </GrupoFilas>
                </Tramo>
              </Seccion>
            </Tramo>
          ))}
          <Seccion
            titulo={t('predicaciones.estudio.apuntes.titulo')}
            descripcion={t('predicaciones.estudio.apuntes.ayuda')}
          >
            <Superficie>
              <CampoTexto
                enLaHoja="detalle"
                etiqueta={t('predicaciones.estudio.apuntes.titulo')}
                placeholder={t('predicaciones.estudio.escribe')}
                value={estudio.apuntes}
                onChangeText={(apuntes) =>
                  cambiar(({ estudio: suyo }) => ({ estudio: { ...suyo, apuntes } }))
                }
                onBlur={() => void asentar()}
                multiline
                lineas={6}
                autoCapitalize="sentences"
              />
            </Superficie>
          </Seccion>
          {seguir}
        </Desplazable>
      )}
    </MarcoDeParada>
  );
}
