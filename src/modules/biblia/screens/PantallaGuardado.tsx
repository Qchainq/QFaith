// Lo que alguien ha ido guardando en su Biblia, para repasarlo. Pantalla pura.
//
// Las marcas están en el teléfono; el texto, no siempre. Por eso cada tarjeta dice su
// pasaje, y sirve aunque el texto no haya llegado.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Icono } from '@shared/components/Icono';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Segmentos } from '@shared/components/Segmentos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { NotaEscrita } from '../components/NotaEscrita';
import { TextoVersiculo } from '../components/TextoVersiculo';
import type { Versiculo } from '../models/biblia';
import {
  FILTROS_DE_LO_GUARDADO,
  type FiltroDeLoGuardado,
  type SubrayadoSituado,
} from '../models/guardado';

/** Un capítulo subrayado entero no puede ocupar la lista entera. */
const VERSICULOS_POR_TARJETA = 5;

export interface UnPasaje {
  readonly id: string;
  /** «Rut 3:5-7». */
  readonly referencia: string;
  /** El nombre de la traducción, cuando hay varias. */
  readonly traduccion?: string | undefined;
  readonly favorito: boolean;
  /** Vacío mientras no se tenga el texto, y en lo que es de todo el capítulo. */
  readonly versiculos: readonly Versiculo[];
  readonly subrayados: readonly SubrayadoSituado[];
  /** `texto` es nulo si este teléfono no puede abrirla. */
  readonly notas: readonly {
    readonly id: string;
    readonly texto: string | null;
    readonly alAbrir: () => void;
  }[];
  readonly alAbrir: () => void;
}

export interface PropsPantallaGuardado {
  readonly filtro: FiltroDeLoGuardado;
  readonly alFiltrar: (filtro: FiltroDeLoGuardado) => void;
  readonly pasajes: readonly UnPasaje[];
  readonly alBuscar?: (() => void) | undefined;
  readonly cargando?: boolean;
  /** No se ha podido leer lo guardado. */
  readonly error?: boolean;
  /** Lo guardado está, pero falta el texto de algo. */
  readonly sinTexto?: CargaFallida | null;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alLlegarAlFinal: () => void;
  readonly alReintentar: () => void;
  readonly alVolver: () => void;
}

export function PantallaGuardado({
  filtro,
  alFiltrar,
  pasajes,
  alBuscar,
  cargando = false,
  error = false,
  sinTexto = null,
  sitio,
  alLlegarAlFinal,
  alReintentar,
  alVolver,
}: PropsPantallaGuardado) {
  const { t } = useTranslation();
  const base = {
    titulo: t('biblia.guardado.titulo'),
    sinArco: true,
    alVolver,
    ...(alBuscar === undefined
      ? {}
      : {
          botones: [{ icono: 'buscar' as const, etiqueta: t('biblia.buscar'), alPulsar: alBuscar }],
        }),
    bajoElTitulo: (
      <Segmentos
        nombre={t('biblia.guardado.titulo')}
        opciones={FILTROS_DE_LO_GUARDADO.map((valor) => ({
          valor,
          etiqueta: t(`biblia.guardado.filtros.${valor}`),
        }))}
        valor={filtro}
        alElegir={alFiltrar}
      />
    ),
  };

  if (cargando) return <PantallaBase {...base} mensajeCargando={t('comun.cargando')} />;
  if (error) {
    return (
      <PantallaBase {...base}>
        <ErrorDePantalla alReintentar={alReintentar} />
      </PantallaBase>
    );
  }

  return (
    <PantallaBase {...base}>
      <Lista
        // Al cambiar de filtro es otra lista: se empieza por arriba.
        key={filtro}
        testID="lista-guardado"
        data={pasajes}
        sitio={sitio}
        keyExtractor={({ id }) => id}
        onEndReachedThreshold={0.5}
        onEndReached={alLlegarAlFinal}
        alPrincipio={sinTexto === null ? null : <AvisoDeCarga carga={sinTexto} />}
        ListEmptyComponent={
          <EstadoVacio loTuyo icono="guardado" mensaje={t(`biblia.guardado.vacio.${filtro}`)} />
        }
        renderItem={({ item }) => <Tarjeta pasaje={item} />}
      />
    </PantallaBase>
  );
}

function Tarjeta({ pasaje }: { readonly pasaje: UnPasaje }) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { referencia, traduccion, favorito, versiculos, subrayados, notas, alAbrir } = pasaje;
  const demas = versiculos.length - VERSICULOS_POR_TARJETA;

  return (
    <Superficie relleno="md" separacion="sm">
      <Pulsable
        onPress={alAbrir}
        accessibilityLabel={
          favorito ? `${referencia}. ${t('biblia.guardar.guardado')}` : referencia
        }
        estiloInterior={{ gap: espaciado.xs }}
      >
        <View style={{ flexDirection: 'row', gap: espaciado.sm }}>
          <View style={{ flex: 1 }}>
            <Texto nivel="boton">{referencia}</Texto>
            {traduccion === undefined ? null : (
              <Texto nivel="pie" tono="secundario">
                {traduccion}
              </Texto>
            )}
          </View>
          {favorito ? <Icono nombre="guardadoLleno" color={colores.acento} tamano={18} /> : null}
        </View>
        {versiculos.slice(0, VERSICULOS_POR_TARJETA).map((versiculo) => (
          <TextoVersiculo
            key={versiculo.numero}
            versiculo={versiculo}
            subrayados={subrayados}
            sinNumero={versiculos.length === 1}
          />
        ))}
        {demas > 0 ? (
          <Texto nivel="nota" tono="secundario">
            {t('biblia.guardado.otrosVersiculos', { count: demas })}
          </Texto>
        ) : null}
      </Pulsable>
      {notas.map(({ id, texto, alAbrir: abrirla }) =>
        texto === null ? (
          <Texto key={id} nivel="nota" tono="secundario">
            {t('biblia.nota.ilegible')}
          </Texto>
        ) : (
          <NotaEscrita key={id} texto={texto} alAbrir={abrirla} />
        ),
      )}
    </Superficie>
  );
}
