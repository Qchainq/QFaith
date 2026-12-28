// Leer un capítulo, señalar versículos y escribir notas sobre él.
//
// Las dos naturalezas del módulo conviven en esta pantalla: arriba el texto
// público, abajo lo que la persona escribe, que sí es suyo y va cifrado. El
// aviso lo dice explícitamente para que no haya confusión sobre qué se
// guarda con qué.
import { useState, type ReactNode } from 'react';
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
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Icono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useIntento, type CargaFallida } from '@shared/errores/fallos';
import { useSalida } from '@shared/navigation/salida';
import { useTema } from '@shared/theme/ProveedorTema';

import { AccionesDeVersiculo } from '../components/AccionesDeVersiculo';
import { TextoVersiculo } from '../components/TextoVersiculo';
import { useEmpezarEn } from '../hooks/useEmpezarEn';
import {
  subrayadosDe,
  type ContenidoNota,
  type EstiloSubrayado,
  type NotaBiblica,
  type Subrayado,
  type Versiculo,
} from '../models/biblia';

export interface OtroCapitulo {
  /** «Salmo 2». */
  readonly nombre: string;
  readonly alIr: () => void;
}

export interface PropsPantallaCapitulo {
  /** «Salmo 1». */
  readonly titulo: string;
  readonly versiculos: readonly Versiculo[];
  /** De qué traducción es el texto y quién la publica. Ya escrito. */
  readonly traduccion?: string | null;
  /** Por dónde se abre: un versículo, o las notas. Sin decirlo, por el principio. */
  readonly empezarEn?: number | 'notas' | undefined;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly notas: readonly NotaBiblica[];
  readonly subrayados?: readonly Subrayado[];
  /** Los números de los versículos favoritos de este capítulo. */
  readonly favoritos?: ReadonlySet<number>;
  /** Las notas o las marcas propias que no se han podido abrir. */
  readonly sinLoMio?: CargaFallida | null;
  readonly cargando?: boolean;
  readonly error?: boolean;
  readonly guardando?: boolean;
  /** Dónde queda a salvo la nota mientras no se guarda. */
  readonly aMedias?: AMedias<ContenidoNota>;
  readonly alGuardarNota: (texto: string) => Promise<void>;
  readonly alAbrirNota: (nota: NotaBiblica) => void;
  readonly alSubrayar: (versiculo: number, estilo: EstiloSubrayado) => void;
  readonly alQuitarSubrayado: (id: string) => void;
  readonly alAlternarFavorito: (versiculo: number) => void;
  /** `null` si no se sabe de qué traducción es: no puede salir de aquí sin decirlo. */
  readonly alCopiar?: ((versiculo: Versiculo) => Promise<void>) | null;
  readonly alCompartir?: ((versiculo: Versiculo) => Promise<void>) | null;
  /** Un versículo en otras traducciones. `null` si no hay con cuál comparar. */
  readonly enOtras?: ((versiculo: number) => ReactNode) | null;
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

const SIN_FAVORITOS: ReadonlySet<number> = new Set();

export function PantallaCapitulo({
  titulo,
  versiculos,
  traduccion = null,
  empezarEn,
  fallo = null,
  notas,
  subrayados = [],
  favoritos = SIN_FAVORITOS,
  sinLoMio = null,
  cargando = false,
  error = false,
  guardando = false,
  aMedias,
  alGuardarNota,
  alAbrirNota,
  alSubrayar,
  alQuitarSubrayado,
  alAlternarFavorito,
  alCopiar = null,
  alCompartir = null,
  enOtras = null,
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
  const { cuerpo, alColocarTexto, alColocarVersiculo, alColocarNotas } = useEmpezarEn();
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
          <NotaEscrita key={item.id} nota={item} alAbrir={() => alAbrirNota(item)} />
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
    // Un pasaje enlazado puede ser de un libro que esta no trae.
    if (versiculos.length === 0) {
      return <EstadoVacio icono="biblia" mensaje={t('biblia.sinCapitulo')} />;
    }
    return (
      <>
        <View style={{ gap: tema.espaciado.sm }} onLayout={alColocarTexto}>
          {versiculos.map((versiculo) => {
            const abierto = eligiendo === versiculo.numero;

            return (
              <View
                key={versiculo.numero}
                // Con una nota recuperada arriba, bajar la escondería.
                onLayout={
                  versiculo.numero === empezarEn && !notasPrimero ? alColocarVersiculo : undefined
                }
              >
                <View style={{ flexDirection: 'row', gap: tema.espaciado.sm }}>
                  <View style={{ flex: 1 }}>
                    <TextoVersiculo
                      versiculo={versiculo}
                      subrayados={subrayados}
                      alPulsar={() => setEligiendo(abierto ? null : versiculo.numero)}
                    />
                  </View>
                  {favoritos.has(versiculo.numero) ? (
                    <View
                      accessible
                      accessibilityLabel={t('biblia.favoritos.favorito')}
                      style={{ marginTop: tema.espaciado.xs + 2 }}
                    >
                      <Icono nombre="favorito" color={tema.colores.espiritual} tamano={16} />
                    </View>
                  ) : null}
                </View>

                {abierto ? (
                  <AccionesDeVersiculo
                    subrayados={subrayadosDe(subrayados, versiculo.numero)}
                    alSubrayar={(estilo) => {
                      alSubrayar(versiculo.numero, estilo);
                      setEligiendo(null);
                    }}
                    alQuitarSubrayado={(id) => {
                      alQuitarSubrayado(id);
                      setEligiendo(null);
                    }}
                    esFavorito={favoritos.has(versiculo.numero)}
                    alAlternarFavorito={() => alAlternarFavorito(versiculo.numero)}
                    alCopiar={alCopiar === null ? null : () => alCopiar(versiculo)}
                    alCompartir={alCompartir === null ? null : () => alCompartir(versiculo)}
                    enOtras={enOtras === null ? null : () => enOtras(versiculo.numero)}
                  />
                ) : null}
              </View>
            );
          })}
        </View>

        {traduccion === null ? null : (
          <Texto nivel="pie" tono="tenue">
            {traduccion}
          </Texto>
        )}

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
      <Desplazable separacion="lg" ref={cuerpo}>
        {notasPrimero ? misNotas : null}
        {elTexto()}
        {/* También sin texto: lo escrito en los demás capítulos sí está aquí. */}
        {pasarDeCapitulo}
        {notasPrimero ? null : (
          // Hasta que no está el texto encima, no se sabe dónde quedan.
          <View onLayout={empezarEn === 'notas' && !cargando ? alColocarNotas : undefined}>
            {misNotas}
          </View>
        )}

        <BotonDeSalida
          variante="texto"
          etiqueta={t('biblia.volverALibros')}
          onPress={alVerLibros}
        />
      </Desplazable>
    </PantallaBase>
  );
}

/** Abrirla es salir del capítulo: si hay otra a medias, se pregunta antes. */
function NotaEscrita({
  nota,
  alAbrir,
}: {
  readonly nota: NotaBiblica;
  readonly alAbrir: () => void;
}) {
  const salir = useSalida();
  return (
    <TarjetaPulsable etiqueta={nota.texto} alPulsar={() => salir(alAbrir)}>
      <Texto nivel="texto">{nota.texto}</Texto>
    </TarjetaPulsable>
  );
}
