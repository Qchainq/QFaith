// Un día de un plan. Pantalla pura.
//
// El día se lee, se piensa y, si a la persona le apetece, se escribe. Las tres
// cosas en ese orden y ninguna obligatoria: **la reflexión es opcional y se
// dice**, porque una caja de texto sin más invita a pensar que hay que
// rellenarla.
//
// El botón dice «marcar como leído», no «completar»: leer no es cumplir.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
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
import { useIntento } from '@shared/errores/fallos';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  posicionDelDia,
  type DiaCompletado,
  type DiaPlan,
  type FormularioDia,
} from '../models/plan';

export interface PropsPantallaDiaPlan {
  readonly numero: number;
  /** `null` si el plan no está en el teléfono: no se sabe de cuántos es. */
  readonly totalDias: number | null;
  /** `null` si ese día ya no está en el plan. */
  readonly dia: DiaPlan | null;
  readonly leido: DiaCompletado | null;
  readonly guardando?: boolean;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioDia>;
  readonly alMarcarLeido: (reflexion: string) => Promise<void>;
  /** Corregir lo escrito en un día que ya se leyó. */
  readonly alReescribir: (reflexion: string) => Promise<void>;
  /** `null` cuando no hay a dónde ir. */
  readonly alAnterior: (() => void) | null;
  readonly alSiguiente: (() => void) | null;
  readonly alVolver: () => void;
}

/**
 * Cada día es otro formulario: quien la monta la monta de nuevo al cambiar de día.
 * Compartida, la reflexión de uno se quedaba escrita en el siguiente.
 */
export function PantallaDiaPlan({
  numero,
  totalDias,
  dia,
  leido,
  guardando = false,
  aMedias,
  alMarcarLeido,
  alReescribir,
  alAnterior,
  alSiguiente,
  alVolver,
}: PropsPantallaDiaPlan) {
  const { t } = useTranslation();
  const tema = useTema();
  const guardada = leido?.reflexion ?? '';
  const formulario = useFormulario<FormularioDia>({
    partida: { reflexion: guardada },
    // Hasta en blanco se compara con lo que haya: el día se pudo leer también en
    // otro teléfono.
    esNuevo: false,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, asentar } = formulario;
  const { reflexion } = valores;
  const { error, intentar } = useIntento();

  const yaLeido = leido !== null && leido.completadoEn !== null;
  // El plan cambió y ese día ya no está, o lo que hay escrito no se abre.
  const sinCampo = dia === null || leido?.ilegible === true;
  const posicion = posicionDelDia(numero, totalDias);

  const guardar = () =>
    intentar(async () => {
      await (yaLeido ? alReescribir : alMarcarLeido)(sinCampo ? '' : reflexion);
      // Releyendo no se sale del día: lo que se acaba de guardar pasa a ser lo que hay.
      if (!sinCampo) await asentar({ reflexion });
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={dia !== null && dia.titulo.length > 0 ? dia.titulo : t('planes.titulo')}
      alVolver={alVolver}
      sinGuardar={sinGuardar && !sinCampo}
      alDescartar={() => void descartar()}
      fallo={error}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} sinCampo={sinCampo ? reflexion : undefined} />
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
                {dia.referencias
                  .map(({ libro, capitulo, versiculoInicial, versiculoFinal }) =>
                    referenciaLegible(t, {
                      libro,
                      capitulo,
                      versiculoInicio: versiculoInicial ?? null,
                      versiculoFin: versiculoFinal ?? null,
                    }),
                  )
                  .map((lectura) => (
                    <Texto key={lectura} nivel="subtitulo" espiritual>
                      {lectura}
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
                onChangeText={(escrito) => cambiar({ reflexion: escrito })}
                multiline
                numberOfLines={5}
              />
            )}

            {yaLeido ? (
              // Releer no pide nada. El botón sale cuando hay algo que guardar.
              sinGuardar &&
              !sinCampo && (
                <Boton
                  etiqueta={t(guardando ? 'planes.marcando' : 'planes.guardarReflexion')}
                  onPress={() => void guardar()}
                  deshabilitado={guardando}
                />
              )
            ) : (
              <Boton
                etiqueta={t(guardando ? 'planes.marcando' : 'planes.marcarLeido')}
                onPress={() => void guardar()}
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
