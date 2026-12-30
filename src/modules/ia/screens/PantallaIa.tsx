// Conversación con el acompañante. Pantalla pura.
//
// Tres cosas de esta pantalla no son decoración:
//
//   1. **Que no es una autoridad se lee siempre**, y no en un aviso que se acepta una
//      vez. Quien abre esto en un mal momento tiene que verlo.
//   2. **Sin el permiso de envío se puede escribir igual.** A quien pide ayuda se le
//      contesta desde el propio teléfono, y eso no puede esperar a un «Permitir».
//   3. **Borrar la memoria está aquí**, no enterrado en ajustes (Documento 6: la opción
//      debe ser visible y funcionar de verdad).
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Lista } from '@shared/components/Lista';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import type { Referencia } from '@shared/services/contenido/referencia';
import type { RespuestaAsistente, SinRespuesta } from '@shared/services/ia/tipos';
import { useTema } from '@shared/theme/ProveedorTema';

import { AntesDeEmpezar } from '../components/AntesDeEmpezar';
import { AyudaAlLado, Burbuja, Pensando } from '../components/Burbuja';
import { CampoDeMensaje } from '../components/CampoDeMensaje';
import type { Conversacion, Mensaje } from '../models/conversacion';
import { conAyudaAlLado } from '../use-cases/ayudaAlLado';

const SIN_GUARDAR = 'sin-guardar';

/**
 * Con menos alto que este, medido con la letra de siempre, entre lo fijo de arriba y lo de abajo
 * no quedaría sitio para leer la respuesta. Que puede ser a quién llamar.
 */
const ALTO_PARA_TODO = 450;

/** Por dónde empezar, y por dónde seguir. */
const PARA_EMPEZAR = ['pasaje', 'devocional', 'contexto'] as const;
const PARA_SEGUIR = ['sencillo', 'otrosPasajes', 'pregunta'] as const;
/** Lo primero que se quiere de una respuesta a medias es el resto. */
const PARA_ACABAR = ['continuar', ...PARA_SEGUIR] as const;

type Dicho = Pick<Mensaje, 'id' | 'rol' | 'texto' | 'categoriaSeguridad' | 'cortada'>;

export interface PropsPantallaIa {
  readonly mensajes: readonly Mensaje[];
  readonly conversaciones: readonly Conversacion[];
  readonly conversacionId: string | null;
  readonly borrador: string;
  /** Que había algo escrito y no se puede abrir. */
  readonly avisoDeBorrador?: ReactNode;
  readonly autorizado: boolean;
  /** Se ha dicho que ahora no: se escribe sin el permiso. */
  readonly sinPermiso?: boolean;
  readonly cargando?: boolean;
  readonly pensando?: boolean;
  readonly borrando?: boolean;
  readonly confirmandoBorrado?: boolean;
  /** Lo escrito no cabe en un envío. */
  readonly demasiadoLargo?: boolean;
  readonly falloAlCargar?: boolean;
  readonly falloAlEnviar?: boolean;
  readonly falloAlBorrar?: boolean;
  /** Una respuesta que llegó y no se pudo guardar. */
  readonly sinGuardar?: RespuestaAsistente | null;
  /** Lo último que se preguntó se quedó sin respuesta, y por qué si se sabe. */
  readonly sinRespuesta?: SinRespuesta | 'pendiente' | null;
  readonly alEscribir: (texto: string) => void;
  readonly alEnviar: () => void;
  readonly alReintentarCarga?: () => void;
  readonly alReintentarRespuesta: () => void;
  readonly alAutorizar: () => void;
  readonly alSeguirSinPermiso: () => void;
  readonly alAbrirConversacion: (id: string | null) => void;
  readonly alPedirBorrado: () => void;
  readonly alConfirmarBorrado: () => void;
  readonly alCancelarBorrado: () => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

export function PantallaIa({
  mensajes,
  conversaciones,
  conversacionId,
  borrador,
  avisoDeBorrador = null,
  autorizado,
  sinPermiso = false,
  cargando = false,
  pensando = false,
  borrando = false,
  confirmandoBorrado = false,
  demasiadoLargo = false,
  falloAlCargar = false,
  falloAlEnviar = false,
  falloAlBorrar = false,
  sinGuardar = null,
  sinRespuesta = null,
  alEscribir,
  alEnviar,
  alReintentarCarga,
  alReintentarRespuesta,
  alAutorizar,
  alSeguirSinPermiso,
  alAbrirConversacion,
  alPedirBorrado,
  alConfirmarBorrado,
  alCancelarBorrado,
  alLeer,
}: PropsPantallaIa) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { height, fontScale } = useWindowDimensions();
  // Lo que no se pudo guardar se ve en su sitio, como una más.
  const dichos = useMemo<readonly Dicho[]>(
    () =>
      sinGuardar === null
        ? mensajes
        : [
            ...mensajes,
            {
              ...sinGuardar,
              id: SIN_GUARDAR,
              rol: 'asistente',
              cortada: sinGuardar.cortada === true,
            },
          ],
    [mensajes, sinGuardar],
  );
  const conAyuda = useMemo(() => conAyudaAlLado(dichos), [dichos]);

  if (cargando) {
    return (
      <PantallaBase forma="clara" titulo={t('ia.titulo')} mensajeCargando={t('ia.cargando')} />
    );
  }

  const ultimo = dichos.at(-1);
  const pideAyuda = ultimo?.categoriaSeguridad === 'crisis';
  const abierta = conversacionId !== null || dichos.length > 0;
  const apretada = abierta && height / fontScale < ALTO_PARA_TODO;

  // Solo la primera vez. Con algo ya hablado o a medio escribir, el permiso se pide sin
  // tapar nada.
  if (
    !autorizado &&
    !sinPermiso &&
    !abierta &&
    !pensando &&
    !falloAlCargar &&
    conversaciones.length === 0 &&
    borrador === '' &&
    avisoDeBorrador === null
  ) {
    return <AntesDeEmpezar alPermitir={alAutorizar} alSeguirSinPermiso={alSeguirSinPermiso} />;
  }

  const permiso =
    autorizado || pideAyuda ? null : (
      // Qué sale del dispositivo, dicho antes de que salga. Debajo de «llama a
      // emergencias» no se pide permiso para nada.
      <Aviso
        icono="privacidad"
        titulo={t('ia.primeraVez.envio.titulo')}
        texto={t('ia.primeraVez.envio.texto')}
      >
        <Boton
          compacto
          etiqueta={t('ia.permitir')}
          onPress={alAutorizar}
          estilo={{ marginTop: espaciado.sm, alignSelf: 'flex-start' }}
        />
      </Aviso>
    );

  // La pregunta está guardada: no hay que volver a escribirla.
  const reintento =
    !autorizado || pideAyuda || sinRespuesta === null || ultimo?.rol !== 'usuario' ? null : (
      <Aviso texto={t(sinRespuesta === 'pendiente' ? 'ia.sinContestar' : `ia.${sinRespuesta}`)}>
        {/* Hoy ya no va a contestar: no se ofrece probar. */}
        {sinRespuesta === 'topeDiario' ? null : (
          <Boton
            compacto
            etiqueta={t('comun.reintentar')}
            onPress={alReintentarRespuesta}
            estilo={{ marginTop: espaciado.sm, alignSelf: 'flex-start' }}
          />
        )}
      </Aviso>
    );
  const alFinal = pensando ? <Pensando /> : (reintento ?? permiso);

  const sinCargar = (
    // Sin poder abrirlas se puede seguir escribiendo: por eso el aviso va aquí y no en
    // lugar de la pantalla.
    <ErrorDePantalla
      mensaje={t('ia.errores.carga')}
      {...(alReintentarCarga === undefined ? {} : { alReintentar: alReintentarCarga })}
    />
  );

  // Con algo escrito, tocar una sugerencia lo borraría.
  const sugerencias =
    !autorizado ||
    // Salvo con una a medias, que lo que se quiere es el resto.
    (apretada && ultimo?.cortada !== true) ||
    pensando ||
    pideAyuda ||
    borrador !== '' ||
    ultimo?.rol === 'usuario'
      ? []
      : abierta
        ? (ultimo?.cortada === true ? PARA_ACABAR : PARA_SEGUIR).map(
            (cual) => `ia.sugerencias.seguir.${cual}` as const,
          )
        : PARA_EMPEZAR.map((cual) => `ia.sugerencias.empezar.${cual}` as const);

  return (
    <PantallaBase
      forma="clara"
      titulo={t('ia.titulo')}
      // Nunca deja de verse: no es una autoridad espiritual.
      descripcion={t(apretada ? 'ia.descripcionBreve' : 'ia.descripcion')}
      // De una conversación se vuelve a la lista. Mientras se espera no: es de esta.
      {...(abierta && !pensando ? { alVolver: () => alAbrirConversacion(null) } : {})}
      sinPestanas={confirmandoBorrado}
      menu={[
        // Mientras se espera una respuesta no se cambia: es de esta conversación.
        ...(abierta && !pensando
          ? [
              {
                icono: 'anadir' as const,
                etiqueta: t('ia.nuevaConversacion'),
                alPulsar: () => alAbrirConversacion(null),
              },
            ]
          : []),
        {
          icono: 'papelera',
          etiqueta: t('ia.borrarMemoria'),
          destructivo: true,
          alPulsar: alPedirBorrado,
        },
      ]}
      pie={
        confirmandoBorrado ? (
          <HojaInferior titulo={t('ia.borrarMemoria')} alCerrar={alCancelarBorrado}>
            <Texto>{t('ia.confirmarBorrado')}</Texto>
            {falloAlBorrar ? <Aviso clase="error" texto={t('ia.errores.borrado')} /> : null}
            <Boton
              destructivo
              etiqueta={t('ia.borrarTodo')}
              onPress={alConfirmarBorrado}
              cargando={borrando}
              deshabilitado={pensando}
            />
          </HojaInferior>
        ) : (
          <>
            {avisoDeBorrador}
            {falloAlEnviar ? <Aviso clase="error" texto={t('ia.errores.envio')} /> : null}
            {sugerencias.length === 0 ? null : (
              <Fichas enLinea>
                {sugerencias.map((clave) => (
                  // Se queda escrita y no se envía: lo que sale de aquí se ha visto antes.
                  <Ficha
                    key={clave}
                    accion
                    etiqueta={t(`${clave}.etiqueta`)}
                    alPulsar={() => alEscribir(t(`${clave}.texto`))}
                  />
                ))}
              </Fichas>
            )}
            <CampoDeMensaje
              texto={borrador}
              pensando={pensando}
              demasiadoLargo={demasiadoLargo}
              alEscribir={alEscribir}
              alEnviar={alEnviar}
            />
            <NotaPrivada texto={t(autorizado ? 'ia.soloEsta' : 'ia.nadaSale')} />
          </>
        )
      }
    >
      {abierta ? (
        <Lista
          // Otra conversación empieza por su propio final.
          key={conversacionId}
          data={dichos}
          hastaAbajo={false}
          sigue="ultimo"
          separacion="md"
          keyExtractor={(mensaje) => mensaje.id}
          ListEmptyComponent={falloAlCargar ? sinCargar : null}
          ListFooterComponent={
            alFinal === null ? null : <View style={{ marginTop: espaciado.md }}>{alFinal}</View>
          }
          renderItem={({ item }) => (
            <View style={{ gap: espaciado.md }}>
              <Burbuja
                propia={item.rol === 'usuario'}
                texto={item.texto}
                esCrisis={item.categoriaSeguridad === 'crisis'}
                alLeer={alLeer}
                {...(item.id === SIN_GUARDAR
                  ? { nota: t('ia.errores.respuestaSinGuardar') }
                  : item.cortada
                    ? { nota: t('ia.cortada') }
                    : {})}
              />
              {conAyuda.has(item.id) ? <AyudaAlLado /> : null}
            </View>
          )}
        />
      ) : (
        <Lista
          key="inicio"
          data={conversaciones}
          hastaAbajo={false}
          separacion="sm"
          keyExtractor={({ id }) => id}
          alPrincipio={
            permiso === null && conversaciones.length === 0 ? undefined : (
              <View style={{ gap: espaciado.lg }}>
                {permiso}
                {conversaciones.length === 0 ? null : (
                  <Texto nivel="subtitulo" accessibilityRole="header">
                    {t('ia.anteriores')}
                  </Texto>
                )}
              </View>
            )
          }
          ListEmptyComponent={
            falloAlCargar ? (
              sinCargar
            ) : permiso === null ? (
              <EstadoVacio
                icono="ia"
                tinte="azul"
                titulo={t('ia.sinMensajes.titulo')}
                mensaje={t('ia.sinMensajes.texto')}
              />
            ) : null
          }
          renderItem={({ item: { id, titulo, actualizadaEn } }) => (
            <TarjetaPulsable etiqueta={titulo} alPulsar={() => alAbrirConversacion(id)}>
              <Texto nivel="boton" numberOfLines={2}>
                {titulo}
              </Texto>
              <Texto nivel="nota" tono="secundario">
                {fechaBreve(diaDe(actualizadaEn), i18n.language, diaDe(new Date().toISOString()))}
              </Texto>
            </TarjetaPulsable>
          )}
        />
      )}
    </PantallaBase>
  );
}
