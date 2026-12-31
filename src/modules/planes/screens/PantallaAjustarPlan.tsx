// Cambiar un plan que ya se está leyendo. Pantalla pura.
//
// Pausarlo, dejarlo y borrarlo están aquí mismo y sin esconder: que cueste encontrarlos empuja
// a seguir por inercia.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import {
  SeccionRecordatorio,
  type AvisosDelFormulario,
} from '@modules/notificaciones/components/SeccionRecordatorio';
import { HORA_PROPUESTA } from '@modules/notificaciones/models/aviso';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Contador } from '@shared/components/Contador';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
import { Elecciones } from '@shared/components/Elecciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { leerHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';
import { useTema } from '@shared/theme/ProveedorTema';

import { AvisosDelPlazo } from '../components/AvisosDelPlazo';
import { BorrarElPlan } from '../components/BorrarElPlan';
import type { AccionDePlan } from '../components/TarjetaDePlan';
import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { PlanPorDentro } from '../hooks/usePlanes';
import { aMedida, LARGO_DEL_NOMBRE } from '../models/planPropio';
import {
  ajustesDe,
  comoQueda,
  nombreTrasElCambio,
  RITMOS,
  seCambiaElRitmo,
  type FormularioAjustes,
} from '../use-cases/ajustarPlan';

const DETALLE = { igual: 'igualDetalle', fecha: 'fechaDetalle', alDia: 'alDiaDetalle' } as const;
/** Más capítulos cada vez no los lee nadie, y el formulario no los admite. */
const LO_MAS_CADA_VEZ = 100;

export interface AjustesPorGuardar {
  /** `undefined` en los que vienen escritos, que ya tienen el suyo. */
  readonly nombre: string | undefined;
  readonly dias: readonly number[];
  readonly aviso: string | null;
  /** El reparto nuevo, o `null` si se queda como estaba. */
  readonly lecturas: readonly string[] | null;
  /** El recordatorio que queda puesto, por si hay que pedirle permiso al teléfono. */
  readonly pedido: RecordatorioPedido | undefined;
}

export interface PropsPantallaAjustarPlan {
  readonly plan: PlanPorDentro;
  readonly hoy: string;
  readonly aMedias?: AMedias<FormularioAjustes>;
  readonly avisos: AvisosDelFormulario;
  readonly alGuardar: (ajustes: AjustesPorGuardar) => Promise<void>;
  readonly alCambiarEstado: (accion: AccionDePlan) => Promise<void>;
  /** Con este plan se participa en una lectura en grupo. */
  readonly delGrupo?: boolean;
  /** Con `true`, saliendo antes de la lectura en grupo. */
  readonly alBorrar: (saliendo: boolean) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaAjustarPlan({
  plan,
  hoy,
  aMedias,
  avisos,
  alGuardar,
  alCambiarEstado,
  delGrupo = false,
  alBorrar,
  alVolver,
}: PropsPantallaAjustarPlan) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const frases = useFrasesDelPlan(hoy);
  const { inscripcion } = plan;
  const { estado, propio } = inscripcion;
  const conSuNombre = aMedida(inscripcion) !== null;
  const formulario = useFormulario<FormularioAjustes>({
    partida: ajustesDe(inscripcion, plan.recorrido, hoy),
    esNuevo: false,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { nombre, dias, aviso, ritmo, hasta, capitulos } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const hora = aviso === null ? null : leerHora(aviso);
  const queda = useMemo(() => comoQueda(plan, valores, hoy), [plan, valores, hoy]);
  const cambiarElRitmo = (cambio: Partial<FormularioAjustes>): void =>
    cambiar({
      ...cambio,
      nombre: nombreTrasElCambio(t, i18n.language, inscripcion, { ...valores, ...cambio }),
    });

  const pedido =
    hora === null
      ? undefined
      : recordatorioDeLectura({
          inscripcionId: inscripcion.id,
          hora,
          dias,
          desde: propio !== null && propio.empieza > hoy ? propio.empieza : null,
          descansos: propio?.grupo?.descansos ?? [],
        });

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        nombre: conSuNombre ? nombre : undefined,
        dias,
        aviso: hora,
        lecturas: queda.propuesta?.lecturas ?? null,
        pedido,
      });
      await descartar();
    }, 'errores.guardar');
  const hacer = (accion: () => Promise<void>) => () =>
    void intentar(async () => {
      await accion();
      await descartar();
    }, 'errores.cambio');

  return (
    <PantallaBase
      titulo={t('planes.propio.plan.ajustar')}
      forma="formulario"
      alVolver={alVolver}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
        deshabilitado: dias.length === 0 || (aviso !== null && hora === null),
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />

        {seCambiaElRitmo(inscripcion) ? (
          <>
            <Elecciones
              titulo={t('planes.propio.ajustar.ritmo')}
              opciones={RITMOS.map((valor) => ({
                valor,
                titulo: t(`planes.propio.ajustar.${valor}`),
                detalle: t(`planes.propio.ajustar.${DETALLE[valor]}`),
              }))}
              valor={ritmo}
              alElegir={(cual) => cambiarElRitmo({ ritmo: cual })}
            />
            {ritmo === 'igual' ? null : (
              <Tramo key={ritmo} seTrae style={{ gap: espaciado.md }}>
                {ritmo === 'fecha' ? (
                  <CampoFecha
                    etiqueta={t('planes.propio.crear.hastaCuando')}
                    valor={hasta}
                    alCambiar={(dia) => cambiar({ hasta: dia })}
                    cuando="porVenir"
                    obligatoria
                  />
                ) : (
                  <Contador
                    titulo={t('planes.propio.ajustar.cuantosCadaVez')}
                    unidad={t('planes.propio.ajustar.unidadCadaVez')}
                    valor={capitulos}
                    maximo={LO_MAS_CADA_VEZ}
                    alCambiar={(cuantos) => cambiar({ capitulos: cuantos })}
                  />
                )}
              </Tramo>
            )}
            {queda.propuesta === null ? null : (
              <AvisosDelPlazo
                propuesta={queda.propuesta}
                hoy={hoy}
                alElegirDias={(cuales) => cambiarElRitmo({ dias: cuales })}
              />
            )}
          </>
        ) : propio !== null && propio.grupo !== null ? (
          <Texto nivel="nota" tono="secundario">
            {t('planes.propio.ajustar.delGrupo')}
          </Texto>
        ) : null}

        <DiasDeLaSemana
          titulo={t('planes.propio.crear.queDias')}
          nota={dias.length === 0 ? t('planes.propio.crear.sinDias') : undefined}
          elegidos={dias}
          alElegir={(cuales) => cambiarElRitmo({ dias: cuales })}
        />

        {queda.termina === null ? null : (
          <View accessible accessibilityLiveRegion="polite" style={{ gap: espaciado.xs }}>
            {queda.propuesta === null ? null : (
              <Texto nivel="boton">{frases.cuanto(queda.propuesta, dias)}</Texto>
            )}
            <Texto tono={queda.propuesta === null ? 'secundario' : 'principal'}>
              {frases.termina(queda.termina)}
            </Texto>
            {queda.propuesta === null ? null : (
              <Texto nivel="nota" tono="secundario">
                {t('planes.propio.ajustar.loLeido')}
              </Texto>
            )}
          </View>
        )}

        <SeccionRecordatorio
          paraLeer
          activo={aviso !== null}
          hora={aviso ?? HORA_PROPUESTA}
          cuando={
            hora === null || pedido === undefined
              ? null
              : { hora, repeticion: pedido.recordatorio.repeticion }
          }
          situacion={aviso === null ? null : avisos.situacionDe(pedido)}
          avisos={avisos}
          alCambiarActivo={(activo) => cambiar({ aviso: activo ? HORA_PROPUESTA : null })}
          alCambiarHora={(escrita) => cambiar({ aviso: escrita })}
        />

        {!conSuNombre ? null : (
          <CampoTexto
            etiqueta={t('planes.propio.crear.nombre')}
            value={nombre}
            onChangeText={(escrito) => cambiar({ nombre: escrito })}
            maxLength={LARGO_DEL_NOMBRE}
            autoCapitalize="sentences"
          />
        )}

        <Tramo style={{ gap: espaciado.xs }}>
          <BotonDeSalida
            variante="secundario"
            icono={estado === 'active' ? 'pausar' : 'reproducir'}
            etiqueta={t(
              estado === 'active'
                ? 'planes.propio.ajustar.pausar'
                : 'planes.propio.ajustar.retomar',
            )}
            deshabilitado={enMarcha}
            onPress={hacer(() => alCambiarEstado(estado === 'active' ? 'pausar' : 'retomar'))}
          />
          {estado === 'abandoned' ? null : (
            <BotonDeSalida
              variante="texto"
              etiqueta={t('planes.abandonar')}
              deshabilitado={enMarcha}
              onPress={hacer(() => alCambiarEstado('abandonar'))}
            />
          )}
          <BorrarElPlan
            delGrupo={delGrupo}
            deshabilitado={enMarcha}
            alBorrar={(saliendo) => hacer(() => alBorrar(saliendo))()}
          />
        </Tramo>
      </Desplazable>
    </PantallaBase>
  );
}
