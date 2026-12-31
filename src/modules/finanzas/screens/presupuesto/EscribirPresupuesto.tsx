// Escribir el presupuesto de un mes. Vale también para los siguientes, hasta que se guarde otro.
//
// Si aún no hay el de ese mes se parte del último, que es el que está valiendo.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha } from '@shared/components/Ficha';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { ErrorApp } from '@shared/errores/erroresApp';
import { useIntento } from '@shared/errores/fallos';
import { escrituraDelCalendario } from '@shared/i18n/calendario';

import { CampoDinero } from '../../components/CampoDinero';
import { CuantoVaRepartido } from '../../components/presupuesto/CuantoVaRepartido';
import { EjemploDePresupuesto } from '../../components/presupuesto/EjemploDePresupuesto';
import { LineasDelFormulario } from '../../components/presupuesto/LineasDelFormulario';
import { useDinero } from '../../hooks/useDinero';
import {
  useBuscarEnFinanzas,
  useEliminarDeFinanzas,
  useGuardarPresupuesto,
  useRepositorioFinanzas,
} from '../../hooks/useFinanzas';
import type { CualFormulario } from '../../models/clave';
import {
  ESPACIO_PERSONAL,
  type ContenidoPresupuesto,
  type Presupuesto,
} from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  aplicarFormulario,
  esquemaFormularioPresupuesto,
  FORMULARIO_VACIO,
  formularioDePresupuesto,
  hayAlgoEscrito,
  ingresoMedio,
  sumaDelFormulario,
  type FormularioPresupuesto,
} from '../../use-cases/escribirPresupuesto';
import { esMes, mesDeClave } from '../../use-cases/periodo';
import { presupuestoVacio, presupuestoVigente } from '../../use-cases/presupuesto';
import { TIPO_FINANZAS } from '../../repositories/repositorioFinanzas';

export interface PropsEscribirPresupuesto {
  readonly clave: string;
  readonly cual: CualFormulario;
}

export function EscribirPresupuesto({ clave, cual }: PropsEscribirPresupuesto) {
  const { t } = useTranslation();
  const { hoy, volver, alTocar } = useEnFinanzas();
  const repositorio = useRepositorioFinanzas();
  const buscar = useBuscarEnFinanzas<ContenidoPresupuesto>('presupuesto');
  // Una clave sin mes (el «+», o una de otra versión) es el de ahora.
  const mes = cual.id !== null && esMes(cual.id) ? cual.id : hoy.slice(0, 7);
  const idDe = (): string =>
    repositorio.idDe({ de: 'presupuesto', espacio: ESPACIO_PERSONAL, mes });

  return (
    <FormularioAbierto<FormularioPresupuesto, Presupuesto>
      tipo={TIPO_FINANZAS}
      clave={clave}
      esquema={esquemaFormularioPresupuesto}
      buscar={() => buscar(idDe())}
      idDe={idDe}
      titulo={t('finanzas.presupuesto.titulo')}
      alVolver={volver}
      alTocar={alTocar}
    >
      {({ registro, aMedias }) => <Escribir mes={mes} registro={registro} aMedias={aMedias} />}
    </FormularioAbierto>
  );
}

function Escribir({
  mes,
  registro,
  aMedias,
}: {
  readonly mes: string;
  /** El de ese mes, si ya lo tiene. */
  readonly registro: Presupuesto | undefined;
  readonly aMedias: AMedias<FormularioPresupuesto>;
}) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy, volver } = useEnFinanzas();
  const { aLaVista } = useDinero();
  const { moneda } = finanzas.ajustes;
  const guardar = useGuardarPresupuesto();
  const eliminar = useEliminarDeFinanzas();
  // Uno en otra moneda no se corrige: se empieza de nuevo, y se dice.
  const deOtraMoneda = registro !== undefined && registro.moneda !== moneda;
  const suyo = deOtraMoneda ? undefined : registro;

  const formulario = useFormulario<FormularioPresupuesto>({
    partida: formularioDePresupuesto(suyo ?? presupuestoVigente(finanzas, mes)),
    esNuevo: suyo === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const nombreDelMes = useMemo(
    () => escrituraDelCalendario(i18n.language).mes(mesDeClave(mes)),
    [i18n.language, mes],
  );
  const sueleEntrar = useMemo(
    () => ingresoMedio(finanzas, libro, hoy, moneda),
    [finanzas, libro, hoy, moneda],
  );

  const alGuardar = async (): Promise<void> => {
    const bien = await intentar(async () => {
      if (!hayAlgoEscrito(valores)) {
        throw new ErrorApp({
          codigo: 'PRESUPUESTO_VACIO',
          categoria: 'validacion',
          claveMensaje: 'finanzas.presupuesto.escribir.vacio',
          puedeReintentarse: false,
        });
      }
      await guardar.mutateAsync({
        contenido: presupuestoVacio(mes, moneda),
        cambio: (lo) =>
          aplicarFormulario(lo, {
            alAbrir: suyo === undefined ? FORMULARIO_VACIO : formularioDePresupuesto(suyo),
            valores,
            moneda,
          }),
      });
      await descartar();
    }, 'errores.guardar');
    if (bien) volver();
  };
  const alQuitar = async (id: string): Promise<void> => {
    const bien = await intentar(async () => {
      await eliminar.mutateAsync(id);
      await descartar();
    }, 'errores.eliminar');
    if (bien) volver();
  };

  return (
    <PantallaBase
      titulo={t('finanzas.presupuesto.titulo')}
      descripcion={nombreDelMes}
      alVolver={volver}
      forma="formulario"
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      bajoLaCabecera={
        <CuantoVaRepartido
          suma={sumaDelFormulario(valores)}
          ingreso={valores.ingreso}
          moneda={moneda}
        />
      }
      guardar={{
        etiqueta: t('finanzas.presupuesto.escribir.guardar'),
        alPulsar: () => void alGuardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {deOtraMoneda ? (
          <Aviso
            texto={t('finanzas.presupuesto.escribir.otraMoneda', {
              antes: registro.moneda,
              ahora: moneda,
            })}
          />
        ) : null}
        <CampoDinero
          grande
          opcional
          etiqueta={t('finanzas.presupuesto.escribir.ingreso')}
          valor={valores.ingreso}
          moneda={moneda}
          alCambiar={(ingreso) => cambiar({ ingreso })}
        />
        {sueleEntrar === null || valores.ingreso !== null ? null : (
          <Ficha
            accion
            icono="historial"
            etiqueta={t('finanzas.presupuesto.escribir.sueleEntrar', {
              valor: aLaVista(sueleEntrar, moneda),
            })}
            alPulsar={() => cambiar({ ingreso: sueleEntrar })}
          />
        )}
        <LineasDelFormulario
          valores={valores}
          moneda={moneda}
          soloEsteMes={suyo?.soloEsteMes ?? []}
          alCambiar={(lineas) => cambiar({ lineas })}
        />
        {suyo === undefined ? <EjemploDePresupuesto /> : null}
        <NotaPrivada icono="calendario" texto={t('finanzas.presupuesto.escribir.hastaCuando')} />
        <NotaPrivada texto={t('finanzas.presupuesto.privado')} />
        {registro === undefined ? null : (
          <BotonConPregunta
            etiqueta={t('finanzas.presupuesto.escribir.eliminar')}
            pregunta={t('finanzas.presupuesto.escribir.eliminarPregunta')}
            confirmar={t('finanzas.presupuesto.escribir.eliminarSi')}
            alConfirmar={() => void alQuitar(registro.id)}
            deshabilitado={enMarcha}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
