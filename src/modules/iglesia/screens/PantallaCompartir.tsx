// Compartir una petición con alguien de la iglesia. Pantalla pura.
//
// Nada viene elegido y nada se envía hasta el final, con lo que se va a ver y a
// cuántas personas llega delante. Compartir es fácil de hacer y no se puede
// deshacer del todo: retirar una copia no hace que se olvide.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Icono } from '@shared/components/Icono';
import { Monograma } from '@shared/components/Monograma';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Renglon } from '@shared/components/Renglon';
import { Rotulo } from '@shared/components/Rotulo';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { enumerar } from '@shared/i18n/enumerar';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { Camino } from '@shared/services/supabase/repositorioComparticion';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import {
  claveDeCamino,
  DURACIONES,
  MAXIMO_DETALLE_COMPARTIDO,
  MAXIMO_TITULO_COMPARTIDO,
  type Alcance,
  type Compartida,
  type Destino,
  type Duracion,
} from '../models/compartir';

export interface PropsPantallaCompartir {
  readonly destinos: readonly Destino[];
  readonly compartida: readonly Compartida[];
  readonly cargando?: boolean;
  readonly sinCargar?: CargaFallida | null;
  /** Clave del destino elegido. */
  readonly elegido: string | null;
  /** `undefined` mientras se cuenta. */
  readonly alcance: Alcance | undefined;
  readonly sinAlcance?: CargaFallida | null;
  /** Con qué nombre la verán. `null` si no se ha puesto ninguno; sin él, aún no se sabe. */
  readonly nombre: string | null | undefined;
  readonly titulo: string;
  readonly detalle: string;
  readonly duracion: Duracion;
  /** De «Personas», quién sale nombrado en lo que se va a enviar. */
  readonly nombrados: readonly string[];
  /** Se ha cambiado el texto y todavía no se ha enviado. */
  readonly sinEnviar: boolean;
  /** A cuántas personas ha llegado lo último que se envió, y a cuántas no. */
  readonly enviada: { readonly personas: number; readonly faltan: number } | null;
  readonly enviando?: boolean;
  readonly retirando?: boolean;
  /** Claves de i18n. */
  readonly falloAlEnviar?: string | null;
  readonly falloAlRetirar?: string | null;
  readonly alElegir: (clave: string) => void;
  readonly alEscribirTitulo: (titulo: string) => void;
  readonly alEscribirDetalle: (detalle: string) => void;
  readonly alElegirDuracion: (duracion: Duracion) => void;
  readonly alEnviar: () => void;
  readonly alRetirar: (camino: Camino) => void;
  readonly alVolver: () => void;
}

export function PantallaCompartir({
  destinos,
  compartida,
  cargando = false,
  sinCargar = null,
  elegido,
  alcance,
  sinAlcance = null,
  nombre,
  titulo,
  detalle,
  duracion,
  nombrados,
  sinEnviar,
  enviada,
  enviando = false,
  retirando = false,
  falloAlEnviar = null,
  falloAlRetirar = null,
  alElegir,
  alEscribirTitulo,
  alEscribirDetalle,
  alElegirDuracion,
  alEnviar,
  alRetirar,
  alVolver,
}: PropsPantallaCompartir) {
  const { t, i18n } = useTranslation();
  const legible = useFechaLegible();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('compartir.titulo')}
        forma="formulario"
        mensajeCargando={t('comun.cargando')}
        alVolver={alVolver}
      />
    );
  }

  /** «Equipo pastoral» y de qué iglesia, o el grupo y que lo es. */
  const comoSeLlama = ({ via, id }: Camino): { titulo: string; detalle?: string } => {
    const suNombre = destinos.find((uno) => uno.via === via && uno.id === id)?.nombre ?? null;
    const que = t(`compartir.con.${via}`);
    if (suNombre === null) return { titulo: que };
    return via === 'group' || via === 'mentor'
      ? { titulo: suNombre, detalle: que }
      : { titulo: que, detalle: suNombre };
  };

  const yaEsta = new Set(compartida.map(claveDeCamino));
  const quedan = destinos.filter((destino) => !yaEsta.has(claveDeCamino(destino)));
  // Fuera de lo que se desplaza: al compartir aparece otra sección arriba y empuja
  // lo que se estaba mirando.
  const confirmacion =
    enviada === null ? null : (
      <Aviso
        clase="hecho"
        texto={[
          t('compartir.enviada', { count: enviada.personas }),
          ...(enviada.faltan === 0 ? [] : [t('compartir.sinClave', { count: enviada.faltan })]),
        ].join(' ')}
      />
    );
  const llega = (alcance?.personas.length ?? 0) > 0;
  const sinClave =
    alcance === undefined || alcance.sinClave === 0
      ? []
      : [t('compartir.sinClave', { count: alcance.sinClave })];
  const conQueEnviar = sinCargar === null && quedan.length > 0;

  return (
    <PantallaBase
      titulo={t('compartir.titulo')}
      forma="formulario"
      alVolver={alVolver}
      sinGuardar={sinEnviar}
      fallo={falloAlEnviar ?? falloAlRetirar}
      bajoElTitulo={confirmacion}
      volverInactivo={enviando}
      {...(conQueEnviar
        ? {
            guardar: {
              etiqueta: t('compartir.enviar'),
              alPulsar: alEnviar,
              cargando: enviando,
              deshabilitado:
                !llega ||
                titulo.trim().length === 0 ||
                detalle.length > MAXIMO_DETALLE_COMPARTIDO ||
                retirando,
            },
          }
        : {})}
    >
      <Desplazable separacion="ml">
        {sinCargar === null ? null : <AvisoDeCarga carga={sinCargar} />}

        {compartida.length === 0 ? null : (
          <Seccion titulo={t('compartir.donde')}>
            {compartida.map((una) => {
              const { titulo: con, detalle: de } = comoSeLlama(una);
              return (
                <Superficie key={claveDeCamino(una)} relleno="md" separacion="xs">
                  <Renglon
                    icono={una.via === 'mentor' ? 'perfil' : 'iglesia'}
                    titulo={de === undefined ? con : `${con} · ${de}`}
                    detalle={[
                      t('compartir.personas', { count: una.personas }),
                      una.caducaEn === null
                        ? t('compartir.hastaRetirarla')
                        : t('compartir.hastaElDia', { fecha: legible(una.caducaEn) }),
                    ].join(' · ')}
                  />
                  <Boton
                    variante="texto"
                    destructivo
                    etiqueta={t('compartir.retirar')}
                    accessibilityHint={de === undefined ? con : `${con}, ${de}`}
                    onPress={() => alRetirar({ via: una.via, id: una.id })}
                    deshabilitado={retirando || enviando}
                  />
                </Superficie>
              );
            })}
            <Texto nivel="nota" tono="secundario">
              {t('compartir.siLaCambias')}
            </Texto>
          </Seccion>
        )}

        {sinCargar !== null ? null : destinos.length === 0 ? (
          <EstadoVacio icono="iglesia" mensaje={t('compartir.sinSitios')} />
        ) : quedan.length === 0 ? (
          <Texto nivel="nota" tono="secundario">
            {t('compartir.enTodas')}
          </Texto>
        ) : (
          <>
            <Elecciones
              titulo={t('compartir.conQuien')}
              opciones={quedan.map((destino) => ({
                valor: claveDeCamino(destino),
                ...comoSeLlama(destino),
              }))}
              valor={elegido}
              alElegir={alElegir}
              deshabilitado={enviando}
            />

            {elegido === null ? null : sinAlcance !== null ? (
              <AvisoDeCarga carga={sinAlcance} />
            ) : alcance !== undefined && !llega ? (
              <Aviso
                icono="iglesia"
                texto={[
                  alcance.demasiadas ? t('compartir.demasiadas') : t('compartir.sinNadie'),
                  ...sinClave,
                ].join(' ')}
              />
            ) : (
              <NotaPrivada
                icono="iglesia"
                alineada="inicio"
                texto={
                  alcance === undefined
                    ? t('compartir.contando')
                    : [
                        t('compartir.laRecibiran', { count: alcance.personas.length }),
                        ...sinClave,
                      ].join(' ')
                }
              />
            )}

            <AsiLaVeran
              nombre={nombre}
              titulo={titulo}
              detalle={detalle}
              inactivo={enviando}
              alEscribirTitulo={alEscribirTitulo}
              alEscribirDetalle={alEscribirDetalle}
            />
            {nombrados.length === 0 ? null : (
              <Aviso
                tinte="dorado"
                texto={t('compartir.nombrados', {
                  count: nombrados.length,
                  nombres: enumerar(nombrados, i18n.language),
                })}
              />
            )}
            <Aviso
              icono="privacidad"
              titulo={t('compartir.soloEsto')}
              texto={t('compartir.loQueNoVeran')}
            />

            <Opciones<Duracion>
              titulo={t('compartir.hastaCuando')}
              opciones={DURACIONES.map((valor) => ({
                valor,
                etiqueta: t(`compartir.duraciones.${valor}`),
              }))}
              valor={duracion}
              alElegir={alElegirDuracion}
              deshabilitado={enviando}
            />
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('compartir.sePuedeRetirar')}
            </Texto>
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

/** Lo que va a leer quien la reciba. El lápiz lo cambia para esta copia. */
function AsiLaVeran({
  nombre,
  titulo,
  detalle,
  inactivo,
  alEscribirTitulo,
  alEscribirDetalle,
}: {
  readonly nombre: string | null | undefined;
  readonly titulo: string;
  readonly detalle: string;
  readonly inactivo: boolean;
  readonly alEscribirTitulo: (titulo: string) => void;
  readonly alEscribirDetalle: (detalle: string) => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const largo = detalle.length > MAXIMO_DETALLE_COMPARTIDO;
  const [cambiando, setCambiando] = useState(false);
  // Con algo que no se puede enviar, a la vista: el lápiz solo no diría por qué no sale.
  const conCampos = cambiando || largo || titulo.trim().length === 0;
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t('compartir.asiLaVeran')} />
      {conCampos ? (
        <Superficie separacion="ml">
          <CampoTexto
            etiqueta={t('oracion.campoTitulo')}
            value={titulo}
            onChangeText={alEscribirTitulo}
            autoCapitalize="sentences"
            maxLength={MAXIMO_TITULO_COMPARTIDO}
            deshabilitado={inactivo}
          />
          <CampoTexto
            etiqueta={t('oracion.campoDetalle')}
            opcional
            value={detalle}
            onChangeText={alEscribirDetalle}
            multiline
            numberOfLines={5}
            autoCapitalize="sentences"
            deshabilitado={inactivo}
            {...(largo ? { error: t('compartir.errores.textoLargo') } : {})}
          />
        </Superficie>
      ) : (
        <Superficie relleno="md">
          <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
            <Monograma nombre={nombre ?? null} />
            <View style={{ flex: 1, gap: 2 }}>
              {nombre === undefined ? null : (
                <Texto nivel="pie" tono="secundario">
                  {nombre ?? t('compartir.sinNombre')}
                </Texto>
              )}
              <Texto nivel="boton">{titulo}</Texto>
              {detalle.trim() === '' ? null : (
                <Texto nivel="nota" tono="secundario">
                  {detalle}
                </Texto>
              )}
            </View>
            <Pulsable
              onPress={() => setCambiando(true)}
              disabled={inactivo}
              accessibilityLabel={t('compartir.cambiarTexto')}
              estiloInterior={{
                width: AREA_TACTIL_MINIMA,
                height: AREA_TACTIL_MINIMA,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              estilo={{ marginTop: -espaciado.xs, marginRight: -espaciado.sm }}
            >
              <Icono nombre="editar" color={colores.acento} tamano={18} />
            </Pulsable>
          </View>
        </Superficie>
      )}
    </View>
  );
}
