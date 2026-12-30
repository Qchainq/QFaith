// El pasaje al lado de lo que se escribe: abajo, y arriba las preguntas, que se siguen viendo
// y usando.
//
// Se vuelve a abrir por donde se iba. Tocar un versículo lo lleva a los apuntes, y otro toque
// lo saca.
import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { TextoDelPasaje } from '@modules/biblia/components/TextoDelPasaje';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Icono } from '@shared/components/Icono';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';
import { useSobreElTeclado } from '@shared/theme/useSobreElTeclado';

import { EnLaBiblia, FichasDePasajes, useSubrayadosDe } from './PasajesQueSeLeen';

/** Por dónde se iba en cada pasaje. Lo guarda quien se queda montado mientras se va y se vuelve. */
export interface PorDondeSeLee {
  ultimo: string | null;
  readonly sitios: Map<string, Sitio>;
}
export const SIN_LEER: () => PorDondeSeLee = () => ({ ultimo: null, sitios: new Map() });

/** Lo que ocupa como mucho, de lo que se ve. */
const SU_PARTE = 0.42;
/** Con menos que esto no caben la hoja y donde se escribe: espera a que se cierre el teclado. */
const LAS_DOS = 440;

export interface PropsHojaDelPasaje {
  readonly pasajes: readonly Referencia[];
  readonly letra: number;
  readonly porDonde: RefObject<PorDondeSeLee>;
  readonly estaEnLosApuntes: (versiculo: Referencia, texto: string) => boolean;
  readonly alTocar: (versiculo: Referencia, texto: string) => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alCerrar: () => void;
}

export function HojaDelPasaje({
  pasajes,
  letra,
  porDonde,
  estaEnLosApuntes,
  alTocar,
  alLeer,
  alCerrar,
}: PropsHojaDelPasaje) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { height } = useWindowDimensions();
  const sobreElTeclado = useSobreElTeclado();
  const [cual, setCual] = useState(() => porDonde.current.ultimo);
  /** Lo último que se tocó: si se llevó, o si se sacó. */
  const [tocado, setTocado] = useState<'llevado' | 'sacado' | null>(null);
  const pasaje = pasajes.find((uno) => claveDeReferencia(uno) === cual) ?? pasajes[0];
  const subrayados = useSubrayadosDe(pasaje);
  if (pasaje === undefined) return null;
  const espera = sobreElTeclado !== null && sobreElTeclado < LAS_DOS;

  const clave = claveDeReferencia(pasaje);
  const sitioDe = (): Sitio => {
    const { sitios } = porDonde.current;
    const suyo = sitios.get(clave) ?? { current: 0 };
    sitios.set(clave, suyo);
    return suyo;
  };
  const elVersiculo = (numero: number): Referencia => ({
    libro: pasaje.libro,
    capitulo: pasaje.capitulo,
    versiculoInicio: numero,
    versiculoFin: null,
  });

  return (
    // Escondida y no quitada: al cerrar el teclado está como estaba, sin volver a buscar.
    <View style={espera ? { display: 'none' } : { flexShrink: 1 }}>
      <HojaInferior
        // Cada uno se abre por donde se iba en él.
        key={clave}
        titulo={referenciaLegible(t, pasaje)}
        alto={Math.min(height, sobreElTeclado ?? height) * SU_PARTE}
        sitio={sitioDe()}
        alCerrar={alCerrar}
        bajoElTitulo={
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: espaciado.xs + 2,
            }}
          >
            {tocado === 'llevado' ? (
              <Icono nombre="hecho" color={colores.exito} tamano={16} />
            ) : null}
            <Texto
              nivel="nota"
              tono="secundario"
              accessibilityLiveRegion="polite"
              style={{ flexShrink: 1, textAlign: 'center' }}
            >
              {t(
                tocado === null
                  ? 'predicaciones.estudio.tocar'
                  : `predicaciones.pasaje.loTuyo.${tocado}`,
              )}
            </Texto>
          </View>
        }
      >
        <FichasDePasajes
          pasajes={pasajes}
          elegido={pasaje}
          alElegir={(otra) => {
            porDonde.current.ultimo = otra;
            setTocado(null);
            setCual(otra);
          }}
        />
        <TextoDelPasaje
          pasaje={pasaje}
          letra={letra}
          subrayados={subrayados}
          tocar={{
            pista: t('predicaciones.estudio.tocarPista'),
            estaTocado: ({ numero, texto }) => estaEnLosApuntes(elVersiculo(numero), texto),
            alTocar: ({ numero, texto }) => {
              const versiculo = elVersiculo(numero);
              setTocado(estaEnLosApuntes(versiculo, texto) ? 'sacado' : 'llevado');
              alTocar(versiculo, texto);
            },
          }}
        />
        {alLeer === undefined ? null : <EnLaBiblia pasaje={pasaje} alLeer={alLeer} />}
      </HojaInferior>
    </View>
  );
}
