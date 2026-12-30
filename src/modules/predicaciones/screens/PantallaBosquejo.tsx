// El bosquejo por bloques: la cuarta parada.
//
// Lo que se escribe va en una lista que solo tiene pintado lo que está cerca, y el tiempo se
// queda arriba mientras se baja. Todo lo que se elige sale en una hoja, sin irse de aquí.
import {
  Fragment,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useTextoDelPasaje } from '@modules/biblia/hooks/useTextoDelPasaje';
import { Aviso } from '@shared/components/Aviso';
import type { BotonDeCabecera } from '@shared/components/BotonesDeCabecera';
import { Boton } from '@shared/components/Boton';
import type { Encima } from '@shared/components/CapaEncima';
import { Desplazable } from '@shared/components/Desplazable';
import { useHuecos } from '@shared/components/huecos';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import type { Sitio } from '@shared/components/sitio';
import { MAXIMO_DE_BLOQUES } from '@shared/services/contenido/predicacion';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import type { PropsDeParada } from '../components/deParada';
import { ElegirIlustracion } from '../components/ElegirIlustracion';
import { FormasDeArrancar, type PropsFormasDeArrancar } from '../components/FormasDeArrancar';
import {
  ClasesDeBloque,
  ComoSeCalcula,
  ElegirMinutos,
  NotaDeLaHoja,
  PasajesDelBloque,
} from '../components/HojasDelBosquejo';
import { AvisoDeQuitado, ListaDeBloques, type MandosDeLaLista } from '../components/ListaDeBloques';
import { LoQueCambiarias } from '../components/LaUltimaVez';
import { MarcoDeParada } from '../components/MarcoDeParada';
import {
  MINUTOS_DE_UN_BLOQUE,
  MINUTOS_DE_UNA_PREDICACION,
} from '../components/minutosQueSeOfrecen';
import { PartirBloque } from '../components/PartirBloque';
import { TiempoDelBosquejo } from '../components/TiempoDelBosquejo';
import { useBosquejo } from '../hooks/useBosquejo';
import { useEstrecho } from '../hooks/useEstrecho';
import { usePredicaciones } from '../hooks/usePredicaciones';
import type { Ilustracion, Predicacion } from '../models/predicacion';
import { laUltimaVez } from '../use-cases/despues';
import { sinEstrenar } from '../use-cases/filasDelBosquejo';
import { porParrafos } from '../use-cases/partirBloque';
import type { Plantilla } from '../use-cases/plantillas';
import { estaCasiLleno } from '../use-cases/taller';

export interface PropsPantallaBosquejo extends PropsDeParada {
  /** Las sueltas, para «Traer una mía». */
  readonly ilustraciones: readonly Ilustracion[];
  /** Abre «Tus ilustraciones» encima. */
  readonly alVerIlustraciones: () => void;
  /** Abre encima otra predicación. */
  readonly alAbrirOtra: (id: string) => void;
  /** Cómo se dejó el bosquejo de cada una, para encontrarlo igual al volver. */
  readonly comoSeDejaron?: RefObject<Map<string, ComoSeDejo>>;
}

export interface ComoSeDejo {
  readonly abiertos: ReadonlySet<string>;
  readonly sitio: Sitio;
}

const NINGUNA: readonly Predicacion[] = [];

/** Con menos párrafos no se gana nada partiéndolo. */
const PARA_PARTIRLO = 3;

/** Lo que tiene que quedar para los bloques y el tiempo. Con menos, el tiempo se va con ellos. */
const ALTO_PARA_EL_TIEMPO = 150;

export function PantallaBosquejo({
  predicacion,
  ilustraciones,
  alVerIlustraciones,
  alAbrirOtra,
  comoSeDejaron,
  alLeer,
  ...deParada
}: PropsPantallaBosquejo) {
  const { t } = useTranslation();
  // Ya están leídas: es solo para decir en cuáles se usó cada ilustración.
  const predicaciones = usePredicaciones().data?.todos ?? NINGUNA;
  const mandos = useRef<MandosDeLaLista>(null);
  const { id: deCual } = predicacion;
  const [comoSeDejo] = useState(
    (): ComoSeDejo =>
      comoSeDejaron?.current.get(deCual) ?? { abiertos: new Set(), sitio: { current: 0 } },
  );
  const { sitio } = comoSeDejo;
  const bosquejo = useBosquejo(predicacion, { mandos, abiertos: comoSeDejo.abiertos, alLeer });
  const { guardado, bloques, nombres, abiertos, quitados, hoja, acciones, abrirHoja } = bosquejo;
  useEffect(() => {
    comoSeDejaron?.current.set(deCual, { abiertos, sitio });
  }, [abiertos, comoSeDejaron, deCual, sitio]);
  const { minutos } = guardado.valores;
  const [ordenando, setOrdenando] = useState(false);
  /** Con el teclado abierto en uno pequeño no queda alto más que para escribir. */
  const [bajito, setBajito] = useState(false);
  // Contar palabras puede esperar a que el teléfono tenga un momento. Escribir, no.
  const paraContar = useDeferredValue(bloques);
  const conLasMias = useMemo(() => {
    const sueltas = new Set(ilustraciones.map(({ id }) => id));
    return new Set(
      bloques.flatMap(({ id, deIlustracion }) =>
        deIlustracion !== null && sueltas.has(deIlustracion) ? [id] : [],
      ),
    );
  }, [bloques, ilustraciones]);
  /** Todo en un bloque, y plegado: no se está escribiendo en él. */
  const enUnaPieza = useMemo(() => {
    const [unico, otro] = paraContar;
    if (unico === undefined || otro !== undefined || abiertos.has(unico.id)) return null;
    const parrafos = porParrafos(unico.texto);
    return parrafos.length < PARA_PARTIRLO ? null : { id: unico.id, parrafos };
  }, [abiertos, paraContar]);
  const ahora = useAhora();
  const verElTiempo = useCallback(() => abrirHoja({ cual: 'tiempo' }), [abrirHoja]);

  const vacio = bloques.length === 0;
  const seOrdena = ordenando && bloques.length > 1;
  const cerrar = (): void => abrirHoja(null);

  const ordenar = {
    icono: 'ordenar',
    etiqueta: t('predicaciones.porBloques.ordenar'),
    alPulsar: () => setOrdenando(true),
  } as const;
  // Con dos botones arriba, en uno pequeño no cabría ni el nombre de la pantalla.
  const estrecho = useEstrecho();
  const botones: readonly BotonDeCabecera[] = seOrdena
    ? [
        {
          icono: 'hecho',
          etiqueta: t('predicaciones.porBloques.ordenado'),
          alPulsar: () => setOrdenando(false),
        },
      ]
    : bloques.length < 2 || estrecho
      ? []
      : [ordenar];
  const algunoAbierto = bloques.some(({ id }) => abiertos.has(id));
  const menu: readonly AccionDeMenu[] = seOrdena
    ? []
    : [
        ...(bloques.length > 1 && estrecho ? [ordenar] : []),
        ...(bloques.length < 2
          ? []
          : algunoAbierto
            ? [
                {
                  icono: 'plegar' as const,
                  etiqueta: t('predicaciones.porBloques.plegarTodos'),
                  alPulsar: bosquejo.plegarTodos,
                },
              ]
            : [
                {
                  icono: 'desplegar' as const,
                  etiqueta: t('predicaciones.porBloques.abrirTodos'),
                  alPulsar: bosquejo.abrirTodos,
                },
              ]),
        {
          icono: 'foto',
          etiqueta: t('predicaciones.ilustraciones.titulo'),
          alPulsar: alVerIlustraciones,
        },
        ...(vacio || !sinEstrenar(bloques)
          ? []
          : [
              {
                icono: 'repetir' as const,
                etiqueta: t('predicaciones.porBloques.otraForma'),
                alPulsar: bosquejo.vaciar,
              },
            ]),
      ];

  const encima = ((): Encima | null => {
    if (hoja === null) return null;
    switch (hoja.cual) {
      case 'tiempo':
        return {
          comoHoja: true,
          titulo: t('predicaciones.porBloques.tiempo.pregunta'),
          alCerrar: cerrar,
          contenido: (
            <ElegirMinutos
              titulo={t('predicaciones.porBloques.tiempo.pregunta')}
              minutos={minutos}
              ofrecidos={MINUTOS_DE_UNA_PREDICACION}
              sinPoner={t('predicaciones.porBloques.tiempo.sinDecidir')}
              alElegir={bosquejo.ponerMinutos}
            >
              {minutos === null || bloques.length < 2 ? null : (
                <>
                  <NotaDeLaHoja>{t('predicaciones.porBloques.tiempo.repartirAyuda')}</NotaDeLaHoja>
                  <Boton
                    variante="secundario"
                    icono="organizar"
                    etiqueta={t('predicaciones.porBloques.tiempo.repartir')}
                    onPress={() => {
                      bosquejo.repartir();
                      cerrar();
                    }}
                  />
                </>
              )}
            </ElegirMinutos>
          ),
        };
      case 'anadir':
        return {
          comoHoja: true,
          titulo: t('predicaciones.porBloques.queAnadir'),
          alCerrar: cerrar,
          contenido: (
            <ClasesDeBloque
              alElegir={(clase) => {
                bosquejo.anadir(clase, hoja.tras);
                cerrar();
              }}
              alTraerUnaMia={
                ilustraciones.length === 0
                  ? undefined
                  : () => abrirHoja({ cual: 'unaMia', tras: hoja.tras })
              }
            />
          ),
        };
      case 'unaMia':
      case 'traer':
        return {
          titulo: t('predicaciones.ilustraciones.traer'),
          alCerrar: cerrar,
          contenido: (
            <ElegirIlustracion
              ilustraciones={ilustraciones}
              predicaciones={predicaciones}
              alElegir={(ilustracion) => {
                bosquejo.traer(ilustracion, hoja);
                cerrar();
              }}
              alVerTodas={alVerIlustraciones}
            />
          ),
        };
      default: {
        const donde = bloques.findIndex(({ id }) => id === hoja.id);
        const bloque = bloques[donde];
        // Lo han quitado en otro teléfono mientras la hoja estaba abierta.
        if (bloque === undefined) return null;
        const { id } = bloque;
        if (hoja.cual === 'partir') {
          return {
            comoHoja: true,
            titulo: t('predicaciones.porBloques.partir.titulo'),
            alCerrar: cerrar,
            contenido: (
              <PartirBloque
                bloque={bloque}
                cursor={hoja.cursor}
                caben={MAXIMO_DE_BLOQUES - bloques.length + 1}
                alPartir={(trozos) => {
                  bosquejo.partir(id, trozos);
                  cerrar();
                }}
                alLlevarAOtra={
                  donde === 0
                    ? undefined
                    : () => {
                        bosquejo.llevarAOtra(id);
                        cerrar();
                      }
                }
              />
            ),
          };
        }
        return {
          comoHoja: true,
          alCerrar: cerrar,
          ...(hoja.cual === 'clase'
            ? {
                titulo: t('predicaciones.porBloques.queEs'),
                contenido: (
                  <ClasesDeBloque
                    puesta={bloque.clase}
                    alElegir={(clase) => {
                      // La ayuda de su forma era para lo que era antes.
                      if (clase !== bloque.clase) acciones.cambiar(id, { clase, guia: '' });
                      cerrar();
                    }}
                  />
                ),
              }
            : hoja.cual === 'pasajes'
              ? {
                  titulo: nombres[donde]?.parte ?? '',
                  contenido: (
                    <PasajesDelBloque
                      pasajes={bloque.pasajes}
                      alCambiar={(pasajes) => acciones.cambiar(id, { pasajes })}
                    />
                  ),
                }
              : {
                  titulo: t('predicaciones.porBloques.cuantoDura'),
                  contenido: (
                    <ElegirMinutos
                      titulo={t('predicaciones.porBloques.cuantoDura')}
                      minutos={bloque.minutos}
                      ofrecidos={MINUTOS_DE_UN_BLOQUE}
                      sinPoner={t('predicaciones.porBloques.porLoEscrito')}
                      alElegir={(suyos) => acciones.cambiar(id, { minutos: suyos })}
                    >
                      <ComoSeCalcula bloque={bloque} />
                    </ElegirMinutos>
                  ),
                }),
        };
      }
    }
  })();

  const elTiempo = (
    <TiempoDelBosquejo bloques={paraContar} previstos={minutos} alCambiar={verElTiempo} />
  );
  const ultima = laUltimaVez(predicacion, ahora);
  const encimaDelPrimero = [
    bajito ? <Fragment key="tiempo">{elTiempo}</Fragment> : null,
    ultima === null || ultima.cambiaria.trim() === '' || seOrdena ? null : (
      <LoQueCambiarias key="ultima" vez={ultima} />
    ),
    estaCasiLleno(paraContar) ? (
      <Aviso key="lleno" texto={t('predicaciones.porBloques.partir.casiLleno')} />
    ) : null,
    // `bloques` y no solo lo que se cuenta, que va un paso por detrás: se quita al partirlo.
    enUnaPieza === null || bloques.length > 1 ? null : (
      <Aviso key="pieza" icono="partir" texto={t('predicaciones.porBloques.partir.ofrecer')}>
        <Boton
          variante="texto"
          compacto
          estilo={{ alignSelf: 'flex-start' }}
          etiqueta={t('predicaciones.porBloques.partir.partirlo', {
            count: enUnaPieza.parrafos.length,
          })}
          onPress={() => bosquejo.partir(enUnaPieza.id, enUnaPieza.parrafos)}
        />
      </Aviso>
    ),
  ].filter((uno) => uno !== null);
  const { aparte } = bosquejo;
  const [primero] = predicacion.pasajes;
  return (
    <MarcoDeParada
      parada="bosquejo"
      predicacion={predicacion}
      guardado={guardado}
      fallo={bosquejo.fallo}
      botones={botones}
      menu={menu}
      encima={encima}
      {...deParada}
    >
      {(seguir) =>
        vacio ? (
          <Desplazable separacion="lg">
            {quitados.map((quitado) => (
              <AvisoDeQuitado key={quitado.bloque.id} quitado={quitado} acciones={acciones} />
            ))}
            {primero !== undefined && primero.versiculoInicio === null ? (
              <FormasDelCapitulo
                pasaje={primero}
                minutos={minutos}
                alCambiarMinutos={bosquejo.ponerMinutos}
                alElegir={bosquejo.arrancar}
              />
            ) : (
              <FormasDeArrancar
                minutos={minutos}
                alCambiarMinutos={bosquejo.ponerMinutos}
                alElegir={(plantilla) => bosquejo.arrancar(plantilla, null)}
              />
            )}
          </Desplazable>
        ) : (
          <View
            style={styles.lleno}
            onLayout={({ nativeEvent }) =>
              setBajito(nativeEvent.layout.height < ALTO_PARA_EL_TIEMPO)
            }
          >
            {bajito ? null : <SiempreALaVista>{elTiempo}</SiempreALaVista>}
            <ListaDeBloques
              ref={mandos}
              bloques={bloques}
              nombres={nombres}
              quitados={quitados}
              partido={bosquejo.partido}
              abiertos={abiertos}
              ordenando={seOrdena}
              reciente={bosquejo.reciente}
              conLasMias={conLasMias}
              cabeOtro={bosquejo.cabeOtro}
              acciones={acciones}
              sitio={sitio}
              encimaDelPrimero={encimaDelPrimero.length === 0 ? null : encimaDelPrimero}
              alAnadirAlFinal={() => abrirHoja({ cual: 'anadir', tras: undefined })}
              alFinal={
                seOrdena ? null : (
                  <>
                    {aparte === null ? null : (
                      <Aviso
                        clase="hecho"
                        texto={t('predicaciones.porBloques.partir.aparte', {
                          titulo: aparte.titulo,
                        })}
                      >
                        <Boton
                          variante="texto"
                          compacto
                          estilo={{ alignSelf: 'flex-start' }}
                          etiqueta={t('predicaciones.porBloques.partir.abrirla')}
                          onPress={() => alAbrirOtra(aparte.id)}
                        />
                      </Aviso>
                    )}
                    {seguir}
                  </>
                )
              }
            />
          </View>
        )
      }
    </MarcoDeParada>
  );
}

/** De un capítulo entero hay que saber dónde acaba para poder partirlo. */
function FormasDelCapitulo({
  pasaje,
  alElegir,
  ...resto
}: Omit<PropsFormasDeArrancar, 'alElegir'> & {
  readonly pasaje: Referencia;
  readonly alElegir: (plantilla: Plantilla, ultimoVersiculo: number | null) => void;
}) {
  const { versiculos } = useTextoDelPasaje(pasaje);
  return (
    <FormasDeArrancar
      {...resto}
      alElegir={(plantilla) => alElegir(plantilla, versiculos.at(-1)?.numero ?? null)}
    />
  );
}

/** Lo que se desplaza pasa por debajo, y se desvanece en vez de cortarse en seco. */
function SiempreALaVista({ children }: { readonly children: React.ReactNode }) {
  const { colores, espaciado } = useTema();
  // De lado a lado: si no, las sombras de las tarjetas asomarían por los márgenes.
  const { lateral } = useHuecos();
  return (
    <View
      style={{
        zIndex: 1,
        marginHorizontal: -lateral,
        paddingHorizontal: lateral,
        paddingBottom: espaciado.xs,
        backgroundColor: colores.fondo,
      }}
    >
      {children}
      <LinearGradient
        colors={[colores.fondo, `${colores.fondo}00`]}
        style={[styles.desvanece, { height: espaciado.md }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  lleno: { flex: 1 },
  desvanece: { position: 'absolute', top: '100%', left: 0, right: 0, pointerEvents: 'none' },
});
