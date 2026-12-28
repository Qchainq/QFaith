// Una nota ya escrita: leerla entera, cambiarla o quitarla. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import type { NotaAbierta } from '../models/biblia';

export interface PropsPantallaNota {
  /** Lo que hay guardado, o lo que se dejó escrito si ya no lo está. */
  readonly nota: NotaAbierta;
  /** Se borró mientras se cambiaba: si se guarda, será otra. */
  readonly esNueva?: boolean;
  readonly guardando?: boolean;
  readonly aMedias?: AMedias<NotaAbierta>;
  readonly alGuardar: (nota: NotaAbierta) => Promise<void>;
  readonly alEliminar: () => Promise<void>;
  /** `null` si ya se viene del capítulo, o no hay ninguna traducción en que leerlo. */
  readonly alLeer: (() => void) | null;
  readonly alVolver: () => void;
}

export function PantallaNota({
  nota,
  esNueva = false,
  guardando = false,
  aMedias,
  alGuardar,
  alEliminar,
  alLeer,
  alVolver,
}: PropsPantallaNota) {
  const { t } = useTranslation();
  const formulario = useFormulario<NotaAbierta>({
    partida: nota,
    esNuevo: esNueva,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, intentar } = useIntento();

  return (
    <PantallaBase
      titulo={referenciaLegible(t, nota)}
      alVolver={alVolver}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
    >
      <Desplazable>
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('biblia.campoNota')}
          value={valores.texto}
          onChangeText={(texto) => cambiar({ texto })}
          multiline
          numberOfLines={8}
          autoCapitalize="sentences"
        />
        {alLeer === null ? null : (
          <BotonDeSalida
            variante="secundario"
            icono="biblia"
            etiqueta={t('biblia.notas.leer')}
            onPress={alLeer}
          />
        )}
        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: t('biblia.guardarNota'),
            alPulsar: () =>
              void intentar(async () => {
                await alGuardar(valores);
                await descartar();
              }, 'errores.guardar'),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('comun.cancelar'), alPulsar: alVolver }}
          eliminar={
            esNueva
              ? undefined
              : {
                  etiqueta: t('biblia.eliminarNota'),
                  alPulsar: () =>
                    void intentar(async () => {
                      await alEliminar();
                      await descartar();
                    }, 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
