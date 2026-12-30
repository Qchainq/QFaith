// «Tus ilustraciones»: buscarlas, apuntar una y ver en cuáles se usó cada una.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import type { Referencia } from '@shared/services/contenido/referencia';

import {
  useBuscarIlustracion,
  useEliminarIlustracion,
  useGuardarIlustracion,
} from '../hooks/usePredicaciones';
import { claveDeIlustracion, leerClaveDeIlustracion } from '../models/clave';
import type { Ilustracion, Predicacion } from '../models/predicacion';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { esquemaFormularioIlustracion } from '../use-cases/formularioIlustracion';
import { ilustracionesConSusUsos } from '../use-cases/ilustraciones';
import { PantallaIlustracion } from './PantallaIlustracion';
import { PantallaIlustraciones } from './PantallaIlustraciones';

export interface PropsIlustracionesContenedor {
  readonly ilustraciones: readonly Ilustracion[];
  /** Para decir en cuáles se usó cada una. */
  readonly predicaciones: readonly Predicacion[];
  /**
   * La que se abre al llegar, si se viene a una: su identificador, o `CLAVE_NUEVO` para
   * apuntar otra. `null` es la lista.
   */
  readonly porAbrir: string | null;
  readonly alAbrirPredicacion: (id: string) => void;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alVolver: () => void;
}

const idDe = (clave: string): string => leerClaveDeIlustracion(clave) ?? clave;

export function IlustracionesContenedor({
  ilustraciones,
  predicaciones,
  porAbrir,
  alAbrirPredicacion,
  alTocar,
  alLeer,
  alVolver,
}: PropsIlustracionesContenedor) {
  const { t } = useTranslation();
  const [abierta, setAbierta] = useState(porAbrir);
  const [buscado, setBuscado] = useState('');
  const sitio = useRef(0);
  const buscar = useBuscarIlustracion();
  const guardar = useGuardarIlustracion();
  const eliminar = useEliminarIlustracion();

  if (abierta === null) {
    return (
      <PantallaIlustraciones
        ilustraciones={ilustraciones}
        predicaciones={predicaciones}
        buscado={buscado}
        alBuscar={(escrito) => {
          // Lo que se encuentra empieza por arriba.
          sitio.current = 0;
          setBuscado(escrito);
        }}
        sitio={sitio}
        alAbrir={setAbierta}
        alApuntar={() => setAbierta(CLAVE_NUEVO)}
        alVolver={alVolver}
      />
    );
  }

  /** Quien vino solo a esta vuelve a donde estaba, y quien la abrió de la lista, a la lista. */
  const cerrar = (): void => {
    alTocar(false);
    if (porAbrir === null) setAbierta(null);
    else alVolver();
  };
  return (
    <FormularioAbierto
      tipo={TIPO_PREDICACION}
      // Con su prefijo: la que se apunta y la predicación que se empieza son dos borradores.
      clave={claveDeIlustracion(abierta)}
      idDe={idDe}
      esquema={esquemaFormularioIlustracion}
      buscar={(clave) => buscar(idDe(clave))}
      titulo={t('predicaciones.ilustraciones.una')}
      alVolver={cerrar}
      alTocar={alTocar}
      siNoEsta={
        abierta === CLAVE_NUEVO ? undefined : (
          <EstadoVacio
            icono="foto"
            tinte="arcilla"
            mensaje={t('notificaciones.apertura.noExiste')}
          />
        )
      }
    >
      {({ registro: ilustracion, aMedias, marca }) => (
        <PantallaIlustracion
          ilustracion={ilustracion}
          usadaEn={
            ilustracion === undefined
              ? []
              : (ilustracionesConSusUsos([ilustracion], predicaciones)[0]?.usadaEn ?? [])
          }
          aMedias={aMedias}
          alGuardar={async (escrita) => {
            await guardar.mutateAsync({ ...escrita, marca });
            cerrar();
          }}
          alEliminar={async () => {
            await eliminar.mutateAsync(abierta);
            cerrar();
          }}
          alAbrirPredicacion={alAbrirPredicacion}
          alLeer={alLeer}
          alCancelar={cerrar}
        />
      )}
    </FormularioAbierto>
  );
}
