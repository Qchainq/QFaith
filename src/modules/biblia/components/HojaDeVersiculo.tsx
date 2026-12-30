// Lo que se puede hacer con el versículo que se acaba de tocar: marcarlo de un color,
// guardarlo, escribir sobre él, aprendérselo, sacarlo de aquí o verlo en otras traducciones.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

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
  const [copiado, setCopiado] = useState(false);
  const { error, intentar } = useIntento();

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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <Accion
          icono={guardado ? 'guardadoLleno' : 'guardado'}
          etiqueta={t(guardado ? 'biblia.guardar.guardado' : 'biblia.guardar.guardar')}
          nombre={t(guardado ? 'biblia.guardar.quitar' : 'biblia.guardar.poner')}
          alPulsar={alGuardar}
        />
        <Accion
          icono="editar"
          etiqueta={t('biblia.nota.titulo')}
          nombre={t(conNota ? 'biblia.nota.abrir' : 'biblia.nota.escribir')}
          alPulsar={alAnotar}
        />
        <Accion icono="ocultar" etiqueta={t('biblia.memorizar.memorizar')} alPulsar={alMemorizar} />
        {alCopiar === null ? null : (
          <Accion
            icono={copiado ? 'hecho' : 'copiar'}
            etiqueta={t(copiado ? 'biblia.compartir.copiado' : 'biblia.compartir.copiar')}
            alPulsar={() =>
              void intentar(alCopiar, 'biblia.compartir.fallo').then((bien) => setCopiado(bien))
            }
          />
        )}
        {alCompartir === null ? null : (
          <Accion
            icono="compartir"
            etiqueta={t('biblia.compartir.compartir')}
            alPulsar={() => void intentar(alCompartir, 'biblia.compartir.fallo')}
          />
        )}
        {alComparar === null ? null : (
          <Accion
            icono="comparar"
            etiqueta={t('biblia.comparar.comparar')}
            nombre={t('biblia.comparar.enOtras')}
            alPulsar={alComparar}
          />
        )}
      </View>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </HojaInferior>
  );
}

function Accion({
  icono,
  etiqueta,
  nombre = etiqueta,
  alPulsar,
}: {
  readonly icono: NombreIcono;
  readonly etiqueta: string;
  readonly nombre?: string;
  readonly alPulsar: () => void;
}) {
  const { colores, espaciado, radios } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={nombre}
      estilo={{ flexGrow: 1 }}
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
        borderWidth: puesto ? 2 : esRaya ? 1 : 0,
        borderColor: puesto ? colores.acento : colores.textoSecundario,
        ...(esRaya
          ? {}
          : { backgroundColor: colores.subrayados[estilo], boxShadow: colores.fichaSombra }),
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
