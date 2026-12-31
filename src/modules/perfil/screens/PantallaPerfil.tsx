// Portada del perfil. Pantalla pura.
//
// Es la puerta a todo lo que la persona puede decidir sobre lo suyo, y cada puerta dice qué
// hay detrás. La cuenta entera, con su eliminación, está a dos toques: esconderla más sería
// una forma de dificultarla.
import { useTranslation } from 'react-i18next';

import { LineaDeSincronizacion } from '@modules/sincronizacion/components/LineaDeSincronizacion';
import type { SituacionDeSincronizacion } from '@modules/sincronizacion/hooks/useSituacionDeSincronizacion';
import { Aviso } from '@shared/components/Aviso';
import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { SituacionDeAcceso } from '@shared/services/suscripcion/estadoDeAcceso';

import { RetratoPulsable } from '../components/RetratoPulsable';
import type { Retrato } from '../hooks/useHojaDelRetrato';
import { diasHastaElBorrado, type Perfil, type SolicitudEliminacion } from '../models/perfil';

export type DestinoDelPerfil =
  | 'editar'
  | 'configuracion'
  | 'cuenta'
  | 'eliminar'
  | 'suscripcion'
  | 'exportar'
  | 'papelera'
  | 'porDecidir'
  | 'ayuda';

export interface PropsPantallaPerfil {
  /** `null` si este teléfono todavía no ha podido recibirlo. */
  readonly perfil: Perfil | null;
  readonly correo: string;
  /** Su foto y la hoja donde se cambia. Es de este teléfono y no espera a que llegue el perfil. */
  readonly retrato: Retrato;
  readonly eliminacionPendiente: SolicitudEliminacion | null;
  /** Cuántos cambios esperan a que elija. Sin ninguno, no hay aviso. */
  readonly porDecidir?: number;
  readonly cargando?: boolean;
  /** `null` si todavía no hay nada que decir. */
  readonly sincronizacion?: SituacionDeSincronizacion | null;
  /** Los últimos siete días en media línea, ya escrita. */
  readonly progreso: string;
  /**
   * `sinSaber` si no se ha podido preguntar: a quien paga no se le dice que no. `null` mientras
   * no haya con qué pagarla: entonces no se nombra.
   */
  readonly suscripcion: SituacionDeAcceso | 'sinSaber' | null;
  /** `undefined` mientras no se sepa. */
  readonly enPapelera?: number | undefined;
  readonly alAbrir: (destino: DestinoDelPerfil) => void;
  readonly alAbrirProgreso: () => void;
  /** Lo que se tiene con quien acompaña a esta persona. */
  readonly alAbrirMiProceso?: (() => void) | undefined;
  /** Cómo quiere que le acompañe la portada de la aplicación. */
  readonly alAbrirMiInicio?: (() => void) | undefined;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function PantallaPerfil({
  perfil,
  correo,
  retrato,
  eliminacionPendiente,
  porDecidir = 0,
  cargando = false,
  sincronizacion = null,
  progreso,
  suscripcion,
  enPapelera,
  alAbrir,
  alAbrirProgreso,
  alAbrirMiProceso,
  alAbrirMiInicio,
  ahora = new Date(),
}: PropsPantallaPerfil) {
  const { t } = useTranslation();

  if (cargando) {
    return <PantallaBase titulo={t('perfil.titulo')} mensajeCargando={t('perfil.cargando')} />;
  }

  return (
    <PantallaBase
      titulo={perfil?.nombre ?? t('perfil.titulo')}
      // El correo va en claro y siempre lo estuvo: es la identidad de la cuenta, no
      // contenido espiritual (Documento 5).
      descripcion={correo}
      junto={
        <RetratoPulsable
          nombre={perfil?.nombre ?? correo}
          foto={retrato.foto}
          alTocar={retrato.alTocar}
        />
      }
      encima={retrato.encima}
      // Ya lo lleva el retrato.
      sinArco
      bajoLaDescripcion={
        sincronizacion === null ? null : (
          <LineaDeSincronizacion corta situacion={sincronizacion} ahora={ahora} />
        )
      }
      // Un formulario en blanco parecería que no hay nada guardado.
      {...(perfil === null
        ? {}
        : {
            botones: [
              { icono: 'editar', etiqueta: t('perfil.editar'), alPulsar: () => alAbrir('editar') },
            ],
          })}
    >
      <Desplazable separacion="md">
        {eliminacionPendiente === null ? null : (
          <AvisoPulsable
            tinte="error"
            icono="eliminarCuenta"
            texto={t('perfil.eliminar.pendiente', {
              count: diasHastaElBorrado(eliminacionPendiente, ahora),
            })}
            alPulsar={() => alAbrir('eliminar')}
          />
        )}
        {porDecidir === 0 ? null : (
          <AvisoPulsable
            icono="porDecidir"
            texto={t('porDecidir.breve', { count: porDecidir })}
            alPulsar={() => alAbrir('porDecidir')}
          />
        )}
        {perfil === null ? <Aviso icono="sinConexion" texto={t('perfil.sinDatos')} /> : null}

        <GrupoFilas>
          <Fila
            icono="progreso"
            tinte="oliva"
            titulo={t('progreso.titulo')}
            detalle={progreso}
            alPulsar={alAbrirProgreso}
          />
          {alAbrirMiProceso === undefined ? null : (
            <Fila
              icono="persona"
              tinte="arcilla"
              titulo={t('miProceso.titulo')}
              detalle={t('perfil.detalles.miProceso')}
              alPulsar={alAbrirMiProceso}
            />
          )}
          {alAbrirMiInicio === undefined ? null : (
            <Fila
              icono="inicio"
              titulo={t('miInicio.titulo')}
              detalle={t('perfil.detalles.miInicio')}
              alPulsar={alAbrirMiInicio}
            />
          )}
          <Fila
            icono="configuracion"
            titulo={t('perfil.configuracion')}
            detalle={t('perfil.detalles.configuracion')}
            alPulsar={() => alAbrir('configuracion')}
          />
          <Fila
            icono="clave"
            titulo={t('perfil.cuenta.titulo')}
            detalle={t('perfil.detalles.cuenta')}
            alPulsar={() => alAbrir('cuenta')}
          />
          {suscripcion === null ? null : (
            <Fila
              icono="suscripcion"
              tinte="dorado"
              titulo={t('suscripcion.titulo')}
              detalle={t(`suscripcion.breve.${suscripcion}`)}
              alPulsar={() => alAbrir('suscripcion')}
            />
          )}
          <Fila
            icono="exportar"
            tinte="oliva"
            titulo={t('exportacion.titulo')}
            detalle={t('perfil.detalles.exportacion')}
            alPulsar={() => alAbrir('exportar')}
          />
          <Fila
            icono="papelera"
            titulo={t('papelera.titulo')}
            {...(enPapelera === undefined
              ? {}
              : { detalle: t('papelera.cuantas', { count: enPapelera }) })}
            alPulsar={() => alAbrir('papelera')}
          />
          <Fila
            icono="ayuda"
            tinte="arcilla"
            titulo={t('ayuda.titulo')}
            detalle={t('perfil.detalles.ayuda')}
            alPulsar={() => alAbrir('ayuda')}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
