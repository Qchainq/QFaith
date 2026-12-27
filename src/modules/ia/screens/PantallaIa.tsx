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
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Conversacion, Mensaje } from '../models/conversacion';

export interface PropsPantallaIa {
  readonly mensajes: readonly Mensaje[];
  readonly conversaciones: readonly Conversacion[];
  readonly conversacionId: string | null;
  readonly borrador: string;
  readonly autorizado: boolean;
  readonly cargando?: boolean;
  readonly pensando?: boolean;
  readonly borrando?: boolean;
  readonly confirmandoBorrado?: boolean;
  readonly alEscribir: (texto: string) => void;
  readonly alEnviar: () => void;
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
  autorizado,
  cargando = false,
  pensando = false,
  borrando = false,
  confirmandoBorrado = false,
  alEscribir,
  alEnviar,
  alAutorizar,
  alAbrirConversacion,
  alPedirBorrado,
  alConfirmarBorrado,
  alCancelarBorrado,
}: PropsPantallaIa) {
  const { t } = useTranslation();
  const tema = useTema();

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
          />
        ) : conversaciones.length > 0 ? (
          // Solo cuando hay algo que retomar; con una abierta estorbaría.
          <Opciones<string | null>
            enLinea
            opciones={conversaciones.map(({ id, titulo }) => ({ valor: id, etiqueta: titulo }))}
            valor={null}
            alElegir={alAbrirConversacion}
          />
        ) : null
      }
    >
      <Lista
        data={mensajes}
        hastaAbajo={false}
        sigueLoUltimo={mensajes.length > 0}
        separacion="sm"
        keyExtractor={(mensaje) => mensaje.id}
        ListEmptyComponent={<EstadoVacio icono="ia" mensaje={t('ia.sinMensajes')} />}
        ListFooterComponent={
          <View style={{ gap: tema.espaciado.md, marginTop: tema.espaciado.md }}>
            {autorizado ? null : (
              // Qué sale del dispositivo, dicho antes de que salga.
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
                <Boton
                  variante="secundario"
                  destructivo
                  etiqueta={borrando ? t('ia.borrando') : t('ia.borrarMemoria')}
                  onPress={alConfirmarBorrado}
                  cargando={borrando}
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
        renderItem={({ item }) => {
          const propio = item.rol === 'usuario';
          const sobreAzul = { color: tema.colores.acentoContraste };
          const contenido = (
            <>
              <Texto nivel="pie" {...(propio ? { style: sobreAzul } : { tono: 'tenue' as const })}>
                {propio ? t('ia.tu') : t('ia.asistente')}
              </Texto>
              <Texto nivel="texto" {...(propio ? { style: sobreAzul } : {})}>
                {item.texto}
              </Texto>
              {item.categoriaSeguridad === 'crisis' ? (
                <Texto nivel="nota" tono="secundario">
                  {t('ia.avisoCrisis')}
                </Texto>
              ) : null}
            </>
          );
          // Lo propio a la derecha y sobre azul; quién habla lo dice además el
          // rótulo, que es lo que oye quien no ve los lados.
          return propio ? (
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
        }}
      />

      <View style={{ gap: tema.espaciado.sm, paddingTop: tema.espaciado.sm }}>
        <CampoTexto
          etiqueta={t('ia.campoMensaje')}
          value={borrador}
          onChangeText={alEscribir}
          multiline
          numberOfLines={1}
          deshabilitado={pensando}
        />
        <Boton
          icono="enviar"
          etiqueta={pensando ? t('ia.pensando') : t('ia.enviar')}
          onPress={alEnviar}
          cargando={pensando}
          deshabilitado={borrador.trim().length === 0}
        />
      </View>
    </PantallaBase>
  );
}
