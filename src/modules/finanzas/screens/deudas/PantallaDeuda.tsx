// Una deuda por dentro: cuánto queda, la cuota que toca, cómo se va pagando y lo que se ha pagado.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';

import { ComoVa } from '../../components/deudas/ComoVa';
import { CuotaACuota } from '../../components/deudas/CuotaACuota';
import { HojaDeCuadrar } from '../../components/deudas/HojaDeCuadrar';
import { LoApuntado } from '../../components/deudas/LoApuntado';
import { NoBaja } from '../../components/deudas/NoBaja';
import { Celebrar } from '../../components/pagos/Celebrar';
import { DarPorPasadas } from '../../components/pagos/DarPorPasadas';
import { FilaDeVez } from '../../components/pagos/FilaDeVez';
import { HojaDeEliminar } from '../../components/pagos/HojaDeEliminar';
import { HojaDePagar } from '../../components/pagos/HojaDePagar';
import { LaVez } from '../../components/pagos/LaVez';
import { LosMovimientos } from '../../components/pagos/LosMovimientos';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useDinero } from '../../hooks/useDinero';
import { useSaltar } from '../../hooks/useSaltar';
import { claveDe } from '../../models/clave';
import type { Deuda } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { comoVaLaDeuda } from '../../use-cases/comoVaLaDeuda';
import { vezDeLaQueSeHabla } from '../../use-cases/historiaDeVeces';
import { aOjo } from '../../use-cases/porMoneda';

export interface PropsPantallaDeuda {
  readonly id: string;
  /** La cuota por la que se pregunta. */
  readonly dia?: string;
}

export function PantallaDeuda({ id, dia }: PropsPantallaDeuda) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const deuda = finanzas.deudas.find((una) => una.id === id);
  return deuda === undefined ? (
    <YaNoEsta titulo={t('finanzas.deudas.titulo')} icono="tarjeta" />
  ) : (
    <UnaDeuda deuda={deuda} {...(dia === undefined ? {} : { dia })} />
  );
}

type Abierta = 'pagar' | 'pasar' | 'cuadrar' | 'eliminar';

function UnaDeuda({ deuda, dia }: { readonly deuda: Deuda; readonly dia?: string }) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir, volver, afuera, sitioDe } = useEnFinanzas();
  const { dinero } = useDinero();
  const { saltar, trabajando, fallo } = useSaltar();
  const [cual, setCual] = useState(dia);
  const [hoja, setHoja] = useState<Abierta | null>(null);
  const cerrar = (): void => setHoja(null);

  const { id, moneda, tipo } = deuda;
  const esTarjeta = tipo === 'tarjeta';
  const va = comoVaLaDeuda(deuda, finanzas, libro, hoy);
  const { estado, saldo, veces } = va;
  const vez = vezDeLaQueSeHabla(veces, cual);
  const lasDemas = veces.vencidas.filter((una) => una.dia !== vez?.dia);

  /** Lo que se apunta suelto: un abono, una compra, otro préstamo. */
  const escribir = (como: 'pago' | 'gasto' | 'prestamo') => (): void =>
    ir({ nombre: 'escribir', clave: claveDe('movimiento', { como, sobre: id }) });

  const menu: readonly AccionDeMenu[] = [
    {
      icono: 'editar',
      etiqueta: t('finanzas.deudas.una.cambiar'),
      alPulsar: () => ir({ nombre: 'escribir', clave: claveDe('deuda', { id }) }),
    },
    {
      icono: 'comparar',
      etiqueta: t('finanzas.deudas.cuadrar.titulo'),
      alPulsar: () => setHoja('cuadrar'),
    },
    {
      icono: 'papelera',
      etiqueta: t('finanzas.deudas.una.eliminar'),
      destructivo: true,
      alPulsar: () => setHoja('eliminar'),
    },
  ];

  return (
    <PantallaBase
      titulo={deuda.acreedor}
      descripcion={t(`finanzas.clasesDeDeuda.${tipo}`)}
      alVolver={volver}
      fallo={fallo}
      menu={menu}
      pie={
        hoja === 'pagar' && vez !== null ? (
          <HojaDePagar vez={vez} alCerrar={cerrar} />
        ) : hoja === 'pasar' ? (
          <DarPorPasadas veces={veces.vencidas} alCerrar={cerrar} />
        ) : hoja === 'cuadrar' ? (
          <HojaDeCuadrar deuda={deuda} segunElLibro={libro.deudas.get(id) ?? 0} alCerrar={cerrar} />
        ) : hoja === 'eliminar' ? (
          <HojaDeEliminar
            id={id}
            titulo={t('finanzas.deudas.una.eliminarPregunta')}
            detalle={t('finanzas.deudas.una.eliminarDetalle')}
            alCerrar={cerrar}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="ml" sitio={sitioDe('deuda')}>
        {estado === 'saldada' ? <Celebrar que="deuda" id={id} recuerdo={deuda.recuerdo} /> : null}
        <ComoVa deuda={deuda} va={va} />

        {va.noBaja ? (
          <NoBaja
            texto={t('finanzas.deudas.noBaja.enUna', {
              interes: dinero(aOjo(va.interesDelMes), moneda),
              cuota: dinero(va.alMes, moneda),
            })}
          />
        ) : null}
        {/* Los intereses alargan: se acaban las cuotas apuntadas y aún queda. */}
        {saldo > 0 && va.cuotasQueQuedan === 0 ? (
          <Aviso texto={t('finanzas.deudas.una.sinCuotasYQueda')} />
        ) : null}

        {vez === null || saldo === 0 ? null : (
          <LaVez
            vez={vez}
            trabajando={trabajando}
            alPagar={() => {
              setCual(vez.dia);
              setHoja('pagar');
            }}
            alSaltar={(si) => {
              setCual(vez.dia);
              saltar([vez], si);
            }}
          />
        )}
        {lasDemas.length === 0 ? null : (
          <Seccion
            titulo={t('finanzas.deudas.una.otrasCuotas')}
            accion={{
              etiqueta: t('finanzas.pagos.pasadas.accion'),
              alPulsar: () => setHoja('pasar'),
            }}
          >
            <GrupoFilas>
              {lasDemas.map((una) => (
                <FilaDeVez key={una.dia} vez={una} sinNombre alAbrir={() => setCual(una.dia)} />
              ))}
            </GrupoFilas>
          </Seccion>
        )}

        {saldo === 0 ? null : (
          <Boton
            variante={vez === null ? 'primario' : 'secundario'}
            icono="bajar"
            etiqueta={t(
              vez === null ? 'finanzas.deudas.una.apuntarPago' : 'finanzas.deudas.una.abonar',
            )}
            onPress={escribir('pago')}
          />
        )}
        <Boton
          variante="texto"
          icono={esTarjeta ? 'compras' : 'entra'}
          etiqueta={t(esTarjeta ? 'finanzas.deudas.una.compra' : 'finanzas.deudas.una.pedirMas')}
          onPress={escribir(esTarjeta ? 'gasto' : 'prestamo')}
        />

        <CuotaACuota
          deuda={deuda}
          saldo={saldo}
          desde={veces.vencidas[0]?.dia ?? veces.proxima?.dia ?? hoy}
          pagadas={va.cuotasPagadas}
        />
        <LoApuntado deuda={deuda} va={va} />
        <LosMovimientos
          titulo={t('finanzas.deudas.una.historial')}
          siNoHay={t('finanzas.deudas.una.sinHistorial')}
          de={{ deudaId: id }}
        />

        {saldo === 0 ? null : (
          <GrupoFilas>
            <Fila
              icono="organizar"
              tinte="oliva"
              titulo={t('finanzas.deudas.lista.plan')}
              alPulsar={() => ir({ nombre: 'planDeDeudas' })}
            />
            <Fila
              icono="oracion"
              tinte="arcilla"
              titulo={t('finanzas.deudas.lista.orar')}
              detalle={t('finanzas.deudas.lista.orarDetalle')}
              alPulsar={() => afuera({ a: 'oracion' })}
            />
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
