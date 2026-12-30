// Un acuerdo de una reunión: qué, quién y, si se dijo, para cuándo. Se guarda como tarea.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { ErrorApp } from '@shared/errores/erroresApp';
import { useIntento } from '@shared/errores/fallos';

import { AQuienSeEncarga } from '../components/AQuienSeEncarga';
import { LARGO_DEL_TITULO } from '../models/apunte';
import type { FormularioAcuerdo } from '../use-cases/formulariosDeEncuentro';

/** En la lista de quién lo hace, los de la cita van por su sitio en ella. */
const YO = -1;
/** Quien no estaba en la reunión también puede quedar a cargo de algo. */
const OTRA = -2;

function sinDecirQuien(): never {
  throw new ErrorApp({
    codigo: 'ENCUENTRO_INVALIDO',
    categoria: 'validacion',
    claveMensaje: 'agenda.errores.sinQuien',
    puedeReintentarse: false,
  });
}

export interface PropsPantallaAcuerdo {
  readonly partida: FormularioAcuerdo;
  /** Los nombres que se proponen al encargárselo a alguien que no estaba. */
  readonly conocidos?: readonly string[];
  readonly aMedias?: AMedias<FormularioAcuerdo>;
  readonly guardando?: boolean;
  readonly alGuardar: (valores: FormularioAcuerdo) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaAcuerdo({
  partida,
  conocidos = [],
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
  const [pedidaOtra, setPedidaOtra] = useState(false);
  const deLaCita = [...new Set(partida.deLaCita)];
  // Con quién era ha podido cambiar desde que se dejó a medias. Quien ya estaba elegido sigue.
  const esOtra = pedidaOtra || (quien !== '' && !deLaCita.includes(quien));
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
            if (esOtra && quien.trim() === '') sinDecirQuien();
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
        <Opciones
          titulo={t('agenda.encuentro.quien')}
          opciones={[
            { valor: YO, etiqueta: t('agenda.encuentro.yo') },
            ...deLaCita.map((nombre, cual) => ({ valor: cual, etiqueta: nombre })),
            { valor: OTRA, etiqueta: t('agenda.encuentro.otraPersona') },
          ]}
          valor={esOtra ? OTRA : quien === '' ? YO : deLaCita.indexOf(quien)}
          alElegir={(cual) => {
            setPedidaOtra(cual === OTRA);
            cambiar({ quien: deLaCita[cual] ?? '' });
          }}
        />
        {esOtra ? (
          <AQuienSeEncarga
            valor={quien}
            conocidos={conocidos.filter((nombre) => !deLaCita.includes(nombre))}
            alCambiar={(nombre) => {
              setPedidaOtra(true);
              cambiar({ quien: nombre });
            }}
          />
        ) : null}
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
