// Un movimiento entero: qué fue, de dónde salió, su comprobante y cómo ha ido cambiando.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useAdjuntosDelFormulario } from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { Cifra } from '../../components/Cifra';
import { DatosDelMovimiento } from '../../components/movimientos/DatosDelMovimiento';
import { HistorialDeCambios } from '../../components/movimientos/HistorialDeCambios';
import { HojaDeEliminar } from '../../components/pagos/HojaDeEliminar';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useUnirAVez } from '../../hooks/useFinanzas';
import { useNombres } from '../../hooks/useNombres';
import { claveDe } from '../../models/clave';
import type { Movimiento } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { enLasCuentas, estaCuadrado } from '../../use-cases/libro';
import { puedeRepetirse } from '../../use-cases/movimientoEscrito';
import { vezCercana } from '../../use-cases/vezCercana';

export function PantallaMovimiento({ id }: { readonly id: string }) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const movimiento = finanzas.movimientos.find((uno) => uno.id === id);
  return movimiento === undefined ? (
    <YaNoEsta titulo={t('finanzas.movimientos.titulo')} icono="finanzas" />
  ) : (
    <Dentro movimiento={movimiento} />
  );
}

function Dentro({ movimiento }: { readonly movimiento: Movimiento }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, hoy, ir, volver, sitioDe } = useEnFinanzas();
  const { deMovimiento, queEs } = useNombres();
  const { enFrase } = useDiaDicho();
  const unir = useUnirAVez();
  const { error, enMarcha, intentar } = useIntento();
  const { id, tipo, valor, moneda, nota, etiquetas, origen } = movimiento;
  const { seccion, encima } = useAdjuntosDelFormulario('finance', id);
  const [preguntando, setPreguntando] = useState(false);

  const conCuenta = enLasCuentas(movimiento).length > 0;
  const cuadrado = estaCuadrado(movimiento, finanzas.cuentas);
  // Se apuntó suelto y un pago sigue pendiente: si es ese, se unen y deja de salir por pagar.
  const vez = useMemo(
    () => (origen === null ? vezCercana(movimiento, finanzas, libro, hoy) : null),
    [origen, movimiento, finanzas, libro, hoy],
  );
  const titulo = deMovimiento(movimiento);
  const otroIgual = (que: 'movimiento' | 'fijo'): void =>
    ir({ nombre: 'escribir', clave: claveDe(que, { como: 'igual', sobre: id }) });

  return (
    <PantallaBase
      titulo={titulo}
      {...(queEs(movimiento) === titulo ? {} : { descripcion: queEs(movimiento) })}
      alVolver={volver}
      fallo={error}
      botones={[
        {
          icono: 'editar',
          etiqueta: t('finanzas.movimientos.escribir.cambiar'),
          alPulsar: () => ir({ nombre: 'escribir', clave: claveDe('movimiento', { id }) }),
        },
      ]}
      menu={[
        {
          icono: 'papelera',
          etiqueta: t('finanzas.movimientos.uno.eliminar'),
          destructivo: true,
          alPulsar: () => setPreguntando(true),
        },
      ]}
      encima={encima}
      pie={
        preguntando ? (
          <HojaDeEliminar
            id={id}
            titulo={t('finanzas.movimientos.uno.eliminarPregunta')}
            detalle={[
              t('finanzas.movimientos.uno.eliminarDetalle'),
              ...(origen === null ? [] : [t('finanzas.movimientos.uno.volveraPendiente')]),
            ].join(' ')}
            alCerrar={() => setPreguntando(false)}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="lg" sitio={sitioDe('movimiento')}>
        <Superficie separacion="sm">
          <Texto nivel="nota" tono="secundario">
            {t(`finanzas.tipos.${tipo}`)}
          </Texto>
          <Cifra
            valor={valor}
            moneda={moneda}
            conSigno={tipo === 'ingreso' || tipo === 'ajuste'}
            nivel="tituloPrincipal"
            serif
          />
          <Insignia
            texto={t(`finanzas.movimientos.uno.${cuadrado ? 'cuadrado' : 'apuntado'}`)}
            tinte={cuadrado ? 'oliva' : 'neutro'}
          />
          <Texto nivel="pie" tono="secundario">
            {t(
              `finanzas.movimientos.uno.${
                cuadrado ? 'cuadradoExplica' : conCuenta ? 'apuntadoExplica' : 'sinCuentaExplica'
              }`,
            )}
          </Texto>
        </Superficie>

        {vez === null ? null : (
          <Aviso
            icono="repetir"
            tinte="oliva"
            texto={t('finanzas.movimientos.uno.pareceVez', {
              nombre: vez.compromiso.nombre,
              dia: enFrase(vez.dia),
            })}
          >
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('finanzas.movimientos.vez.si')}
              cargando={enMarcha}
              onPress={() => void intentar(() => unir.mutateAsync({ id, vez }), 'errores.cambio')}
            />
          </Aviso>
        )}

        <DatosDelMovimiento movimiento={movimiento} />

        {etiquetas.length === 0 ? null : (
          <View style={{ gap: espaciado.sm }}>
            <Rotulo texto={t('finanzas.movimientos.escribir.etiquetas')} />
            <Fichas>
              {etiquetas.map((etiqueta) => (
                <Ficha
                  key={etiqueta}
                  accion
                  icono="etiqueta"
                  etiqueta={etiqueta}
                  alPulsar={() => ir({ nombre: 'movimientos', filtro: { etiqueta } })}
                />
              ))}
            </Fichas>
          </View>
        )}
        {nota === '' ? null : (
          <Seccion titulo={t('finanzas.movimientos.escribir.nota')}>
            <Texto>{nota}</Texto>
          </Seccion>
        )}
        <Seccion titulo={t('finanzas.movimientos.uno.comprobante')}>{seccion}</Seccion>

        {tipo === 'ajuste' ? null : (
          <View style={{ gap: espaciado.sm + 2 }}>
            <Boton
              variante="secundario"
              icono="anadir"
              etiqueta={t('finanzas.movimientos.uno.repetir')}
              onPress={() => otroIgual('movimiento')}
            />
            {puedeRepetirse(movimiento) && origen === null ? (
              <Boton
                variante="secundario"
                icono="repetir"
                etiqueta={t('finanzas.movimientos.uno.hacerFijo')}
                onPress={() => otroIgual('fijo')}
              />
            ) : null}
          </View>
        )}
        <HistorialDeCambios movimiento={movimiento} />
      </Desplazable>
    </PantallaBase>
  );
}
