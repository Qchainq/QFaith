// Escribir o editar una nota de sermón, y proponerse una acción.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Desplazable } from '@shared/components/Desplazable';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import type { BorradorNota, FormularioNota, NotaSermon } from '../models/sermon';

export interface PropsPantallaEditarNota {
  readonly nota?: NotaSermon;
  readonly sermonId?: string | null;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioNota>;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorNota) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

const conLaEscrita = (destacados: readonly string[], escrita: string): string[] =>
  escrita.trim().length === 0 ? [...destacados] : [...destacados, escrita.trim()];

export function PantallaEditarNota({
  nota,
  sermonId,
  aMedias,
  guardando = false,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaEditarNota) {
  const { t } = useTranslation();

  const formulario = useFormulario<FormularioNota>({
    partida: {
      texto: nota?.texto ?? '',
      destacados: nota?.destacados ?? [],
      destacado: '',
      // El sermón de origen se conserva al editar: es lo que ata la nota a lo
      // que se estaba escuchando.
      sermonId: nota?.sermonId ?? sermonId ?? null,
    },
    esNuevo: nota === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { texto, destacados, destacado } = valores;
  const { error, intentar } = useIntento();

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(nota === undefined ? {} : { id: nota.id }),
        sermonId: valores.sermonId,
        texto,
        // Una frase escrita sin pulsar «Añadir» también es de la nota: guardar
        // cierra la pantalla, y se perdería.
        destacados: conLaEscrita(destacados, destacado),
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t('sermones.nuevaNota')}
      descripcion={t('sermones.descripcion')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('sermones.campoTexto')}
          value={texto}
          onChangeText={(escrito) => cambiar({ texto: escrito })}
          multiline
          numberOfLines={8}
        />

        <CampoTexto
          etiqueta={t('sermones.campoDestacado')}
          value={destacado}
          onChangeText={(escrito) => cambiar({ destacado: escrito })}
        />
        <Boton
          variante="secundario"
          icono="anadir"
          etiqueta={t('sermones.anadirDestacado')}
          onPress={() =>
            cambiar({ destacados: conLaEscrita(destacados, destacado), destacado: '' })
          }
        />

        {destacados.map((frase) => (
          <PunteoDorado key={frase}>
            <Texto nivel="texto" tono="secundario">
              {frase}
            </Texto>
          </PunteoDorado>
        ))}

        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: guardando ? t('sermones.guardando') : t('sermones.guardar'),
            alPulsar: () => void guardar(),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('sermones.cancelar'), alPulsar: alCancelar }}
          eliminar={
            alEliminar === undefined || nota === undefined
              ? undefined
              : {
                  etiqueta: t('sermones.eliminar'),
                  alPulsar: () =>
                    void intentar(async () => {
                      await alEliminar(nota.id);
                      await descartar();
                    }, 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
