// Una de las dos versiones de lo mismo, con lo que tiene de distinto resaltado.
//
// Solo se enseña lo que la otra no tiene igual, y lo que hace falta para reconocerlo: quien
// tiene que elegir no debería buscar la diferencia leyéndolas enteras dos veces.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Monograma } from '@shared/components/Monograma';
import { Texto, type PropsTexto } from '@shared/components/Texto';
import type { Descripcion } from '@shared/services/contenido/describirContenido';
import { compararTextos } from '@shared/services/contenido/diferencias';
import { textoDelDato } from '@shared/services/contenido/enPalabras';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import type { VersionParaElegir } from '../use-cases/porDecidir';

export interface PropsVersionDescrita {
  readonly version: VersionParaElegir;
  readonly otra: Descripcion;
  /** Ya está encima, y es el mismo en las dos. */
  readonly sinTitulo: boolean;
}

export function VersionDescrita({ version, otra, sinTitulo }: PropsVersionDescrita) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const { contenido, datosDistintos } = version;
  const { identidad, referencia } = contenido;

  if (!contenido.legible) return <Texto tono="secundario">{t('contenido.ilegible')}</Texto>;

  // Con una que no se puede abrir no hay con qué comparar: resaltarlo todo no diría nada.
  const contra = (texto: string): string | null => (otra.legible ? texto : null);
  const lista = contenido.lista.join(' · ');
  return (
    <View style={{ gap: espaciado.xs }}>
      {sinTitulo || contenido.titulo === '' ? null : (
        <Resaltado nivel="subtitulo" serif propio={contenido.titulo} otro={contra(otra.titulo)} />
      )}
      {referencia === null ? null : (
        <Texto nivel="nota" tono="secundario">
          {referenciaLegible(t, referencia)}
        </Texto>
      )}
      {contenido.texto === '' ? null : (
        <Resaltado
          serif
          propio={contenido.texto}
          otro={contra(otra.texto)}
          style={{ fontSize: 18, lineHeight: 29 }}
        />
      )}
      {lista === '' ? null : (
        <Resaltado
          nivel="nota"
          tono="secundario"
          propio={lista}
          otro={contra(otra.lista.join(' · '))}
        />
      )}
      {/* El que lo identifica se enseña siempre, aunque en las dos sea el mismo. */}
      {identidad === null ||
      datosDistintos.some((dato) => dato.campo === identidad.campo) ? null : (
        <Texto nivel="nota" tono="secundario">
          {textoDelDato(t, i18n.language, identidad)}
        </Texto>
      )}
      {datosDistintos.map((dato) =>
        dato.valor.clase === 'foto' ? (
          // «Foto: puesta» se leería igual en las dos: para elegir hay que verlas.
          <View
            key={dato.campo}
            accessible
            accessibilityRole="image"
            accessibilityLabel={textoDelDato(t, i18n.language, dato)}
            style={{ alignSelf: 'flex-start' }}
          >
            <Monograma nombre={null} foto={dato.valor.foto} tamano="grande" />
          </View>
        ) : (
          <Texto key={dato.campo} nivel="nota">
            <Texto nivel="nota" style={{ backgroundColor: colores.subrayados.amarillo }}>
              {textoDelDato(t, i18n.language, dato)}
            </Texto>
          </Texto>
        ),
      )}
    </View>
  );
}

function Resaltado({
  propio,
  otro,
  ...resto
}: Omit<PropsTexto, 'children'> & { readonly propio: string; readonly otro: string | null }) {
  const { colores } = useTema();
  const trozos = useMemo(
    () => (otro === null ? [{ texto: propio, cambia: false }] : compararTextos(propio, otro)[0]),
    [propio, otro],
  );
  return (
    <Texto {...resto}>
      {trozos.map(({ texto, cambia }, posicion) =>
        cambia ? (
          <Texto
            key={posicion}
            {...resto}
            style={[
              resto.style,
              { backgroundColor: colores.subrayados.amarillo, color: colores.textoPrincipal },
            ]}
          >
            {texto}
          </Texto>
        ) : (
          texto
        ),
      )}
    </Texto>
  );
}
