// Iglesia y comunidad. Pantalla pura.
//
// La garantía va arriba y siempre visible, no en un aviso legal: **la iglesia
// no puede ver tu diario, tus oraciones privadas, tu memorial ni tus
// conversaciones.** Quien duda de si unirse merece leerlo antes de decidir,
// no después.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaYHoraLegible } from '@shared/i18n/fechas';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Evento, Grupo, Mentoria } from '../models/iglesia';
import type { IglesiaConRol } from '../use-cases/gestionIglesia';

export interface PropsPantallaIglesia {
  readonly mias: readonly IglesiaConRol[];
  readonly grupos: readonly Grupo[];
  readonly eventos: readonly Evento[];
  readonly mentorias: readonly Mentoria[];
  readonly usuarioId: string;
  readonly codigo: string;
  readonly encontrada: { readonly id: string; readonly nombre: string } | null;
  readonly buscada: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Grupos, eventos o acompañamientos que no se han podido traer. */
  readonly sinCargar?: CargaFallida | null;
  readonly cargando?: boolean;
  readonly trabajando?: boolean;
  readonly alEscribirCodigo: (codigo: string) => void;
  readonly alBuscar: () => void;
  readonly alUnirse: (iglesiaId: string) => void;
  readonly alAbandonar: (membresiaId: string) => void;
  readonly alAlternarInscripcion: (eventoId: string, inscrito: boolean) => void;
  readonly alTerminarMentoria: (mentoriaId: string) => void;
}

export function PantallaIglesia({
  mias,
  grupos,
  eventos,
  mentorias,
  usuarioId,
  codigo,
  encontrada,
  buscada,
  fallo = null,
  sinCargar = null,
  cargando = false,
  trabajando = false,
  alEscribirCodigo,
  alBuscar,
  alUnirse,
  alAbandonar,
  alAlternarInscripcion,
  alTerminarMentoria,
}: PropsPantallaIglesia) {
  const { t, i18n } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('iglesia.titulo')} mensajeCargando={t('iglesia.cargando')} />;
  }

  const activas = mentorias.filter((mentoria) => mentoria.estado === 'active');

  return (
    <PantallaBase titulo={t('iglesia.titulo')} fallo={fallo}>
      <Desplazable separacion="lg">
        {/* Lo primero que se lee, siempre. */}
        <Aviso icono="privacidad" texto={t('iglesia.garantia')} />

        {mias.length === 0 ? (
          <EstadoVacio icono="iglesia" tinte="dorado" mensaje={t('iglesia.sinIglesia')} />
        ) : (
          mias.map(({ iglesia, membresia }) => (
            <Superficie key={iglesia.id} separacion="sm">
              <Texto nivel="subtitulo">{iglesia.nombre}</Texto>
              <Insignia
                tinte={membresia.estado === 'active' ? 'oliva' : 'neutro'}
                texto={`${t(`iglesia.roles.${membresia.rol}`)} · ${t(`iglesia.estados.${membresia.estado}`)}`}
              />
              {membresia.estado === 'pending' ? (
                <Texto nivel="nota" tono="tenue">
                  {t('iglesia.solicitudEnviada')}
                </Texto>
              ) : null}
              <Boton
                variante="texto"
                destructivo
                etiqueta={t('iglesia.abandonar')}
                onPress={() => alAbandonar(membresia.id)}
                deshabilitado={trabajando}
              />
            </Superficie>
          ))
        )}

        <Superficie separacion="md">
          <CampoTexto
            etiqueta={t('iglesia.campoCodigo')}
            value={codigo}
            onChangeText={alEscribirCodigo}
            autoCapitalize="none"
          />
          <Boton
            variante="secundario"
            icono="buscar"
            etiqueta={t('iglesia.buscar')}
            onPress={alBuscar}
            deshabilitado={codigo.trim().length === 0 || trabajando}
          />

          {encontrada !== null ? (
            <View style={{ gap: tema.espaciado.sm }}>
              <Texto nivel="subtitulo">{encontrada.nombre}</Texto>
              <Boton
                etiqueta={t('iglesia.unirse')}
                onPress={() => alUnirse(encontrada.id)}
                cargando={trabajando}
              />
            </View>
          ) : buscada ? (
            <Texto nivel="nota" tono="secundario">
              {t('iglesia.noEncontrada')}
            </Texto>
          ) : null}
        </Superficie>

        {sinCargar === null ? null : (
          <Seccion titulo={t('iglesia.sinTraer')}>
            <AvisoDeCarga carga={sinCargar} />
          </Seccion>
        )}

        {grupos.length === 0 ? null : (
          <Seccion titulo={t('iglesia.grupos.titulo')}>
            <GrupoFilas>
              {grupos.map((grupo) => (
                <Renglon
                  key={grupo.id}
                  icono="iglesia"
                  tinte="dorado"
                  titulo={grupo.nombre}
                  detalle={t(`iglesia.grupos.tipos.${grupo.tipo}`)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}

        {eventos.length === 0 && sinCargar !== null ? null : (
          <Seccion titulo={t('iglesia.eventos.titulo')}>
            {eventos.length === 0 ? (
              <Texto nivel="nota" tono="secundario">
                {t('iglesia.eventos.sinEventos')}
              </Texto>
            ) : (
              eventos.map((evento) => (
                <Superficie key={evento.id} relleno="md" separacion="xs">
                  <Renglon
                    icono="calendario"
                    titulo={evento.titulo}
                    detalle={[fechaYHoraLegible(evento.comienzaEn, i18n.language), evento.lugar]
                      .filter(Boolean)
                      .join(' · ')}
                  />
                  <Boton
                    variante={evento.inscrito ? 'texto' : 'secundario'}
                    etiqueta={
                      evento.inscrito
                        ? t('iglesia.eventos.anular')
                        : t('iglesia.eventos.inscribirse')
                    }
                    onPress={() => alAlternarInscripcion(evento.id, evento.inscrito)}
                    deshabilitado={trabajando}
                  />
                </Superficie>
              ))
            )}
          </Seccion>
        )}

        {activas.length === 0 && sinCargar !== null ? null : (
          <Seccion
            titulo={t('iglesia.mentorias.titulo')}
            descripcion={t('iglesia.mentorias.aviso')}
          >
            {activas.length === 0 ? (
              <Texto nivel="nota" tono="secundario">
                {t('iglesia.mentorias.sinMentorias')}
              </Texto>
            ) : (
              activas.map((mentoria) => (
                <Superficie key={mentoria.id} separacion="xs">
                  <Texto nivel="subtitulo">
                    {mentoria.mentorId === usuarioId
                      ? t('iglesia.mentorias.comoMentor')
                      : t('iglesia.mentorias.comoAcompanado')}
                  </Texto>
                  {/* Se enumera exactamente lo que alcanza. Sin permisos, se dice
                    que no ve nada: es la respuesta que la gente necesita. */}
                  <Texto nivel="nota" tono="secundario">
                    {mentoria.permisos.length === 0
                      ? t('iglesia.mentorias.sinPermisos')
                      : mentoria.permisos
                          .map((permiso) => t(`iglesia.mentorias.permisos.${permiso}`))
                          .join(' · ')}
                  </Texto>
                  <Boton
                    variante="texto"
                    destructivo
                    etiqueta={t('iglesia.mentorias.terminar')}
                    onPress={() => alTerminarMentoria(mentoria.id)}
                    deshabilitado={trabajando}
                  />
                </Superficie>
              ))
            )}
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
