// Un ahorro por dentro: cuánto lleva, cómo llegar, y apartar, sacar o pagar con él.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pareja } from '@shared/components/Pareja';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { repeticionLegible } from '@shared/services/contenido/agenda';

import { ComoVaElAhorro } from '../../components/ahorros/ComoVaElAhorro';
import { HojaDeCerrar } from '../../components/ahorros/HojaDeCerrar';
import { ParaAprender } from '../../components/ahorros/ParaAprender';
import { SiDieraIntereses } from '../../components/ahorros/SiDieraIntereses';
import { Celebrar } from '../../components/pagos/Celebrar';
import { DarPorPasadas } from '../../components/pagos/DarPorPasadas';
import { FilaDeVez } from '../../components/pagos/FilaDeVez';
import { HojaDeEliminar } from '../../components/pagos/HojaDeEliminar';
import { HojaDePagar } from '../../components/pagos/HojaDePagar';
import { LaVez } from '../../components/pagos/LaVez';
import { LosMovimientos } from '../../components/pagos/LosMovimientos';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useDinero } from '../../hooks/useDinero';
import { useCerrarAhorro } from '../../hooks/useFinanzas';
import { useNombres } from '../../hooks/useNombres';
import { useSaltar } from '../../hooks/useSaltar';
import { claveDe } from '../../models/clave';
import type { Ahorro } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { comoVaElAhorro } from '../../use-cases/ahorros';
import { compromisoDe, historiaDe, vezDeLaQueSeHabla } from '../../use-cases/historiaDeVeces';

export interface PropsPantallaAhorro {
  readonly id: string;
  /** La vez por la que se pregunta. */
  readonly dia?: string;
}

export function PantallaAhorro({ id, dia }: PropsPantallaAhorro) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const ahorro = finanzas.ahorros.find((uno) => uno.id === id);
  return ahorro === undefined ? (
    <YaNoEsta titulo={t('finanzas.ahorros.titulo')} icono="brote" />
  ) : (
    <UnAhorro ahorro={ahorro} {...(dia === undefined ? {} : { dia })} />
  );
}

type Abierta = 'apartar' | 'pasar' | 'cerrar' | 'eliminar';

function UnAhorro({ ahorro, dia }: { readonly ahorro: Ahorro; readonly dia?: string }) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir, volver, sitioDe } = useEnFinanzas();
  const { dinero } = useDinero();
  const { saltar, trabajando, fallo } = useSaltar();
  const cerrarAhorro = useCerrarAhorro();
  const [cual, setCual] = useState(dia);
  const [hoja, setHoja] = useState<Abierta | null>(null);
  const cerrar = (): void => setHoja(null);

  const { id, moneda, para, cerrado } = ahorro;
  const va = comoVaElAhorro(ahorro, libro.ahorros.get(id) ?? 0, hoy);
  const { apartado, cumplido } = va;
  const compromiso = compromisoDe(finanzas, libro, id);
  const historia = compromiso === null ? null : historiaDe(compromiso, finanzas.movimientos, hoy);
  const vez = historia === null ? null : vezDeLaQueSeHabla(historia, cual);
  const lasDemas = historia?.vencidas.filter((una) => una.dia !== vez?.dia) ?? [];

  const escribir = (como: 'aporte' | 'retiro' | 'usar') => (): void =>
    ir({ nombre: 'escribir', clave: claveDe('movimiento', { como, sobre: id }) });
  const reabrir = (): void => cerrarAhorro.mutate({ id, cerrado: false });
  const cambiar = (): void => ir({ nombre: 'escribir', clave: claveDe('ahorro', { id }) });

  const menu: readonly AccionDeMenu[] = [
    { icono: 'editar', etiqueta: t('finanzas.ahorros.uno.cambiar'), alPulsar: cambiar },
    cerrado
      ? { icono: 'atrasar', etiqueta: t('finanzas.ahorros.cerrar.reabrir'), alPulsar: reabrir }
      : {
          icono: 'hecho',
          etiqueta: t('finanzas.ahorros.cerrar.titulo'),
          alPulsar: () => setHoja('cerrar'),
        },
    {
      icono: 'papelera',
      etiqueta: t('finanzas.ahorros.uno.eliminar'),
      destructivo: true,
      alPulsar: () => setHoja('eliminar'),
    },
  ];

  return (
    <PantallaBase
      titulo={ahorro.nombre}
      {...(para === 'otro' ? {} : { descripcion: t(`finanzas.paraQueSeAhorra.${para}`) })}
      alVolver={volver}
      fallo={fallo ?? falloDeLoUltimo([cerrarAhorro, 'errores.cambio'])}
      menu={menu}
      pie={
        hoja === 'apartar' && vez !== null ? (
          <HojaDePagar vez={vez} alCerrar={cerrar} />
        ) : hoja === 'pasar' && historia !== null ? (
          <DarPorPasadas veces={historia.vencidas} alCerrar={cerrar} />
        ) : hoja === 'cerrar' ? (
          <HojaDeCerrar
            id={id}
            queda={apartado > 0 ? dinero(apartado, moneda) : null}
            alCerrar={cerrar}
          />
        ) : hoja === 'eliminar' ? (
          <HojaDeEliminar
            id={id}
            titulo={t('finanzas.ahorros.uno.eliminarPregunta')}
            detalle={t('finanzas.ahorros.uno.eliminarDetalle')}
            alCerrar={cerrar}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="ml" sitio={sitioDe('ahorro')}>
        {cerrado ? (
          <Aviso texto={t('finanzas.ahorros.cerrar.estaCerrado')}>
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('finanzas.ahorros.cerrar.reabrir')}
              deshabilitado={cerrarAhorro.isPending}
              onPress={reabrir}
            />
          </Aviso>
        ) : null}
        {/* Uno que se cumplió y ya se usó no deja de ser algo que recordar. */}
        {cumplido || ahorro.recuerdo !== null ? (
          <Celebrar que="ahorro" id={id} recuerdo={ahorro.recuerdo} />
        ) : null}
        <ComoVaElAhorro ahorro={ahorro} va={va} />

        {vez === null || cerrado ? null : (
          <LaVez
            vez={vez}
            trabajando={trabajando}
            alPagar={() => {
              setCual(vez.dia);
              setHoja('apartar');
            }}
            alSaltar={(si) => {
              setCual(vez.dia);
              saltar([vez], si);
            }}
          />
        )}
        {lasDemas.length === 0 || cerrado ? null : (
          <Seccion
            titulo={t('finanzas.ahorros.uno.otrasVeces')}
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

        {cerrado ? null : (
          <Boton
            variante={vez === null && !cumplido ? 'primario' : 'secundario'}
            icono="entra"
            etiqueta={t(
              vez === null ? 'finanzas.ahorros.uno.apartar' : 'finanzas.ahorros.uno.apartarAparte',
            )}
            onPress={escribir('aporte')}
          />
        )}
        {cerrado || apartado <= 0 ? null : (
          <Pareja>
            <Boton
              variante="secundario"
              etiqueta={t('finanzas.ahorros.uno.pagarConEl')}
              onPress={escribir('usar')}
            />
            <Boton
              variante="secundario"
              etiqueta={t('finanzas.ahorros.uno.sacar')}
              onPress={escribir('retiro')}
            />
          </Pareja>
        )}

        <Datos ahorro={ahorro} />
        {cerrado || (apartado <= 0 && ahorro.aporte === null) ? null : (
          <SiDieraIntereses ahorro={ahorro} apartado={apartado} />
        )}
        <LosMovimientos
          titulo={t('finanzas.ahorros.uno.movimientos')}
          siNoHay={t('finanzas.ahorros.uno.sinMovimientos')}
          de={{ ahorroId: id }}
        />
        <ParaAprender solo={para === 'emergencia' ? 'fondoDeEmergencia' : 'ahorroProgramado'} />
      </Desplazable>
    </PantallaBase>
  );
}

/** Dónde se guarda y cuánto se aparta. */
function Datos({ ahorro }: { readonly ahorro: Ahorro }) {
  const { t, i18n } = useTranslation();
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCuenta } = useNombres();
  const { cuenta, aporte, cuando, moneda, inicial, nota } = ahorro;
  const donde = deCuenta(cuenta);
  if (donde === null && aporte === null && inicial === 0 && nota === '') return null;
  return (
    <Seccion titulo={t('finanzas.pagos.uno.comoEs')}>
      {donde === null && aporte === null && inicial === 0 ? null : (
        <GrupoFilas>
          {donde === null || cuenta === null ? null : (
            <Fila
              titulo={t('finanzas.ahorros.uno.donde')}
              valor={donde}
              alPulsar={() => ir({ nombre: 'cuenta', id: cuenta })}
            />
          )}
          {aporte === null ? null : (
            <Fila
              titulo={t('finanzas.ahorros.uno.aporte')}
              detalle={
                cuando === null || cuando.repeticion === null
                  ? t('finanzas.cuando.mes')
                  : repeticionLegible(t, i18n.language, cuando.repeticion, cuando.primera)
              }
              detalleEnElNombre
              valor={dinero(aporte, moneda)}
            />
          )}
          {inicial === 0 ? null : (
            <Fila titulo={t('finanzas.ahorros.uno.yaTenias')} valor={dinero(inicial, moneda)} />
          )}
        </GrupoFilas>
      )}
      {nota === '' ? null : (
        <Superficie>
          <Texto>{nota}</Texto>
        </Superficie>
      )}
    </Seccion>
  );
}
