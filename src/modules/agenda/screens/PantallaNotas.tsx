// Lo que se habló en una reunión. Solo eso, en una hoja en blanco.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';

import { useTituloDeEncuentro } from '../components/aspecto';
import type { FormularioNotas } from '../use-cases/formulariosDeEncuentro';

export interface PropsPantallaNotas {
  readonly partida: FormularioNotas;
  /** Ya no está la cita, ni nada escrito de ella: solo lo que se dejó a medias. */
  readonly esNuevo: boolean;
  readonly dia: string;
  readonly aMedias?: AMedias<FormularioNotas>;
  readonly alGuardar: (valores: FormularioNotas) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaNotas({
  partida,
  esNuevo,
  dia,
  aMedias,
  alGuardar,
  alCancelar,
}: PropsPantallaNotas) {
  const { t, i18n } = useTranslation();
  const tituloDe = useTituloDeEncuentro();
  const formulario = useFormulario<FormularioNotas>({
    partida,
    esNuevo,
    aMedias,
    loQueCuenta: ({ notas }) => notas,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, deLaCita, notas } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  return (
    <PantallaBase
      titulo={t('agenda.encuentro.notas')}
      forma="formulario"
      enHoja
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar(valores);
            await descartar();
          }, 'errores.guardar'),
      }}
    >
      <Desplazable>
        <AvisoDeBorrador formulario={formulario} />
        <Texto nivel="etiqueta" tono="acento">
          {`${tituloDe({ titulo, personas: deLaCita })} · ${diaDeLaSemanaLegible(dia, i18n.language)}`}
        </Texto>
        <CampoTexto
          etiqueta={t('agenda.encuentro.queHablaron')}
          placeholder={t('agenda.encuentro.queHablaron')}
          enLaHoja="texto"
          value={notas}
          onChangeText={(escrito) => cambiar({ notas: escrito })}
          autoFocus={notas === ''}
          multiline
          lineas={6}
          autoCapitalize="sentences"
        />
        <NotaPrivada texto={t('agenda.escribir.privacidad')} />
      </Desplazable>
    </PantallaBase>
  );
}
