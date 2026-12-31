// Lo que hay que pagar: lo de los próximos treinta días, el mes en un calendario, y todo lo fijo.
//
// Aquí salen juntos los pagos fijos, las cuotas de las deudas y lo que se aparta para un ahorro: para
// saber si alcanza, da igual de dónde venga cada uno.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';

import { DarPorPasadas } from '../../components/pagos/DarPorPasadas';
import { ElMes } from '../../components/pagos/ElMes';
import { HojaDePagar } from '../../components/pagos/HojaDePagar';
import { Ilegibles } from '../../components/pagos/Ilegibles';
import { LoFijo } from '../../components/pagos/LoFijo';
import { ProximosDias } from '../../components/pagos/ProximosDias';
import { claveDe } from '../../models/clave';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { compromisosDe, type Vez } from '../../use-cases/pagos';

const APARTADOS = ['proximos', 'mes', 'fijos'] as const;

export function PantallaPagos() {
  const { t } = useTranslation();
  const { finanzas, libro, ir, volver, sitioDe } = useEnFinanzas();
  // Con los sitios de las listas: al volver de un pago del calendario, se vuelve al calendario.
  const enCual = sitioDe('pagos en cuál');
  const [apartado, setApartado] = useState(APARTADOS[enCual.current] ?? 'proximos');
  const [pagando, setPagando] = useState<Vez | null>(null);
  const [pasando, setPasando] = useState<readonly Vez[] | null>(null);

  const alEscribir = (como: 'ingreso' | null) => (): void =>
    ir({ nombre: 'escribir', clave: claveDe('fijo', { como }) });
  const hayAlgo = finanzas.fijos.length > 0 || compromisosDe(finanzas, libro).length > 0;

  return (
    <PantallaBase
      titulo={t('finanzas.pagos.titulo')}
      alVolver={volver}
      botones={[
        {
          icono: 'anadir',
          etiqueta: t('finanzas.pagos.anadir'),
          alPulsar: alEscribir(null),
        },
      ]}
      pie={
        pagando !== null ? (
          <HojaDePagar vez={pagando} alCerrar={() => setPagando(null)} />
        ) : pasando !== null ? (
          <DarPorPasadas veces={pasando} alCerrar={() => setPasando(null)} />
        ) : undefined
      }
    >
      <Desplazable separacion="ml" sitio={sitioDe('pagos')}>
        <Ilegibles />
        {hayAlgo ? (
          <>
            <Segmentos
              nombre={t('finanzas.pagos.ver.titulo')}
              opciones={APARTADOS.map((valor) => ({
                valor,
                etiqueta: t(`finanzas.pagos.ver.${valor}`),
              }))}
              valor={apartado}
              alElegir={(elegido) => {
                enCual.current = APARTADOS.indexOf(elegido);
                setApartado(elegido);
              }}
            />
            {apartado === 'proximos' ? (
              <ProximosDias alPagar={setPagando} alPasar={setPasando} />
            ) : apartado === 'mes' ? (
              <ElMes alPagar={setPagando} />
            ) : (
              <LoFijo alEscribir={(de) => alEscribir(de === 'ingreso' ? 'ingreso' : null)()} />
            )}
          </>
        ) : (
          <EstadoVacio
            icono="calendario"
            tinte="oliva"
            titulo={t('finanzas.pagos.vacio.titulo')}
            mensaje={t('finanzas.pagos.vacio.mensaje')}
            loTuyo
          >
            <Boton
              icono="anadir"
              etiqueta={t('finanzas.pagos.anadir')}
              onPress={alEscribir(null)}
            />
            <Boton
              variante="texto"
              etiqueta={t('finanzas.pagos.anadirIngreso')}
              onPress={alEscribir('ingreso')}
            />
          </EstadoVacio>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
