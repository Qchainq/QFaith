// Los ajustes de las finanzas: cómo se ven, quién las abre y qué se guarda.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Interruptor } from '@shared/components/Interruptor';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useIrAAvisos } from '@shared/navigation/irAAvisos';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { usePuedeIdentificarse } from '@shared/services/seguridad/usePuedeIdentificarse';

import { ListaDeMonedas } from '../../components/ajustes/ListaDeMonedas';
import { QuienLoVe } from '../../components/ajustes/QuienLoVe';
import { useCambiarAjustes } from '../../hooks/useFinanzas';
import type { Ajustes } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export function PantallaAjustes() {
  const { t } = useTranslation();
  const { finanzas, ir, volver, sitioDe } = useEnFinanzas();
  const { moneda, tapadas, conLlave } = finanzas.ajustes;
  const cambiarAjustes = useCambiarAjustes();
  const { error, intentar } = useIntento();
  const irAAvisos = useIrAAvisos();
  const puedeIdentificarse = usePuedeIdentificarse();
  const [eligiendo, setEligiendo] = useState(false);

  const cambiar = (cambio: Partial<Ajustes>): Promise<boolean> =>
    intentar(() => cambiarAjustes.mutateAsync((los) => ({ ...los, ...cambio })), 'errores.cambio');
  /** Quitar la llave no es un cambio como los demás: con el teléfono abierto lo haría cualquiera. */
  const quitarLaLlave = (): Promise<boolean> =>
    intentar(async () => {
      if (!(await pedirDesbloqueoBiometrico(t('arca.motivo')))) return;
      await cambiarAjustes.mutateAsync((los) => ({ ...los, conLlave: false }));
    }, 'errores.cambio');

  return (
    <PantallaBase
      titulo={t('finanzas.ajustes.titulo')}
      alVolver={volver}
      fallo={error}
      pie={
        eligiendo ? (
          <HojaInferior
            titulo={t('finanzas.ajustes.moneda.hoja')}
            alCerrar={() => setEligiendo(false)}
          >
            <Texto nivel="nota" tono="secundario">
              {t('finanzas.ajustes.moneda.aviso')}
            </Texto>
            <ListaDeMonedas
              enteras
              valor={moneda}
              alElegir={(otra) => {
                setEligiendo(false);
                if (otra !== moneda) void cambiar({ moneda: otra });
              }}
            />
          </HojaInferior>
        ) : null
      }
    >
      <Desplazable separacion="lg" sitio={sitioDe('ajustes')}>
        <Seccion titulo={t('finanzas.ajustes.comoSeVe')}>
          <GrupoFilas>
            <Fila
              icono="billete"
              tinte="oliva"
              titulo={t('finanzas.ajustes.moneda.titulo')}
              detalle={t('finanzas.ajustes.moneda.detalle')}
              valor={t(`finanzas.monedas.${moneda}`)}
              alPulsar={() => setEligiendo(true)}
            />
            <Interruptor
              icono="ocultar"
              tinte="azul"
              etiqueta={t('finanzas.ajustes.tapadas.titulo')}
              detalle={t('finanzas.ajustes.tapadas.detalle')}
              valor={tapadas}
              alCambiar={(valor) => void cambiar({ tapadas: valor })}
            />
          </GrupoFilas>
        </Seccion>

        <Seccion titulo={t('finanzas.ajustes.aTuManera')}>
          <GrupoFilas>
            <Fila
              icono="etiqueta"
              tinte="dorado"
              titulo={t('finanzas.ajustes.categorias.titulo')}
              detalle={t('finanzas.ajustes.categorias.detalle')}
              alPulsar={() => ir({ nombre: 'categorias' })}
            />
            {irAAvisos === undefined ? null : (
              <Fila
                icono="notificaciones"
                tinte="azul"
                titulo={t('finanzas.ajustes.avisos.titulo')}
                detalle={t('finanzas.ajustes.avisos.detalle')}
                alPulsar={irAAvisos}
              />
            )}
            <Fila
              icono="amanecer"
              tinte="oliva"
              titulo={t('finanzas.ajustes.primerosPasos.titulo')}
              detalle={t('finanzas.ajustes.primerosPasos.detalle')}
              alPulsar={() => ir({ nombre: 'primerosPasos' })}
            />
          </GrupoFilas>
        </Seccion>

        <Seccion titulo={t('finanzas.ajustes.privacidad')}>
          <GrupoFilas>
            <Interruptor
              icono="identificarse"
              tinte="marino"
              etiqueta={t('finanzas.ajustes.conLlave.titulo')}
              detalle={t('finanzas.ajustes.conLlave.detalle')}
              valor={conLlave}
              alCambiar={(valor) => void (valor ? cambiar({ conLlave: true }) : quitarLaLlave())}
            />
          </GrupoFilas>
          {puedeIdentificarse ? null : (
            <Aviso
              tinte="dorado"
              icono="seguridad"
              texto={t('finanzas.ajustes.conLlave.sinCodigo')}
            />
          )}
        </Seccion>

        <QuienLoVe />

        <Aviso
          icono="persona"
          titulo={t('finanzas.ajustes.personal.titulo')}
          texto={t('finanzas.ajustes.personal.texto')}
        />
      </Desplazable>
    </PantallaBase>
  );
}
