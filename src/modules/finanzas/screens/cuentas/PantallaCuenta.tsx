// Una cuenta por dentro: cuánto hay, cuándo se comparó con lo de verdad, y lo que la ha movido.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pareja } from '@shared/components/Pareja';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaYMesCorto } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { Cifra } from '../../components/Cifra';
import { CuadresDeLaCuenta } from '../../components/cuentas/CuadresDeLaCuenta';
import { FilaDeMovimiento } from '../../components/FilaDeMovimiento';
import { HojaDeEliminar } from '../../components/pagos/HojaDeEliminar';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useDinero } from '../../hooks/useDinero';
import { useCerrarCuenta } from '../../hooks/useFinanzas';
import { claveDe } from '../../models/clave';
import type { Cuenta } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { apartadoEn, losDeLaCuenta } from '../../use-cases/lasCuentas';

/** Los demás están en la lista, con su buscador. */
const A_LA_VISTA = 12;

export function PantallaCuenta({ id }: { readonly id: string }) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const cuenta = finanzas.cuentas.find((una) => una.id === id);
  return cuenta === undefined ? (
    <YaNoEsta titulo={t('finanzas.cuentas.titulo')} icono="banco" />
  ) : (
    <Dentro cuenta={cuenta} />
  );
}

function Dentro({ cuenta }: { readonly cuenta: Cuenta }) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, ir, volver, sitioDe } = useEnFinanzas();
  const { dinero } = useDinero();
  const cerrar = useCerrarCuenta();
  const { error, enMarcha, intentar } = useIntento();
  const [preguntando, setPreguntando] = useState(false);

  const { id, nombre, tipo, moneda, cerrada, inicial, desde, nota } = cuenta;
  const saldo = libro.cuentas.get(id) ?? 0;
  const { suyos, deAntes } = losDeLaCuenta(finanzas.movimientos, cuenta);
  const paraAhorros = tipo === 'ahorros' ? [] : apartadoEn(finanzas, libro, id);
  const conOtra = finanzas.cuentas.some((otra) => otra.id !== id && !otra.cerrada);
  const apuntar = (como: 'gasto' | 'ingreso' | 'traspaso'): void =>
    ir({ nombre: 'escribir', clave: claveDe('movimiento', { como, sobre: id }) });

  const menu: readonly AccionDeMenu[] = [
    {
      icono: 'editar',
      etiqueta: t('finanzas.cuentas.una.cambiar'),
      alPulsar: () => ir({ nombre: 'escribir', clave: claveDe('cuenta', { id }) }),
    },
    {
      icono: 'archivar',
      etiqueta: t(`finanzas.cuentas.una.${cerrada ? 'reabrir' : 'cerrar'}`),
      alPulsar: () =>
        void intentar(() => cerrar.mutateAsync({ id, cerrada: !cerrada }), 'errores.cambio'),
    },
    {
      icono: 'papelera',
      etiqueta: t('finanzas.cuentas.una.eliminar'),
      destructivo: true,
      alPulsar: () => setPreguntando(true),
    },
  ];

  return (
    <PantallaBase
      titulo={nombre}
      descripcion={t(`finanzas.tiposDeCuenta.${tipo}`)}
      alVolver={volver}
      fallo={error}
      menu={menu}
      pie={
        preguntando ? (
          <HojaDeEliminar
            id={id}
            titulo={t('finanzas.cuentas.una.eliminarPregunta')}
            detalle={
              suyos.length === 0
                ? t('finanzas.cuentas.una.eliminarSinNada')
                : t('finanzas.cuentas.una.eliminarDetalle', { count: suyos.length })
            }
            alCerrar={() => setPreguntando(false)}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="lg" sitio={sitioDe('cuenta')}>
        <Superficie separacion="xs">
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.cuentas.una.saldo')}
          </Texto>
          <Cifra valor={saldo} moneda={moneda} nivel="tituloPrincipal" serif />
          {paraAhorros.length === 0 ? null : (
            <Texto nivel="nota" tono="secundario">
              {t('finanzas.cuentas.una.apartado', {
                cuanto: dinero(
                  paraAhorros.reduce((total, { cuanto }) => total + cuanto, 0),
                  moneda,
                ),
                para: paraAhorros.map((uno) => uno.nombre).join(', '),
              })}
            </Texto>
          )}
          <CuadresDeLaCuenta cuenta={cuenta} />
        </Superficie>

        {cerrada ? (
          <Aviso texto={t('finanzas.cuentas.una.cerrada')}>
            <Boton
              variante="secundario"
              compacto
              etiqueta={t('finanzas.cuentas.una.reabrir')}
              cargando={enMarcha}
              onPress={() =>
                void intentar(() => cerrar.mutateAsync({ id, cerrada: false }), 'errores.cambio')
              }
            />
          </Aviso>
        ) : (
          <View style={{ gap: espaciado.sm + 2 }}>
            <Pareja>
              <Boton
                icono="sale"
                etiqueta={t('finanzas.tipos.gasto')}
                onPress={() => apuntar('gasto')}
              />
              <Boton
                variante="secundario"
                icono="entra"
                etiqueta={t('finanzas.tipos.ingreso')}
                onPress={() => apuntar('ingreso')}
              />
            </Pareja>
            {conOtra ? (
              <Boton
                variante="secundario"
                icono="traspaso"
                etiqueta={t('finanzas.cuentas.una.traspasar')}
                onPress={() => apuntar('traspaso')}
              />
            ) : null}
          </View>
        )}

        <Seccion
          titulo={t('finanzas.cuentas.una.movimientos')}
          {...(suyos.length > A_LA_VISTA
            ? {
                accion: {
                  etiqueta: t('finanzas.cuentas.una.verTodos'),
                  alPulsar: () => ir({ nombre: 'movimientos', filtro: { cuenta: id } }),
                },
              }
            : {})}
        >
          {suyos.length === 0 ? (
            <Texto tono="secundario">{t('finanzas.cuentas.una.sinMovimientos')}</Texto>
          ) : (
            <GrupoFilas>
              {suyos.slice(0, A_LA_VISTA).map((uno) => (
                <FilaDeMovimiento
                  key={uno.id}
                  movimiento={uno}
                  enCuenta={id}
                  dia={diaYMesCorto(uno.dia, i18n.language)}
                />
              ))}
            </GrupoFilas>
          )}
          <Texto nivel="pie" tono="secundario">
            {t('finanzas.cuentas.una.empezo', {
              cuanto: dinero(inicial, moneda),
              dia: diaYMesCorto(desde, i18n.language),
            })}
            {deAntes === 0 ? '' : ` ${t('finanzas.cuentas.una.deAntes', { count: deAntes })}`}
          </Texto>
        </Seccion>

        {nota === '' ? null : (
          <Seccion titulo={t('finanzas.cuentas.una.nota')}>
            <Texto>{nota}</Texto>
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
