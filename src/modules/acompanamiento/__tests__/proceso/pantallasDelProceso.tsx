// El camino de alguien tal como se ve, para las pruebas que miran todas las pantallas.
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';

import { CaminoTerminado } from '../../components/CaminoTerminado';
import { EscribirAvance } from '../../components/EscribirAvance';
import { EscribirCierre } from '../../components/EscribirCierre';
import { EscribirInicio } from '../../components/EscribirInicio';
import { EscribirObjetivo } from '../../components/EscribirObjetivo';
import { UnObjetivo } from '../../components/UnObjetivo';
import { clavesDeAcompanamiento } from '../../hooks/useRegistros';
import type { Avance, Proceso } from '../../models/registros';
import type { PropsVista } from '../../screens/vista';
import { VistaEtapa } from '../../screens/vistas/VistaEtapa';
import { VistaGuia } from '../../screens/vistas/VistaGuia';
import { VistaTemas } from '../../screens/vistas/VistaTemas';
import { objetivoDe, procesoDe, registro } from '../registrosDeEjemplo';

const nada = () => undefined;
const pronto = async () => undefined;
const HOY = '2026-12-29';
const DE_MARTA = { nombre: 'Marta', hoy: HOY };

const ORAR = objetivoDe({ texto: 'Orar cada noche con su familia', revisar: HOY });
const LEER = objetivoDe({ texto: 'Leer un evangelio', estado: 'logrado', logradoEl: '2026-12-20' });
const PROCESO = registro(
  procesoDe('marta', {
    puntoDePartida: 'Llegó con ganas de empezar de nuevo.',
    pasos: [
      { etapa: 'integracion', dia: '2026-11-01' },
      { etapa: 'fundamentos', dia: '2026-12-01' },
    ],
    objetivos: [ORAR, LEER],
    temas: [
      { id: 't1', texto: 'El perdón', desde: '2026-12-01', hasta: null },
      { id: 't2', texto: 'Sus amistades', desde: '2026-11-01', hasta: '2026-12-01' },
    ],
  }),
) as Proceso;
const TERMINADO: Proceso = {
  ...PROCESO,
  cierre: {
    dia: HOY,
    motivo: 'caminaPorSuCuenta',
    balance: 'Aprendió a pedir ayuda, y yo a esperar.',
    palabras: 'Ha sido un regalo caminar contigo.',
  },
};
const AVANCE = registro({
  clase: 'avance',
  personaId: 'marta',
  dia: '2026-12-20',
  texto: 'Ya son tres noches',
  que: 'dificil',
  objetivoId: ORAR.id,
}) as Avance;

const VISTA: PropsVista = {
  persona: { id: 'marta', nombre: 'Marta' },
  hoy: HOY,
  agenda: null,
  alAbrir: nada,
  alVolver: nada,
  alLeer: nada,
  alTocar: nada,
};

/** Con lo suyo ya leído: estas pruebas no abren la llave con que está cerrado. */
function ConLoLeido({ children }: { readonly children: ReactElement }) {
  const cliente = useQueryClient();
  const { usuarioId } = useSincronizacion();
  useState(() => {
    const queryKey = clavesDeAcompanamiento.lista(usuarioId);
    cliente.setQueryDefaults(queryKey, { staleTime: Infinity });
    cliente.setQueryData(queryKey, { todos: [PROCESO], ilegibles: 0 });
  });
  return children;
}

const UN_OBJETIVO = {
  ...DE_MARTA,
  avances: [AVANCE],
  trabajando: false,
  fallo: null,
  alDecir: nada,
  alMirarMasAdelante: nada,
  alCorregir: nada,
  alApuntar: nada,
  alAbrirAvance: nada,
  alQuitar: nada,
  alVolver: nada,
};

export const PANTALLAS_DEL_PROCESO = [
  [
    'Empezar a acompañar',
    () => <EscribirInicio {...DE_MARTA} alGuardar={pronto} alVolver={nada} />,
  ],
  ['Su etapa, sin haber empezado', () => <VistaEtapa {...VISTA} />],
  [
    'Su etapa',
    () => (
      <ConLoLeido>
        <VistaEtapa {...VISTA} />
      </ConLoLeido>
    ),
  ],
  [
    'De qué hablan',
    () => (
      <ConLoLeido>
        <VistaTemas {...VISTA} />
      </ConLoLeido>
    ),
  ],
  [
    'Un objetivo nuevo',
    () => (
      <EscribirObjetivo
        {...DE_MARTA}
        participa={false}
        alTocar={nada}
        alGuardar={pronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'Cambiar un objetivo de quien participa',
    () => (
      <EscribirObjetivo
        {...DE_MARTA}
        participa
        objetivo={ORAR}
        alTocar={nada}
        alGuardar={pronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'Un objetivo que toca mirar',
    () => <UnObjetivo {...UN_OBJETIVO} participa={false} objetivo={ORAR} respuesta={null} />,
  ],
  [
    'Un objetivo que quiere hablar',
    () => (
      <UnObjetivo
        {...UN_OBJETIVO}
        participa
        objetivo={{ ...ORAR, estado: 'porHablar', acordadoEl: null, deElla: true }}
        respuesta={{
          id: 'r1',
          objetivoId: ORAR.id,
          vuelta: 1,
          respuesta: 'hablarlo',
          dia: '2026-12-28',
          nota: 'Quizá algo más corto.',
        }}
      />
    ),
  ],
  [
    'Un objetivo logrado',
    () => <UnObjetivo {...UN_OBJETIVO} participa={false} objetivo={LEER} respuesta={null} />,
  ],
  [
    'Un avance difícil',
    () => (
      <EscribirAvance
        {...DE_MARTA}
        avance={AVANCE}
        objetivos={[ORAR, LEER]}
        alGuardar={pronto}
        alEliminar={pronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'Terminar, con cosas abiertas',
    () => (
      <EscribirCierre
        {...DE_MARTA}
        proceso={{ ...PROCESO, cierreDeAntes: TERMINADO.cierre ?? undefined }}
        loVera={false}
        alGuardar={pronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'Terminar, si participa',
    () => (
      <EscribirCierre {...DE_MARTA} proceso={PROCESO} loVera alGuardar={pronto} alVolver={nada} />
    ),
  ],
  [
    'Un camino terminado',
    () => (
      <CaminoTerminado
        nombre="Marta"
        proceso={TERMINADO}
        hayOtro={false}
        lasVe={false}
        trabajando={false}
        fallo={null}
        alCerrar={nada}
        alReabrir={nada}
        alEmpezarOtro={nada}
        alVolver={nada}
      />
    ),
  ],
  ['Acompañar bien', () => <VistaGuia alVolver={nada} />],
] as const;
