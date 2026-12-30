// Lo que se puede hacer con el versículo que se acaba de tocar: marcarlo de un color,
// guardarlo, escribir sobre él, aprendérselo, sacarlo de aquí o verlo en otras traducciones.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Segmentos } from '@shared/components/Segmentos';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import {
  elegirIntensidad,
  INTENSIDADES,
  useColorDeSubrayado,
  useIntensidadDeSubrayado,
} from '../hooks/useIntensidadDeSubrayado';
import type { EstiloSubrayado } from '../models/biblia';

/** En el orden en que se ofrecen: los colores, y la raya al final. */
const PARA_ELEGIR: readonly EstiloSubrayado[] = [
  'amarillo',
  'verde',
  'azul',
  'naranja',
  'rosa',
  'subrayado',
];

export interface PropsHojaDeVersiculo {
  /** «Salmo 1:3». */
  readonly referencia: string;
  /** Los que ya tiene encima. */
  readonly estilos: ReadonlySet<EstiloSubrayado>;
  /** Lo pone, o lo quita si ya estaba. */
  readonly alSubrayar: (estilo: EstiloSubrayado) => void;
  readonly guardado: boolean;
  readonly alGuardar: () => void;
  readonly conNota: boolean;
  readonly alAnotar: () => void;
  readonly alMemorizar: () => void;
  /** `null` si no se sabe de qué traducción es: no puede salir de aquí sin decirlo. */
  readonly alCopiar: (() => Promise<void>) | null;
  readonly alCompartir: (() => Promise<void>) | null;
  /** `null` si no hay con cuál comparar. */
  readonly alComparar: (() => void) | null;
  readonly alCerrar: () => void;
}

export function HojaDeVersiculo({
  referencia,
  estilos,
  alSubrayar,
  guardado,
  alGuardar,
  conNota,
  alAnotar,
  alMemorizar,
  alCopiar,
  alCompartir,
  alComparar,
  alCerrar,
}: PropsHojaDeVersiculo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const intensidad = useIntensidadDeSubrayado();
  const [copiado, setCopiado] = useState(false);
  const { error, intentar } = useIntento();

  const acciones: readonly UnaAccion[] = [
    {
      icono: guardado ? 'guardadoLleno' : 'guardado',
      etiqueta: t(guardado ? 'biblia.guardar.guardado' : 'biblia.guardar.guardar'),
      nombre: t(guardado ? 'biblia.guardar.quitar' : 'biblia.guardar.poner'),
      alPulsar: alGuardar,
    },
    {
      icono: 'editar',
      etiqueta: t('biblia.nota.titulo'),
      nombre: t(conNota ? 'biblia.nota.abrir' : 'biblia.nota.escribir'),
      alPulsar: alAnotar,
    },
    { icono: 'ocultar', etiqueta: t('biblia.memorizar.memorizar'), alPulsar: alMemorizar },
    ...(alCopiar === null
      ? []
      : [
          {
            icono: copiado ? ('hecho' as const) : ('copiar' as const),
            etiqueta: t(copiado ? 'biblia.compartir.copiado' : 'biblia.compartir.copiar'),
            alPulsar: () =>
              void intentar(alCopiar, 'biblia.compartir.fallo').then((bien) => setCopiado(bien)),
          },
        ]),
    ...(alCompartir === null
      ? []
      : [
          {
            icono: 'compartir' as const,
            etiqueta: t('biblia.compartir.compartir'),
            alPulsar: () => void intentar(alCompartir, 'biblia.compartir.fallo'),
          },
        ]),
    ...(alComparar === null
      ? []
      : [
          {
            icono: 'comparar' as const,
            etiqueta: t('biblia.comparar.comparar'),
            nombre: t('biblia.comparar.enOtras'),
            alPulsar: alComparar,
          },
        ]),
  ];

  return (
    <HojaInferior titulo={referencia} alCerrar={alCerrar}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: espaciado.xs,
        }}
      >
        {PARA_ELEGIR.map((estilo) => (
          <Color
            key={estilo}
            estilo={estilo}
            puesto={estilos.has(estilo)}
            alPulsar={() => alSubrayar(estilo)}
          />
        ))}
      </View>
      {/* Con los colores y no en Configuración: es aquí donde se ve que son demasiado. */}
      <Segmentos
        esAjuste
        nombre={t('biblia.marcas.intensidad.titulo')}
        opciones={INTENSIDADES.map((valor) => ({
          valor,
          etiqueta: t(`biblia.marcas.intensidad.${valor}`),
        }))}
        valor={intensidad}
        alElegir={elegirIntensidad}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {acciones.map((accion) => (
          <Accion key={accion.icono} deTresEnTres={acciones.length > EN_UNA_LINEA} {...accion} />
        ))}
      </View>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </HojaInferior>
  );
}

interface UnaAccion {
  readonly icono: NombreIcono;
  readonly etiqueta: string;
  /** Entero, para quien no ve el icono. */
  readonly nombre?: string;
  readonly alPulsar: () => void;
}

/** Las que caben con la letra de siempre. Con más, de tres en tres, y no una suelta debajo. */
const EN_UNA_LINEA = 5;

function Accion({
  icono,
  etiqueta,
  nombre = etiqueta,
  deTresEnTres,
  alPulsar,
}: UnaAccion & { readonly deTresEnTres: boolean }) {
  const { colores, espaciado, radios } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={nombre}
      estilo={{ flexGrow: 1, minWidth: deTresEnTres ? '30%' : undefined }}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA + espaciado.sm,
        alignItems: 'center',
        justifyContent: 'center',
        gap: espaciado.xs + 2,
        paddingHorizontal: espaciado.xs,
        borderRadius: radios.md,
      }}
    >
      <Icono nombre={icono} color={colores.acento} tamano={20} />
      <Texto nivel="pie" style={{ textAlign: 'center', fontWeight: '600' }}>
        {etiqueta}
      </Texto>
    </Pulsable>
  );
}

/** El color se ve; su nombre es para quien no lo ve. */
function Color({
  estilo,
  puesto,
  alPulsar,
}: {
  readonly estilo: EstiloSubrayado;
  readonly puesto: boolean;
  readonly alPulsar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, radios } = useTema();
  const colorDe = useColorDeSubrayado();
  const nombre = t(`biblia.marcas.estilos.${estilo}`);
  const esRaya = estilo === 'subrayado';
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={puesto ? t('biblia.marcas.quitarSubrayado', { estilo: nombre }) : nombre}
      accessibilityState={{ selected: puesto }}
      estiloInterior={{
        width: AREA_TACTIL_MINIMA,
        height: AREA_TACTIL_MINIMA,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radios.completo,
        borderWidth: puesto ? 2 : 1,
        // Suave, un color casi no se distingue de la hoja: el borde dice que ahí hay algo.
        borderColor: puesto
          ? colores.acento
          : esRaya
            ? colores.textoSecundario
            : colores.subrayados[estilo],
        ...(esRaya ? {} : { backgroundColor: colorDe(estilo), boxShadow: colores.fichaSombra }),
      }}
    >
      {puesto ? (
        <Icono nombre="cerrar" color={colores.textoPrincipal} tamano={18} />
      ) : esRaya ? (
        <Texto nivel="subtitulo" serif style={{ textDecorationLine: 'underline' }}>
          {t('biblia.marcas.letraDeLaRaya')}
        </Texto>
      ) : null}
    </Pulsable>
  );
}
