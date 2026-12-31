// A quién se acompaña, con lo que viene o lo último de cada una. Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { palabrasDe, prepararTexto, tienePalabra } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';

import { CaminosTerminados } from '../components/CaminosTerminados';
import { ParaBuscar, type PropsParaBuscar } from '../components/ParaBuscar';
import { SeNombran } from '../components/SeNombran';
import { TarjetaDePersonas } from '../components/TarjetaDePersonas';
import type { EnLaLista } from '../use-cases/loQueViene';
import type { Lugar, PorDondeVan } from '../use-cases/porEtapa';

/** Las que caben en una tarjeta. Con más, otra: pintarlas todas de una vez se notaría. */
const EN_UNA_TARJETA = 25;
/** Con menos, se ven todas y buscar estorba. */
const YA_SON_MUCHAS = 10;

/** Todas seguidas, o cada una en su etapa. */
export const COMO_SE_VEN = ['todas', 'porEtapa'] as const;
export type ComoSeVen = (typeof COMO_SE_VEN)[number];

/** Lo que va en una tarjeta. */
interface Tarjeta {
  readonly clave: string;
  /** Solo la primera de un grupo lo dice. */
  readonly lugar: Lugar | null;
  readonly personas: readonly EnLaLista[];
}

const enTarjetas = (personas: readonly EnLaLista[], lugar: Lugar | null): readonly Tarjeta[] =>
  Array.from({ length: Math.ceil(personas.length / EN_UNA_TARJETA) }, (_, i) => ({
    clave: `${lugar ?? ''} ${i}`,
    lugar: i === 0 ? lugar : null,
    personas: personas.slice(i * EN_UNA_TARJETA, (i + 1) * EN_UNA_TARJETA),
  }));

export interface PropsPantallaPersonas {
  /** Ya en orden. */
  readonly personas: readonly EnLaLista[];
  /** Las mismas, repartidas por etapas. */
  readonly porDonde: PorDondeVan;
  readonly comoSeVen: ComoSeVen;
  readonly alVerlas: (como: ComoSeVen) => void;
  readonly conTerminados: boolean;
  readonly alAlternarTerminados: () => void;
  readonly hoy: string;
  readonly ilegibles: number;
  readonly cargando?: boolean;
  /** Lo de la agenda o la oración que no se ha podido traer. */
  readonly faltaAlgo?: CargaFallida | null;
  /** No se sabe por dónde va nadie. */
  readonly sinProcesos?: CargaFallida | null;
  readonly fallo?: string | null;
  readonly paraBuscar: PropsParaBuscar;
  /** Quienes participan y no se sabe quiénes son de aquí, ya pintadas. */
  readonly porEnlazar?: ReactNode;
  /** Solo si se quitaron de Inicio. */
  readonly alPonerEnInicio?: (() => void) | undefined;
  /** A quién se nombra y no está aquí. */
  readonly seNombran: readonly string[];
  readonly anadiendo?: boolean;
  /** Lo que se busca por el nombre. Lo guarda quien llama: al cerrar una ficha sigue puesto. */
  readonly buscado: string;
  readonly alBuscarNombre: (escrito: string) => void;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alAbrir: (id: string) => void;
  readonly alCrear: () => void;
  readonly alAnadir: (nombre: string) => void;
  readonly alOcultarNombres: () => void;
  /** Lleva a la búsqueda en todo lo suyo. */
  readonly alBuscar?: (() => void) | undefined;
  /** Quien acompaña también puede tener a alguien que le acompañe. */
  readonly alAbrirMiProceso: () => void;
  /** Ya tiene a alguien: no hace falta contarle cómo se entra. */
  readonly conMiProceso?: boolean;
}

export function PantallaPersonas({
  personas,
  porDonde,
  comoSeVen,
  alVerlas,
  conTerminados,
  alAlternarTerminados,
  hoy,
  ilegibles,
  cargando = false,
  faltaAlgo = null,
  sinProcesos = null,
  fallo = null,
  paraBuscar,
  porEnlazar = null,
  alPonerEnInicio,
  seNombran,
  anadiendo = false,
  buscado,
  alBuscarNombre,
  sitio,
  alAbrir,
  alCrear,
  alAnadir,
  alOcultarNombres,
  alBuscar,
  alAbrirMiProceso,
  conMiProceso = false,
}: PropsPantallaPersonas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('personas.titulo')} mensajeCargando={t('personas.cargando')} />;
  }

  const sonMuchas = personas.length >= YA_SON_MUCHAS;
  const palabras = sonMuchas ? palabrasDe(buscado) : [];
  const buscando = palabras.length > 0;
  // Quien busca a alguien ya sabe a quién, y le da igual dónde esté.
  const porEtapas = comoSeVen === 'porEtapa' && porDonde.hayProcesos && !buscando;
  const tarjetas = porEtapas
    ? porDonde.grupos.flatMap(({ lugar, personas: suyas }) => enTarjetas(suyas, lugar))
    : enTarjetas(
        buscando
          ? personas.filter(({ persona: { nombre, nombresDeAntes } }) => {
              const preparado = prepararTexto([nombre, ...nombresDeAntes].join(' '));
              return palabras.every((una) => tienePalabra(preparado, una));
            })
          : porDonde.todas,
        null,
      );
  const seProponen = !buscando && (paraBuscar.propuestas.length > 0 || paraBuscar.recien !== null);
  const seElige = porDonde.hayProcesos && !buscando;
  // Sin él no se sabría que lo de debajo es otra cosa, y sin nada debajo no dice nada.
  const falta = buscando ? null : porEnlazar;
  const conTitulo = !buscando && tarjetas.length > 0 && (seProponen || seElige || falta !== null);
  const comoSeLlama = (lugar: Lugar): string => {
    if (lugar === 'sinProceso') return t('personas.lista.sinProceso');
    return lugar === 'sinEtapa'
      ? t('acompanamiento.sinEtapa')
      : t(`acompanamiento.etapas.${lugar}.nombre`);
  };

  return (
    <PantallaBase
      titulo={t('personas.titulo')}
      descripcion={t('personas.descripcion')}
      conCandado
      fallo={fallo}
      // Sin nadie no hay nada que buscar. Para añadir está el «+» de la barra.
      botones={
        personas.length === 0 || alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('personas.buscar'), alPulsar: alBuscar }]
      }
      bajoElTitulo={
        sonMuchas ? (
          <CampoTexto
            etiqueta={t('personas.buscarNombre')}
            placeholder={t('personas.buscarNombre')}
            enPildora="buscar"
            value={buscado}
            onChangeText={alBuscarNombre}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
        ) : null
      }
    >
      <Lista
        data={tarjetas}
        sitio={sitio}
        keyExtractor={({ clave }) => clave}
        alPrincipio={
          ilegibles === 0 &&
          faltaAlgo === null &&
          sinProcesos === null &&
          !seProponen &&
          falta === null &&
          !conTitulo ? null : (
            <View style={{ gap: espaciado.ml }}>
              {ilegibles === 0 ? null : (
                <Aviso texto={t('personas.ilegibles', { count: ilegibles })} />
              )}
              <AvisoDeCarga carga={faltaAlgo} texto={t('personas.faltaAlgo')} />
              <AvisoDeCarga carga={sinProcesos} texto={t('personas.lista.sinProcesos')} />
              {seProponen ? <ParaBuscar {...paraBuscar} hoy={hoy} alAbrir={alAbrir} /> : null}
              {falta}
              {conTitulo ? (
                <View style={{ gap: espaciado.sm + espaciado.xs }}>
                  <Texto nivel="subtitulo" accessibilityRole="header">
                    {t('personas.paraBuscar.todas')}
                  </Texto>
                  {seElige ? (
                    <Segmentos
                      nombre={t('personas.lista.ver.nombre')}
                      opciones={COMO_SE_VEN.map((valor) => ({
                        valor,
                        etiqueta: t(`personas.lista.ver.${valor}`),
                      }))}
                      valor={comoSeVen}
                      alElegir={alVerlas}
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
          )
        }
        ListEmptyComponent={
          buscando ? (
            <Texto tono="secundario" accessibilityLiveRegion="polite">
              {t('personas.nadieAsi')}
            </Texto>
          ) : personas.length > 0 ? null : (
            <EstadoVacio
              loTuyo
              icono="persona"
              tinte="arcilla"
              titulo={t('personas.vacio.titulo')}
              mensaje={t('personas.vacio.texto')}
            >
              <Boton icono="anadir" etiqueta={t('personas.nueva')} onPress={alCrear} />
            </EstadoVacio>
          )
        }
        renderItem={({ item: { lugar, personas: suyas } }) => {
          const tarjeta = (
            <TarjetaDePersonas
              personas={suyas}
              hoy={hoy}
              etapaDe={porEtapas ? undefined : porDonde.etapaDe}
              alAbrir={alAbrir}
            />
          );
          return lugar === null ? (
            tarjeta
          ) : (
            <Seccion titulo={comoSeLlama(lugar)}>{tarjeta}</Seccion>
          );
        }}
        ListFooterComponent={
          buscando ? null : (
            <View style={{ marginTop: espaciado.lg, gap: espaciado.lg }}>
              <CaminosTerminados
                terminados={porDonde.terminados}
                abierto={conTerminados}
                alAlternar={alAlternarTerminados}
                alAbrir={alAbrir}
              />
              {seNombran.length === 0 ? null : (
                <SeNombran
                  nombres={seNombran}
                  trabajando={anadiendo}
                  alAnadir={alAnadir}
                  alOcultar={alOcultarNombres}
                />
              )}
              <GrupoFilas>
                <Fila
                  icono="persona"
                  tinte="arcilla"
                  titulo={t(conMiProceso ? 'miProceso.titulo' : 'personas.miProceso.titulo')}
                  {...(conMiProceso ? {} : { detalle: t('personas.miProceso.texto') })}
                  alPulsar={alAbrirMiProceso}
                />
                {alPonerEnInicio === undefined ? null : (
                  <Fila
                    icono="inicio"
                    tinte="arcilla"
                    titulo={t('personas.lista.enInicio.titulo')}
                    detalle={t('personas.lista.enInicio.detalle')}
                    alPulsar={alPonerEnInicio}
                  />
                )}
              </GrupoFilas>
            </View>
          )
        }
      />
    </PantallaBase>
  );
}
