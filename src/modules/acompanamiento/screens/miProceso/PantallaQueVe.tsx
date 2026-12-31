// «Qué ve de mí»: exactamente lo que se envía. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';

import { LoQueVeDeQuienEsAcompanado, SiLeLlega } from '../../components/LoQueSeVe';
import type { EncargoVisto, HojaDeQuienEsAcompanado } from '../../models/hojas';
import type { ComoLlega } from '../../use-cases/participar';

export interface PropsPantallaQueVe {
  readonly quien: string;
  /** Lo que se envía, o `null` en pausa: entonces nada. */
  readonly hoja: HojaDeQuienEsAcompanado | null;
  readonly como: ComoLlega | null;
  readonly hoy: string;
  readonly textoDe: (objetivoId: string) => string | null;
  readonly encargos: readonly EncargoVisto[];
  readonly alVolverACompartir: () => void;
  readonly alVolver: () => void;
}

export function PantallaQueVe({
  quien,
  hoja,
  como,
  hoy,
  textoDe,
  encargos,
  alVolverACompartir,
  alVolver,
}: PropsPantallaQueVe) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={t('miProceso.queVe.titulo')} descripcion={quien} alVolver={alVolver}>
      <Desplazable separacion="lg">
        {hoja === null ? null : (
          <SiLeLlega
            como={como}
            textos={{
              porLlegar: t('miProceso.queVe.porLlegar'),
              porRetirar: t('miProceso.pausa.porHacer'),
              sinClave: t('miProceso.queVe.sinClave', { quien }),
            }}
          />
        )}
        {hoja === null ? (
          <Aviso
            icono="pausar"
            texto={
              // Que no ve nada solo se dice cuando ya es verdad.
              como === 'alDia'
                ? t('miProceso.queVe.enPausa', { quien })
                : t('miProceso.pausa.porHacer')
            }
          >
            <Boton
              variante="secundario"
              compacto
              etiqueta={t('miProceso.pausa.volver')}
              onPress={alVolverACompartir}
            />
          </Aviso>
        ) : (
          <>
            <LoQueVeDeQuienEsAcompanado
              hoja={hoja}
              hoy={hoy}
              textoDe={textoDe}
              encargos={encargos}
            />
            <NotaPrivada icono="ver" texto={t('miProceso.queVe.nadaMas', { quien })} />
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
