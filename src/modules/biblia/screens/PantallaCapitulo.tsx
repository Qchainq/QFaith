// Leer un capítulo. Lo que se hace con un versículo sube desde abajo al tocarlo, y el texto
// se queda donde estaba.
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { Cargando } from '@shared/components/Cargando';
import {
  ContextoTraerALaVista,
  Desplazable,
  Tramo,
  type Marco,
} from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { HojaDeLetra } from '../components/HojaDeLetra';
import { HojaDeVersiculo } from '../components/HojaDeVersiculo';
import { HojaQuitarLeido, MarcaDeLeido } from '../components/MarcaDeLeido';
import { NotaEscrita } from '../components/NotaEscrita';
import { ParaMemorizar } from '../components/ParaMemorizar';
import { TextoVersiculo } from '../components/TextoVersiculo';
import { useEmpezarEn } from '../hooks/useEmpezarEn';
import {
  notasDeVersiculo,
  subrayadosDe,
  type EstiloSubrayado,
  type NotaBiblica,
  type Versiculo,
} from '../models/biblia';
import type { SubrayadoSituado } from '../models/guardado';

export interface OtroCapitulo {
  /** «Salmo 2». */
  readonly nombre: string;
  readonly alIr: () => void;
}

export interface PropsPantallaCapitulo {
  /** «Salmo 1». */
  readonly titulo: string;
  readonly versiculos: readonly Versiculo[];
  /** `null` mientras no se sepa cuál es. */
  readonly traduccion?: { readonly nombre: string; readonly atribucion: string } | null;
  /** Por qué se lee en esta traducción, si se pidió otra. Ya traducido. */
  readonly aviso?: string | null;
  /** El versículo por el que se abre. Sin decirlo, por el principio. */
  readonly empezarEn?: number | undefined;
  /** Por dónde se iba, al volver de escribir una nota. */
  readonly sitio?: Sitio;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly notas: readonly NotaBiblica[];
  readonly subrayados?: readonly SubrayadoSituado[];
  /** Los números de los versículos favoritos de este capítulo. */
  readonly favoritos?: ReadonlySet<number>;
  /** Las notas o las marcas propias que no se han podido abrir. */
  readonly sinLoMio?: CargaFallida | null;
  readonly cargando?: boolean;
  /** Clave de i18n de por qué no se tiene el texto. */
  readonly error?: string | null;
  readonly letra?: number;
  readonly alCambiarLetra: (letra: number) => void;
  /** Lo pone, o lo quita si ya estaba. */
  readonly alSubrayar: (versiculo: number, estilo: EstiloSubrayado) => void;
  readonly alAlternarFavorito: (versiculo: number) => void;
  /** De un versículo, o del capítulo entero. */
  readonly alAnotar: (versiculo: number | null) => void;
  readonly alAbrirNota: (nota: NotaBiblica) => void;
  /** `null` si no se sabe de qué traducción es: no puede salir de aquí sin decirlo. */
  readonly alCopiar?: ((versiculo: Versiculo) => Promise<void>) | null;
  readonly alCompartir?: ((versiculo: Versiculo) => Promise<void>) | null;
  /** Un versículo en otras traducciones. `null` si no hay con cuál comparar. */
  readonly enOtras?: ((versiculo: number) => ReactNode) | null;
  /** Los días en que se leyó entero, `AAAA-MM-DD`. */
  readonly leidoEn: readonly string[];
  readonly alMarcarLeido: () => void;
  /** Quita la marca de hoy, o la de todos los días. */
  readonly alQuitarLeido: (cual: 'hoy' | 'todo') => void;
  /** `null` cuando no hay a dónde ir. */
  readonly anterior: OtroCapitulo | null;
  readonly siguiente: OtroCapitulo | null;
  /**
   * Se lee por algo de fuera, como la lectura de un plan. Dice por dónde se va donde los demás
   * tienen «Marcar como leído», y debajo del texto pone cómo seguir.
   */
  readonly alAcabar?: { readonly rotulo: string; readonly pie: ReactNode } | null;
  /** `null` si solo tiene uno, o no se sabe cuántos. */
  readonly alVerCapitulos: (() => void) | null;
  readonly alVerTraducciones: () => void;
  readonly alVolver: () => void;
  readonly alReintentar?: () => void;
}

const SIN_FAVORITOS: ReadonlySet<number> = new Set();

type Abierto =
  | { readonly que: 'versiculo'; readonly numero: number }
  | { readonly que: 'comparar' | 'memorizar'; readonly numero: number }
  | { readonly que: 'letra' }
  | { readonly que: 'quitarLeido' };

export function PantallaCapitulo({
  titulo,
  versiculos,
  traduccion = null,
  aviso = null,
  empezarEn,
  sitio,
  fallo = null,
  notas,
  subrayados = [],
  favoritos = SIN_FAVORITOS,
  sinLoMio = null,
  cargando = false,
  error = null,
  letra = 1,
  alCambiarLetra,
  alSubrayar,
  alAlternarFavorito,
  alAnotar,
  alAbrirNota,
  alCopiar = null,
  alCompartir = null,
  enOtras = null,
  leidoEn,
  alMarcarLeido,
  alQuitarLeido,
  anterior,
  siguiente,
  alAcabar = null,
  alVerCapitulos,
  alVerTraducciones,
  alVolver,
  alReintentar,
}: PropsPantallaCapitulo) {
  const { t } = useTranslation();
  const tema = useTema();
  const { cuerpo, alColocarTexto, alColocarVersiculo } = useEmpezarEn();
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const cerrar = (): void => setAbierto(null);

  const elegido =
    abierto === null || abierto.que === 'letra' || abierto.que === 'quitarLeido'
      ? undefined
      : versiculos.find(({ numero }) => numero === abierto.numero);
  const hayTexto = !cargando && error === null && versiculos.length > 0;

  // Es lo único que viene de fuera. Las notas están en el teléfono, y ni esperan a
  // que llegue ni desaparecen si no llega.
  const elTexto = () => {
    if (cargando) return <Cargando mensaje={t('biblia.cargandoCapitulo')} />;
    if (error !== null) {
      return (
        <ErrorDePantalla
          mensaje={t(error)}
          {...(alReintentar === undefined ? {} : { alReintentar })}
        />
      );
    }
    // Un pasaje enlazado puede ser de un libro que esta no trae.
    if (!hayTexto) return <EstadoVacio icono="biblia" mensaje={t('biblia.sinCapitulo')} />;
    return (
      <>
        <Tramo style={{ gap: tema.espaciado.sm }} alColocar={alColocarTexto}>
          {versiculos.map((versiculo) => {
            const { numero } = versiculo;
            const esElegido = numero === elegido?.numero;
            return (
              <EnSuSitio
                key={numero}
                elegido={esElegido}
                alColocar={numero === empezarEn ? alColocarVersiculo : undefined}
              >
                <TextoVersiculo
                  versiculo={versiculo}
                  subrayados={subrayados}
                  letra={letra}
                  elegido={esElegido}
                  alPulsar={() => setAbierto(esElegido ? null : { que: 'versiculo', numero })}
                />
                <Senales
                  favorito={favoritos.has(numero)}
                  conNota={notasDeVersiculo(notas, numero).length > 0}
                />
              </EnSuSitio>
            );
          })}
        </Tramo>
        {traduccion === null ? null : (
          <Texto nivel="pie" tono="secundario">
            {traduccion.atribucion}
          </Texto>
        )}
      </>
    );
  };

  const pie =
    abierto?.que === 'letra' ? (
      <HojaDeLetra
        letra={letra}
        alCambiar={alCambiarLetra}
        traduccion={traduccion?.nombre ?? null}
        alVerTraducciones={alVerTraducciones}
        alCerrar={cerrar}
      />
    ) : abierto?.que === 'quitarLeido' ? (
      <HojaQuitarLeido alQuitar={alQuitarLeido} alCerrar={cerrar} />
    ) : abierto?.que === 'versiculo' && elegido !== undefined ? (
      <HojaDeVersiculo
        // Lo copiado, y lo que no salió, es de un versículo.
        key={elegido.numero}
        referencia={`${titulo}:${elegido.numero}`}
        estilos={new Set(subrayadosDe(subrayados, elegido.numero).map(({ estilo }) => estilo))}
        alSubrayar={(estilo) => alSubrayar(elegido.numero, estilo)}
        guardado={favoritos.has(elegido.numero)}
        alGuardar={() => alAlternarFavorito(elegido.numero)}
        conNota={notasDeVersiculo(notas, elegido.numero).length > 0}
        alAnotar={() => alAnotar(elegido.numero)}
        alMemorizar={() => setAbierto({ que: 'memorizar', numero: elegido.numero })}
        alCopiar={alCopiar === null ? null : () => alCopiar(elegido)}
        alCompartir={alCompartir === null ? null : () => alCompartir(elegido)}
        alComparar={
          enOtras === null ? null : () => setAbierto({ que: 'comparar', numero: elegido.numero })
        }
        alCerrar={cerrar}
      />
    ) : (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.sm + 2 }}>
        <AOtro cual={anterior} icono="volver" pista={t('biblia.capituloAnterior')} />
        {alAcabar !== null ? (
          <Texto nivel="nota" tono="secundario" style={{ flex: 1, textAlign: 'center' }}>
            {alAcabar.rotulo}
          </Texto>
        ) : hayTexto ? (
          <MarcaDeLeido
            leidoEn={leidoEn}
            alMarcar={alMarcarLeido}
            alQuitar={() => {
              // Si solo se leyó hoy, no hay nada que elegir.
              if (new Set(leidoEn).size > 1) setAbierto({ que: 'quitarLeido' });
              else alQuitarLeido('todo');
            }}
          />
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <AOtro cual={siguiente} icono="seguir" pista={t('biblia.capituloSiguiente')} />
      </View>
    );

  return (
    <PantallaBase
      titulo={titulo}
      forma="centrada"
      enHoja
      sinPestanas
      alPulsarTitulo={
        alVerCapitulos === null
          ? null
          : {
              pista: t('biblia.lectura.verCapitulos'),
              abierto: false,
              alPulsar: alVerCapitulos,
            }
      }
      alVolver={alVolver}
      fallo={fallo}
      botones={[
        {
          icono: 'letra',
          etiqueta: t('biblia.letra.titulo'),
          alPulsar: () => setAbierto(abierto?.que === 'letra' ? null : { que: 'letra' }),
        },
        {
          icono: 'editar',
          etiqueta: t('biblia.nota.delCapitulo'),
          alPulsar: () => alAnotar(null),
        },
      ]}
      pie={pie}
      encima={
        elegido === undefined || (abierto?.que !== 'comparar' && abierto?.que !== 'memorizar')
          ? null
          : {
              titulo: `${titulo}:${elegido.numero}`,
              contenido: (
                <Desplazable>
                  {abierto.que === 'comparar' ? (
                    enOtras?.(elegido.numero)
                  ) : (
                    <ParaMemorizar
                      texto={elegido.texto}
                      atribucion={traduccion?.nombre ?? null}
                      letra={letra}
                    />
                  )}
                </Desplazable>
              ),
              alCerrar: () => setAbierto({ que: 'versiculo', numero: elegido.numero }),
            }
      }
    >
      <Desplazable separacion="lg" ref={cuerpo} sitio={sitio}>
        {aviso === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {aviso}
          </Texto>
        )}
        <AvisoDeCarga carga={sinLoMio} />
        {elTexto()}
        {hayTexto ? alAcabar?.pie : null}
        {notas.length === 0 ? null : (
          <Seccion titulo={t('biblia.misNotas')}>
            {notas.map((nota) => (
              <NotaEscrita
                key={nota.id}
                referencia={referenciaLegible(t, nota)}
                texto={nota.texto}
                alAbrir={() => alAbrirNota(nota)}
              />
            ))}
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

/** Al elegirlo, sube si lo que se abre abajo lo iba a tapar. */
function EnSuSitio({
  elegido,
  alColocar,
  children,
}: {
  readonly elegido: boolean;
  readonly alColocar: ReturnType<typeof useEmpezarEn>['alColocarVersiculo'] | undefined;
  readonly children: ReactNode;
}) {
  const traer = useContext(ContextoTraerALaVista);
  const marco = useRef<Marco | null>(null);
  useEffect(() => {
    if (elegido && marco.current !== null) traer?.(marco.current);
  }, [elegido, traer]);
  return (
    <View
      onLayout={(evento) => {
        marco.current = evento.nativeEvent.layout;
        alColocar?.(evento);
      }}
    >
      {children}
    </View>
  );
}

/** Lo que tiene un versículo y no se ve en su texto. En el margen, sin quitarle sitio. */
function Senales({ favorito, conNota }: { readonly favorito: boolean; readonly conNota: boolean }) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const una = (icono: NombreIcono, nombre: string) => (
    <View accessible accessibilityLabel={nombre}>
      <Icono nombre={icono} color={colores.acento} tamano={13} />
    </View>
  );
  if (!favorito && !conNota) return null;
  return (
    <View style={{ position: 'absolute', right: -17, top: 9, gap: 5, pointerEvents: 'none' }}>
      {favorito ? una('guardadoLleno', t('biblia.guardar.guardado')) : null}
      {conNota ? una('editar', t('biblia.nota.conNota')) : null}
    </View>
  );
}

/** Dice a dónde lleva: al acabar un libro, el siguiente capítulo es de otro. */
function AOtro({
  cual,
  icono,
  pista,
}: {
  readonly cual: OtroCapitulo | null;
  readonly icono: 'volver' | 'seguir';
  readonly pista: string;
}) {
  // Su hueco se queda: sin él, el botón de en medio se correría.
  if (cual === null) return <View style={{ width: AREA_TACTIL_MINIMA }} />;
  return (
    <BotonesDeCabecera
      botones={[{ icono, etiqueta: `${pista}: ${cual.nombre}`, alPulsar: cual.alIr }]}
    />
  );
}
