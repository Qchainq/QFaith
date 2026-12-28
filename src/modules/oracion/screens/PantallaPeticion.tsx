// Escribir, editar y acompañar una petición.
//
// Las tres acciones de estado —responder, archivar, reactivar— están aquí y
// no en la lista a propósito: son decisiones sobre algo concreto que la
// persona está mirando, no gestos rápidos que se puedan hacer sin querer.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useAnotarQueHayAdjuntos,
  type AdjuntosDelFormulario,
} from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { SeccionPasajes } from '@modules/biblia/components/SeccionPasajes';
import { pasajesAlGuardar } from '@modules/biblia/use-cases/enlazarPasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { SeccionAviso } from '@modules/notificaciones/components/SeccionAviso';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { avisoParaGuardar, comoSeEscribe } from '@modules/notificaciones/models/aviso';
import { pedidoDeOracion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento, type CargaFallida } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { Referencia } from '@shared/services/contenido/referencia';

import {
  CATEGORIAS_PETICION,
  type BorradorPeticion,
  type AvancePeticion,
  type CategoriaPeticion,
  type EstadoPeticion,
  type FormularioPeticion,
  type Peticion,
} from '../models/peticion';

export interface PropsPantallaPeticion {
  readonly peticion?: Peticion;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioPeticion>;
  /** Sus fotos y archivos, que se guardan aparte. */
  readonly adjuntos?: AdjuntosDelFormulario;
  /** Lo que hace falta para poder recordársela. */
  readonly avisos?: AvisosDelFormulario;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorPeticion) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alCambiarEstado?: (estado: EstadoPeticion) => Promise<void>;
  readonly alEliminar?: (id: string) => Promise<void>;
  /** Abre lo de mandarle una copia a alguien. Desde ahí se elige a quién. */
  readonly alCompartir?: () => void;
  /** Lo que lleva al Memorial. Solo se enseña si está respondida. */
  readonly recuerdo?: ReactNode;
  /**
   * Recorrido anotado de la petición.
   *
   * Es lo que después da sentido a un memorial: sin los avances, una oración
   * respondida es un interruptor; con ellos, es una historia.
   */
  readonly avances?: readonly AvancePeticion[];
  readonly sinAvances?: CargaFallida | null;
  readonly alAnotarAvance?: (texto: string) => Promise<void>;
  readonly anotando?: boolean;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

const separarPersonas = (texto: string): string[] =>
  texto
    .split(',')
    .map((persona) => persona.trim())
    .filter((persona) => persona.length > 0);

export function PantallaPeticion({
  peticion,
  aMedias,
  adjuntos,
  avisos,
  guardando = false,
  alGuardar,
  alCancelar,
  alCambiarEstado,
  alEliminar,
  alCompartir,
  recuerdo,
  avances,
  sinAvances = null,
  alAnotarAvance,
  anotando = false,
  alLeer,
}: PropsPantallaPeticion) {
  const { t } = useTranslation();
  const legible = useFechaLegible();

  const esNueva = peticion === undefined;
  const id = peticion?.id ?? adjuntos?.origenId ?? '';

  const formulario = useFormulario<FormularioPeticion>({
    partida: {
      id,
      conAdjuntos: false,
      titulo: peticion?.titulo ?? '',
      detalle: peticion?.detalle ?? '',
      personas: (peticion?.personas ?? []).join(', '),
      categoria: peticion?.categoria ?? null,
      avance: '',
      aviso: comoSeEscribe(peticion?.aviso ?? null),
      pasajes: peticion?.pasajes ?? [],
      pasaje: '',
    },
    esNuevo: esNueva,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, dejarComoEstaba } = formulario;
  const { titulo, detalle, personas, categoria, avance, aviso } = valores;
  const { error, intentar } = useIntento();
  useAnotarQueHayAdjuntos(esNueva, adjuntos, cambiar);
  // Cada fallo, junto a su botón: el formulario es más largo que la pantalla.
  const enElEstado = useIntento();
  const enElAvance = useIntento();

  const activa = peticion === undefined || peticion.estado === 'active';
  // De la que ya no está activa no se avisa.
  const conAviso = activa && avisos !== undefined;

  const guardar = () =>
    intentar(async () => {
      // Antes que nada: si falta algo, no se guarda ni una parte.
      const cambioDeAviso = conAviso ? { aviso: avisoParaGuardar(aviso) } : {};
      const pasajes = pasajesAlGuardar(t, valores);
      // Un avance escrito sin pulsar su botón también es de aquí: guardar cierra
      // la pantalla, y se perdería.
      if (avance.trim().length > 0 && alAnotarAvance !== undefined) {
        await alAnotarAvance(avance);
        cambiar({ avance: '' });
      }
      await alGuardar({
        ...(id === '' ? {} : { id }),
        titulo,
        detalle,
        personas: separarPersonas(personas),
        categoria,
        pasajes,
        ...cambioDeAviso,
      });
      await descartar();
    }, 'errores.guardar');

  const cambiarA = (estado: EstadoPeticion): void =>
    void enElEstado.intentar(async () => {
      await alCambiarEstado?.(estado);
      // Si se sigue aquí, lo que se dijo de no guardar no puede seguir en los campos.
      dejarComoEstaba();
    }, 'errores.cambio');

  return (
    <PantallaBase
      titulo={esNueva ? t('oracion.nueva') : t('oracion.editar')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => {
        void descartar();
        if (esNueva) void adjuntos?.retirarTodos();
      }}
      encima={adjuntos?.encima ?? null}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('oracion.campoTitulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('oracion.campoDetalle')}
          value={detalle}
          onChangeText={(escrito) => cambiar({ detalle: escrito })}
          multiline
          numberOfLines={5}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('oracion.campoPersonas')}
          value={personas}
          onChangeText={(escrito) => cambiar({ personas: escrito })}
          ayuda={t('oracion.ayudaPersonas')}
          autoCapitalize="words"
        />
        <Opciones<CategoriaPeticion | null>
          titulo={t('oracion.campoCategoria')}
          opciones={[
            { valor: null, etiqueta: t('oracion.sinCategoria') },
            ...CATEGORIAS_PETICION.map((valor) => ({
              valor,
              etiqueta: t(`oracion.categorias.${valor}`),
            })),
          ]}
          valor={categoria}
          alElegir={(elegida) => cambiar({ categoria: elegida })}
        />

        <SeccionPasajes escritos={valores} alCambiar={cambiar} alLeer={alLeer} />

        {conAviso ? (
          <SeccionAviso
            escrito={aviso}
            pedidoDe={(leido) => pedidoDeOracion(id, leido)}
            avisos={avisos}
            alCambiar={(escrito) => cambiar({ aviso: escrito })}
          />
        ) : null}

        {alCompartir === undefined ? null : (
          <BotonDeSalida
            variante="secundario"
            icono="enviar"
            etiqueta={t('compartir.titulo')}
            onPress={alCompartir}
          />
        )}

        {peticion !== undefined && alCambiarEstado !== undefined ? (
          <Superficie relleno="md" separacion="sm">
            {activa ? (
              <>
                <BotonDeSalida
                  variante="secundario"
                  icono="hecho"
                  etiqueta={t('oracion.marcarRespondida')}
                  onPress={() => cambiarA('answered')}
                />
                <BotonDeSalida
                  variante="texto"
                  etiqueta={t('oracion.archivar')}
                  onPress={() => cambiarA('archived')}
                />
              </>
            ) : (
              <>
                {peticion.estado !== 'answered' ? null : (
                  <>
                    {peticion.respondidaEn === null ? null : (
                      <Texto nivel="nota" tono="secundario">
                        {t('oracion.respondidaEl', { fecha: legible(peticion.respondidaEn) })}
                      </Texto>
                    )}
                    {recuerdo}
                  </>
                )}
                <BotonDeSalida
                  variante={peticion.estado === 'answered' ? 'texto' : 'secundario'}
                  etiqueta={t('oracion.reactivar')}
                  onPress={() => cambiarA('active')}
                />
              </>
            )}
            {enElEstado.error === null ? null : <Aviso clase="error" texto={t(enElEstado.error)} />}
          </Superficie>
        ) : null}

        {/* Los avances solo existen sobre una petición ya guardada: no hay
            dónde colgarlos mientras se está creando. */}
        {peticion !== undefined && alAnotarAvance !== undefined ? (
          <Seccion titulo={t('oracion.avances')}>
            {sinAvances !== null ? (
              <AvisoDeCarga carga={sinAvances} />
            ) : (avances ?? []).length === 0 ? (
              <Texto nivel="nota" tono="secundario">
                {t('oracion.sinAvances')}
              </Texto>
            ) : (
              <Superficie separacion="md">
                {(avances ?? []).map((anotado) => (
                  // La línea une los avances: es un recorrido.
                  <PunteoDorado key={anotado.id}>
                    <Texto nivel="texto">{anotado.texto}</Texto>
                    <Texto nivel="nota" tono="tenue">
                      {legible(anotado.creadoEn)}
                    </Texto>
                  </PunteoDorado>
                ))}
              </Superficie>
            )}

            <CampoTexto
              etiqueta={t('oracion.campoAvance')}
              value={avance}
              onChangeText={(escrito) => cambiar({ avance: escrito })}
              multiline
              numberOfLines={2}
            />
            {enElAvance.error === null ? null : <Aviso clase="error" texto={t(enElAvance.error)} />}
            <Boton
              variante="secundario"
              etiqueta={anotando ? t('comun.guardando') : t('oracion.guardarAvance')}
              onPress={() => {
                if (avance.trim().length === 0) return;
                // El campo se limpia solo cuando el avance quedó guardado.
                void enElAvance.intentar(async () => {
                  await alAnotarAvance(avance);
                  cambiar({ avance: '' });
                }, 'errores.guardar');
              }}
              cargando={anotando}
              deshabilitado={avance.trim().length === 0}
            />
          </Seccion>
        ) : null}

        {adjuntos?.seccion}

        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: t('oracion.guardar'),
            alPulsar: () => void guardar(),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('comun.cancelar'), alPulsar: alCancelar }}
          eliminar={
            peticion === undefined || alEliminar === undefined
              ? undefined
              : {
                  etiqueta: t('oracion.eliminar'),
                  alPulsar: () =>
                    void intentar(async () => {
                      await alEliminar(peticion.id);
                      await descartar();
                    }, 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
