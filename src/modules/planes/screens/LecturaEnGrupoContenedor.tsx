// Contenedor de la lectura en grupo: todo lo que hay detrás de «Leer en grupo».
//
// Lo abre y lo cierra `PlanesContenedor`, en su vista `grupo`. Aquí se llega a cada lectura: en
// las que se está, a las que se puede unir, la de un código y la que se propone. Lo de una por
// dentro lo lleva `UnaLecturaEnGrupoContenedor`.
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { DejadoAMedias } from '../components/DejadoAMedias';
import {
  useAvanceAlDia,
  useBuscarPorCodigo,
  useLecturasDelGrupo,
  useUnirseALectura,
} from '../hooks/useLecturaEnGrupo';
import { leerDestino, type LecturaDelGrupo } from '../models/loDelGrupo';
import { PantallaCodigoDelGrupo } from './PantallaCodigoDelGrupo';
import { PantallaLeerEnGrupo } from './PantallaLeerEnGrupo';
import { PantallaUnirseAlGrupo } from './PantallaUnirseAlGrupo';
import { ProponerEnGrupoContenedor } from './ProponerEnGrupoContenedor';
import { UnaLecturaEnGrupoContenedor, type AbrirMiPlan } from './UnaLecturaEnGrupoContenedor';

type Vista =
  | { readonly en: 'puerta'; readonly hecho?: string }
  /** Con lo que ya se escribió, si se vuelve de la ficha. */
  | { readonly en: 'codigo'; readonly escrito?: string }
  /** La que se ha encontrado con un código: todavía no está en la lista. */
  | { readonly en: 'ficha'; readonly lectura: LecturaDelGrupo; readonly codigo: string }
  | {
      readonly en: 'proponer';
      readonly grupoId: string | null;
      /** Un plan guiado, si se viene de su ficha. */
      readonly guia?: number | undefined;
    }
  | {
      readonly en: 'lectura';
      readonly id: string;
      readonly hecho?: string;
      /** Se abre escribiendo lo que uno se lleva de esta. */
      readonly escribir?: number;
      /** Se abre preparando la reunión. */
      readonly reunion?: boolean;
      readonly invitando?: boolean;
      /** Se acaba de proponer. */
      readonly propuesta?: boolean;
    };

const PUERTA: Vista = { en: 'puerta' };

function alLlegar(destino: string): Vista {
  const pedido = leerDestino(destino);
  switch (pedido.que) {
    case 'puerta':
      return PUERTA;
    case 'codigo':
      return { en: 'codigo' };
    case 'proponer':
      return { en: 'proponer', grupoId: pedido.grupoId, guia: pedido.guia };
    case 'lectura':
      return { en: 'lectura', id: pedido.id };
    case 'reunion':
      return { en: 'lectura', id: pedido.id, reunion: true };
    case 'escribir':
      return { en: 'lectura', id: pedido.id, escribir: pedido.numero };
  }
}

export interface PropsLecturaEnGrupoContenedor {
  /** Lo que va detrás de `claveDelGrupo`. Vacío, la puerta. */
  readonly destino: string;
  /** A donde se estaba antes de abrir «Leer en grupo». */
  readonly alVolver: () => void;
  readonly alAbrirPlan: AbrirMiPlan;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar?: ((sinGuardar: boolean) => void) | undefined;
  readonly alIrALaIglesia?: (() => void) | undefined;
  readonly alAbrirEnLaAgenda?: ((apunteId: string, dia: string) => void) | undefined;
}

export function LecturaEnGrupoContenedor({
  destino,
  alVolver,
  alAbrirPlan,
  alTocar = () => undefined,
  alIrALaIglesia,
  alAbrirEnLaAgenda,
}: PropsLecturaEnGrupoContenedor) {
  const { t } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const [vista, setVista] = useState<Vista>(() => alLlegar(destino));
  // Se vino a una en concreto: al cerrarla no se pasa por una lista que no se había abierto.
  const [porLaPuerta, setPorLaPuerta] = useState(vista.en === 'puerta');
  const sitio = useRef(0);

  const lista = useLecturasDelGrupo();
  useAvanceAlDia();
  const buscar = useBuscarPorCodigo();
  const unirse = useUnirseALectura();

  const ir = (a: Vista): void => {
    buscar.reset();
    unirse.reset();
    alTocar(false);
    setVista(a);
  };
  const atras = (): void => (porLaPuerta ? ir(PUERTA) : alVolver());
  const aLaPuertaSinMas = useCallback((): void => setVista(PUERTA), []);
  /** Ya no hay a dónde volver: lo que se abrió se ha quitado, y se dice en la lista. */
  const aLaPuerta = (hecho: string): void => {
    setPorLaPuerta(true);
    ir({ en: 'puerta', hecho });
  };

  if (vista.en === 'lectura') {
    return (
      <UnaLecturaEnGrupoContenedor
        key={vista.id}
        id={vista.id}
        hoy={hoy}
        recienLlegado={vista}
        alTocar={alTocar}
        alAbrirPlan={alAbrirPlan}
        alAbrirEnLaAgenda={alAbrirEnLaAgenda}
        alProponerOtra={(grupoId) => ir({ en: 'proponer', grupoId })}
        alSalir={aLaPuerta}
        alVolver={atras}
      />
    );
  }

  if (vista.en === 'codigo') {
    const { data } = buscar;
    return (
      <PantallaCodigoDelGrupo
        escrito={vista.escrito}
        buscando={buscar.isPending}
        fallo={falloDeLoUltimo([buscar, 'errores.cargar'])}
        resultado={data === undefined || data.clase === 'encontrada' ? null : data}
        alBuscar={(codigo) =>
          buscar.mutate(codigo, {
            onSuccess: (hallada) => {
              if (hallada.clase !== 'encontrada') return;
              const { lectura } = hallada;
              ir(
                lectura.participo
                  ? { en: 'lectura', id: lectura.id }
                  : { en: 'ficha', lectura, codigo },
              );
            },
          })
        }
        alCambiar={() => {
          if (!buscar.isIdle && !buscar.isPending) buscar.reset();
        }}
        alIrALaIglesia={alIrALaIglesia}
        alVolver={atras}
      />
    );
  }

  if (vista.en === 'ficha') {
    const { lectura } = vista;
    return (
      <PantallaUnirseAlGrupo
        lectura={lectura}
        hoy={hoy}
        trabajando={unirse.isPending}
        fallo={falloDeLoUltimo([unirse, 'errores.cambio'])}
        menu={[]}
        alUnirse={(como) =>
          unirse.mutate(
            { ficha: lectura, hoy, ...como },
            {
              onSuccess: () =>
                ir({ en: 'lectura', id: lectura.id, hecho: t('planes.grupo.ficha.hecha') }),
            },
          )
        }
        alVolver={() => ir({ en: 'codigo', escrito: vista.codigo })}
      />
    );
  }

  const { datos } = lista;
  const titulo = t('planes.grupo.titulo');
  if (lista.sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={lista.sinCargar} alVolver={alVolver} />;
  }
  if (lista.cargando) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }

  if (vista.en === 'proponer' && datos !== undefined && datos.sitios.length > 0) {
    return (
      <ProponerEnGrupoContenedor
        sitios={datos.sitios}
        grupoId={vista.grupoId}
        guia={vista.guia}
        hoy={hoy}
        alTocar={alTocar}
        alPropuesta={(id, { alcance, nombre }) => {
          setPorLaPuerta(true);
          ir({
            en: 'lectura',
            id,
            ...(alcance === 'invited'
              ? { hecho: t('planes.grupo.proponer.hechaConCodigo'), invitando: true }
              : { hecho: t('planes.grupo.proponer.hecha', { nombre }), propuesta: true }),
          });
        }}
        alVolver={atras}
      />
    );
  }

  // Se venía a terminar una propuesta, y ya no se está en ninguna iglesia. De un plan guiado no hay
  // nada escrito que salvar: la puerta dice qué hace falta para leer en grupo.
  if (vista.en === 'proponer' && vista.guia === undefined && lista.alDia) {
    return (
      <DejadoAMedias
        destino={{ que: 'proponer', grupoId: vista.grupoId }}
        alAcabar={aLaPuertaSinMas}
        alVolver={atras}
      />
    );
  }

  return (
    <PantallaLeerEnGrupo
      lo={datos ?? null}
      hoy={hoy}
      deAntes={lista.deAntes}
      hecho={vista.en === 'puerta' ? (vista.hecho ?? null) : null}
      sitio={sitio}
      alReintentar={lista.alReintentar}
      alAbrir={({ id }) => ir({ en: 'lectura', id })}
      alProponer={() => ir({ en: 'proponer', grupoId: null })}
      alEscribirCodigo={() => ir({ en: 'codigo' })}
      alIrALaIglesia={alIrALaIglesia}
      alVolver={alVolver}
    />
  );
}
