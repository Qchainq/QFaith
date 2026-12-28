// Leer un capítulo y escribir notas sobre él.
//
// Las dos naturalezas del módulo conviven en esta pantalla: arriba el texto
// público, abajo lo que la persona escribe, que sí es suyo y va cifrado. El
// aviso lo dice explícitamente para que no haya confusión sobre qué se
// guarda con qué.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Cargando } from '@shared/components/Cargando';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento, type CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  ESTILOS_SUBRAYADO,
  subrayadosDe,
  type ContenidoNota,
  type EstiloSubrayado,
  type NotaBiblica,
  type Subrayado,
  type Versiculo,
} from '../models/biblia';

export interface OtroCapitulo {
  /** «Salmos 2». */
  readonly nombre: string;
  readonly alIr: () => void;
}

export interface PropsPantallaCapitulo {
  /** «Salmos 1». */
  readonly titulo: string;
  readonly versiculos: readonly Versiculo[];
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly notas: readonly NotaBiblica[];
  readonly subrayados?: readonly Subrayado[];
  /** Las notas o las marcas propias que no se han podido abrir. */
  readonly sinLoMio?: CargaFallida | null;
  readonly cargando?: boolean;
  readonly error?: boolean;
  readonly guardando?: boolean;
  /** Dónde queda a salvo la nota mientras no se guarda. */
  readonly aMedias?: AMedias<ContenidoNota>;
  readonly alGuardarNota: (texto: string) => Promise<void>;
  readonly alEliminarNota: (id: string) => void;
  readonly alSubrayar?: (versiculo: number, estilo: EstiloSubrayado) => void;
  readonly alQuitarSubrayado?: (id: string) => void;
  /** Guardar por dónde va. `marcadorId` es null cuando aún no está marcado. */
  readonly alMarcar?: () => void;
  readonly marcadorId?: string | null;
  readonly alQuitarMarcador?: (id: string) => void;
  /** `null` cuando no hay a dónde ir. */
  readonly anterior: OtroCapitulo | null;
  readonly siguiente: OtroCapitulo | null;
  readonly alVolver: () => void;
  readonly alVerLibros: () => void;
  readonly alReintentar?: () => void;
}

export function PantallaCapitulo({
  titulo,
  versiculos,
  fallo = null,
  notas,
  subrayados = [],
  sinLoMio = null,
  cargando = false,
  error = false,
  guardando = false,
  aMedias,
  alGuardarNota,
  alEliminarNota,
  alSubrayar,
  alQuitarSubrayado,
  alMarcar,
  marcadorId = null,
  alQuitarMarcador,
  anterior,
  siguiente,
  alVolver,
  alVerLibros,
  alReintentar,
}: PropsPantallaCapitulo) {
  const { t } = useTranslation();
  const tema = useTema();
  const formulario = useFormulario<ContenidoNota>({
    partida: { texto: '' },
    esNuevo: true,
    // Unos espacios no son una nota.
    loQueCuenta: ({ texto }) => texto.trim(),
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  // Quien vuelve a terminar una nota no tiene que bajar el capítulo entero para
  // encontrarla. Se decide al abrir: después, el campo no se mueve.
  const [notasPrimero] = useState(formulario.aviso !== null);
  const { error: errorNota, intentar } = useIntento();
  // Qué versículo tiene abierta la paleta. Uno cada vez: dos abiertas a la vez
  // taparían el texto, que es lo que se ha venido a leer.
  const [eligiendo, setEligiendo] = useState<number | null>(null);

  const guardar = () =>
    intentar(async () => {
      await alGuardarNota(valores.texto);
      cambiar({ texto: '' });
      await descartar();
    }, 'errores.guardar');

  const misNotas = (
    <Seccion titulo={t('biblia.misNotas')} descripcion={t('biblia.notaPrivada')}>
      <AvisoDeCarga carga={sinLoMio} />
      {notas.length === 0 && sinLoMio === null ? (
        // Con una a medias debajo, sería mentira.
        notasPrimero ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('biblia.sinNotas')}
          </Texto>
        )
      ) : (
        notas.map((item) => (
          <Superficie key={item.id}>
            <Texto nivel="texto">{item.texto}</Texto>
            <Boton
              variante="texto"
              destructivo
              etiqueta={t('biblia.eliminarNota')}
              onPress={() => alEliminarNota(item.id)}
            />
          </Superficie>
        ))
      )}

      <AvisoDeBorrador formulario={formulario} />
      <CampoTexto
        etiqueta={t('biblia.campoNota')}
        value={valores.texto}
        onChangeText={(texto) => cambiar({ texto })}
        multiline
        numberOfLines={4}
        autoCapitalize="sentences"
      />
      {errorNota === null ? null : <Aviso clase="error" texto={t(errorNota)} />}
      <Boton
        etiqueta={t('biblia.guardarNota')}
        onPress={() => void guardar()}
        cargando={guardando}
      />
    </Seccion>
  );

  // Dicen a dónde llevan: al acabar un libro, el siguiente capítulo es de otro.
  const pasarDeCapitulo =
    anterior === null && siguiente === null ? null : (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
        {anterior === null ? null : (
          <BotonDeSalida
            variante="secundario"
            icono="volver"
            etiqueta={anterior.nombre}
            accessibilityHint={t('biblia.capituloAnterior')}
            onPress={anterior.alIr}
            estilo={{ flexGrow: 1 }}
          />
        )}
        {siguiente === null ? null : (
          <BotonDeSalida
            variante="secundario"
            iconoFinal="seguir"
            etiqueta={siguiente.nombre}
            accessibilityHint={t('biblia.capituloSiguiente')}
            onPress={siguiente.alIr}
            estilo={{ flexGrow: 1 }}
          />
        )}
      </View>
    );

  // Es lo único que viene de fuera. Las notas están en el teléfono, y ni esperan a
  // que llegue ni desaparecen si no llega.
  const elTexto = () => {
    if (cargando) return <Cargando mensaje={t('biblia.cargandoCapitulo')} />;
    if (error) {
      return (
        <ErrorDePantalla
          mensaje={t('biblia.sinConexion')}
          {...(alReintentar === undefined ? {} : { alReintentar })}
        />
      );
    }
    return (
      <>
        <View style={{ gap: tema.espaciado.sm }}>
          {versiculos.map((versiculo) => {
            const encima = subrayadosDe(subrayados, versiculo.numero);
            // El último que marcó queda arriba, como con dos rotuladores sobre
            // papel; los de debajo se siguen viendo porque son translúcidos.
            const ultimo = encima[encima.length - 1];
            const fondo =
              ultimo === undefined || ultimo.estilo === 'subrayado'
                ? undefined
                : tema.colores.subrayados[ultimo.estilo];

            return (
              <View key={versiculo.numero}>
                <Texto
                  nivel="lectura"
                  espiritual
                  onPress={
                    alSubrayar === undefined
                      ? undefined
                      : () => setEligiendo(eligiendo === versiculo.numero ? null : versiculo.numero)
                  }
                  style={{
                    ...(fondo === undefined ? {} : { backgroundColor: fondo }),
                    ...(ultimo?.estilo === 'subrayado'
                      ? { textDecorationLine: 'underline' as const }
                      : {}),
                  }}
                >
                  <Texto nivel="pie" tono="acento">{`${versiculo.numero}  `}</Texto>
                  {versiculo.texto}
                </Texto>

                {eligiendo === versiculo.numero && alSubrayar !== undefined && (
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: tema.espaciado.xs,
                      marginTop: tema.espaciado.xs,
                    }}
                  >
                    {ESTILOS_SUBRAYADO.map((estilo) => (
                      <Boton
                        key={estilo}
                        variante="texto"
                        etiqueta={t(`biblia.marcas.estilos.${estilo}`)}
                        onPress={() => {
                          alSubrayar(versiculo.numero, estilo);
                          setEligiendo(null);
                        }}
                      />
                    ))}
                    {encima.map((subrayado) =>
                      alQuitarSubrayado === undefined ? null : (
                        <Boton
                          key={subrayado.id}
                          variante="texto"
                          etiqueta={t('biblia.marcas.quitarSubrayado')}
                          onPress={() => {
                            alQuitarSubrayado(subrayado.id);
                            setEligiendo(null);
                          }}
                        />
                      ),
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Guardar dónde va se ofrece al final del capítulo, que es donde uno
            para de leer. Arriba sería un botón estorbando mientras se lee. */}
        {alMarcar === undefined ? null : marcadorId === null ? (
          <Boton
            variante="secundario"
            icono="memorial"
            etiqueta={t('biblia.marcas.marcar')}
            onPress={alMarcar}
          />
        ) : (
          <Boton
            variante="texto"
            etiqueta={t('biblia.marcas.quitarMarcador')}
            onPress={() => alQuitarMarcador?.(marcadorId)}
          />
        )}
      </>
    );
  };

  return (
    <PantallaBase
      titulo={titulo}
      alVolver={alVolver}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        {notasPrimero ? misNotas : null}
        {elTexto()}
        {/* También sin texto: lo escrito en los demás capítulos sí está aquí. */}
        {pasarDeCapitulo}
        {notasPrimero ? null : misNotas}

        <BotonDeSalida
          variante="texto"
          etiqueta={t('biblia.volverALibros')}
          onPress={alVerLibros}
        />
      </Desplazable>
    </PantallaBase>
  );
}
