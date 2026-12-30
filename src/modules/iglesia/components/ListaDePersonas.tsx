// La gente de la iglesia, para tocar a una: para ver lo suyo, o para elegirla.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Lista } from '@shared/components/Lista';
import { Pulsable } from '@shared/components/Pulsable';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import type { PersonaDeIglesia as Persona } from '@shared/services/supabase/repositorioOrganizarIglesia';
import { useTema } from '@shared/theme/ProveedorTema';

import { buscarPersonas } from '../use-cases/personas';
import { PersonaEnFila } from './PersonaDeIglesia';

/** Las que caben en una tarjeta. Con más, otra: pintarlas todas de una vez se notaría. */
const EN_UNA_TARJETA = 25;
/** Con menos, se ven todas y buscar estorba. */
const YA_SON_MUCHAS = 8;

export function BuscarPersona({
  cuantas,
  buscado,
  alBuscar,
}: {
  readonly cuantas: number;
  readonly buscado: string;
  readonly alBuscar: (escrito: string) => void;
}) {
  const { t } = useTranslation();
  if (cuantas < YA_SON_MUCHAS) return null;
  return (
    <CampoTexto
      etiqueta={t('personas.buscarNombre')}
      placeholder={t('personas.buscarNombre')}
      enPildora="buscar"
      value={buscado}
      onChangeText={alBuscar}
      autoCorrect={false}
      autoCapitalize="none"
      returnKeyType="search"
    />
  );
}

export interface PropsListaDePersonas {
  /** Ya en orden. */
  readonly personas: readonly Persona[];
  readonly buscado: string;
  readonly detalleDe?: ((persona: Persona) => string) | undefined;
  /** Lo que va encima de la primera, y sube con ella. */
  readonly alPrincipio?: ReactNode;
  readonly sitio?: Sitio | undefined;
  readonly alTocar: (persona: Persona) => void;
}

export function ListaDePersonas({
  personas,
  buscado,
  detalleDe,
  alPrincipio = null,
  sitio,
  alTocar,
}: PropsListaDePersonas) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const visibles = buscarPersonas(personas, buscado);
  const tarjetas = Array.from({ length: Math.ceil(visibles.length / EN_UNA_TARJETA) }, (_, i) =>
    visibles.slice(i * EN_UNA_TARJETA, (i + 1) * EN_UNA_TARJETA),
  );

  return (
    <Lista
      data={tarjetas}
      sitio={sitio}
      keyExtractor={([primera]) => primera?.membresiaId ?? ''}
      alPrincipio={alPrincipio}
      ListEmptyComponent={
        <Texto tono="secundario" accessibilityLiveRegion="polite">
          {t('iglesia.persona.nadieAsi')}
        </Texto>
      }
      renderItem={({ item }) => (
        <GrupoFilas>
          {item.map((persona) => {
            const detalle = detalleDe?.(persona);
            return (
              <Pulsable
                key={persona.membresiaId}
                onPress={() => alTocar(persona)}
                accessibilityLabel={persona.nombre ?? t('iglesia.sinNombre')}
                {...(detalle === undefined ? {} : { accessibilityHint: detalle })}
              >
                <PersonaEnFila
                  nombre={persona.nombre}
                  {...(detalle === undefined ? {} : { detalle })}
                  fin={<Icono nombre="seguir" color={colores.textoTenue} tamano={20} />}
                />
              </Pulsable>
            );
          })}
        </GrupoFilas>
      )}
    />
  );
}
