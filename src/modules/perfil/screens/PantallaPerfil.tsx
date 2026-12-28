// Portada del perfil. Pantalla pura.
//
// Es la puerta a todo lo que la persona puede decidir sobre su cuenta:
// configuración, seguridad, dispositivos y eliminación. Están a un toque a
// propósito — esconder la eliminación de cuenta en un submenú de tercer nivel
// es una forma de dificultarla, y eso no se hace aquí.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LineaDeSincronizacion } from '@modules/sincronizacion/components/LineaDeSincronizacion';
import type { SituacionDeSincronizacion } from '@modules/sincronizacion/hooks/useSituacionDeSincronizacion';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Monograma } from '@shared/components/Monograma';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { diasHastaElBorrado, type Perfil, type SolicitudEliminacion } from '../models/perfil';

export interface PropsPantallaPerfil {
  /** `null` si este teléfono todavía no ha podido recibirlo. */
  readonly perfil: Perfil | null;
  readonly correo: string;
  readonly eliminacionPendiente: SolicitudEliminacion | null;
  /** Cuántos cambios esperan a que elija. Sin ninguno, no hay fila. */
  readonly porDecidir?: number;
  readonly cargando?: boolean;
  /** `null` si todavía no hay nada que decir. */
  readonly sincronizacion?: SituacionDeSincronizacion | null;
  readonly alEditar: () => void;
  readonly alAbrirProgreso: () => void;
  readonly alAbrirConfiguracion: () => void;
  readonly alAbrirDispositivos: () => void;
  readonly alAbrirCorreo: () => void;
  readonly alAbrirContrasena: () => void;
  readonly alAbrirEliminacion: () => void;
  readonly alAbrirExportacion: () => void;
  readonly alAbrirSuscripcion: () => void;
  readonly alAbrirPorDecidir: () => void;
  readonly alAbrirPapelera: () => void;
  readonly alAbrirAyuda: () => void;
  readonly alCerrarSesion: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function PantallaPerfil({
  perfil,
  correo,
  eliminacionPendiente,
  porDecidir = 0,
  cargando = false,
  sincronizacion = null,
  alEditar,
  alAbrirProgreso,
  alAbrirConfiguracion,
  alAbrirDispositivos,
  alAbrirCorreo,
  alAbrirContrasena,
  alAbrirEliminacion,
  alAbrirExportacion,
  alAbrirSuscripcion,
  alAbrirPorDecidir,
  alAbrirPapelera,
  alAbrirAyuda,
  alCerrarSesion,
  ahora = new Date(),
}: PropsPantallaPerfil) {
  const { t } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('perfil.titulo')} mensajeCargando={t('perfil.cargando')} />;
  }

  return (
    <PantallaBase titulo={t('perfil.titulo')}>
      <Desplazable separacion="lg">
        <Superficie separacion="md">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.md }}>
            <Monograma nombre={perfil?.nombre ?? correo} />
            <View style={{ flex: 1 }}>
              {perfil === null ? null : (
                <Texto nivel="subtitulo">{perfil.nombre ?? t('perfil.sinNombre')}</Texto>
              )}
              {/* El correo va en claro y siempre lo estuvo: es la identidad de la
                  cuenta, no contenido espiritual (Documento 5). */}
              <Texto nivel="nota" tono="secundario">
                {correo}
              </Texto>
            </View>
          </View>
          {perfil === null ? (
            // Un formulario en blanco parecería que no hay nada guardado.
            <Texto nivel="nota" tono="secundario">
              {t('perfil.sinDatos')}
            </Texto>
          ) : (
            <Boton variante="secundario" etiqueta={t('perfil.editar')} onPress={alEditar} />
          )}
          {sincronizacion === null ? null : <LineaDeSincronizacion situacion={sincronizacion} />}
        </Superficie>

        {eliminacionPendiente === null ? null : (
          <Aviso
            clase="error"
            texto={t('perfil.eliminar.pendiente', {
              count: diasHastaElBorrado(eliminacionPendiente, ahora),
            })}
          />
        )}

        {porDecidir === 0 ? null : (
          <Aviso icono="porDecidir" texto={t('porDecidir.aviso', { count: porDecidir })}>
            <Boton
              variante="texto"
              etiqueta={t('porDecidir.revisar')}
              onPress={alAbrirPorDecidir}
            />
          </Aviso>
        )}

        <GrupoFilas>
          <Fila
            icono="progreso"
            tinte="oliva"
            titulo={t('progreso.titulo')}
            alPulsar={alAbrirProgreso}
          />
          <Fila
            icono="configuracion"
            titulo={t('perfil.configuracion')}
            alPulsar={alAbrirConfiguracion}
          />
          <Fila
            icono="dispositivos"
            titulo={t('perfil.dispositivos')}
            alPulsar={alAbrirDispositivos}
          />
          <Fila
            icono="correo"
            titulo={t('autenticacion.cambiarCorreo.titulo')}
            alPulsar={alAbrirCorreo}
          />
          <Fila
            icono="clave"
            titulo={t('autenticacion.cambiar.titulo')}
            alPulsar={alAbrirContrasena}
          />
          <Fila
            icono="suscripcion"
            tinte="dorado"
            titulo={t('suscripcion.titulo')}
            alPulsar={alAbrirSuscripcion}
          />
        </GrupoFilas>

        {/* Llevarse el contenido va antes de cerrar sesión y de eliminar la
            cuenta: quien está pensando en irse debería encontrarlo primero. */}
        <GrupoFilas>
          <Fila
            icono="exportar"
            tinte="oliva"
            titulo={t('exportacion.titulo')}
            alPulsar={alAbrirExportacion}
          />
          <Fila
            icono="papelera"
            tinte="neutro"
            titulo={t('papelera.titulo')}
            alPulsar={alAbrirPapelera}
          />
          <Fila icono="ayuda" titulo={t('ayuda.titulo')} alPulsar={alAbrirAyuda} />
        </GrupoFilas>

        <GrupoFilas>
          <Fila
            icono="salir"
            tinte="neutro"
            titulo={t('perfil.cerrarSesion')}
            alPulsar={alCerrarSesion}
          />
          <Fila
            icono="eliminarCuenta"
            tinte="error"
            tono="error"
            titulo={t('perfil.eliminar.titulo')}
            alPulsar={alAbrirEliminacion}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
