// Una petición, para mirarla y acompañarla.
//
// Lo que cambia algo de verdad —darla por respondida, archivarla, eliminarla— está aquí y
// no en la lista: son decisiones sobre algo concreto que se está mirando, y no gestos que
// se puedan hacer sin querer.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { AdjuntosDelFormulario } from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { useCuandoSuena } from '@modules/notificaciones/hooks/useCuandoSuena';
import { repeticionDeAviso } from '@modules/notificaciones/models/aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Nombres } from '@shared/components/Nombres';
import { Pareja } from '@shared/components/Pareja';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento, type CargaFallida } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { Avances } from '../components/Avances';
import type { AvancePeticion, EstadoPeticion, Peticion } from '../models/peticion';

/** Lo que cabe en la cabecera sin que ocupe media pantalla. */
const DETALLE_CORTO = 110;

export interface PropsPantallaVerPeticion {
  readonly peticion: Peticion;
  /** El recorrido: es lo que después da sentido a un recuerdo. */
  readonly avances: readonly AvancePeticion[];
  readonly sinAvances?: CargaFallida | null;
  readonly adjuntos?: Pick<AdjuntosDelFormulario, 'enLaHoja' | 'encima'>;
  /** Lo que lleva al Memorial. Solo se enseña si está respondida. */
  readonly recuerdo?: ReactNode;
  readonly alOrar: () => void;
  readonly alEditar: () => void;
  readonly alAnotar: () => void;
  readonly alCambiarEstado: (estado: EstadoPeticion) => Promise<void>;
  readonly alEliminar: () => Promise<void>;
  /** Abre lo de mandarle una copia a alguien. Desde ahí se elige a quién. */
  readonly alCompartir: () => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaVerPeticion({
  peticion,
  avances,
  sinAvances = null,
  adjuntos,
  recuerdo,
  alOrar,
  alEditar,
  alAnotar,
  alCambiarEstado,
  alEliminar,
  alCompartir,
  alLeer,
  alVolver,
}: PropsPantallaVerPeticion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const cuandoSuena = useCuandoSuena();
  const { error, intentar } = useIntento();
  const { titulo, detalle, personas, pasajes, estado, aviso, creadaEn, respondidaEn } = peticion;

  const cambiarA = (otro: EstadoPeticion): void =>
    void intentar(() => alCambiarEstado(otro), 'errores.cambio');
  const cuandoFue =
    respondidaEn === null ? null : (
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t('oracion.respondidaEl', { fecha: legible(respondidaEn) })}
      </Texto>
    );
  const enLaCabecera = detalle !== '' && detalle.length <= DETALLE_CORTO;

  return (
    <PantallaBase
      titulo={titulo}
      {...(enLaCabecera ? { descripcion: detalle } : {})}
      bajoElTitulo={personas.length === 0 ? null : <Nombres nombres={personas} />}
      alVolver={alVolver}
      fallo={error}
      botones={[{ icono: 'editar', etiqueta: t('oracion.editar'), alPulsar: alEditar }]}
      menu={[
        ...(estado === 'active'
          ? []
          : [
              {
                icono: 'repetir' as const,
                etiqueta: t('oracion.reactivar'),
                alPulsar: () => cambiarA('active'),
              },
            ]),
        ...(estado === 'archived'
          ? []
          : [
              {
                icono: 'archivar' as const,
                etiqueta: t('oracion.archivar'),
                alPulsar: () => cambiarA('archived'),
              },
            ]),
        {
          icono: 'papelera',
          etiqueta: t('oracion.eliminar'),
          destructivo: true,
          alPulsar: () => void intentar(alEliminar, 'errores.eliminar'),
        },
      ]}
      encima={adjuntos?.encima ?? null}
    >
      <Desplazable>
        {estado === 'active' ? (
          <Pareja>
            <Boton color="marino" etiqueta={t('oracion.orarAhora')} onPress={alOrar} />
            <Boton
              color="dorado"
              icono="memorial"
              etiqueta={t('oracion.respondida')}
              accessibilityLabel={t('oracion.marcarRespondida')}
              onPress={() => cambiarA('answered')}
            />
          </Pareja>
        ) : estado === 'answered' ? (
          <View style={{ gap: espaciado.sm }}>
            {recuerdo}
            {cuandoFue}
          </View>
        ) : cuandoFue === null ? (
          <Boton
            variante="secundario"
            icono="repetir"
            etiqueta={t('oracion.reactivar')}
            onPress={() => cambiarA('active')}
          />
        ) : (
          <View style={{ gap: espaciado.sm }}>
            <Boton
              variante="secundario"
              icono="archivar"
              etiqueta={t('oracion.desarchivar')}
              onPress={() => cambiarA('answered')}
            />
            {cuandoFue}
          </View>
        )}

        {detalle === '' || enLaCabecera ? null : (
          <Superficie>
            <Texto>{detalle}</Texto>
          </Superficie>
        )}

        <Seccion
          titulo={t('oracion.avances')}
          accion={{
            icono: 'anadir',
            etiqueta: t('oracion.anotar'),
            nombre: t('oracion.anotarAvance'),
            alPulsar: alAnotar,
          }}
        >
          {sinAvances !== null ? (
            <AvisoDeCarga carga={sinAvances} />
          ) : avances.length === 0 ? (
            <Texto nivel="nota" tono="secundario">
              {t('oracion.sinAvances')}
            </Texto>
          ) : (
            <Avances avances={avances} />
          )}
          {/* Donde empieza el recorrido. Visto desde la respuesta, es lo que más dice. */}
          <Texto nivel="nota" tono="secundario">
            {t('oracion.escritaEl', { fecha: legible(creadaEn) })}
          </Texto>
        </Seccion>

        {adjuntos?.enLaHoja}

        <GrupoFilas>
          {pasajes.map((pasaje) => (
            <Fila
              key={claveDeReferencia(pasaje)}
              icono="biblia"
              tinte="azul"
              titulo={referenciaLegible(t, pasaje)}
              detalle={t('oracion.pasajeDe')}
              {...(alLeer === undefined ? {} : { alPulsar: () => alLeer(pasaje) })}
            />
          ))}
          {estado !== 'active' || aviso === null ? null : (
            <Fila
              icono="notificaciones"
              titulo={t('oracion.recordatorio')}
              detalle={cuandoSuena({ hora: aviso.hora, repeticion: repeticionDeAviso(aviso) })}
              alPulsar={alEditar}
            />
          )}
          <Fila icono="compartir" titulo={t('oracion.compartir')} alPulsar={alCompartir} />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
