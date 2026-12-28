// Lo que se ha señalado en la Biblia —lo subrayado, o los favoritos—, para repasarlo.
// Pantalla pura.
//
// Las marcas están en el teléfono; el texto, no siempre. Por eso cada tarjeta dice su
// pasaje, y sirve aunque el texto no haya llegado.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import type { NombreIcono } from '@shared/components/Icono';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { TextoVersiculo } from '../components/TextoVersiculo';
import type { Subrayado, Versiculo } from '../models/biblia';

/** Un capítulo subrayado entero no puede ocupar la lista entera. */
const VERSICULOS_POR_TARJETA = 5;

export interface Pasaje {
  readonly id: string;
  /** «Rut 3:5-7». */
  readonly referencia: string;
  /** El nombre de la traducción, cuando hay varias. */
  readonly traduccion?: string | undefined;
  /** Solo los señalados. Vacío mientras no se tenga el texto. */
  readonly versiculos: readonly Versiculo[];
  readonly subrayados: readonly Subrayado[];
  readonly alAbrir: () => void;
}

export interface PropsPantallaPasajes {
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly vacio: string;
  readonly icono: NombreIcono;
  readonly pasajes: readonly Pasaje[];
  readonly cargando?: boolean;
  /** No se han podido leer las marcas. */
  readonly error?: boolean;
  /** Las marcas están, pero falta el texto de alguna. */
  readonly sinTexto?: CargaFallida | null;
  readonly trayendoMas?: boolean;
  /** Los más antiguos no han llegado. */
  readonly sinMas?: CargaFallida | null;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alLlegarAlFinal: () => void;
  readonly alReintentar: () => void;
  readonly alVolver: () => void;
}

export function PantallaPasajes({
  titulo,
  vacio,
  icono,
  pasajes,
  cargando = false,
  error = false,
  sinTexto = null,
  trayendoMas = false,
  sinMas = null,
  sitio,
  alLlegarAlFinal,
  alReintentar,
  alVolver,
}: PropsPantallaPasajes) {
  const { t } = useTranslation();
  const tema = useTema();
  const base = { titulo, alVolver };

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
        testID="lista-pasajes"
        data={pasajes}
        sitio={sitio}
        keyExtractor={({ id }) => id}
        onEndReachedThreshold={0.5}
        onEndReached={alLlegarAlFinal}
        ListHeaderComponent={
          sinTexto === null ? null : (
            <View style={{ marginBottom: tema.espaciado.md }}>
              <AvisoDeCarga carga={sinTexto} />
            </View>
          )
        }
        ListFooterComponent={
          trayendoMas ? (
            <Texto nivel="nota" tono="secundario">
              {t('comun.cargando')}
            </Texto>
          ) : sinMas === null ? null : (
            <View style={{ marginTop: tema.espaciado.md }}>
              <AvisoDeCarga carga={sinMas} />
            </View>
          )
        }
        ListEmptyComponent={<EstadoVacio icono={icono} mensaje={vacio} />}
        renderItem={({ item }) => <Tarjeta pasaje={item} />}
      />
    </PantallaBase>
  );
}

function Tarjeta({ pasaje }: { readonly pasaje: Pasaje }) {
  const { t } = useTranslation();
  const { referencia, traduccion, versiculos, subrayados, alAbrir } = pasaje;
  const demas = versiculos.length - VERSICULOS_POR_TARJETA;

  return (
    <TarjetaPulsable etiqueta={referencia} alPulsar={alAbrir} separacion="sm">
      <View>
        <Texto nivel="subtitulo">{referencia}</Texto>
        {traduccion === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {traduccion}
          </Texto>
        )}
      </View>
      {versiculos.slice(0, VERSICULOS_POR_TARJETA).map((versiculo) => (
        <TextoVersiculo key={versiculo.numero} versiculo={versiculo} subrayados={subrayados} />
      ))}
      {demas > 0 ? (
        <Texto nivel="nota" tono="secundario">
          {t('biblia.marcas.otrosVersiculos', { count: demas })}
        </Texto>
      ) : null}
      {subrayados.map(({ id, nota }) =>
        nota.length === 0 ? null : (
          <Texto key={id} nivel="texto" tono="secundario">
            {nota}
          </Texto>
        ),
      )}
    </TarjetaPulsable>
  );
}
