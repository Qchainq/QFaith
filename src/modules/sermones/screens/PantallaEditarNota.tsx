// Escribir o editar una nota de sermón, y proponerse una acción.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Desplazable } from '@shared/components/Desplazable';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useHayCambios } from '@shared/navigation/salida';

import type { BorradorNota, NotaSermon } from '../models/sermon';

export interface PropsPantallaEditarNota {
  readonly nota?: NotaSermon;
  readonly sermonId?: string | null;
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
  guardando = false,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaEditarNota) {
  const { t } = useTranslation();

  const [texto, setTexto] = useState(nota?.texto ?? '');
  const [destacados, setDestacados] = useState<readonly string[]>(nota?.destacados ?? []);
  const [destacado, setDestacado] = useState('');
  const { error, intentar } = useIntento();
  const sinGuardar = useHayCambios({ texto, destacados, destacado });

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(nota === undefined ? {} : { id: nota.id }),
        // El sermón de origen se conserva al editar: es lo que ata la nota a
        // lo que se estaba escuchando.
        sermonId: nota?.sermonId ?? sermonId ?? null,
        texto,
        // Una frase escrita sin pulsar «Añadir» también es de la nota: guardar
        // cierra la pantalla, y se perdería.
        destacados: conLaEscrita(destacados, destacado),
      });
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t('sermones.nuevaNota')}
      descripcion={t('sermones.descripcion')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
    >
      <Desplazable separacion="ml">
        <CampoTexto
          etiqueta={t('sermones.campoTexto')}
          value={texto}
          onChangeText={setTexto}
          multiline
          numberOfLines={8}
        />

        <CampoTexto
          etiqueta={t('sermones.campoDestacado')}
          value={destacado}
          onChangeText={setDestacado}
        />
        <Boton
          variante="secundario"
          icono="anadir"
          etiqueta={t('sermones.anadirDestacado')}
          onPress={() => {
            setDestacados(conLaEscrita(destacados, destacado));
            setDestacado('');
          }}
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
                  alPulsar: () => void intentar(() => alEliminar(nota.id), 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
