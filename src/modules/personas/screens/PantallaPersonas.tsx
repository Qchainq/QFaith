// A quién se acompaña, con lo que viene o lo último de cada una. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { palabrasDe, prepararTexto, tienePalabra } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';

import { ParaBuscar, type PropsParaBuscar } from '../components/ParaBuscar';
import { SeNombran } from '../components/SeNombran';
import { TarjetaDePersonas } from '../components/TarjetaDePersonas';
import type { EnLaLista } from '../use-cases/loQueViene';

/** Las que caben en una tarjeta. Con más, otra: pintarlas todas de una vez se notaría. */
const EN_UNA_TARJETA = 25;
/** Con menos, se ven todas y buscar estorba. */
const YA_SON_MUCHAS = 10;

export interface PropsPantallaPersonas {
  /** Ya en orden. */
  readonly personas: readonly EnLaLista[];
  readonly hoy: string;
  readonly ilegibles: number;
  readonly cargando?: boolean;
  /** Lo de la agenda o la oración que no se ha podido traer. */
  readonly faltaAlgo?: CargaFallida | null;
  readonly fallo?: string | null;
  readonly paraBuscar: PropsParaBuscar;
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
}

export function PantallaPersonas({
  personas,
  hoy,
  ilegibles,
  cargando = false,
  faltaAlgo = null,
  fallo = null,
  paraBuscar,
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
}: PropsPantallaPersonas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('personas.titulo')} mensajeCargando={t('personas.cargando')} />;
  }

  const sonMuchas = personas.length >= YA_SON_MUCHAS;
  const palabras = sonMuchas ? palabrasDe(buscado) : [];
  const visibles =
    palabras.length === 0
      ? personas
      : personas.filter(({ persona: { nombre, nombresDeAntes } }) => {
          const preparado = prepararTexto([nombre, ...nombresDeAntes].join(' '));
          return palabras.every((una) => tienePalabra(preparado, una));
        });
  // Quien busca a alguien ya sabe a quién.
  const seProponen =
    palabras.length === 0 && (paraBuscar.propuestas.length > 0 || paraBuscar.recien !== null);
  const tarjetas = Array.from({ length: Math.ceil(visibles.length / EN_UNA_TARJETA) }, (_, i) =>
    visibles.slice(i * EN_UNA_TARJETA, (i + 1) * EN_UNA_TARJETA),
  );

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
        keyExtractor={([primera]) => primera?.persona.id ?? ''}
        alPrincipio={
          ilegibles === 0 && faltaAlgo === null && !seProponen ? null : (
            <View style={{ gap: espaciado.ml }}>
              {ilegibles === 0 ? null : (
                <Aviso texto={t('personas.ilegibles', { count: ilegibles })} />
              )}
              <AvisoDeCarga carga={faltaAlgo} texto={t('personas.faltaAlgo')} />
              {seProponen ? <ParaBuscar {...paraBuscar} hoy={hoy} alAbrir={alAbrir} /> : null}
            </View>
          )
        }
        ListEmptyComponent={
          palabras.length > 0 ? (
            <Texto tono="secundario" accessibilityLiveRegion="polite">
              {t('personas.nadieAsi')}
            </Texto>
          ) : (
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
        renderItem={({ item }) => <TarjetaDePersonas personas={item} hoy={hoy} alAbrir={alAbrir} />}
        ListFooterComponent={
          seNombran.length === 0 || palabras.length > 0 ? null : (
            <View style={{ marginTop: espaciado.lg }}>
              <SeNombran
                nombres={seNombran}
                trabajando={anadiendo}
                alAnadir={alAnadir}
                alOcultar={alOcultarNombres}
              />
            </View>
          )
        }
      />
    </PantallaBase>
  );
}
