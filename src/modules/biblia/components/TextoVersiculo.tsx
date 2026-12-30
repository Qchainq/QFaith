// Un versículo con lo que se le ha marcado encima. Igual al leer que al repasar.
import { useTranslation } from 'react-i18next';
import type { TextStyle } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useColorDeSubrayado } from '../hooks/useIntensidadDeSubrayado';
import { subrayadosDe, type Versiculo } from '../models/biblia';
import type { SubrayadoSituado } from '../models/guardado';

const EN_ALTO = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

/** «¹²». Con sus propias cifras: subir las normales separaría los renglones. */
const enAlto = (numero: number): string =>
  [...String(numero)].map((cifra) => EN_ALTO[Number(cifra)] ?? cifra).join('');

export interface PropsTextoVersiculo {
  readonly versiculo: Pick<Versiculo, 'numero' | 'texto'>;
  /** Los del capítulo: aquí se escogen los que lo tocan. */
  readonly subrayados: readonly SubrayadoSituado[];
  /** Cuánto se agranda la letra. */
  readonly letra?: number;
  /** Donde la cita ya va encima, sobra. */
  readonly sinNumero?: boolean;
  /** Es el que se acaba de tocar. */
  readonly elegido?: boolean;
  readonly alPulsar?: (() => void) | undefined;
  /** Qué pasa al tocarlo, si no es lo de siempre. Ya traducido por quien llama. */
  readonly pista?: string | undefined;
}

export function TextoVersiculo({
  versiculo: { numero, texto },
  subrayados,
  letra = 1,
  sinNumero = false,
  elegido = false,
  alPulsar,
  pista,
}: PropsTextoVersiculo) {
  const { t } = useTranslation();
  const { colores, tipografia } = useTema();
  const colorDe = useColorDeSubrayado();
  const { tamano, alturaLinea } = tipografia.escala.lectura;
  const medida = { fontSize: tamano * letra, lineHeight: alturaLinea * letra };

  const estilos = subrayadosDe(subrayados, numero).map(({ estilo }) => estilo);
  // El último que marcó queda arriba, como con dos rotuladores sobre papel.
  const color = estilos.filter((uno) => uno !== 'subrayado').at(-1);
  const linea: TextStyle = elegido
    ? {
        textDecorationLine: 'underline',
        textDecorationStyle: 'dotted',
        textDecorationColor: colores.acento,
      }
    : estilos.includes('subrayado')
      ? { textDecorationLine: 'underline' }
      : {};

  return (
    <Texto
      nivel="lectura"
      serif
      style={medida}
      {...(sinNumero ? {} : { accessibilityLabel: `${numero}. ${texto}` })}
      {...(alPulsar === undefined
        ? {}
        : {
            onPress: alPulsar,
            // Cada uno se colorea por dentro: el resaltado del sistema lo taparía.
            suppressHighlighting: true,
            accessibilityRole: 'button' as const,
            accessibilityHint: pista ?? t('biblia.lectura.tocar'),
            accessibilityState: { selected: elegido },
          })}
    >
      {sinNumero ? null : (
        <Texto
          nivel="boton"
          tono="acento"
          style={{ fontSize: medida.fontSize, lineHeight: medida.lineHeight }}
        >
          {`${enAlto(numero)} `}
        </Texto>
      )}
      <Texto
        nivel="lectura"
        serif
        // Por dentro de la línea: el color sigue los renglones, y no hace un bloque.
        style={[medida, linea, color === undefined ? null : { backgroundColor: colorDe(color) }]}
      >
        {texto}
      </Texto>
    </Texto>
  );
}
