// Apuntar una deuda, o cambiar lo que se dijo de ella.
//
// Con a quién y cuánto se debe ya sirve. La tasa y la cuota son las que dejan hacer cuentas, y lo
// demás se puede decir otro día.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import type { Abierto } from '@modules/borradores/components/FormularioAbierto';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Interruptor } from '@shared/components/Interruptor';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { CLASES_DE_DEUDA } from '@shared/services/contenido/finanzas';

import { ASPECTO_DE_DEUDA } from '../../components/aspecto';
import { CampoDinero } from '../../components/CampoDinero';
import { cadaMesDesde, CuandoToca } from '../../components/CuandoToca';
import { CampoDeTasa } from '../../components/deudas/CampoDeTasa';
import { NoBaja } from '../../components/deudas/NoBaja';
import { ElegirCuenta } from '../../components/ElegirCuenta';
import { AbrirFormulario } from '../../components/pagos/AbrirFormulario';
import { ElegirMoneda } from '../../components/pagos/ElegirMoneda';
import { FichasDe } from '../../components/pagos/FichasDe';
import { MasDetalles } from '../../components/pagos/MasDetalles';
import { useAvisoDePago } from '../../hooks/useAvisoDePago';
import { useDinero } from '../../hooks/useDinero';
import { useGuardarDeuda } from '../../hooks/useFinanzas';
import type { CualFormulario } from '../../models/clave';
import type { ContenidoDeuda, Deuda } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { saldoDe } from '../../use-cases/comoVaLaDeuda';
import {
  contenidoDeDeuda,
  deudaEnBlanco,
  deudaSegunSeEscribe,
  esquemaFormularioDeuda,
  formularioDeDeuda,
  type FormularioDeuda,
} from '../../use-cases/formularioDeDeuda';
import { enOtraMoneda } from '../../use-cases/formularioDePago';
import {
  compromisoDe,
  cuandoAlAbrir,
  historiaDe,
  vezDeLaQueSeHabla,
} from '../../use-cases/historiaDeVeces';
import { alMes, tasaDelMes } from '../../use-cases/interes';
import { aOjo } from '../../use-cases/porMoneda';

export interface PropsEscribirDeuda {
  readonly clave: string;
  readonly cual: CualFormulario;
}

export function EscribirDeuda({ clave, cual }: PropsEscribirDeuda) {
  const { t } = useTranslation();
  return (
    <AbrirFormulario<FormularioDeuda, ContenidoDeuda>
      clave={clave}
      cual={cual}
      clase="deuda"
      esquema={esquemaFormularioDeuda}
      titulo={t(cual.id === null ? 'finanzas.deudas.anadir' : 'finanzas.deudas.una.cambiar')}
    >
      {(abierto) => <Escribir abierto={abierto} />}
    </AbrirFormulario>
  );
}

/** «360»: ni la hipoteca más larga pasa de tres. */
const CIFRAS_DE_CUOTAS = 4;

function Escribir({
  abierto: { registro: deuda, aMedias, marca },
}: {
  readonly abierto: Abierto<FormularioDeuda, Deuda>;
}) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy, volver, cambiarPor } = useEnFinanzas();
  const { aLaVista } = useDinero();
  const aviso = useAvisoDePago();
  const guardar = useGuardarDeuda();
  const esNueva = deuda === undefined;

  const [partida] = useState(() => {
    if (deuda === undefined) return deudaEnBlanco(finanzas.ajustes.moneda, hoy);
    const compromiso = compromisoDe(finanzas, libro, deuda.id);
    const toca =
      compromiso === null
        ? null
        : vezDeLaQueSeHabla(historiaDe(compromiso, finanzas.movimientos, hoy), undefined);
    return formularioDeDeuda(deuda, {
      cuando: deuda.cuando === null ? null : cuandoAlAbrir(deuda.cuando, toca),
      movimientos: finanzas.movimientos,
      idioma: i18n.language,
    });
  });
  const formulario = useFormulario<FormularioDeuda>({ partida, esNuevo: esNueva, aMedias });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const { tipo, moneda, inicial, cuota, cuando } = valores;
  const esTarjeta = tipo === 'tarjeta';

  // Se dice mientras se escribe: es cuando se tiene el papel del banco delante.
  const segun = deudaSegunSeEscribe(valores);
  const saldo = deuda === undefined ? (inicial ?? 0) : saldoDe(libro, deuda);
  const alMesPaga = cuota === null ? 0 : alMes(cuota, cuando);
  const intereses = Math.round(saldo * tasaDelMes(segun.tasa, segun.tasaEs));
  const noBaja = alMesPaga > 0 && intereses >= alMesPaga;

  const alGuardar = () =>
    intentar(async () => {
      const contenido = contenidoDeDeuda(valores, {
        hoy,
        movimientos: finanzas.movimientos,
        habia: deuda === undefined ? null : { deuda, mostrado: partida.cuando },
      });
      const guardada = await guardar.mutateAsync({
        ...(deuda === undefined ? {} : { id: deuda.id }),
        contenido,
        marca,
      });
      await descartar();
      await aviso.trasGuardar(guardada.cuando);
      if (deuda === undefined) cambiarPor({ nombre: 'deuda', id: guardada.id });
      else volver();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(esNueva ? 'finanzas.deudas.anadir' : 'finanzas.deudas.una.cambiar')}
      alVolver={volver}
      forma="formulario"
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        alPulsar: () => void alGuardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <FichasDe
          titulo={t('finanzas.deudas.escribir.queEs')}
          opciones={CLASES_DE_DEUDA}
          etiquetaDe={(una) => t(`finanzas.clasesDeDeuda.${una}`)}
          iconoDe={(una) => ASPECTO_DE_DEUDA[una].icono}
          valor={tipo}
          alElegir={(una) => cambiar({ tipo: una })}
        />
        <CampoTexto
          etiqueta={t('finanzas.deudas.escribir.acreedor')}
          placeholder={t(`finanzas.deudas.escribir.acreedorEjemplo.${tipo}`)}
          value={valores.acreedor}
          onChangeText={(acreedor) => cambiar({ acreedor })}
          autoCapitalize="words"
        />
        <CampoDinero
          grande
          etiqueta={t(
            esNueva ? 'finanzas.deudas.escribir.saldo' : 'finanzas.deudas.escribir.saldoAlApuntar',
          )}
          {...(esNueva ? {} : { ayuda: t('finanzas.deudas.escribir.saldoAyuda') })}
          valor={inicial}
          moneda={moneda}
          alCambiar={(valor) => cambiar({ inicial: valor })}
        />
        <CampoDeTasa tasa={valores.tasa} es={valores.tasaEs} alCambiar={cambiar} />
        <CampoDinero
          etiqueta={t(esTarjeta ? 'finanzas.deudas.una.pagoMinimo' : 'finanzas.deudas.una.cuota')}
          ayuda={t(
            esTarjeta
              ? 'finanzas.deudas.escribir.minimoAyuda'
              : 'finanzas.deudas.escribir.cuotaAyuda',
          )}
          valor={cuota}
          moneda={moneda}
          opcional
          alCambiar={(valor) => cambiar({ cuota: valor })}
        />
        {noBaja ? (
          <NoBaja
            texto={t('finanzas.deudas.noBaja.enUna', {
              interes: aLaVista(aOjo(intereses), moneda),
              cuota: aLaVista(alMesPaga, moneda),
            })}
          />
        ) : null}
        <Interruptor
          etiqueta={t('finanzas.deudas.escribir.conDia')}
          detalle={t('finanzas.deudas.escribir.conDiaDetalle')}
          valor={cuando !== null}
          alCambiar={(si) => cambiar({ cuando: si ? cadaMesDesde(hoy) : null })}
        />
        {cuando === null ? null : (
          <CuandoToca
            siempreVuelve
            sinFinal
            cuando={cuando}
            etiqueta={t('finanzas.deudas.lista.proximaCuota')}
            aviso={aviso}
            alCambiar={(nuevo) => cambiar({ cuando: nuevo })}
          />
        )}
        {esTarjeta ? (
          <CampoDinero
            etiqueta={t('finanzas.deudas.escribir.cupo')}
            valor={valores.cupo}
            moneda={moneda}
            opcional
            alCambiar={(cupo) => cambiar({ cupo })}
          />
        ) : (
          <>
            <CampoTexto
              etiqueta={t('finanzas.deudas.escribir.cuotas')}
              opcional
              value={valores.cuotas}
              onChangeText={(cuotas) => cambiar({ cuotas })}
              keyboardType="number-pad"
              maxLength={CIFRAS_DE_CUOTAS}
            />
            {valores.cuotas.trim() === '' ? null : (
              <CampoTexto
                etiqueta={t('finanzas.deudas.escribir.pagadas')}
                opcional
                value={valores.pagadas}
                onChangeText={(pagadas) => cambiar({ pagadas })}
                keyboardType="number-pad"
                maxLength={CIFRAS_DE_CUOTAS}
              />
            )}
          </>
        )}
        <ElegirCuenta
          titulo={t('finanzas.pagos.escribir.cuenta.pago')}
          valor={valores.cuenta}
          opcional
          alElegir={(una) => cambiar({ cuenta: una?.id ?? null })}
        />
        <MasDetalles
          conAlgo={
            valores.valorInicial !== null ||
            valores.nota !== '' ||
            moneda !== finanzas.ajustes.moneda
          }
        >
          {esTarjeta ? null : (
            <CampoDinero
              etiqueta={t('finanzas.deudas.una.valorInicial')}
              ayuda={t('finanzas.deudas.escribir.valorInicialAyuda')}
              valor={valores.valorInicial}
              moneda={moneda}
              opcional
              alCambiar={(valorInicial) => cambiar({ valorInicial })}
            />
          )}
          {/* Con movimientos ya apuntados, otra moneda les cambiaría el valor a todos. */}
          {esNueva ? (
            <ElegirMoneda
              valor={moneda}
              alElegir={(una) =>
                cambiar({
                  moneda: una,
                  inicial: enOtraMoneda(inicial, moneda, una),
                  cuota: enOtraMoneda(cuota, moneda, una),
                  valorInicial: enOtraMoneda(valores.valorInicial, moneda, una),
                  cupo: enOtraMoneda(valores.cupo, moneda, una),
                })
              }
            />
          ) : (
            <CampoFecha
              etiqueta={t('finanzas.deudas.escribir.desde')}
              valor={valores.desde}
              cuando="pasado"
              obligatoria
              alCambiar={(desde) => cambiar({ desde })}
            />
          )}
          <CampoTexto
            etiqueta={t('finanzas.pagos.escribir.nota')}
            opcional
            value={valores.nota}
            onChangeText={(nota) => cambiar({ nota })}
            multiline
            lineas={2}
            autoCapitalize="sentences"
          />
        </MasDetalles>
        <NotaPrivada texto={t('finanzas.pagos.privada')} />
      </Desplazable>
    </PantallaBase>
  );
}
