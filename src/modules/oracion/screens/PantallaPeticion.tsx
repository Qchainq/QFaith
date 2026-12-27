// Escribir, editar y acompañar una petición.
//
// Las tres acciones de estado —responder, archivar, reactivar— están aquí y
// no en la lista a propósito: son decisiones sobre algo concreto que la
// persona está mirando, no gestos rápidos que se puedan hacer sin querer.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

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
import { useHayCambios } from '@shared/navigation/salida';

import {
  CATEGORIAS_PETICION,
  type BorradorPeticion,
  type AvancePeticion,
  type CategoriaPeticion,
  type EstadoPeticion,
  type Peticion,
} from '../models/peticion';

export interface PropsPantallaPeticion {
  readonly peticion?: Peticion;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorPeticion) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alCambiarEstado?: (estado: EstadoPeticion) => Promise<void>;
  readonly alEliminar?: (id: string) => Promise<void>;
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
}

const separarPersonas = (texto: string): string[] =>
  texto
    .split(',')
    .map((persona) => persona.trim())
    .filter((persona) => persona.length > 0);

export function PantallaPeticion({
  peticion,
  guardando = false,
  alGuardar,
  alCancelar,
  alCambiarEstado,
  alEliminar,
  avances,
  sinAvances = null,
  alAnotarAvance,
  anotando = false,
}: PropsPantallaPeticion) {
  const { t } = useTranslation();
  const legible = useFechaLegible();

  const [titulo, setTitulo] = useState(peticion?.titulo ?? '');
  const [detalle, setDetalle] = useState(peticion?.detalle ?? '');
  const [personas, setPersonas] = useState((peticion?.personas ?? []).join(', '));
  const [categoria, setCategoria] = useState<CategoriaPeticion | null>(peticion?.categoria ?? null);
  const { error, intentar } = useIntento();
  // Cada fallo, junto a su botón: el formulario es más largo que la pantalla.
  const enElEstado = useIntento();
  const enElAvance = useIntento();
  const [avance, setAvance] = useState('');
  const sinGuardar = useHayCambios({ titulo, detalle, personas, categoria, avance });

  const guardar = () =>
    intentar(async () => {
      // Un avance escrito sin pulsar su botón también es de aquí: guardar cierra
      // la pantalla, y se perdería.
      if (avance.trim().length > 0 && alAnotarAvance !== undefined) {
        await alAnotarAvance(avance);
        setAvance('');
      }
      await alGuardar({
        ...(peticion === undefined ? {} : { id: peticion.id }),
        titulo,
        detalle,
        personas: separarPersonas(personas),
        categoria,
      });
    }, 'errores.guardar');

  const cambiarA = (estado: EstadoPeticion): void =>
    void enElEstado.intentar(async () => alCambiarEstado?.(estado), 'errores.cambio');

  const activa = peticion === undefined || peticion.estado === 'active';

  return (
    <PantallaBase
      titulo={peticion === undefined ? t('oracion.nueva') : t('oracion.editar')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
    >
      <Desplazable separacion="ml">
        <CampoTexto
          etiqueta={t('oracion.campoTitulo')}
          value={titulo}
          onChangeText={setTitulo}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('oracion.campoDetalle')}
          value={detalle}
          onChangeText={setDetalle}
          multiline
          numberOfLines={5}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('oracion.campoPersonas')}
          value={personas}
          onChangeText={setPersonas}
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
          alElegir={setCategoria}
        />

        {peticion !== undefined && alCambiarEstado !== undefined ? (
          <Superficie relleno="md" separacion="xs">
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
              <BotonDeSalida
                variante="secundario"
                etiqueta={t('oracion.reactivar')}
                onPress={() => cambiarA('active')}
              />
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
              onChangeText={setAvance}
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
                  setAvance('');
                }, 'errores.guardar');
              }}
              cargando={anotando}
              deshabilitado={avance.trim().length === 0}
            />
          </Seccion>
        ) : null}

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
                  alPulsar: () => void intentar(() => alEliminar(peticion.id), 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
