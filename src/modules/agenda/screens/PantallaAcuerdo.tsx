// Un acuerdo de una reunión: qué, quién y, si se dijo, para cuándo. Se guarda como tarea.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { LARGO_DEL_TITULO } from '../models/apunte';
import type { FormularioAcuerdo } from '../use-cases/formulariosDeEncuentro';

export interface PropsPantallaAcuerdo {
  readonly partida: FormularioAcuerdo;
  readonly aMedias?: AMedias<FormularioAcuerdo>;
  readonly guardando?: boolean;
  readonly alGuardar: (valores: FormularioAcuerdo) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaAcuerdo({
  partida,
  aMedias,
  guardando = false,
  alGuardar,
  alCancelar,
}: PropsPantallaAcuerdo) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioAcuerdo>({
    partida,
    esNuevo: true,
    aMedias,
    loQueCuenta: ({ titulo: _, deLaCita: __, ...escrito }) => escrito,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { que, quien, paraCuando } = valores;
  const { error, intentar } = useIntento();
  // Con quién era ha podido cambiar desde que se dejó a medias. Quien ya estaba elegido sigue.
  const quienes = [...new Set([...partida.deLaCita, quien])].filter((uno) => uno !== '');
  return (
    <PantallaBase
      titulo={t('agenda.encuentro.anadirAcuerdo')}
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
        <CampoTexto
          etiqueta={t('agenda.encuentro.que')}
          value={que}
          onChangeText={(escrito) => cambiar({ que: escrito })}
          maxLength={LARGO_DEL_TITULO}
          autoFocus={que === ''}
          autoCapitalize="sentences"
        />
        {/* Si no era con nadie no hay a quién encargárselo. */}
        {quienes.length === 0 ? null : (
          <Opciones
            titulo={t('agenda.encuentro.quien')}
            opciones={[
              { valor: '', etiqueta: t('agenda.encuentro.yo') },
              ...quienes.map((nombre) => ({ valor: nombre, etiqueta: nombre })),
            ]}
            valor={quien}
            alElegir={(elegido) => cambiar({ quien: elegido })}
          />
        )}
        <CampoFecha
          etiqueta={t('agenda.encuentro.paraCuando')}
          opcional
          cuando="porVenir"
          valor={paraCuando}
          alCambiar={(dia) => cambiar({ paraCuando: dia })}
        />
      </Desplazable>
    </PantallaBase>
  );
}
