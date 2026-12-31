// Un objetivo: proponerlo, cambiarlo, o decir en qué ha quedado.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { EscribirObjetivo } from '../../components/EscribirObjetivo';
import { UnObjetivo } from '../../components/UnObjetivo';
import { useAcompanamientos } from '../../hooks/useEntreDos';
import { useHacerConRegistros } from '../../hooks/useRegistros';
import { useRepasarLoQueLeLlega } from '../../hooks/useRepasarLoQueLeLlega';
import type { Proceso } from '../../models/registros';
import { avancesDe, cuandoRevisar, suRespuesta, suyoDe } from '../../use-cases/enElCamino';
import {
  anadirObjetivo,
  corregirObjetivo,
  ponerObjetivo,
  quitarObjetivo,
} from '../../use-cases/procesos';
import { participa, type LoDeUnaPersona } from '../../use-cases/reunir';
import type { PropsVista } from '../vista';
import { ConSuProceso, YaNoEsta } from './ConSuProceso';

interface PropsVistaObjetivo extends PropsVista {
  readonly id: string | null;
  /** Con qué se empieza a escribir uno nuevo: una idea de la etapa. */
  readonly idea?: string | undefined;
}

export function VistaObjetivo(props: PropsVistaObjetivo) {
  const { t } = useTranslation();
  return (
    <ConSuProceso {...props} titulo={t('acompanamiento.proceso.objetivo.titulo')}>
      {(proceso, lo) => <DeSuProceso {...props} proceso={proceso} lo={lo} />}
    </ConSuProceso>
  );
}

function DeSuProceso({
  id,
  idea,
  persona,
  hoy,
  proceso,
  lo,
  alAbrir,
  alTocar,
  alVolver,
}: PropsVistaObjetivo & { readonly proceso: Proceso; readonly lo: LoDeUnaPersona }) {
  const { t } = useTranslation();
  const { hacer } = useHacerConRegistros();
  const { error, enMarcha, intentar } = useIntento();
  const repasar = useRepasarLoQueLeLlega();
  const [corrigiendo, setCorrigiendo] = useState(false);
  const suya = participa(lo.vinculo);
  const { datos } = useAcompanamientos(suya);
  const titulo = t('acompanamiento.proceso.objetivo.titulo');
  const deQuien = { nombre: persona.nombre, hoy, participa: suya };
  // Con la invitación hecha, lo verá en cuanto acepte.
  const lePuedeLlegar = suya || lo.vinculo.invitacion !== null;

  if (id === null) {
    return (
      <EscribirObjetivo
        {...deQuien}
        idea={idea}
        alTocar={alTocar}
        alGuardar={async (escrito) => {
          if (lePuedeLlegar) await repasar(escrito.texto);
          await hacer((donde) => anadirObjetivo(donde, proceso.id, escrito, hoy, suya));
          alTocar(false);
          alVolver();
        }}
        alVolver={alVolver}
      />
    );
  }

  const objetivo = proceso.objetivos.find((uno) => uno.id === id);
  if (objetivo === undefined) {
    // Se acaba de quitar aquí: se está cerrando.
    return enMarcha ? (
      <PantallaBase titulo={titulo} alVolver={alVolver} />
    ) : (
      <YaNoEsta titulo={titulo} alVolver={alVolver} />
    );
  }

  const corregir = (cambio: { readonly texto: string; readonly revisar: string | null }) =>
    hacer((donde) => corregirObjetivo(donde, proceso.id, id, cambio, suya));

  if (corrigiendo) {
    const dejarDeCorregir = (): void => {
      alTocar(false);
      setCorrigiendo(false);
    };
    return (
      <EscribirObjetivo
        {...deQuien}
        objetivo={objetivo}
        alTocar={alTocar}
        alGuardar={async ({ texto, revisar }) => {
          if (lePuedeLlegar && texto !== objetivo.texto) await repasar(texto);
          await corregir({ texto, revisar });
          dejarDeCorregir();
        }}
        alVolver={dejarDeCorregir}
      />
    );
  }

  return (
    <UnObjetivo
      {...deQuien}
      objetivo={objetivo}
      respuesta={suRespuesta(suyoDe(datos, lo.vinculo), objetivo)}
      avances={avancesDe(lo.avances, id)}
      trabajando={enMarcha}
      fallo={error}
      alDecir={(estado) =>
        void intentar(
          () =>
            hacer((donde) =>
              ponerObjetivo(donde, proceso.id, id, { estado, hoy, participa: suya }),
            ),
          'errores.cambio',
        )
      }
      alMirarMasAdelante={() =>
        void intentar(
          () =>
            corregir({
              texto: objetivo.texto,
              revisar: cuandoRevisar(hoy).find(({ cual }) => cual === 'mes')?.dia ?? null,
            }),
          'errores.cambio',
        )
      }
      alCorregir={() => setCorrigiendo(true)}
      alApuntar={() => alAbrir({ que: 'avance', id: null, objetivoId: id })}
      alAbrirAvance={(avanceId) => alAbrir({ que: 'avance', id: avanceId })}
      alQuitar={() =>
        void intentar(async () => {
          await hacer((donde) => quitarObjetivo(donde, proceso.id, id));
          alVolver();
        }, 'errores.eliminar')
      }
      alVolver={alVolver}
    />
  );
}
