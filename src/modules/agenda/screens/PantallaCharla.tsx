// Lo que se habló con alguien sin que hubiera una cita: un encuentro en la puerta, una
// llamada. Ya ha pasado, así que nunca es de mañana.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoDeNombres } from '@shared/components/CampoDeNombres';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import type { FormularioCharla } from '../use-cases/formulariosDeEncuentro';

export interface PropsPantallaCharla {
  readonly partida: FormularioCharla;
  readonly esNueva: boolean;
  readonly conocidos: readonly string[];
  readonly aMedias?: AMedias<FormularioCharla>;
  readonly guardando?: boolean;
  readonly alGuardar: (valores: FormularioCharla) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaCharla({
  partida,
  esNueva,
  conocidos,
  aMedias,
  guardando = false,
  alGuardar,
  alCancelar,
}: PropsPantallaCharla) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioCharla>({ partida, esNuevo: esNueva, aMedias });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { dia, personas, notas } = valores;
  const { error, intentar } = useIntento();
  return (
    <PantallaBase
      titulo={t(esNueva ? 'agenda.encuentro.charlaNueva' : 'agenda.encuentro.editarCharla')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(guardando ? 'comun.guardando' : 'comun.guardar'),
        cargando: guardando,
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar(valores);
            await descartar();
          }, 'errores.guardar'),
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoFecha
          etiqueta={t('agenda.encuentro.cuandoFue')}
          cuando="pasado"
          obligatoria
          valor={dia}
          alCambiar={(elegido) => cambiar({ dia: elegido })}
        />
        <CampoDeNombres
          etiqueta={t('agenda.escribir.personas')}
          anadir={t('agenda.escribir.persona')}
          campo={t('agenda.escribir.nombreDePersona')}
          quitar={(nombre) => t('agenda.escribir.quitarPersona', { nombre })}
          conocidos={conocidos}
          valor={personas}
          alCambiar={(linea) => cambiar({ personas: linea })}
        />
        <CampoTexto
          etiqueta={t('agenda.encuentro.queHablaron')}
          value={notas}
          onChangeText={(escrito) => cambiar({ notas: escrito })}
          multiline
          numberOfLines={6}
          autoCapitalize="sentences"
        />
        <NotaPrivada texto={t('agenda.escribir.privacidad')} />
      </Desplazable>
    </PantallaBase>
  );
}
