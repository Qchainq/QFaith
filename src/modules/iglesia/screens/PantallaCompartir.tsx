// Compartir una petición con alguien de la iglesia. Pantalla pura.
//
// Nada viene elegido y nada se envía hasta el final, con lo que se va a ver y a
// cuántas personas llega delante. Compartir es fácil de hacer y no se puede
// deshacer del todo: retirar una copia no hace que se olvide.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { Camino } from '@shared/services/supabase/repositorioComparticion';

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
  const { t } = useTranslation();
  const legible = useFechaLegible();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('compartir.titulo')}
        mensajeCargando={t('comun.cargando')}
        alVolver={alVolver}
      />
    );
  }

  const nombreDe = ({ via, id }: Camino): string => {
    const nombre = destinos.find((uno) => uno.via === via && uno.id === id)?.nombre ?? null;
    return nombre === null
      ? t(`compartir.conSinNombre.${via}`)
      : t(`compartir.con.${via}`, { nombre });
  };

  const yaEsta = new Set(compartida.map(claveDeCamino));
  const quedan = destinos.filter((destino) => !yaEsta.has(claveDeCamino(destino)));
  /** Donde se acaba de pulsar: arriba no la vería quien ha bajado hasta el botón. */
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

  return (
    <PantallaBase
      titulo={t('compartir.titulo')}
      alVolver={alVolver}
      sinGuardar={sinEnviar}
      fallo={falloAlRetirar}
      volverInactivo={enviando}
    >
      <Desplazable separacion="lg">
        <Aviso icono="privacidad" texto={t('compartir.explicacion')} />

        {sinCargar === null ? null : <AvisoDeCarga carga={sinCargar} />}

        {compartida.length === 0 ? null : (
          <Seccion titulo={t('compartir.donde')}>
            {compartida.map((una) => (
              <Superficie key={claveDeCamino(una)} relleno="md" separacion="xs">
                <Renglon
                  icono={una.via === 'mentor' ? 'perfil' : 'iglesia'}
                  titulo={nombreDe(una)}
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
                  accessibilityHint={nombreDe(una)}
                  onPress={() => alRetirar({ via: una.via, id: una.id })}
                  deshabilitado={retirando || enviando}
                />
              </Superficie>
            ))}
          </Seccion>
        )}

        {sinCargar !== null ? null : destinos.length === 0 ? (
          <EstadoVacio icono="iglesia" tinte="dorado" mensaje={t('compartir.sinSitios')} />
        ) : quedan.length === 0 ? (
          <>
            {confirmacion}
            <Texto nivel="nota" tono="secundario">
              {t('compartir.enTodas')}
            </Texto>
          </>
        ) : (
          <>
            <Opciones<string | null>
              titulo={t('compartir.conQuien')}
              opciones={quedan.map((destino) => ({
                valor: claveDeCamino(destino),
                etiqueta: nombreDe(destino),
              }))}
              valor={elegido}
              alElegir={(clave) => (clave === null ? undefined : alElegir(clave))}
              deshabilitado={enviando}
            />

            {elegido === null ? null : sinAlcance !== null ? (
              <AvisoDeCarga carga={sinAlcance} />
            ) : (
              <Aviso
                icono="iglesia"
                texto={
                  alcance === undefined
                    ? t('compartir.contando')
                    : alcance.demasiadas
                      ? t('compartir.demasiadas')
                      : [
                          llega
                            ? t('compartir.laRecibiran', { count: alcance.personas.length })
                            : t('compartir.sinNadie'),
                          ...(alcance.sinClave === 0
                            ? []
                            : [t('compartir.sinClave', { count: alcance.sinClave })]),
                        ].join(' ')
                }
              />
            )}

            <Seccion titulo={t('compartir.loQueVeran')} descripcion={t('compartir.loQueNoVeran')}>
              <Superficie separacion="ml">
                <CampoTexto
                  etiqueta={t('oracion.campoTitulo')}
                  value={titulo}
                  onChangeText={alEscribirTitulo}
                  autoCapitalize="sentences"
                  maxLength={MAXIMO_TITULO_COMPARTIDO}
                  deshabilitado={enviando}
                />
                <CampoTexto
                  etiqueta={t('oracion.campoDetalle')}
                  value={detalle}
                  onChangeText={alEscribirDetalle}
                  multiline
                  numberOfLines={5}
                  autoCapitalize="sentences"
                  deshabilitado={enviando}
                  {...(detalle.length > MAXIMO_DETALLE_COMPARTIDO
                    ? { error: t('compartir.errores.textoLargo') }
                    : {})}
                />
                {nombrados.length === 0 ? null : (
                  <Aviso
                    texto={t('compartir.nombrados', {
                      count: nombrados.length,
                      nombres: nombrados.join(', '),
                    })}
                  />
                )}
              </Superficie>
            </Seccion>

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

            {confirmacion}
            {falloAlEnviar === null ? null : <Aviso clase="error" texto={t(falloAlEnviar)} />}
            <Boton
              icono="enviar"
              etiqueta={t('compartir.compartir')}
              onPress={alEnviar}
              cargando={enviando}
              deshabilitado={
                !llega ||
                titulo.trim().length === 0 ||
                detalle.length > MAXIMO_DETALLE_COMPARTIDO ||
                retirando
              }
            />
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
