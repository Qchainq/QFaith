// Un día de un plan. Pantalla pura.
//
// El día se lee, se piensa y, si a la persona le apetece, se escribe. Las tres cosas en
// ese orden y ninguna obligatoria: lo que se escribe es opcional y se dice, porque una
// caja de texto sin más parece un deber.
//
// El botón dice «marcar como leído», no «completar»: leer no es cumplir.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FilasDePasajes } from '@modules/biblia/components/FilasDePasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  comoReferencia,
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
  /** Cuántos días del plan quedan ya atrás. */
  readonly leidos: number;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioDia>;
  readonly alMarcarLeido: (reflexion: string) => Promise<void>;
  /** El día por el que se va ya no está en el plan. `null` si no es el caso. */
  readonly sinSuDia: {
    /** El siguiente que hay. `null`: no queda ninguno y el plan se termina. */
    readonly siguiente: number | null;
    readonly alSeguir: () => Promise<void>;
  } | null;
  /** Corregir lo escrito en un día que ya se leyó. */
  readonly alReescribir: (reflexion: string) => Promise<void>;
  /** `null` cuando no hay a dónde ir. */
  readonly alAnterior: (() => void) | null;
  readonly alSiguiente: (() => void) | null;
  readonly alVolver: () => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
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
  leidos,
  aMedias,
  alMarcarLeido,
  sinSuDia,
  alReescribir,
  alAnterior,
  alSiguiente,
  alVolver,
  alLeer,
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
  const { error, enMarcha, intentar } = useIntento();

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

  const seguir = () =>
    intentar(async () => {
      await sinSuDia?.alSeguir();
    }, 'errores.guardar');

  const boton = !yaLeido
    ? dia === null
      ? null
      : 'planes.marcarLeido'
    : // Releer no pide nada. El botón sale cuando hay algo que guardar.
      sinGuardar && !sinCampo
      ? 'planes.guardarReflexion'
      : null;

  return (
    <PantallaBase
      titulo={dia !== null && dia.titulo.length > 0 ? dia.titulo : t('planes.titulo')}
      descripcion={[
        t(posicion.clave, posicion.valores),
        ...(yaLeido ? [t('planes.leido')] : []),
      ].join(' · ')}
      bajoElTitulo={
        totalDias === null ? undefined : (
          <Tramos
            etiqueta={t(posicion.clave, posicion.valores)}
            total={totalDias}
            hechos={leidos}
            actual={numero}
          />
        )
      }
      alVolver={alVolver}
      sinGuardar={sinGuardar && !sinCampo}
      alDescartar={() => void descartar()}
      fallo={error}
      sinPestanas
      sinArco
      pie={
        sinSuDia !== null ? (
          <Boton
            etiqueta={
              sinSuDia.siguiente === null
                ? t('planes.terminarElPlan')
                : t('planes.seguirConElDia', { dia: sinSuDia.siguiente })
            }
            onPress={() => void seguir()}
            cargando={enMarcha}
          />
        ) : boton === null ? undefined : (
          <Boton etiqueta={t(boton)} onPress={() => void guardar()} cargando={enMarcha} />
        )
      }
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} sinCampo={sinCampo ? reflexion : undefined} />

        {dia === null ? (
          // El plan cambió y ese día ya no está. Lo que se escribió, sí.
          <>
            <ErrorDePantalla
              mensaje={t(
                sinSuDia !== null && sinSuDia.siguiente === null
                  ? 'planes.sinMasDias'
                  : 'planes.sinDia',
              )}
            />
            {guardada.length > 0 && (
              <Seccion titulo={t('planes.loQueEscribiste')}>
                <Texto>{guardada}</Texto>
              </Seccion>
            )}
          </>
        ) : (
          <>
            {dia.referencias.length > 0 && (
              <FilasDePasajes
                pasajes={dia.referencias.map(comoReferencia)}
                detalle={t(yaLeido ? 'planes.lecturaDelDia' : 'planes.pasajes')}
                alLeer={alLeer}
              />
            )}

            {dia.contenido.length > 0 && (
              <Texto nivel="lectura" serif>
                {dia.contenido}
              </Texto>
            )}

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
              <View style={{ gap: tema.espaciado.md }}>
                <CampoTexto
                  etiqueta={t(yaLeido ? 'planes.loQueEscribiste' : 'planes.reflexion')}
                  opcional={!yaLeido}
                  value={reflexion}
                  onChangeText={(escrito) => cambiar({ reflexion: escrito })}
                  multiline
                  numberOfLines={5}
                />
                <NotaPrivada alineada="inicio" texto={t('planes.soloTu')} />
              </View>
            )}
          </>
        )}

        {alAnterior === null && alSiguiente === null ? null : (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: tema.espaciado.sm,
            }}
          >
            {alAnterior === null ? (
              <View />
            ) : (
              <BotonDeSalida
                variante="secundario"
                compacto
                icono="volver"
                etiqueta={t('planes.diaAnterior')}
                onPress={alAnterior}
              />
            )}
            {alSiguiente === null ? null : (
              <BotonDeSalida
                variante="secundario"
                compacto
                iconoFinal="seguir"
                etiqueta={t('planes.diaSiguiente')}
                onPress={alSiguiente}
              />
            )}
          </View>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
