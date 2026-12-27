// Un día de un plan. Pantalla pura.
//
// El día se lee, se piensa y, si a la persona le apetece, se escribe. Las tres
// cosas en ese orden y ninguna obligatoria: **la reflexión es opcional y se
// dice**, porque una caja de texto sin más invita a pensar que hay que
// rellenarla.
//
// El botón dice «marcar como leído», no «completar»: leer no es cumplir.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { posicionDelDia, type DiaCompletado, type DiaPlan } from '../models/plan';

export interface PropsPantallaDiaPlan {
  readonly numero: number;
  /** `null` si el plan no está en el teléfono: no se sabe de cuántos es. */
  readonly totalDias: number | null;
  /** `null` si ese día ya no está en el plan. */
  readonly dia: DiaPlan | null;
  readonly leido: DiaCompletado | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  readonly guardando?: boolean;
  readonly alMarcarLeido: (reflexion: string) => void;
  /** Corregir lo escrito en un día que ya se leyó. */
  readonly alReescribir: (reflexion: string) => void;
  /** `null` cuando no hay a dónde ir. */
  readonly alAnterior: (() => void) | null;
  readonly alSiguiente: (() => void) | null;
  readonly alVolver: () => void;
}

export function PantallaDiaPlan({ cargando = false, ...resto }: PropsPantallaDiaPlan) {
  const { t } = useTranslation();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('planes.titulo')}
        mensajeCargando={t('comun.cargando')}
        alVolver={resto.alVolver}
      />
    );
  }

  // Cada día es otro formulario: compartido, la reflexión de uno se quedaba
  // escrita en el siguiente.
  return <DiaAbierto key={resto.numero} {...resto} />;
}

/**
 * Aparte para que el campo nazca cuando ya se sabe qué se escribió: antes nacía
 * vacío, y volver a guardar borraba la reflexión.
 */
function DiaAbierto({
  numero,
  totalDias,
  dia,
  fallo = null,
  leido,
  guardando = false,
  alMarcarLeido,
  alReescribir,
  alAnterior,
  alSiguiente,
  alVolver,
}: Omit<PropsPantallaDiaPlan, 'cargando'>) {
  const { t } = useTranslation();
  const tema = useTema();
  const guardada = leido?.reflexion ?? '';
  const [reflexion, setReflexion] = useState(guardada);

  const yaLeido = leido !== null && leido.completadoEn !== null;
  const cambiada = reflexion !== guardada;
  const posicion = posicionDelDia(numero, totalDias);

  return (
    <PantallaBase
      titulo={dia !== null && dia.titulo.length > 0 ? dia.titulo : t('planes.titulo')}
      alVolver={alVolver}
      sinGuardar={cambiada}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: tema.espaciado.sm,
          }}
        >
          <Texto nivel="nota" tono="secundario">
            {t(posicion.clave, posicion.valores)}
          </Texto>
          {yaLeido && <Insignia tinte="oliva" texto={t('planes.leido')} />}
        </View>

        {dia === null ? (
          // El plan cambió y ese día ya no está. Lo que se escribió, sí.
          <>
            <ErrorDePantalla mensaje={t('planes.sinDia')} />
            {guardada.length > 0 && (
              <Seccion titulo={t('planes.loQueEscribiste')}>
                <Texto>{guardada}</Texto>
              </Seccion>
            )}
          </>
        ) : (
          <>
            {dia.referencias.length > 0 && (
              <Superficie separacion="xs">
                <Texto nivel="etiqueta" tono="secundario">
                  {t(yaLeido ? 'planes.lecturaDelDia' : 'planes.pasajes')}
                </Texto>
                {dia.referencias.map((referencia) => (
                  <Texto
                    key={`${referencia.libro}-${referencia.capitulo}`}
                    nivel="subtitulo"
                    espiritual
                  >
                    {referencia.versiculoInicial === undefined
                      ? `${referencia.libro} ${referencia.capitulo}`
                      : `${referencia.libro} ${referencia.capitulo}:${referencia.versiculoInicial}` +
                        (referencia.versiculoFinal === undefined
                          ? ''
                          : `-${referencia.versiculoFinal}`)}
                  </Texto>
                ))}
              </Superficie>
            )}

            {dia.contenido.length > 0 && <Texto>{dia.contenido}</Texto>}

            {dia.preguntas.length > 0 && (
              <Seccion titulo={t('planes.preguntas')}>
                {dia.preguntas.map((pregunta) => (
                  <PunteoDorado key={pregunta}>
                    <Texto tono="secundario">{pregunta}</Texto>
                  </PunteoDorado>
                ))}
              </Seccion>
            )}

            {leido?.ilegible === true ? (
              // Sin campo: guardar aquí borraría lo que hay.
              <Aviso texto={t('planes.ilegible')} />
            ) : (
              // La etiqueta dice «opcional». Sin eso, la caja sola se lee como
              // deber.
              <CampoTexto
                etiqueta={t(yaLeido ? 'planes.loQueEscribiste' : 'planes.reflexion')}
                value={reflexion}
                onChangeText={setReflexion}
                multiline
                numberOfLines={5}
              />
            )}

            {yaLeido ? (
              // Releer no pide nada. El botón sale cuando hay algo que guardar.
              cambiada && (
                <Boton
                  etiqueta={t(guardando ? 'planes.marcando' : 'planes.guardarReflexion')}
                  onPress={() => alReescribir(reflexion)}
                  deshabilitado={guardando}
                />
              )
            ) : (
              <Boton
                etiqueta={t(guardando ? 'planes.marcando' : 'planes.marcarLeido')}
                onPress={() => alMarcarLeido(reflexion)}
                deshabilitado={guardando}
              />
            )}
          </>
        )}

        {(alAnterior !== null || alSiguiente !== null) && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
            {alAnterior !== null && (
              <BotonDeSalida
                variante="secundario"
                etiqueta={t('planes.diaAnterior')}
                onPress={alAnterior}
                estilo={{ flexGrow: 1 }}
              />
            )}
            {alSiguiente !== null && (
              <BotonDeSalida
                variante="secundario"
                etiqueta={t('planes.diaSiguiente')}
                onPress={alSiguiente}
                estilo={{ flexGrow: 1 }}
              />
            )}
          </View>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
