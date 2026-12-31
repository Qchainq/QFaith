// La política de privacidad y las condiciones de uso, que se leen en el navegador.
//
// Las tiendas piden que se pueda llegar a ellas desde dentro. De la que no tiene dirección no
// se dice nada: nombrar algo que no se puede leer sería peor que callarlo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Acuerdo } from '@shared/components/Acuerdo';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { configuracion } from '@shared/constants/configuracion';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

const DOCUMENTOS = [
  { cual: 'condiciones', icono: 'documento' },
  { cual: 'privacidad', icono: 'privacidad' },
] as const satisfies readonly {
  readonly cual: keyof typeof configuracion.legal;
  readonly icono: NombreIcono;
}[];

/** Los que se pueden leer, y qué pasó si el teléfono no pudo abrir el último. */
function useDocumentos() {
  const { error, intentar } = useIntento();
  const documentos = DOCUMENTOS.flatMap(({ cual, icono }) => {
    const enlace = configuracion.legal[cual];
    if (enlace === null) return [];
    const abrir = () => void intentar(() => Linking.openURL(enlace), 'legal.sinAbrir');
    return [{ cual, icono, abrir }];
  });
  return { documentos, error };
}

type Cual = (typeof DOCUMENTOS)[number]['cual'];

export interface AcuerdosDeLaCuenta {
  readonly aceptados: readonly Cual[];
  /** Se ha querido seguir sin aceptarlo todo. */
  readonly seHaIntentado: boolean;
  readonly alCambiar: (cual: Cual, aceptado: boolean) => void;
  /** Dice si está todo aceptado, y si no, señala lo que falta. */
  readonly comprobar: () => boolean;
}

/** Lo que hay que aceptar para crear una cuenta. Sin nada que leer, no hay nada que aceptar. */
export function useAcuerdosDeLaCuenta(): AcuerdosDeLaCuenta {
  const [aceptados, setAceptados] = useState<readonly Cual[]>([]);
  const [seHaIntentado, setSeHaIntentado] = useState(false);
  return {
    aceptados,
    seHaIntentado,
    alCambiar: (cual, aceptado) =>
      setAceptados((previos) => [
        ...previos.filter((otro) => otro !== cual),
        ...(aceptado ? [cual] : []),
      ]),
    comprobar: () => {
      setSeHaIntentado(true);
      return DOCUMENTOS.every(
        ({ cual }) => configuracion.legal[cual] === null || aceptados.includes(cual),
      );
    },
  };
}

/**
 * Lo que se acepta al crear la cuenta, con lo que hay que leer encima.
 *
 * **Van en dos casillas y no en una**: la fe y el ánimo son datos que la ley protege aparte, y
 * el permiso para guardarlos no puede ir metido en el de las condiciones. Ninguna viene marcada.
 *
 * Los enlaces no van dentro de la frase: ahí son demasiado pequeños para el dedo, y el lector
 * de pantalla la lee de una vez sin decir que se puedan pulsar.
 */
export function AlCrearLaCuenta({
  acuerdos: { aceptados, seHaIntentado, alCambiar },
  deshabilitado,
}: {
  readonly acuerdos: AcuerdosDeLaCuenta;
  readonly deshabilitado: boolean;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { documentos, error } = useDocumentos();
  if (documentos.length === 0) return null;

  const { edadMinima } = configuracion.legal;
  const loQueDice = (cual: Cual): string =>
    cual === 'condiciones' && edadMinima !== null
      ? t('legal.condiciones.aceptoConEdad', { edad: edadMinima })
      : t(`legal.${cual}.acepto`);

  return (
    <View style={{ gap: espaciado.sm }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'center',
          columnGap: espaciado.lg,
        }}
      >
        {documentos.map(({ cual, abrir }) => (
          <Boton
            key={cual}
            compacto
            variante="texto"
            etiqueta={t(`legal.${cual}.titulo`)}
            accessibilityHint={t('legal.enElNavegador')}
            deshabilitado={deshabilitado}
            onPress={abrir}
          />
        ))}
      </View>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      {documentos.map(({ cual }) => {
        const aceptado = aceptados.includes(cual);
        return (
          <Acuerdo
            key={cual}
            etiqueta={loQueDice(cual)}
            marcado={aceptado}
            alCambiar={(si) => alCambiar(cual, si)}
            deshabilitado={deshabilitado}
            {...(seHaIntentado && !aceptado ? { error: t('legal.faltaAceptar') } : {})}
          />
        );
      })}
    </View>
  );
}

/** Para volver a leerlas cuando se quiera. */
export function SeccionLegal() {
  const { t } = useTranslation();
  const { documentos, error } = useDocumentos();
  if (documentos.length === 0) return null;

  return (
    <Seccion titulo={t('legal.titulo')} descripcion={t('legal.enElNavegador')}>
      <GrupoFilas>
        {documentos.map(({ cual, icono, abrir }) => (
          <Fila
            key={cual}
            icono={icono}
            titulo={t(`legal.${cual}.titulo`)}
            detalle={t(`legal.${cual}.detalle`)}
            alPulsar={abrir}
          />
        ))}
      </GrupoFilas>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </Seccion>
  );
}
