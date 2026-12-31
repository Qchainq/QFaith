// Escribir lo que uno se lleva: con lo que ya hubiera enviado, y con lo que se dejó a medias.
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import type { LoDelServidor } from '@modules/sincronizacion/hooks/useLoDelServidor';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { eraEseAviso } from '@shared/services/contenido/loQueHiere';

import { useEnviarPensamiento } from '../hooks/useLecturaEnGrupo';
import { claveDelGrupo } from '../models/clave';
import {
  esquemaFormularioPensamiento,
  type FormularioPensamiento,
} from '../models/formulariosDelGrupo';
import { escribirDestino, type LoDeUnaLectura } from '../models/loDelGrupo';
import { PantallaPensamientoDelGrupo } from './PantallaPensamientoDelGrupo';

export interface PropsEscribirAlGrupoContenedor {
  readonly lecturaId: string;
  readonly numero: number;
  /** «Génesis 1–3». */
  readonly escrita: string;
  readonly lo: LoDelServidor<LoDeUnaLectura>;
  readonly alTocar: (sinGuardar: boolean) => void;
  /** Con lo que hay que decir: a cuántas personas les ha llegado. */
  readonly alEnviado: (dicho: string) => void;
  readonly alVolver: () => void;
}

export function EscribirAlGrupoContenedor({
  lecturaId,
  numero,
  escrita,
  lo,
  alTocar,
  alEnviado,
  alVolver,
}: PropsEscribirAlGrupoContenedor) {
  const { t } = useTranslation();
  const enviar = useEnviarPensamiento(lecturaId, numero);
  const titulo = t('planes.grupo.llevo.titulo');
  // Hay que saber si ya se había escrito algo: el campo nacería vacío, y enviarlo lo pisaría.
  if (lo.cargando) {
    return (
      <PantallaBase
        forma="formulario"
        titulo={titulo}
        mensajeCargando={t('comun.cargando')}
        alVolver={alVolver}
      />
    );
  }
  // Y si no se ha podido saber, se dice: lo que se dejara a medias sigue guardado.
  if (lo.sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={lo.sinCargar} alVolver={alVolver} />;
  }
  const mio = lo.datos?.pensamientos.find(({ soyYo }) => soyYo);
  return (
    <FormularioAbierto<FormularioPensamiento, never>
      tipo="reading_progress"
      clave={claveDelGrupo(escribirDestino({ que: 'escribir', id: lecturaId, numero }))}
      esquema={esquemaFormularioPensamiento}
      titulo={titulo}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ aMedias }) => (
        <PantallaPensamientoDelGrupo
          lectura={escrita}
          escrito={mio?.texto ?? ''}
          aMedias={aMedias}
          alEnviar={async (texto) => {
            const { personas, sinClave } = await enviar.mutateAsync({
              texto,
              // Se avisó de que puede herir, y ha vuelto a pulsar sin cambiarlo.
              aSabiendas: eraEseAviso(enviar.error) && enviar.variables?.texto === texto,
            });
            alEnviado(
              [
                personas === 0
                  ? t('planes.grupo.llevo.llegaSoloATi')
                  : t('planes.grupo.llevo.llega', { count: personas }),
                ...(sinClave === 0 ? [] : [t('planes.grupo.llevo.sinClave', { count: sinClave })]),
              ].join(' '),
            );
          }}
          alVolver={alVolver}
        />
      )}
    </FormularioAbierto>
  );
}
