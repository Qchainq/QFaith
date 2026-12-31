// Un pago o un ingreso fijo: la vez que toca, cómo es, y las veces que ya pasaron.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePersonas } from '@modules/personas/hooks/usePersonas';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { antelacionLegible, repeticionLegible } from '@shared/services/contenido/agenda';

import { DarPorPasadas } from '../../components/pagos/DarPorPasadas';
import { FilaDeVez } from '../../components/pagos/FilaDeVez';
import { HojaDeEliminar } from '../../components/pagos/HojaDeEliminar';
import { HojaDePagar } from '../../components/pagos/HojaDePagar';
import { LaVez } from '../../components/pagos/LaVez';
import { LasPasadas } from '../../components/pagos/LasPasadas';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useDinero } from '../../hooks/useDinero';
import { usePausarFijo } from '../../hooks/useFinanzas';
import { useNombres } from '../../hooks/useNombres';
import { useSaltar } from '../../hooks/useSaltar';
import { claveDe } from '../../models/clave';
import type { Fijo } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  compromisoDe,
  historiaDe,
  mediaDeLoPagado,
  vezDeLaQueSeHabla,
} from '../../use-cases/historiaDeVeces';

export interface PropsPantallaPago {
  readonly id: string;
  /** La vez por la que se pregunta. */
  readonly dia?: string;
}

export function PantallaPago({ id, dia }: PropsPantallaPago) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const fijo = finanzas.fijos.find((uno) => uno.id === id);
  return fijo === undefined ? (
    <YaNoEsta titulo={t('finanzas.pagos.titulo')} icono="calendario" />
  ) : (
    <UnPago fijo={fijo} {...(dia === undefined ? {} : { dia })} />
  );
}

type Abierta = 'pagar' | 'pasar' | 'eliminar';

function UnPago({ fijo, dia }: { readonly fijo: Fijo; readonly dia?: string }) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy, ir, volver, sitioDe } = useEnFinanzas();
  const { dinero } = useDinero();
  const { saltar, trabajando, fallo } = useSaltar();
  const pausar = usePausarFijo();
  const [cual, setCual] = useState(dia);
  const [hoja, setHoja] = useState<Abierta | null>(null);
  const cerrar = (): void => setHoja(null);

  const compromiso = compromisoDe(finanzas, libro, fijo.id);
  const historia = compromiso === null ? null : historiaDe(compromiso, finanzas.movimientos, hoy);
  const vez = historia === null ? null : vezDeLaQueSeHabla(historia, cual);
  const lasDemas = historia?.vencidas.filter((una) => una.dia !== vez?.dia) ?? [];
  const media = historia === null ? null : mediaDeLoPagado(historia, fijo.moneda);
  const esPago = fijo.de === 'pago';
  const { repeticion, primera } = fijo.cuando;

  return (
    <PantallaBase
      titulo={fijo.nombre}
      descripcion={
        repeticion === null
          ? t('finanzas.cuando.unaVez')
          : repeticionLegible(t, i18n.language, repeticion, primera)
      }
      alVolver={volver}
      fallo={fallo ?? falloDeLoUltimo([pausar, 'errores.cambio'])}
      menu={[
        {
          icono: 'editar',
          etiqueta: t('finanzas.pagos.uno.cambiar'),
          alPulsar: () => ir({ nombre: 'escribir', clave: claveDe('fijo', { id: fijo.id }) }),
        },
        {
          icono: fijo.enPausa ? 'reproducir' : 'pausar',
          etiqueta: t(fijo.enPausa ? 'finanzas.pagos.uno.seguir' : 'finanzas.pagos.uno.pausar'),
          alPulsar: () => pausar.mutate({ id: fijo.id, enPausa: !fijo.enPausa }),
        },
        {
          icono: 'papelera',
          etiqueta: t('finanzas.pagos.uno.eliminar'),
          destructivo: true,
          alPulsar: () => setHoja('eliminar'),
        },
      ]}
      pie={
        hoja === 'pagar' && vez !== null ? (
          <HojaDePagar vez={vez} alCerrar={cerrar} />
        ) : hoja === 'pasar' && historia !== null ? (
          <DarPorPasadas veces={historia.vencidas} alCerrar={cerrar} />
        ) : hoja === 'eliminar' ? (
          <HojaDeEliminar
            id={fijo.id}
            titulo={t('finanzas.pagos.uno.eliminarPregunta')}
            detalle={t('finanzas.pagos.uno.eliminarDetalle')}
            alCerrar={cerrar}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="ml" sitio={sitioDe('pago')}>
        {fijo.enPausa ? (
          <Aviso icono="pausar" texto={t('finanzas.pagos.uno.enPausa')}>
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('finanzas.pagos.uno.seguir')}
              deshabilitado={pausar.isPending}
              onPress={() => pausar.mutate({ id: fijo.id, enPausa: false })}
            />
          </Aviso>
        ) : null}

        {vez !== null && (!fijo.enPausa || cual !== undefined) ? (
          <LaVez
            vez={vez}
            trabajando={trabajando}
            alPagar={() => {
              // Después se sigue viendo esa, ya pagada, y no la siguiente.
              setCual(vez.dia);
              setHoja('pagar');
            }}
            alSaltar={(si) => {
              // Al decir que no hubo se sigue viendo esa, con cómo deshacerlo.
              setCual(vez.dia);
              saltar([vez], si);
            }}
          />
        ) : vez === null ? (
          <Superficie>
            <Texto tono="secundario">{t('finanzas.pagos.uno.noHayMas')}</Texto>
          </Superficie>
        ) : null}

        {lasDemas.length === 0 || fijo.enPausa ? null : (
          <Seccion
            titulo={t('finanzas.pagos.uno.otrasDeAntes')}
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

        <ComoEs fijo={fijo} media={fijo.varia ? media : null} />

        {historia === null || historia.pasadas.length === 0 ? null : (
          <LasPasadas
            titulo={t(
              esPago ? 'finanzas.pagos.uno.vecesDePago' : 'finanzas.pagos.uno.vecesDeIngreso',
            )}
            {...(media === null || !fijo.varia
              ? {}
              : {
                  descripcion: t('finanzas.pagos.uno.deMedia', {
                    valor: dinero(media, fijo.moneda),
                  }),
                })}
            veces={historia.pasadas}
            alElegir={setCual}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

/** Lo que se dijo de él al apuntarlo. */
function ComoEs({ fijo, media }: { readonly fijo: Fijo; readonly media: number | null }) {
  const { t } = useTranslation();
  const { ir, afuera } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCuenta, deCategoria } = useNombres();
  const personas = usePersonas().data?.todos;
  const { valor, varia, moneda, cuenta, categoria, dar, cuando, persona, nota, de, que } = fijo;
  const laPersona = personas?.find(({ nombre }) => nombre === persona);
  const deDonde = deCuenta(cuenta);
  const { aviso, hora } = cuando;
  return (
    <Seccion titulo={t('finanzas.pagos.uno.comoEs')}>
      <GrupoFilas>
        <Fila
          titulo={t('finanzas.pagos.uno.valor')}
          {...(varia ? { detalle: t('finanzas.pagos.uno.varia') } : {})}
          valor={valor === null ? t('finanzas.pagos.fila.sinSaber') : dinero(valor, moneda)}
        />
        {/* Si lo pagado se ha ido a otra cifra, la apuntada ya no sirve para hacer cuentas. */}
        {media !== null && valor !== null && Math.abs(media - valor) > valor * 0.1 ? (
          <Fila
            icono="editar"
            iconoSuelto
            titulo={t('finanzas.pagos.uno.ponerLaMedia', { valor: dinero(media, moneda) })}
            alPulsar={() => ir({ nombre: 'escribir', clave: claveDe('fijo', { id: fijo.id }) })}
          />
        ) : null}
        {de === 'pago' ? (
          <Fila titulo={t('finanzas.pagos.uno.clase')} valor={t(`finanzas.clasesDePago.${que}`)} />
        ) : null}
        {categoria === null ? null : (
          <Fila
            titulo={t('finanzas.elegir.categoria')}
            valor={dar === null ? deCategoria(categoria) : t(`finanzas.destinos.${dar}`)}
            alPulsar={() => ir({ nombre: 'movimientos', filtro: { categoria } })}
          />
        )}
        {deDonde === null || cuenta === null ? null : (
          <Fila
            titulo={t(
              de === 'pago' ? 'finanzas.pagos.uno.deQueCuenta' : 'finanzas.pagos.uno.aQueCuenta',
            )}
            valor={deDonde}
            alPulsar={() => ir({ nombre: 'cuenta', id: cuenta })}
          />
        )}
        <Fila
          titulo={t('finanzas.pagos.uno.aviso')}
          valor={
            aviso === null
              ? t('finanzas.cuando.sinAviso')
              : t('finanzas.pagos.uno.avisoALas', {
                  cuando: aviso === 0 ? t('finanzas.cuando.eseDia') : antelacionLegible(t, aviso),
                  hora,
                })
          }
        />
        {persona === '' ? null : (
          <Fila
            titulo={t('finanzas.pagos.uno.persona')}
            valor={persona}
            {...(laPersona === undefined
              ? {}
              : { alPulsar: () => afuera({ a: 'persona', id: laPersona.id }) })}
          />
        )}
      </GrupoFilas>
      {nota === '' ? null : (
        <Superficie>
          <Texto>{nota}</Texto>
        </Superficie>
      )}
    </Seccion>
  );
}
