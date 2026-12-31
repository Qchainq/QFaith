// Que alguien participe desde su teléfono: qué es, con qué nombre y su código. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoTexto } from '@shared/components/CampoTexto';
import { CodigoParaCompartir } from '@shared/components/CodigoParaCompartir';
import { Desplazable } from '@shared/components/Desplazable';
import type { NombreIcono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaLegible } from '@shared/i18n/fechas';

import { LARGO_DEL_NOMBRE } from '../../models/registros';
import { codigoLegible } from '../../use-cases/entreDos';
import type { ComoParticipa } from '../../use-cases/participar';
import { Puntos } from '../Puntos';

const QUE_ES = [
  { cual: 'objetivos', icono: 'bandera' },
  { cual: 'cuenta', icono: 'conversacion' },
  { cual: 'nunca', icono: 'privacidad' },
  { cual: 'sinApp', icono: 'dispositivos' },
] as const satisfies readonly { cual: string; icono: NombreIcono }[];

export interface PropsInvitar {
  readonly nombre: string;
  readonly como: Exclude<ComoParticipa, { que: 'participa' }>;
  /** El que ya se puso, o el del perfil. */
  readonly miNombre: string;
  /** Todavía no se lleva su proceso: no hay objetivos que enseñarle. */
  readonly sinProceso: boolean;
  /** El servidor todavía no sabe de esto. */
  readonly noDisponible: boolean;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly alInvitar: (miNombre: string) => void;
  readonly alRetirar: () => void;
  readonly alHacerOtro: () => void;
  readonly alEmpezar: () => void;
  readonly alVolver: () => void;
}

export function Invitar(props: PropsInvitar) {
  const { t } = useTranslation();
  const { nombre, como, sinProceso, noDisponible, trabajando, fallo, alEmpezar, alVolver } = props;
  return (
    <PantallaBase
      titulo={t('acompanamiento.participar.titulo')}
      descripcion={nombre}
      alVolver={alVolver}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        {noDisponible ? <Aviso texto={t('acompanamiento.errores.noDisponible')} /> : null}
        {como.que === 'invitada' ? (
          <ConCodigo {...props} codigo={como.codigo} vence={como.vence} />
        ) : (
          <>
            {como.que === 'caducada' ? (
              <Aviso texto={t('acompanamiento.participar.codigo.caducado')} />
            ) : null}
            {como.que === 'sinTerminar' ? (
              <Aviso icono="nube" texto={t('acompanamiento.participar.codigo.sinTerminar')} />
            ) : null}
            <Superficie separacion="md">
              <Texto nivel="boton">{t('acompanamiento.participar.queEs.titulo')}</Texto>
              <Puntos
                puntos={QUE_ES.map(({ cual, icono }) => ({
                  icono,
                  texto: t(`acompanamiento.participar.queEs.${cual}`),
                }))}
              />
            </Superficie>
            {noDisponible ? null : <ParaInvitar key={como.que} {...props} />}
          </>
        )}
        {sinProceso ? (
          <Superficie separacion="md">
            <Texto>{t('acompanamiento.participar.invitar.sinProceso')}</Texto>
            <Boton
              variante="secundario"
              etiqueta={t('acompanamiento.participar.invitar.empezar')}
              deshabilitado={trabajando}
              onPress={alEmpezar}
            />
          </Superficie>
        ) : null}
      </Desplazable>
    </PantallaBase>
  );
}

function ParaInvitar({ como, miNombre, trabajando, alInvitar }: PropsInvitar) {
  const { t } = useTranslation();
  const [escrito, setEscrito] = useState(miNombre);
  // El nombre del perfil puede llegar un instante después.
  const [propuesto, setPropuesto] = useState(miNombre);
  if (propuesto !== miNombre) {
    setPropuesto(miNombre);
    if (escrito === propuesto) setEscrito(miNombre);
  }
  return (
    <Superficie separacion="md">
      <CampoTexto
        etiqueta={t('acompanamiento.participar.invitar.nombre')}
        ayuda={t('acompanamiento.participar.invitar.como')}
        value={escrito}
        onChangeText={setEscrito}
        maxLength={LARGO_DEL_NOMBRE}
        autoCapitalize="words"
        autoComplete="off"
      />
      <Boton
        etiqueta={t(
          como.que === 'sinTerminar'
            ? 'acompanamiento.participar.codigo.terminar'
            : 'acompanamiento.participar.invitar.hacer',
        )}
        cargando={trabajando}
        onPress={() => alInvitar(escrito)}
      />
    </Superficie>
  );
}

function ConCodigo({
  nombre,
  codigo,
  vence,
  trabajando,
  alRetirar,
  alHacerOtro,
}: PropsInvitar & { readonly codigo: string; readonly vence: string }) {
  const { t, i18n } = useTranslation();
  const legible = codigoLegible(codigo);
  return (
    <>
      <CodigoParaCompartir
        codigo={legible}
        rotulo={t('acompanamiento.participar.codigo.rotulo', { nombre })}
        mensaje={t('acompanamiento.participar.codigo.mensaje', { codigo: legible })}
        compartir={t('acompanamiento.participar.codigo.enviar')}
        copiar={t('planes.grupo.codigo.copiar')}
        copiado={t('planes.grupo.codigo.copiado')}
        nota={t('acompanamiento.participar.codigo.vale', {
          dia: fechaLegible(vence, i18n.language),
        })}
      />
      <NotaPrivada texto={t('acompanamiento.participar.codigo.esperando')} />
      <Seccion titulo={t('acompanamiento.participar.codigo.siNoSirve')}>
        <Superficie relleno="sm">
          <BotonConPregunta
            etiqueta={t('acompanamiento.participar.codigo.otro')}
            pregunta={t('acompanamiento.participar.codigo.otroPregunta')}
            confirmar={t('acompanamiento.participar.codigo.otroSi')}
            alConfirmar={alHacerOtro}
            deshabilitado={trabajando}
          />
          <BotonConPregunta
            etiqueta={t('acompanamiento.participar.codigo.retirar')}
            pregunta={t('acompanamiento.participar.codigo.retirarPregunta')}
            confirmar={t('acompanamiento.participar.codigo.retirarSi')}
            alConfirmar={alRetirar}
            deshabilitado={trabajando}
          />
        </Superficie>
      </Seccion>
    </>
  );
}
