// La lista de personas tal como se ve, para las pruebas que miran todas las pantallas.
import type { ComponentProps } from 'react';

import { procesoDe, registro } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import { ETAPAS } from '@modules/acompanamiento/models/etapas';
import { reunirAcompanamientos } from '@modules/acompanamiento/use-cases/reunir';

import { PantallaBase } from '@shared/components/PantallaBase';

import { PersonaEnInicio } from '../components/PersonaEnInicio';
import { FilasPorEnlazar } from '../components/PorEnlazar';
import type { PorAcompanar } from '../use-cases/acompanar';
import type { EnLaLista } from '../use-cases/loQueViene';
import { porDondeVan } from '../use-cases/porEtapa';
import { PantallaPersonas } from '../screens/PantallaPersonas';
import { persona } from './deEjemplo';

const nada = () => undefined;

const una = (nombre: string): EnLaLista => ({
  persona: persona(nombre),
  dice: null,
  pronto: false,
});

const LAS_DEL_CAMINO: readonly EnLaLista[] = [
  { ...una('Marta Ruiz'), dice: { que: 'cita', titulo: 'café', dia: '2026-12-30', hora: '17:00' } },
  { ...una('Julián Peña'), dice: { que: 'charla', dia: '2026-12-20' } },
  una('Rosa'),
  una('Elías'),
  una('Noa'),
];

const DEL_CAMINO = reunirAcompanamientos([
  registro(
    procesoDe('Marta Ruiz', { pasos: [{ etapa: ETAPAS[2], dia: '2026-11-01' }] }),
    'proceso de Marta',
  ),
  registro(
    procesoDe('Julián Peña', { pasos: [{ etapa: ETAPAS[0], dia: '2026-11-01' }] }),
    'proceso de Julián',
  ),
  registro(procesoDe('Rosa'), 'proceso de Rosa'),
  registro(
    procesoDe('Noa', {
      cierre: { dia: '2026-12-01', motivo: 'caminaPorSuCuenta', balance: '', palabras: '' },
    }),
    'proceso de Noa',
  ),
]);

const SIN_NADIE_QUE_BUSCAR = {
  propuestas: [],
  recien: null,
  trabajando: false,
  alProponerCita: nada,
  alApuntar: nada,
  alDeshacer: nada,
  alAbrirTarea: nada,
  alOcultar: nada,
};

type PropsLista = ComponentProps<typeof PantallaPersonas>;

export const laLista = (mas: Partial<PropsLista> = {}): PropsLista => {
  const personas = mas.personas ?? [una('Marta')];
  return {
    personas,
    porDonde: porDondeVan(personas, reunirAcompanamientos([])),
    comoSeVen: 'todas',
    alVerlas: nada,
    conTerminados: false,
    alAlternarTerminados: nada,
    hoy: '2026-12-29',
    ilegibles: 0,
    paraBuscar: SIN_NADIE_QUE_BUSCAR,
    seNombran: [],
    buscado: '',
    alBuscarNombre: nada,
    alAbrir: nada,
    alCrear: nada,
    alAnadir: nada,
    alOcultarNombres: nada,
    alAbrirMiProceso: nada,
    ...mas,
  };
};

const propuesta = (
  nombre: string,
  porque: PorAcompanar['porque'],
  mas: Partial<PorAcompanar> = {},
): PorAcompanar => ({ persona: persona(nombre), porque, dia: null, conAlgo: false, ...mas });

export const PANTALLAS_DE_PERSONAS = [
  [
    'Las personas, con a quién buscar',
    () => (
      <PantallaPersonas
        {...laLista({
          paraBuscar: {
            ...SIN_NADIE_QUE_BUSCAR,
            propuestas: [
              propuesta('Elisa', 'pidioHablar'),
              propuesta('Teo', 'atencion', { conAlgo: true }),
              propuesta('Marta', 'toca', { persona: persona('Marta', { cadaCuanto: 'mes' }) }),
              propuesta('Julián', 'objetivo'),
            ],
            recien: {
              nombre: 'Rosa',
              como: 'llamada',
              lugar: 1,
              id: 'a1',
              hecho: { nuevos: ['a1'], antes: [], semana: null },
            },
          },
        })}
      />
    ),
  ],
  [
    'Las personas, con lo que lleva cada una',
    () => (
      <PantallaPersonas
        {...laLista({
          personas: LAS_DEL_CAMINO,
          porDonde: porDondeVan(LAS_DEL_CAMINO, DEL_CAMINO),
          conTerminados: true,
          porEnlazar: (
            <FilasPorEnlazar
              quienes={[
                { acompanamientoId: 'a1', nombre: 'Elisa Fernández de la Vega' },
                { acompanamientoId: 'a2', nombre: null },
              ]}
              alAbrir={nada}
            />
          ),
          alPonerEnInicio: nada,
        })}
      />
    ),
  ],
  [
    'Las personas, por etapas',
    () => (
      <PantallaPersonas
        {...laLista({
          personas: LAS_DEL_CAMINO,
          porDonde: porDondeVan(LAS_DEL_CAMINO, DEL_CAMINO),
          comoSeVen: 'porEtapa',
        })}
      />
    ),
  ],
  [
    'Las personas en Inicio',
    () => (
      <PantallaBase titulo="Inicio">
        <PersonaEnInicio
          quien={{
            persona: persona('Marta Ruiz'),
            dice: { que: 'seVen', dia: 'hoy', hora: '17:00' },
          }}
          alAbrir={nada}
        />
        <PersonaEnInicio
          quien={{ persona: persona('Julián Peña'), dice: { que: 'cumple', dia: 'manana' } }}
          alAbrir={nada}
        />
        <PersonaEnInicio
          quien={{ persona: persona('Noa'), dice: { que: 'escribirle' } }}
          alAbrir={nada}
        />
      </PantallaBase>
    ),
  ],
] as const;
