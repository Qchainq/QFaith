// Escribir o editar una entrada del diario.
//
// El texto vive en el estado del componente hasta que se guarda; fuera de ahí
// solo existe cifrado, también el borrador. Nada de lo que se escribe aquí pasa
// por un log, por analítica ni por el título de una pantalla (invariante 2).
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useAnotarQueHayAdjuntos,
  type AdjuntosDelFormulario,
} from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { Interruptor } from '@shared/components/Interruptor';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { useIntento } from '@shared/errores/fallos';
import type { SermonEnlazado } from '@shared/services/contenido/sermonEnlazado';

import {
  fechaDeHoy,
  TIPOS_ENTRADA,
  type BorradorEntrada,
  type EntradaDiario,
  type FormularioEntrada,
} from '../models/entradaDiario';

export interface PropsPantallaEntradaDiario {
  /** Ausente al crear una entrada nueva. */
  readonly entrada?: EntradaDiario;
  /** De qué día es una nueva, mientras no se diga otro. Si no, de hoy. */
  readonly dia?: string | undefined;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioEntrada>;
  /** Sus fotos y archivos, que se guardan aparte. */
  readonly adjuntos?: AdjuntosDelFormulario;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorEntrada) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
  /** De qué sermón habla, y cómo se cambia. */
  readonly sermon?: (enlace: {
    readonly valor: SermonEnlazado | null;
    readonly alCambiar: (valor: SermonEnlazado | null) => void;
  }) => ReactNode;
}

/** Las etiquetas se escriben separadas por comas, que es lo que la gente hace. */
const separarEtiquetas = (texto: string): string[] =>
  texto
    .split(',')
    .map((etiqueta) => etiqueta.trim())
    .filter((etiqueta) => etiqueta.length > 0);

export function PantallaEntradaDiario({
  entrada,
  dia,
  aMedias,
  adjuntos,
  guardando = false,
  alGuardar,
  alCancelar,
  alEliminar,
  sermon: seccionDelSermon,
}: PropsPantallaEntradaDiario) {
  const { t } = useTranslation();

  const esNueva = entrada === undefined;
  const id = entrada?.id ?? adjuntos?.origenId ?? '';

  const formulario = useFormulario<FormularioEntrada>({
    partida: {
      id,
      conAdjuntos: false,
      titulo: entrada?.titulo ?? '',
      cuerpo: entrada?.cuerpo ?? '',
      etiquetas: (entrada?.etiquetas ?? []).join(', '),
      tipo: entrada?.tipo ?? 'general',
      fecha: entrada?.fecha ?? dia ?? fechaDeHoy(),
      enArca: entrada?.protegidaConArca ?? false,
      sermon: entrada?.sermon ?? null,
    },
    esNuevo: esNueva,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, cuerpo, etiquetas, tipo, fecha, enArca, sermon } = valores;
  const { error, intentar } = useIntento();
  useAnotarQueHayAdjuntos(esNueva, adjuntos, cambiar);

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(id === '' ? {} : { id }),
        titulo,
        cuerpo,
        etiquetas: separarEtiquetas(etiquetas),
        tipo,
        fecha,
        esFavorita: entrada?.esFavorita ?? false,
        protegidaConArca: enArca,
        sermon,
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={esNueva ? t('diario.nueva') : t('diario.editar')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => {
        void descartar();
        if (esNueva) void adjuntos?.retirarTodos();
      }}
      encima={adjuntos?.encima ?? null}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('diario.campoTitulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('diario.campoCuerpo')}
          value={cuerpo}
          onChangeText={(escrito) => cambiar({ cuerpo: escrito })}
          multiline
          numberOfLines={8}
          autoCapitalize="sentences"
        />
        <CampoFecha
          etiqueta={t('diario.campoFecha')}
          valor={fecha}
          alCambiar={(elegida) => cambiar({ fecha: elegida })}
          cuando="pasado"
          obligatoria
        />
        <Opciones
          titulo={t('diario.campoTipo')}
          opciones={TIPOS_ENTRADA.map((valor) => ({
            valor,
            etiqueta: t(`diario.tipos.${valor}`),
          }))}
          valor={tipo}
          alElegir={(elegido) => cambiar({ tipo: elegido })}
        />
        <CampoTexto
          etiqueta={t('diario.campoEtiquetas')}
          value={etiquetas}
          onChangeText={(escrito) => cambiar({ etiquetas: escrito })}
          ayuda={t('diario.ayudaEtiquetas')}
          autoCapitalize="none"
        />
        {seccionDelSermon?.({
          valor: sermon,
          alCambiar: (elegido) => cambiar({ sermon: elegido }),
        })}
        {adjuntos?.seccion}
        <Superficie relleno="md">
          <Interruptor
            icono="privacidad"
            etiqueta={t('arca.guardar')}
            detalle={t('arca.guardarDetalle')}
            valor={enArca}
            alCambiar={(valor) => cambiar({ enArca: valor })}
          />
        </Superficie>

        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: t('diario.guardar'),
            alPulsar: () => void guardar(),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('comun.cancelar'), alPulsar: alCancelar }}
          eliminar={
            entrada === undefined || alEliminar === undefined
              ? undefined
              : {
                  etiqueta: t('diario.eliminar'),
                  alPulsar: () =>
                    void intentar(async () => {
                      await alEliminar(entrada.id);
                      await descartar();
                    }, 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
