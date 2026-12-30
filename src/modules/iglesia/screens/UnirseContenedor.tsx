// Buscar una iglesia por su código y pedir entrar.
import { useState } from 'react';

import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import { useAccionDeIglesia, useBuscarIglesia, useMisIglesias } from '../hooks/useIglesia';
import type { Iglesia } from '../models/iglesia';
import { codigoDeLoEscrito } from '../use-cases/loQueSeEscribe';
import { PantallaUnirse } from './PantallaUnirse';

export interface PropsUnirseContenedor {
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorio?: RepositorioIglesia | undefined;
  /** Ya se ha pedido entrar. */
  readonly alPedida: (iglesiaId: string) => void;
  readonly alAvisar: (iglesiaId: string) => void;
  readonly alCerrar: () => void;
}

export function UnirseContenedor({
  repositorio,
  alPedida,
  alAvisar,
  alCerrar,
}: PropsUnirseContenedor) {
  const [codigo, setCodigo] = useState('');
  const [encontrada, setEncontrada] = useState<Iglesia | null>(null);
  const [buscada, setBuscada] = useState(false);
  /** Lo que se ha escrito. Mientras no se escriba nada, vale el del perfil. */
  const [escrito, setEscrito] = useState<string | null>(null);

  const perfil = usePerfil().data;
  const mias = useMisIglesias(repositorio).data ?? [];
  const buscar = useBuscarIglesia(repositorio);
  const accion = useAccionDeIglesia(repositorio);

  const nombre = escrito ?? perfil?.nombre ?? '';
  const olvidarBusqueda = (): void => {
    setEncontrada(null);
    setBuscada(false);
  };

  return (
    <PantallaUnirse
      fallo={falloDeLoUltimo([buscar, 'errores.generico'], [accion, 'errores.cambio'])}
      codigo={codigo}
      encontrada={
        encontrada === null
          ? null
          : {
              ...encontrada,
              mia: mias.some(
                ({ iglesia, membresia }) =>
                  iglesia.id === encontrada.id && membresia.estado !== 'inactive',
              ),
            }
      }
      buscada={buscada}
      nombre={nombre}
      trabajando={buscar.isPending || accion.isPending}
      alEscribirNombre={setEscrito}
      alEscribirCodigo={(valor) => {
        setCodigo(valor);
        // Escribir de nuevo borra el resultado anterior: dejarlo llevaría a
        // unirse a una iglesia distinta de la que se acaba de teclear.
        olvidarBusqueda();
        buscar.reset();
      }}
      alBuscar={() => {
        // Lo anterior ya no vale. Si esta búsqueda falla, no se sabe si existe:
        // decir que no la hay mandaría a pedir otro código sin motivo.
        olvidarBusqueda();
        buscar.mutate(codigo, {
          onSuccess: (iglesia) => {
            // De la invitación entera, el código: que se vea cuál se ha buscado.
            setCodigo(codigoDeLoEscrito(codigo));
            setEncontrada(iglesia);
            setBuscada(true);
          },
        });
      }}
      alPedir={(iglesiaId) =>
        accion.mutate(
          { hacer: 'pedirEntrar', iglesiaId, nombre },
          { onSuccess: () => alPedida(iglesiaId) },
        )
      }
      alAvisar={() => {
        if (encontrada !== null) alAvisar(encontrada.id);
      }}
      alCerrar={alCerrar}
    />
  );
}
