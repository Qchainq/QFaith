// De qué petición viene un recuerdo: la que está puesta, y las que hay para elegir.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { usePeticiones } from '@modules/oracion/hooks/useOracion';
import type { Peticion } from '@modules/oracion/models/peticion';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Cargando } from '@shared/components/Cargando';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Rotulo } from '@shared/components/Rotulo';
import { cargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPeticionDeOrigen {
  readonly valor: string | null;
  readonly alElegir: () => void;
  readonly alQuitar: () => void;
}

export function PeticionDeOrigen({ valor, alElegir, alQuitar }: PropsPeticionDeOrigen) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const consulta = usePeticiones();
  const puesta = (consulta.data?.peticiones ?? []).find(({ id }) => id === valor);

  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t('memorial.peticion.campo')} opcional />
      <GrupoFilas>
        {valor === null ? (
          <Fila
            icono="oracion"
            tinte="arcilla"
            titulo={t('memorial.peticion.elegir')}
            alPulsar={alElegir}
          />
        ) : (
          <Fila
            icono="oracion"
            tinte="arcilla"
            // Puede haberse borrado. El recuerdo sigue siendo de lo que se pidió.
            titulo={
              puesta?.titulo ??
              t(consulta.isPending ? 'comun.cargando' : 'memorial.peticion.yaNoEsta')
            }
            {...(puesta === undefined ? {} : { detalle: t(`oracion.estados.${puesta.estado}`) })}
            alPulsar={alElegir}
            quitar={{ nombre: t('memorial.peticion.quitar'), alPulsar: alQuitar }}
          />
        )}
      </GrupoFilas>
    </View>
  );
}

const DE_UNA_VEZ = 12;

/** Las respondidas primero: un recuerdo casi siempre viene de una de ellas. */
const respondidasPrimero = (peticiones: readonly Peticion[]): readonly Peticion[] => [
  ...peticiones.filter(({ estado }) => estado === 'answered'),
  ...peticiones.filter(({ estado }) => estado !== 'answered'),
];

export function ElegirPeticion({ alElegir }: { readonly alElegir: (id: string) => void }) {
  const { t } = useTranslation();
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);
  const consulta = usePeticiones();
  const sinCargar = cargaFallida(consulta);
  if (sinCargar !== null) return <AvisoDeCarga carga={sinCargar} />;
  if (consulta.data === undefined) return <Cargando mensaje={t('comun.cargando')} />;

  const peticiones = respondidasPrimero(consulta.data.peticiones);
  if (peticiones.length === 0) {
    return <EstadoVacio icono="oracion" tinte="arcilla" mensaje={t('memorial.peticion.ninguna')} />;
  }
  return (
    <Desplazable separacion="md">
      <GrupoFilas>
        {peticiones.slice(0, cuantas).map(({ id, titulo, estado }) => (
          <Fila
            key={id}
            icono="oracion"
            tinte="arcilla"
            titulo={titulo}
            detalle={t(`oracion.estados.${estado}`)}
            alPulsar={() => alElegir(id)}
          />
        ))}
      </GrupoFilas>
      {peticiones.length <= cuantas ? null : (
        <Boton
          variante="texto"
          etiqueta={t('memorial.peticion.verMas')}
          onPress={() => setCuantas(cuantas + DE_UNA_VEZ)}
        />
      )}
    </Desplazable>
  );
}
