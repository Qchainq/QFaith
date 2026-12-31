// El presupuesto de un mes: cuánto queda, en qué se va, y cómo arreglarlo si algo se pasa.
//
// Informa, no riñe. Lo que se pasa se dice con su cifra, y al lado está cómo moverlo.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoPorTraer } from '@shared/components/AvisoPorTraer';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { useIntento } from '@shared/errores/fallos';
import { enumerar } from '@shared/i18n/enumerar';

import { IngresoYAhorro } from '../../components/presupuesto/IngresoYAhorro';
import { LineaDePresupuesto } from '../../components/presupuesto/LineaDePresupuesto';
import { LoQueQueda } from '../../components/presupuesto/LoQueQueda';
import { LosMesesDeAntes } from '../../components/presupuesto/LosMesesDeAntes';
import { Reorganizar } from '../../components/presupuesto/Reorganizar';
import { SinPresupuesto } from '../../components/presupuesto/SinPresupuesto';
import { SelectorDeMes } from '../../components/SelectorDeMes';
import { useGuardarPresupuesto } from '../../hooks/useFinanzas';
import { useMesDeLaVista } from '../../hooks/useMesDeLaVista';
import { useNombres } from '../../hooks/useNombres';
import { claveDe } from '../../models/clave';
import { ProveedorFinanzas, useEnFinanzas } from '../../services/contextoFinanzas';
import { moverClave } from '../../use-cases/periodo';
import {
  presupuestoDelMes,
  type LineaDelMes,
  type PresupuestoDelMes,
} from '../../use-cases/presupuesto';

export function PantallaPresupuesto({ mes: pedido }: { readonly mes?: string }) {
  const { t } = useTranslation();
  const { mes, cambiarDeMes: ponerMes, loDeAqui } = useMesDeLaVista('presupuesto', pedido);
  const { finanzas, libro, ilegibles, hoy, ir, volver, sitioDe } = loDeAqui;
  const esteMes = hoy.slice(0, 7);
  const [para, setPara] = useState<string | null>(null);
  const presupuesto = useMemo(
    () => presupuestoDelMes(finanzas, libro, mes),
    [finanzas, libro, mes],
  );
  const escribir = (): void =>
    ir({ nombre: 'escribir', clave: claveDe('presupuesto', { id: mes }) });
  const cambiarDeMes = (cual: string): void => {
    setPara(null);
    ponerMes(cual);
  };
  // El que viene también se puede preparar: es cuando sirve.
  const elQueViene = moverClave(esteMes, 1);

  return (
    <ProveedorFinanzas value={loDeAqui}>
      <PantallaBase
        titulo={t('finanzas.presupuesto.titulo')}
        alVolver={volver}
        {...(presupuesto === null
          ? {}
          : {
              botones: [
                {
                  icono: 'editar',
                  etiqueta: t('finanzas.presupuesto.cambiar'),
                  alPulsar: escribir,
                },
              ],
            })}
        pie={
          para === null || presupuesto === null ? undefined : (
            <Reorganizar
              key={para}
              presupuesto={presupuesto}
              para={para}
              alCerrar={() => setPara(null)}
            />
          )
        }
      >
        <Desplazable separacion="ml" sitio={sitioDe('presupuesto')}>
          <SelectorDeMes
            mes={mes}
            alCambiar={cambiarDeMes}
            hasta={mes > elQueViene ? mes : elQueViene}
          />
          {ilegibles === 0 ? null : (
            <Aviso texto={t('finanzas.presupuesto.ilegibles', { count: ilegibles })} />
          )}
          {presupuesto === null ? (
            <>
              <AvisoPorTraer />
              <SinPresupuesto mes={mes} alEmpezar={escribir} />
            </>
          ) : (
            <ConPresupuesto
              presupuesto={presupuesto}
              yaPaso={mes < esteMes}
              alEscribir={escribir}
              alReorganizar={setPara}
            />
          )}
          <LosMesesDeAntes mes={mes} alElegir={cambiarDeMes} />
          <NotaPrivada texto={t('finanzas.presupuesto.privado')} />
        </Desplazable>
      </PantallaBase>
    </ProveedorFinanzas>
  );
}

function ConPresupuesto({
  presupuesto,
  yaPaso,
  alEscribir,
  alReorganizar,
}: {
  readonly presupuesto: PresupuestoDelMes;
  /** Lo que ya acabó no se reorganiza. */
  readonly yaPaso: boolean;
  readonly alEscribir: () => void;
  readonly alReorganizar: (categoria: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const { ir } = useEnFinanzas();
  const { deCategoria } = useNombres();
  const { mes, moneda, lineas, ingreso, ahorro } = presupuesto;
  const conLinea = lineas.filter(({ presupuestado }) => presupuestado !== null);
  const sinLinea = lineas.filter(({ presupuestado }) => presupuestado === null);
  const pasadas = conLinea.filter(({ va }) => va === 'pasado');

  const pintar = (linea: LineaDelMes) => (
    <LineaDePresupuesto
      key={linea.categoria}
      linea={linea}
      moneda={moneda}
      alAbrir={() => ir({ nombre: 'movimientos', filtro: { categoria: linea.categoria, mes } })}
      {...(yaPaso ? {} : { alReorganizar: () => alReorganizar(linea.categoria) })}
    />
  );

  return (
    <>
      <LoQueQueda presupuesto={presupuesto} />
      {pasadas.length === 0 ? null : (
        <Aviso
          tinte="dorado"
          icono="tendencia"
          texto={t(yaPaso ? 'finanzas.presupuesto.sePasaron' : 'finanzas.presupuesto.sePasan', {
            count: pasadas.length,
            cuales: enumerar(
              pasadas.map(({ categoria }) => deCategoria(categoria)),
              i18n.language,
            ),
          })}
        />
      )}
      {conLinea.length === 0 ? null : (
        <Seccion titulo={t('finanzas.presupuesto.porCategoria')}>
          <GrupoFilas>{conLinea.map(pintar)}</GrupoFilas>
        </Seccion>
      )}
      {sinLinea.length === 0 ? null : (
        <Seccion
          titulo={t('finanzas.presupuesto.sinLinea.titulo')}
          descripcion={t('finanzas.presupuesto.sinLinea.detalle')}
        >
          <GrupoFilas>{sinLinea.map(pintar)}</GrupoFilas>
        </Seccion>
      )}
      {ingreso === null && ahorro === null ? null : (
        <Seccion titulo={t('finanzas.presupuesto.ingreso.titulo')}>
          <IngresoYAhorro presupuesto={presupuesto} />
        </Seccion>
      )}
      <LoMovido presupuesto={presupuesto} />
      <Boton
        variante="secundario"
        icono="editar"
        etiqueta={t('finanzas.presupuesto.cambiar')}
        onPress={alEscribir}
      />
    </>
  );
}

/** Lo que se ha movido solo este mes, y cómo dejarlo como estaba. */
function LoMovido({ presupuesto }: { readonly presupuesto: PresupuestoDelMes }) {
  const { t, i18n } = useTranslation();
  const { deCategoria } = useNombres();
  const guardar = useGuardarPresupuesto();
  const { error, enMarcha, intentar } = useIntento();
  const { esDeEsteMes, deCual } = presupuesto;
  if (!esDeEsteMes || deCual.soloEsteMes.length === 0) return null;
  const { id, creadoEn, actualizadoEn, ...contenido } = deCual;
  void [id, creadoEn, actualizadoEn];
  return (
    <Aviso
      icono="traspaso"
      texto={t('finanzas.presupuesto.movido.dicho', {
        cuales: enumerar(
          deCual.soloEsteMes.map(({ categoria }) => deCategoria(categoria)),
          i18n.language,
        ),
      })}
    >
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        compacto
        variante="texto"
        etiqueta={t('finanzas.presupuesto.movido.deshacer')}
        cargando={enMarcha}
        onPress={() =>
          void intentar(
            () =>
              guardar.mutateAsync({
                contenido,
                cambio: (lo) => ({ ...lo, soloEsteMes: [] }),
              }),
            'errores.guardar',
          )
        }
      />
    </Aviso>
  );
}
