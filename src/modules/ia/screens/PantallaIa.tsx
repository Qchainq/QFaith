// Conversación con el acompañante. Pantalla pura.
//
// Tres cosas de esta pantalla no son decoración:
//
//   1. **La advertencia de que no es una autoridad va siempre visible**, no
//      escondida en un aviso que se acepta una vez. Quien abre esto en un mal
//      momento tiene que verlo.
//   2. **El permiso de envío se pide antes de poder escribir**, con el texto
//      que explica exactamente qué sale del dispositivo y qué no.
//   3. **Borrar la memoria está aquí**, no enterrado en ajustes (Documento 6:
//      la opción debe ser visible y funcionar de verdad).
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { RespuestaAsistente } from '@shared/services/ia/tipos';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Conversacion, Mensaje } from '../models/conversacion';

const SIN_GUARDAR = 'sin-guardar';

type Dicho = Pick<Mensaje, 'id' | 'rol' | 'texto' | 'categoriaSeguridad'>;

export interface PropsPantallaIa {
  readonly mensajes: readonly Mensaje[];
  readonly conversaciones: readonly Conversacion[];
  readonly conversacionId: string | null;
  readonly borrador: string;
  /** Que había algo escrito y no se puede abrir. */
  readonly avisoDeBorrador?: ReactNode;
  readonly autorizado: boolean;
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
  readonly alEscribir: (texto: string) => void;
  readonly alEnviar: () => void;
  readonly alReintentarCarga?: () => void;
  readonly alAutorizar: () => void;
  readonly alAbrirConversacion: (id: string | null) => void;
  readonly alPedirBorrado: () => void;
  readonly alConfirmarBorrado: () => void;
  readonly alCancelarBorrado: () => void;
}

export function PantallaIa({
  mensajes,
  conversaciones,
  conversacionId,
  borrador,
  avisoDeBorrador = null,
  autorizado,
  cargando = false,
  pensando = false,
  borrando = false,
  confirmandoBorrado = false,
  demasiadoLargo = false,
  falloAlCargar = false,
  falloAlEnviar = false,
  falloAlBorrar = false,
  sinGuardar = null,
  alEscribir,
  alEnviar,
  alReintentarCarga,
  alAutorizar,
  alAbrirConversacion,
  alPedirBorrado,
  alConfirmarBorrado,
  alCancelarBorrado,
}: PropsPantallaIa) {
  const { t } = useTranslation();
  const tema = useTema();

  // Lo que no se pudo guardar se ve en su sitio, como una más.
  const dichos: readonly Dicho[] =
    sinGuardar === null
      ? mensajes
      : [...mensajes, { ...sinGuardar, id: SIN_GUARDAR, rol: 'asistente' }];
  const pideAyuda = dichos.at(-1)?.categoriaSeguridad === 'crisis';

  if (cargando) {
    return <PantallaBase titulo={t('ia.titulo')} mensajeCargando={t('ia.cargando')} />;
  }

  return (
    <PantallaBase
      titulo={t('ia.titulo')}
      // Nunca deja de verse: no es una autoridad espiritual.
      descripcion={t('ia.descripcion')}
      bajoElTitulo={
        conversacionId !== null ? (
          <Boton
            variante="secundario"
            icono="anadir"
            etiqueta={t('ia.nuevaConversacion')}
            onPress={() => alAbrirConversacion(null)}
            // La respuesta que se espera es de esta conversación.
            deshabilitado={pensando}
          />
        ) : conversaciones.length > 0 ? (
          // Solo cuando hay algo que retomar; con una abierta estorbaría.
          <Opciones<string | null>
            enLinea
            opciones={conversaciones.map(({ id, titulo }) => ({ valor: id, etiqueta: titulo }))}
            valor={null}
            alElegir={alAbrirConversacion}
            deshabilitado={pensando}
          />
        ) : null
      }
    >
      <Lista
        // Otra conversación empieza por su propio final.
        key={conversacionId}
        data={dichos}
        hastaAbajo={false}
        sigue={confirmandoBorrado ? 'final' : 'ultimo'}
        separacion="sm"
        keyExtractor={(mensaje) => mensaje.id}
        ListEmptyComponent={
          // Sin poder abrirlas se puede seguir escribiendo: por eso el aviso va
          // aquí y no en lugar de la pantalla.
          falloAlCargar ? (
            <ErrorDePantalla
              mensaje={t('ia.errores.carga')}
              {...(alReintentarCarga === undefined ? {} : { alReintentar: alReintentarCarga })}
            />
          ) : autorizado ? (
            <EstadoVacio icono="ia" mensaje={t('ia.sinMensajes')} />
          ) : (
            // Con la ilustración, en un teléfono normal el botón del permiso
            // queda cortado: hasta que se dé, el sitio es suyo.
            <Texto nivel="texto" tono="secundario">
              {t('ia.sinMensajes')}
            </Texto>
          )
        }
        ListFooterComponent={
          <View style={{ gap: tema.espaciado.md, marginTop: tema.espaciado.md }}>
            {autorizado || pideAyuda ? null : (
              // Qué sale del dispositivo, dicho antes de que salga. Debajo de
              // «llama a emergencias» no se pide permiso para nada.
              <Aviso icono="privacidad" texto={t('ia.avisoEnvio')}>
                <Boton
                  variante="secundario"
                  etiqueta={t('ia.autorizarEnvio')}
                  onPress={alAutorizar}
                  estilo={{ marginTop: tema.espaciado.xs }}
                />
              </Aviso>
            )}

            {confirmandoBorrado ? (
              <Superficie separacion="sm">
                <Texto nivel="texto">{t('ia.confirmarBorrado')}</Texto>
                {falloAlBorrar ? <Aviso clase="error" texto={t('ia.errores.borrado')} /> : null}
                <Boton
                  variante="secundario"
                  destructivo
                  etiqueta={borrando ? t('ia.borrando') : t('ia.borrarMemoria')}
                  onPress={alConfirmarBorrado}
                  cargando={borrando}
                  deshabilitado={pensando}
                />
                <Boton
                  variante="texto"
                  etiqueta={t('ia.cancelar')}
                  onPress={alCancelarBorrado}
                  deshabilitado={borrando}
                />
              </Superficie>
            ) : (
              <Boton variante="texto" etiqueta={t('ia.borrarMemoria')} onPress={alPedirBorrado} />
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Burbuja
            propia={item.rol === 'usuario'}
            texto={item.texto}
            esCrisis={item.categoriaSeguridad === 'crisis'}
            {...(item.id === SIN_GUARDAR ? { nota: t('ia.errores.respuestaSinGuardar') } : {})}
          />
        )}
      />

      <View style={{ gap: tema.espaciado.sm, paddingTop: tema.espaciado.sm }}>
        {avisoDeBorrador}
        {falloAlEnviar ? <Aviso clase="error" texto={t('ia.errores.envio')} /> : null}
        <CampoTexto
          etiqueta={t('ia.campoMensaje')}
          value={borrador}
          onChangeText={alEscribir}
          multiline
          numberOfLines={1}
          deshabilitado={pensando}
          {...(demasiadoLargo ? { error: t('ia.errores.largo') } : {})}
        />
        <Boton
          icono="enviar"
          etiqueta={pensando ? t('ia.pensando') : t('ia.enviar')}
          onPress={() => {
            // Con el teclado puesto casi no queda sitio para leer la respuesta.
            Keyboard.dismiss();
            alEnviar();
          }}
          cargando={pensando}
          deshabilitado={borrador.trim().length === 0 || demasiadoLargo}
        />
      </View>
    </PantallaBase>
  );
}

interface PropsBurbuja {
  readonly propia: boolean;
  readonly texto: string;
  readonly esCrisis: boolean;
  /** Algo que decir de ella, ya traducido. */
  readonly nota?: string;
}

function Burbuja({ propia, texto, esCrisis, nota }: PropsBurbuja) {
  const { t } = useTranslation();
  const tema = useTema();
  const sobreAzul = { color: tema.colores.acentoContraste };
  const contenido = (
    <>
      <Texto nivel="pie" {...(propia ? { style: sobreAzul } : { tono: 'tenue' as const })}>
        {propia ? t('ia.tu') : t('ia.asistente')}
      </Texto>
      <Texto nivel="texto" {...(propia ? { style: sobreAzul } : {})}>
        {texto}
      </Texto>
      {esCrisis ? (
        <Texto nivel="nota" tono="secundario">
          {t('ia.avisoCrisis')}
        </Texto>
      ) : null}
      {nota === undefined ? null : (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {nota}
        </Texto>
      )}
    </>
  );
  // Lo propio a la derecha y sobre azul; quién habla lo dice además el rótulo,
  // que es lo que oye quien no ve los lados.
  return propia ? (
    <View
      style={{
        alignSelf: 'flex-end',
        maxWidth: '86%',
        padding: tema.espaciado.md,
        borderRadius: tema.radios.lg,
        borderBottomRightRadius: tema.radios.sm,
        backgroundColor: tema.colores.acento,
      }}
    >
      {contenido}
    </View>
  ) : (
    <Superficie relleno="md" estilo={{ maxWidth: '92%' }}>
      {contenido}
    </Superficie>
  );
}
