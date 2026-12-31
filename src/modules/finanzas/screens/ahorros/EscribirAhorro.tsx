// Empezar un ahorro, o cambiarlo: para qué es, cuánto, para cuándo y cuánto apartar cada vez.
//
// Ahorrar no es guardar lo que sobre: por eso, en cuanto hay un objetivo y una fecha, se dice cuánto
// habría que apartar, y se puede dejar puesto.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import type { Abierto } from '@modules/borradores/components/FormularioAbierto';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import { Boton } from '@shared/components/Boton';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { CuantoParaEmergencias } from '../../components/ahorros/CuantoParaEmergencias';
import { ParaLlegar } from '../../components/ahorros/ParaLlegar';
import { ParaQueEs } from '../../components/ahorros/ParaQueEs';
import { ASPECTO_DE_AHORRO } from '../../components/aspecto';
import { CampoDinero } from '../../components/CampoDinero';
import { cadaMesDesde, CuandoToca } from '../../components/CuandoToca';
import { ElegirCuenta } from '../../components/ElegirCuenta';
import { AbrirFormulario } from '../../components/pagos/AbrirFormulario';
import { ElegirMoneda } from '../../components/pagos/ElegirMoneda';
import { MasDetalles } from '../../components/pagos/MasDetalles';
import { useAvisoDePago } from '../../hooks/useAvisoDePago';
import { useDinero } from '../../hooks/useDinero';
import { useGuardarAhorro } from '../../hooks/useFinanzas';
import type { CualFormulario } from '../../models/clave';
import type { Ahorro, ContenidoAhorro } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  ahorroEnBlanco,
  comoIria,
  contenidoDeAhorro,
  esquemaFormularioAhorro,
  formularioDeAhorro,
  type FormularioAhorro,
} from '../../use-cases/formularioDeAhorro';
import { enOtraMoneda } from '../../use-cases/formularioDePago';
import {
  compromisoDe,
  cuandoAlAbrir,
  historiaDe,
  vezDeLaQueSeHabla,
} from '../../use-cases/historiaDeVeces';

export interface PropsEscribirAhorro {
  readonly clave: string;
  readonly cual: CualFormulario;
}

export function EscribirAhorro({ clave, cual }: PropsEscribirAhorro) {
  const { t } = useTranslation();
  return (
    <AbrirFormulario<FormularioAhorro, ContenidoAhorro>
      clave={clave}
      cual={cual}
      clase="ahorro"
      esquema={esquemaFormularioAhorro}
      titulo={t(cual.id === null ? 'finanzas.ahorros.anadir' : 'finanzas.ahorros.uno.cambiar')}
    >
      {(abierto) => <Escribir cual={cual} abierto={abierto} />}
    </AbrirFormulario>
  );
}

function Escribir({
  cual,
  abierto: { registro: ahorro, aMedias, marca },
}: {
  readonly cual: CualFormulario;
  readonly abierto: Abierto<FormularioAhorro, Ahorro>;
}) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, volver, cambiarPor } = useEnFinanzas();
  const { aLaVista } = useDinero();
  const aviso = useAvisoDePago();
  const guardar = useGuardarAhorro();
  const esNuevo = ahorro === undefined;

  const [partida] = useState(() => {
    if (ahorro === undefined) {
      return ahorroEnBlanco(
        cual.como === 'emergencia' ? 'emergencia' : null,
        finanzas.ajustes.moneda,
        hoy,
      );
    }
    const compromiso = compromisoDe(finanzas, libro, ahorro.id);
    const toca =
      compromiso === null
        ? null
        : vezDeLaQueSeHabla(historiaDe(compromiso, finanzas.movimientos, hoy), undefined);
    return formularioDeAhorro(
      ahorro,
      ahorro.cuando === null ? null : cuandoAlAbrir(ahorro.cuando, toca),
    );
  });
  const formulario = useFormulario<FormularioAhorro>({ partida, esNuevo, aMedias });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const { para, moneda, objetivo, aporte, cuando } = valores;

  const va = comoIria(
    valores,
    ahorro === undefined ? null : (libro.ahorros.get(ahorro.id) ?? 0),
    hoy,
  );
  const { haceFalta } = va;

  const alGuardar = () =>
    intentar(async () => {
      const contenido = contenidoDeAhorro(valores, {
        comoSeLlama: para === null ? '' : t(`finanzas.paraQueSeAhorra.${para}`),
        hoy,
        habia: ahorro === undefined ? null : { ahorro, mostrado: partida.cuando },
      });
      const guardado = await guardar.mutateAsync({
        ...(ahorro === undefined ? {} : { id: ahorro.id }),
        contenido,
        marca,
      });
      await descartar();
      await aviso.trasGuardar(guardado.cuando);
      if (ahorro === undefined) cambiarPor({ nombre: 'ahorro', id: guardado.id });
      else volver();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(esNuevo ? 'finanzas.ahorros.anadir' : 'finanzas.ahorros.uno.cambiar')}
      alVolver={volver}
      forma="formulario"
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      // Sin saber para qué es no hay nada que guardar: el botón sale con lo demás.
      {...(para === null
        ? {}
        : {
            guardar: {
              etiqueta: t('comun.guardar'),
              alPulsar: () => void alGuardar(),
              cargando: enMarcha,
            },
          })}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {para === null ? (
          <ParaQueEs alElegir={(elegido) => cambiar({ para: elegido })} />
        ) : (
          <>
            <GrupoFilas>
              <Fila
                {...ASPECTO_DE_AHORRO[para]}
                titulo={t(`finanzas.paraQueSeAhorra.${para}`)}
                detalle={t('finanzas.ahorros.escribir.cambiarPara')}
                alPulsar={() => cambiar({ para: null })}
              />
            </GrupoFilas>
            <CampoTexto
              etiqueta={t('finanzas.ahorros.escribir.nombre')}
              opcional={para !== 'otro'}
              placeholder={
                para === 'otro'
                  ? t('finanzas.ahorros.escribir.nombreEjemplo')
                  : t(`finanzas.paraQueSeAhorra.${para}`)
              }
              value={valores.nombre}
              onChangeText={(nombre) => cambiar({ nombre })}
              autoCapitalize="sentences"
            />
            {para === 'emergencia' ? (
              <CuantoParaEmergencias
                key={moneda}
                moneda={moneda}
                objetivo={objetivo}
                alElegir={(fondo) => cambiar({ objetivo: fondo })}
              />
            ) : null}
            <CampoDinero
              grande
              etiqueta={t('finanzas.ahorros.escribir.objetivo')}
              valor={objetivo}
              moneda={moneda}
              opcional
              alCambiar={(valor) => cambiar({ objetivo: valor })}
            />
            {esNuevo ? (
              <CampoDinero
                etiqueta={t('finanzas.ahorros.escribir.yaTienes')}
                ayuda={t('finanzas.ahorros.escribir.yaTienesAyuda')}
                valor={valores.inicial}
                moneda={moneda}
                opcional
                alCambiar={(inicial) => cambiar({ inicial })}
              />
            ) : null}
            <CampoFecha
              etiqueta={t('finanzas.ahorros.escribir.fecha')}
              valor={valores.fecha}
              cuando="porVenir"
              opcional
              alCambiar={(fecha) => cambiar({ fecha })}
            />
            <CampoDinero
              etiqueta={t('finanzas.ahorros.escribir.aporte')}
              valor={aporte}
              moneda={moneda}
              opcional
              alCambiar={(valor) => cambiar({ aporte: valor })}
            />
            <ParaLlegar
              de={{
                moneda,
                aporte,
                cuando,
                fecha: valores.fecha === '' ? null : valores.fecha,
              }}
              va={va}
              escribir={aLaVista}
            />
            {haceFalta === null || aporte === haceFalta ? null : (
              <Boton
                compacto
                variante="secundario"
                etiqueta={t('finanzas.ahorros.escribir.usarLoQueHaceFalta', {
                  valor: aLaVista(haceFalta, moneda),
                })}
                onPress={() => cambiar({ aporte: haceFalta })}
              />
            )}
            <Interruptor
              etiqueta={t('finanzas.ahorros.escribir.conDia')}
              detalle={t('finanzas.ahorros.escribir.conDiaDetalle')}
              valor={cuando !== null}
              alCambiar={(si) => cambiar({ cuando: si ? cadaMesDesde(hoy) : null })}
            />
            {cuando === null ? null : (
              <CuandoToca
                siempreVuelve
                sinFinal
                cuando={cuando}
                etiqueta={t('finanzas.ahorros.escribir.proxima')}
                aviso={aviso}
                alCambiar={(nuevo) => cambiar({ cuando: nuevo })}
              />
            )}
            <ElegirCuenta
              titulo={t('finanzas.ahorros.uno.donde')}
              valor={valores.cuenta}
              moneda={moneda}
              opcional
              alElegir={(una) => cambiar({ cuenta: una?.id ?? null })}
            />
            <MasDetalles conAlgo={valores.nota !== '' || moneda !== finanzas.ajustes.moneda}>
              {/* Con movimientos ya apuntados, otra moneda les cambiaría el valor a todos. */}
              {esNuevo ? (
                <ElegirMoneda
                  valor={moneda}
                  alElegir={(una) => {
                    if (una === moneda) return;
                    cambiar({
                      moneda: una,
                      objetivo: enOtraMoneda(objetivo, moneda, una),
                      aporte: enOtraMoneda(aporte, moneda, una),
                      inicial: enOtraMoneda(valores.inicial, moneda, una),
                      // Se guarda en una cuenta de su misma moneda.
                      cuenta: null,
                    });
                  }}
                />
              ) : null}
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
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
