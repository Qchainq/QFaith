// Apuntar un pago o un ingreso que vuelve, o cambiarlo.
//
// Lo primero es qué es y cuánto; lo que casi nunca hace falta para empezar está detrás de un botón.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import type { Abierto } from '@modules/borradores/components/FormularioAbierto';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import { useNombresConocidos } from '@modules/personas/hooks/usePersonas';
import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { CampoDeNombres } from '@shared/components/CampoDeNombres';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Interruptor } from '@shared/components/Interruptor';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import { useIntento } from '@shared/errores/fallos';
import { CLASES_DE_PAGO, DESTINOS_DE_DAR } from '@shared/services/contenido/finanzas';

import { ASPECTO_DE_PAGO } from '../../components/aspecto';
import { CampoDinero } from '../../components/CampoDinero';
import { CuandoToca } from '../../components/CuandoToca';
import { ElegirCategoria } from '../../components/ElegirCategoria';
import { ElegirCuenta } from '../../components/ElegirCuenta';
import { AbrirFormulario } from '../../components/pagos/AbrirFormulario';
import { ElegirMoneda } from '../../components/pagos/ElegirMoneda';
import { FichasDe } from '../../components/pagos/FichasDe';
import { MasDetalles } from '../../components/pagos/MasDetalles';
import { useAvisoDePago } from '../../hooks/useAvisoDePago';
import { useGuardarFijo, useUnirAVez } from '../../hooks/useFinanzas';
import { useNombres } from '../../hooks/useNombres';
import { claveDe, type CualFormulario } from '../../models/clave';
import type { ContenidoFijo, Fijo } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  alElegirClase,
  alElegirDe,
  contenidoDePago,
  enOtraMoneda,
  esquemaFormularioPago,
  formularioDeFijo,
  pagoDesdeMovimiento,
  pagoEnBlanco,
  type FormularioPago,
} from '../../use-cases/formularioDePago';
import {
  compromisoDe,
  cuandoAlAbrir,
  historiaDe,
  vezDeLaQueSeHabla,
} from '../../use-cases/historiaDeVeces';

export interface PropsEscribirPago {
  readonly clave: string;
  readonly cual: CualFormulario;
}

export function EscribirPago({ clave, cual }: PropsEscribirPago) {
  const { t } = useTranslation();
  return (
    <AbrirFormulario<FormularioPago, ContenidoFijo>
      clave={clave}
      cual={cual}
      clase="fijo"
      esquema={esquemaFormularioPago}
      titulo={t(cual.id === null ? 'finanzas.pagos.escribir.nuevo' : 'finanzas.pagos.uno.cambiar')}
    >
      {(abierto) => <Escribir cual={cual} abierto={abierto} />}
    </AbrirFormulario>
  );
}

function Escribir({
  cual,
  abierto: { registro: fijo, aMedias, marca },
}: {
  readonly cual: CualFormulario;
  readonly abierto: Abierto<FormularioPago, Fijo>;
}) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir, volver, cambiarPor } = useEnFinanzas();
  const { deCategoria } = useNombres();
  const conocidos = useNombresConocidos();
  const aviso = useAvisoDePago();
  const guardar = useGuardarFijo();
  const unir = useUnirAVez();
  const esNuevo = fijo === undefined;

  // De qué movimiento nace, si nace de uno. Y con qué día se abre lo que ya estaba.
  const [{ partida, movimiento }] = useState(() => {
    if (fijo !== undefined) {
      const compromiso = compromisoDe({ ...finanzas, fijos: [fijo] }, libro, fijo.id);
      const toca =
        compromiso === null
          ? null
          : vezDeLaQueSeHabla(historiaDe(compromiso, finanzas.movimientos, hoy), undefined);
      return {
        partida: formularioDeFijo(fijo, cuandoAlAbrir(fijo.cuando, toca)),
        movimiento: null,
      };
    }
    const de = finanzas.movimientos.find(({ id }) => cual.como === 'igual' && id === cual.sobre);
    return {
      partida:
        de === undefined
          ? pagoEnBlanco(cual.como === 'ingreso' ? 'ingreso' : 'pago', finanzas.ajustes.moneda, hoy)
          : pagoDesdeMovimiento(de, hoy),
      movimiento: de ?? null,
    };
  });
  const formulario = useFormulario<FormularioPago>({ partida, esNuevo, aMedias });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const { de, que, valor, varia, moneda, categoria, dar, cuenta, cuando } = valores;
  const esPago = de === 'pago';

  const comoSeLlama = esPago
    ? t(`finanzas.clasesDePago.${que}`)
    : deCategoria(categoria ?? 'otrosIngresos');

  const alGuardar = () =>
    intentar(async () => {
      const contenido = contenidoDePago(valores, {
        comoSeLlama,
        hoy,
        habia: fijo === undefined ? null : { fijo, mostrado: partida.cuando },
      });
      const guardado = await guardar.mutateAsync({
        ...(fijo === undefined ? {} : { id: fijo.id }),
        contenido,
        marca,
      });
      if (movimiento !== null && movimiento.origen === null) {
        const compromiso = compromisoDe({ ...finanzas, fijos: [guardado] }, libro, guardado.id);
        if (compromiso !== null && guardado.cuando.primera === movimiento.dia) {
          // Ya está guardado. Si esto falla, esa vez sale por pagar y se puede unir a mano.
          await unir
            .mutateAsync({
              id: movimiento.id,
              vez: {
                compromiso,
                dia: movimiento.dia,
                estado: 'pagada',
                movimiento,
                valor: movimiento.valor,
              },
            })
            .catch(() => undefined);
        }
      }
      await descartar();
      await aviso.trasGuardar(guardado.cuando);
      if (fijo === undefined) cambiarPor({ nombre: 'pago', id: guardado.id });
      else volver();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(esNuevo ? 'finanzas.pagos.escribir.nuevo' : 'finanzas.pagos.uno.cambiar')}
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
        {/* Uno ya apuntado no pasa de pago a ingreso: sus movimientos dirían otra cosa. */}
        {esNuevo ? (
          <Segmentos
            nombre={t('finanzas.pagos.escribir.queEs')}
            opciones={(['pago', 'ingreso'] as const).map((una) => ({
              valor: una,
              etiqueta: t(`finanzas.pagos.escribir.de.${una}`),
            }))}
            valor={de}
            alElegir={(elegido) => cambiar(alElegirDe(valores, elegido))}
          />
        ) : null}
        {esPago ? (
          <FichasDe
            titulo={t('finanzas.pagos.escribir.quePagas')}
            opciones={CLASES_DE_PAGO}
            etiquetaDe={(una) => t(`finanzas.clasesDePago.${una}`)}
            iconoDe={(una) => ASPECTO_DE_PAGO[una].icono}
            valor={que}
            alElegir={(una) => cambiar(alElegirClase(valores, una))}
          />
        ) : (
          <ElegirCategoria
            de="ingreso"
            valor={categoria}
            alElegir={(una) => cambiar({ categoria: una })}
          />
        )}
        {esPago && esNuevo && (que === 'credito' || que === 'tarjeta') ? (
          <AvisoPulsable
            icono="tarjeta"
            tinte="marino"
            texto={t('finanzas.pagos.escribir.mejorComoDeuda')}
            alPulsar={() => ir({ nombre: 'escribir', clave: claveDe('deuda') })}
          />
        ) : null}
        <CampoTexto
          etiqueta={t('finanzas.pagos.escribir.nombre')}
          opcional={!esPago || que !== 'otro'}
          placeholder={comoSeLlama}
          value={valores.nombre}
          onChangeText={(nombre) => cambiar({ nombre })}
          autoCapitalize="sentences"
        />
        <CampoDinero
          grande
          etiqueta={t(
            varia ? 'finanzas.pagos.escribir.valorMasOMenos' : 'finanzas.pagos.escribir.valor',
          )}
          valor={valor}
          moneda={moneda}
          opcional={varia}
          alCambiar={(cuanto) => cambiar({ valor: cuanto })}
        />
        <Interruptor
          etiqueta={t('finanzas.pagos.escribir.varia')}
          detalle={t('finanzas.pagos.escribir.variaDetalle')}
          valor={varia}
          alCambiar={(si) => cambiar({ varia: si })}
        />
        <CuandoToca
          cuando={cuando}
          etiqueta={t(
            esNuevo
              ? `finanzas.pagos.escribir.cuando.${de}`
              : `finanzas.pagos.escribir.proxima.${de}`,
          )}
          aviso={aviso}
          alCambiar={(nuevo) => cambiar({ cuando: nuevo })}
        />
        <ElegirCuenta
          titulo={t(`finanzas.pagos.escribir.cuenta.${de}`)}
          valor={cuenta}
          opcional
          alElegir={(una) => cambiar({ cuenta: una?.id ?? null })}
        />
        <MasDetalles
          conAlgo={
            valores.persona !== '' ||
            valores.nota !== '' ||
            dar !== null ||
            moneda !== finanzas.ajustes.moneda
          }
        >
          {esPago ? (
            <ElegirCategoria
              de="gasto"
              valor={categoria}
              alElegir={(una) =>
                cambiar({ categoria: una, dar: una === 'generosidad' ? dar : null })
              }
            />
          ) : null}
          {esPago && categoria === 'generosidad' ? (
            <Opciones
              titulo={t('finanzas.pagos.escribir.paraDar')}
              opcional
              opciones={DESTINOS_DE_DAR.map((una) => ({
                valor: una as (typeof DESTINOS_DE_DAR)[number] | null,
                etiqueta: t(`finanzas.destinos.${una}`),
              }))}
              valor={dar}
              alElegir={(una) => cambiar({ dar: una === dar ? null : una })}
            />
          ) : null}
          <ElegirMoneda
            valor={moneda}
            alElegir={(una) => cambiar({ moneda: una, valor: enOtraMoneda(valor, moneda, una) })}
          />
          <CampoDeNombres
            etiqueta={t('finanzas.pagos.escribir.persona')}
            opcional
            anadir={t('finanzas.pagos.escribir.anadirPersona')}
            campo={t('finanzas.pagos.escribir.nombreDePersona')}
            quitar={(nombre) => t('finanzas.pagos.escribir.quitarPersona', { nombre })}
            conocidos={conocidos}
            valor={valores.persona}
            alCambiar={(persona) => cambiar({ persona })}
          />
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
