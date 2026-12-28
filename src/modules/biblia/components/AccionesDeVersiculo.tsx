// Lo que se puede hacer con el versículo que se acaba de tocar: marcarlo de un color,
// guardarlo entre los favoritos, copiarlo, compartirlo o verlo en otras traducciones.
//
// Se abre debajo del versículo y no por encima: lo que se ha venido a hacer es leer.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { ESTILOS_SUBRAYADO, type EstiloSubrayado, type Subrayado } from '../models/biblia';

export interface PropsAccionesDeVersiculo {
  /** Los que ya tiene encima. */
  readonly subrayados: readonly Subrayado[];
  readonly alSubrayar: (estilo: EstiloSubrayado) => void;
  readonly alQuitarSubrayado: (id: string) => void;
  readonly esFavorito: boolean;
  readonly alAlternarFavorito: () => void;
  /** `null` si no se sabe de qué traducción es: no puede salir de aquí sin decirlo. */
  readonly alCopiar: (() => Promise<void>) | null;
  readonly alCompartir: (() => Promise<void>) | null;
  /** El versículo en otras traducciones. `null` si no hay con cuál comparar. */
  readonly enOtras: (() => ReactNode) | null;
}

export function AccionesDeVersiculo({
  subrayados,
  alSubrayar,
  alQuitarSubrayado,
  esFavorito,
  alAlternarFavorito,
  alCopiar,
  alCompartir,
  enOtras,
}: PropsAccionesDeVersiculo) {
  const { t } = useTranslation();
  const tema = useTema();
  const [copiado, setCopiado] = useState(false);
  const [comparando, setComparando] = useState(false);
  const { error, intentar } = useIntento();

  return (
    <Superficie relleno="md" separacion="md" estilo={{ marginVertical: tema.espaciado.xs }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.xs }}>
        {ESTILOS_SUBRAYADO.map((estilo) => {
          const nombre = t(`biblia.marcas.estilos.${estilo}`);
          const puesto = subrayados.find((uno) => uno.estilo === estilo);
          return (
            <Color
              key={estilo}
              estilo={estilo}
              puesto={puesto !== undefined}
              nombre={
                puesto === undefined
                  ? nombre
                  : t('biblia.marcas.quitarSubrayado', { estilo: nombre })
              }
              alPulsar={() =>
                puesto === undefined ? alSubrayar(estilo) : alQuitarSubrayado(puesto.id)
              }
            />
          );
        })}
      </View>
      <Fichas>
        <Ficha
          icono="favorito"
          etiqueta={t('biblia.favoritos.favorito')}
          nombre={t(esFavorito ? 'biblia.favoritos.quitar' : 'biblia.favoritos.anadir')}
          elegida={esFavorito}
          conAspa={esFavorito}
          alPulsar={alAlternarFavorito}
        />
        {alCopiar === null ? null : (
          <Ficha
            icono={copiado ? 'hecho' : 'copiar'}
            etiqueta={t(copiado ? 'biblia.compartir.copiado' : 'biblia.compartir.copiar')}
            alPulsar={() =>
              void intentar(alCopiar, 'biblia.compartir.fallo').then((bien) => setCopiado(bien))
            }
          />
        )}
        {alCompartir === null ? null : (
          <Ficha
            icono="compartir"
            etiqueta={t('biblia.compartir.compartir')}
            alPulsar={() => void intentar(alCompartir, 'biblia.compartir.fallo')}
          />
        )}
        {enOtras === null ? null : (
          <Ficha
            icono="comparar"
            etiqueta={t('biblia.comparar.comparar')}
            elegida={comparando}
            alPulsar={() => setComparando(!comparando)}
          />
        )}
      </Fichas>
      {comparando ? enOtras?.() : null}
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </Superficie>
  );
}

/** El color se ve; su nombre es para quien no lo ve. */
function Color({
  estilo,
  puesto,
  nombre,
  alPulsar,
}: {
  readonly estilo: EstiloSubrayado;
  readonly puesto: boolean;
  readonly nombre: string;
  readonly alPulsar: () => void;
}) {
  const tema = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={nombre}
      accessibilityState={{ selected: puesto }}
      estiloInterior={{
        width: AREA_TACTIL_MINIMA,
        height: AREA_TACTIL_MINIMA,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: tema.radios.completo,
        borderWidth: puesto ? 2 : 1,
        borderColor: puesto ? tema.colores.acento : tema.colores.separador,
        ...(estilo === 'subrayado' ? {} : { backgroundColor: tema.colores.subrayados[estilo] }),
      }}
    >
      {puesto ? (
        <Icono nombre="cerrar" color={tema.colores.textoPrincipal} tamano={18} />
      ) : estilo === 'subrayado' ? (
        <Icono nombre="subrayado" color={tema.colores.textoSecundario} tamano={18} />
      ) : null}
    </Pulsable>
  );
}
