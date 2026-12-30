// Las fotos, las notas de voz y los archivos de lo que se está escribiendo.
//
// Se guardan **al elegirlos o al grabarlas**, cifrados, y no al pulsar «Guardar»: hasta entonces
// tendrían que esperar en claro en algún sitio. Si al final no se guarda, se retiran.
import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { Encima } from '@shared/components/CapaEncima';
import { cargaFallida, falloDeLoUltimo, mensajeDeFallo } from '@shared/errores/fallos';
import { aBase64 } from '@shared/services/crypto/codificacion';
import { guardarEnCarpeta } from '@shared/services/storage/guardarEnCarpeta';
import type { Grabado } from '@shared/services/audio/puertoAudio';
import type { DeDonde } from '@shared/services/storage/selectorDeArchivos';
import { selectorDeArchivosExpo } from '@shared/services/storage/selectorDeArchivosExpo';
import { selectorDeCarpetaExpo } from '@shared/services/storage/selectorDeCarpetaExpo';
import { hastaDesbloquear } from '@shared/state/hastaDesbloquear';

import { Adjuntos, type FormaDeAnadir, type PropsAdjuntos } from '../components/Adjuntos';
import { EscucharAudio } from '../components/EscucharAudio';
import { rotuloDe } from '../components/rotulo';
import { VisorDeArchivo } from '../components/VisorDeArchivo';
import {
  esAudio,
  esFoto,
  TAMANO_MAXIMO_BYTES,
  tipoConocido,
  TIPOS_QUE_SE_PIDEN,
  type Archivo,
  type OrigenArchivo,
} from '../models/archivo';
import { nombreDeCopia } from '../models/copia';
import { useGrabarNota } from './useGrabarNota';
import { useAdjuntos, useReleerAdjuntos, useRepositorioArchivos } from './useArchivos';

const ADMITE = { tipos: TIPOS_QUE_SE_PIDEN, maximoBytes: TAMANO_MAXIMO_BYTES };

export interface AdjuntosDelFormulario {
  readonly origenId: string;
  readonly seccion: ReactNode;
  /** Lo puesto, sin botones, para una hoja que los lleva en otro sitio. */
  readonly enLaHoja: ReactNode;
  readonly alAnadir: (forma: FormaDeAnadir) => void;
  readonly anadiendo: boolean;
  readonly encima: Encima | null;
  /** `undefined` mientras no se sabe. */
  readonly hay: boolean | undefined;
  /** De algo que al final no se guarda. Nunca lanza. */
  readonly retirarTodos: () => Promise<void>;
}

export function useAdjuntosDelFormulario(
  origen: OrigenArchivo,
  origenId: string,
): AdjuntosDelFormulario {
  const { t } = useTranslation();
  const repositorio = useRepositorioArchivos();
  const releer = useReleerAdjuntos(origen, origenId);
  const consulta = useAdjuntos(origen, origenId);
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const descartado = useRef(false);

  // Las dos esperan a la relectura: entre medias parecería que no hay nada, y un
  // formulario sin nada suelta su borrador.
  const anadir = useMutation({
    mutationFn: (deDonde: DeDonde) =>
      selectorDeArchivosExpo.elegir(deDonde, ADMITE, async (elegido) => {
        await hastaDesbloquear();
        // Se fue sin guardar mientras se preparaba: ya no hay de qué colgarlo.
        if (descartado.current) return;
        await repositorio.adjuntar({
          ...elegido,
          tipo: tipoConocido(elegido.tipo),
          origen,
          origenId,
        });
      }),
    onSettled: releer,
  });
  const grabar = useGrabarNota(async ({ tipo, contenido, segundos }: Grabado) => {
    await hastaDesbloquear();
    if (descartado.current) return;
    await repositorio.adjuntar({ tipo, contenido, segundos, nombre: '', origen, origenId });
    await releer();
  });
  const retirar = useMutation({
    mutationFn: (id: string) => repositorio.retirar(id),
    onSuccess: async () => {
      await releer();
      setAbiertoId(null);
    },
  });

  // `gcTime: 0`: al cerrar no queda descifrado.
  const abrirFoto = useMutation({
    mutationFn: async ({ id, tipo }: Archivo) =>
      `data:${tipo};base64,${aBase64(await repositorio.abrir(id))}`,
    gcTime: 0,
  });
  const copiar = useMutation({
    mutationFn: async (archivo: Archivo) =>
      guardarEnCarpeta({
        selector: selectorDeCarpetaExpo,
        contenido: await repositorio.abrir(archivo.id),
        tipo: archivo.tipo,
        nombre: (intento) => nombreDeCopia(archivo, intento),
      }),
    gcTime: 0,
  });

  const retirarTodos = useCallback(async (): Promise<void> => {
    descartado.current = true;
    // Si no se puede, quedan cifrados y sin nadie que los enseñe.
    await repositorio.retirarDe(origen, origenId).catch(() => undefined);
  }, [repositorio, origen, origenId]);

  const lista = consulta.data ?? [];
  const abierto = lista.find(({ id }) => id === abiertoId);

  const abrir = (id: string): void => {
    const archivo = lista.find((otro) => otro.id === id);
    if (archivo === undefined) return;
    for (const accion of [abrirFoto, copiar, retirar]) accion.reset();
    setAbiertoId(id);
    if (esFoto(archivo)) abrirFoto.mutate(archivo);
  };

  const comunes: PropsAdjuntos = {
    adjuntos: lista,
    sinAdjuntos: cargaFallida(consulta),
    alAnadir: (forma) => {
      if (forma === 'voz') {
        anadir.reset();
        grabar.alGrabar();
      } else {
        anadir.mutate(forma);
      }
    },
    anadiendo: anadir.isPending,
    ocupado: grabar.abriendo || grabar.pendiente,
    error: falloDeLoUltimo([anadir, 'errores.guardar']),
    alAbrir: abrir,
  };

  return {
    origenId,
    hay:
      anadir.isPending || grabar.pendiente
        ? true
        : consulta.data === undefined
          ? undefined
          : lista.length > 0,
    retirarTodos,
    alAnadir: comunes.alAnadir,
    anadiendo: anadir.isPending || comunes.ocupado === true,
    seccion: <Adjuntos {...comunes} />,
    enLaHoja: <Adjuntos {...comunes} enLaHoja />,
    // Primero la de grabar: si tarda en empezar da tiempo a abrir otra cosa, y nunca se graba
    // sin que se vea.
    encima:
      grabar.hoja !== null || abierto === undefined
        ? grabar.hoja
        : {
            titulo: rotuloDe(t, abierto, lista),
            alCerrar: () => {
              abrirFoto.reset();
              setAbiertoId(null);
            },
            contenido: (
              <VisorDeArchivo
                archivo={abierto}
                foto={abrirFoto.data ?? null}
                reproductor={
                  esAudio(abierto) ? (
                    <EscucharAudio key={abierto.id} archivo={abierto} leer={repositorio.abrir} />
                  ) : null
                }
                sinAbrir={
                  abrirFoto.isError
                    ? {
                        error: mensajeDeFallo(abrirFoto.error, 'errores.archivos.ilegible'),
                        alReintentar: () => abrirFoto.mutate(abierto),
                      }
                    : null
                }
                alGuardarCopia={() => copiar.mutate(abierto)}
                guardando={copiar.isPending}
                guardada={copiar.data === 'guardado'}
                alRetirar={() => retirar.mutate(abierto.id)}
                retirando={retirar.isPending}
                error={falloDeLoUltimo(
                  [copiar, 'errores.archivos.ilegible'],
                  [retirar, 'errores.eliminar'],
                )}
              />
            ),
          },
  };
}

/** Que un formulario nuevo con una foto cuente como empezado, aunque no haya texto. */
export function useAnotarQueHayAdjuntos(
  esNuevo: boolean,
  adjuntos: AdjuntosDelFormulario | undefined,
  cambiar: (cambio: { conAdjuntos: boolean }) => void,
): void {
  const hay = adjuntos?.hay;
  useEffect(() => {
    if (esNuevo && hay !== undefined) cambiar({ conAdjuntos: hay });
  }, [esNuevo, hay, cambiar]);
}
