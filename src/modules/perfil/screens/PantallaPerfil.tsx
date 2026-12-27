// Portada del perfil. Pantalla pura.
//
// Es la puerta a todo lo que la persona puede decidir sobre su cuenta:
// configuración, seguridad, dispositivos y eliminación. Están a un toque a
// propósito — esconder la eliminación de cuenta en un submenú de tercer nivel
// es una forma de dificultarla, y eso no se hace aquí.
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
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
  /** Hay datos cambiados que solo están en este teléfono. */
  readonly sinEnviar?: boolean;
  readonly alEditar: () => void;
  readonly alAbrirConfiguracion: () => void;
  readonly alAbrirDispositivos: () => void;
  readonly alAbrirEliminacion: () => void;
  readonly alAbrirExportacion: () => void;
  readonly alAbrirSuscripcion: () => void;
  readonly alAbrirPorDecidir: () => void;
  readonly alAbrirPapelera: () => void;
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
  sinEnviar = false,
  alEditar,
  alAbrirConfiguracion,
  alAbrirDispositivos,
  alAbrirEliminacion,
  alAbrirExportacion,
  alAbrirSuscripcion,
  alAbrirPorDecidir,
  alAbrirPapelera,
  alCerrarSesion,
  ahora = new Date(),
}: PropsPantallaPerfil) {
  const { t } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('perfil.titulo')} mensajeVacio={t('perfil.cargando')} />;
  }

  return (
    <PantallaBase titulo={t('perfil.titulo')}>
      <ScrollView contentContainerStyle={{ gap: tema.espaciado.md }}>
        <Superficie>
          {perfil === null ? null : (
            <Texto nivel="subtitulo">{perfil.nombre ?? t('perfil.sinNombre')}</Texto>
          )}
          {/* El correo va en claro y siempre lo estuvo: es la identidad de la
              cuenta, no contenido espiritual (Documento 5). */}
          <Texto nivel="nota" tono="secundario">
            {correo}
          </Texto>
          {sinEnviar ? (
            <Texto nivel="nota" tono="secundario">
              {t('perfil.sinEnviar')}
            </Texto>
          ) : null}
          <View style={{ marginTop: tema.espaciado.sm }}>
            {perfil === null ? (
              // Un formulario en blanco parecería que no hay nada guardado.
              <Texto nivel="nota" tono="secundario">
                {t('perfil.sinDatos')}
              </Texto>
            ) : (
              <Boton variante="secundario" etiqueta={t('perfil.editar')} onPress={alEditar} />
            )}
          </View>
        </Superficie>

        {eliminacionPendiente === null ? null : (
          <Superficie>
            <Texto nivel="texto">
              {t('perfil.eliminar.pendiente', {
                count: diasHastaElBorrado(eliminacionPendiente, ahora),
              })}
            </Texto>
          </Superficie>
        )}

        {porDecidir === 0 ? null : (
          <Superficie>
            <Texto nivel="texto">{t('porDecidir.aviso', { count: porDecidir })}</Texto>
            <Boton
              variante="texto"
              etiqueta={t('porDecidir.revisar')}
              onPress={alAbrirPorDecidir}
            />
          </Superficie>
        )}

        <Boton
          variante="secundario"
          etiqueta={t('perfil.configuracion')}
          onPress={alAbrirConfiguracion}
        />
        <Boton
          variante="secundario"
          etiqueta={t('perfil.dispositivos')}
          onPress={alAbrirDispositivos}
        />
        <Boton variante="secundario" etiqueta={t('papelera.titulo')} onPress={alAbrirPapelera} />
        {/* Llevarse el contenido va antes de cerrar sesión y de eliminar la
            cuenta: quien está pensando en irse debería encontrarlo primero. */}
        <Boton
          variante="secundario"
          etiqueta={t('suscripcion.titulo')}
          onPress={alAbrirSuscripcion}
        />
        <Boton
          variante="secundario"
          etiqueta={t('exportacion.titulo')}
          onPress={alAbrirExportacion}
        />
        <Boton variante="texto" etiqueta={t('perfil.cerrarSesion')} onPress={alCerrarSesion} />
        <Boton
          variante="texto"
          etiqueta={t('perfil.eliminar.titulo')}
          onPress={alAbrirEliminacion}
        />
      </ScrollView>
    </PantallaBase>
  );
}
