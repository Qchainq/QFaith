// Contenedor de «Compartir esta oración». Se abre desde una petición guardada.
import { useEffect, useState } from 'react';

import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import {
  useAlcance,
  useCompartir,
  useDestinos,
  useDondeEsta,
  useRetirar,
} from '../hooks/useCompartir';
import { caducidad, claveDeCamino, nombresEnElTexto, type Duracion } from '../models/compartir';
import { PantallaCompartir } from './PantallaCompartir';

export interface PropsCompartirContenedor {
  readonly peticion: {
    readonly id: string;
    readonly titulo: string;
    readonly detalle: string;
    readonly personas: readonly string[];
  };
  /** Se entera de si hay algo cambiado sin enviar. */
  readonly alTocar?: (sinEnviar: boolean) => void;
  readonly alVolver: () => void;
  /** Inyectables para las pruebas: evitan depender de la red. */
  readonly repositorio?: RepositorioIglesia;
  readonly comparticion?: RepositorioComparticion;
}

export function CompartirContenedor({
  peticion,
  alTocar,
  alVolver,
  repositorio,
  comparticion,
}: PropsCompartirContenedor) {
  /** Lo que se partía, y después de enviar, lo enviado. */
  const [partida, setPartida] = useState({ titulo: peticion.titulo, detalle: peticion.detalle });
  const [{ titulo, detalle }, setTexto] = useState(partida);
  const [duracion, setDuracion] = useState<Duracion>('siempre');
  const [elegido, setElegido] = useState<string | null>(null);
  const [enviada, setEnviada] = useState<{ personas: number; faltan: number } | null>(null);

  const perfil = usePerfil();
  const destinos = useDestinos(repositorio);
  const donde = useDondeEsta(peticion.id, comparticion);
  const destino = destinos.data?.find((uno) => claveDeCamino(uno) === elegido) ?? null;
  const alcance = useAlcance(destino, comparticion);
  const compartir = useCompartir(peticion.id, comparticion);
  const retirar = useRetirar(peticion.id, comparticion);

  const sinEnviar = titulo !== partida.titulo || detalle !== partida.detalle;
  useEffect(() => {
    alTocar?.(sinEnviar);
  }, [alTocar, sinEnviar]);

  return (
    <PantallaCompartir
      destinos={destinos.data ?? []}
      compartida={donde.data ?? []}
      cargando={destinos.isPending || donde.isPending}
      sinCargar={cargaFallida(destinos, donde)}
      elegido={elegido}
      alcance={alcance.data}
      sinAlcance={cargaFallida(alcance)}
      nombre={perfil.data?.nombre ?? null}
      titulo={titulo}
      detalle={detalle}
      duracion={duracion}
      nombrados={nombresEnElTexto(peticion.personas, `${titulo} ${detalle}`)}
      sinEnviar={sinEnviar}
      enviada={enviada}
      enviando={compartir.isPending}
      retirando={retirar.isPending}
      falloAlEnviar={falloDeLoUltimo([compartir, 'compartir.errores.noEnviada'])}
      // Sin red, lo que importa no es que falte la red: es que sigue compartida.
      falloAlRetirar={retirar.isError ? 'compartir.errores.noRetirada' : null}
      alElegir={(clave) => {
        setElegido(clave);
        setEnviada(null);
        compartir.reset();
      }}
      alEscribirTitulo={(escrito) => setTexto({ titulo: escrito, detalle })}
      alEscribirDetalle={(escrito) => setTexto({ titulo, detalle: escrito })}
      alElegirDuracion={setDuracion}
      alEnviar={() => {
        if (destino === null || alcance.data === undefined) return;
        const { personas, sinClave } = alcance.data;
        compartir.mutate(
          {
            contenido: { titulo, detalle },
            camino: { via: destino.via, id: destino.id },
            personas,
            caducaEn: caducidad(duracion, new Date()),
          },
          {
            onSuccess: (cuantas) => {
              setPartida({ titulo, detalle });
              setElegido(null);
              setEnviada({
                personas: cuantas,
                faltan: sinClave + personas.length - cuantas,
              });
            },
          },
        );
      }}
      alRetirar={(camino) => {
        setEnviada(null);
        retirar.mutate(camino);
      }}
      alVolver={alVolver}
    />
  );
}
