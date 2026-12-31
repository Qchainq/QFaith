// Lo que no hace falta para apuntarlo: con quién, etiquetas, el recibo, una nota, y si se repite.
//
// Está plegado mientras no haya nada dentro. Quien va con prisa no lo ve, y quien lo quiere lo tiene
// a un toque.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { useNombresConocidos } from '@modules/personas/hooks/usePersonas';
import { Boton } from '@shared/components/Boton';
import { CampoDeNombres } from '@shared/components/CampoDeNombres';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { useTema } from '@shared/theme/ProveedorTema';

import type { AvisoDePago } from '../../hooks/useAvisoDePago';
import { LARGO_DE_LA_NOTA } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { monedaQueManda, type FormularioMovimiento } from '../../use-cases/formularioMovimiento';
import { puedeRepetirse } from '../../use-cases/movimientoEscrito';
import { loQueSeFiltra } from '../../use-cases/verMovimientos';
import { CuandoToca } from '../CuandoToca';
import { ElegirMoneda } from '../pagos/ElegirMoneda';

export interface PropsMasDetalles {
  readonly valores: FormularioMovimiento;
  readonly alCambiar: (cambio: Partial<FormularioMovimiento>) => void;
  /** Las fotos y los archivos. */
  readonly recibo: ReactNode;
  readonly aviso: AvisoDePago;
  /** Uno que ya estaba se hace fijo desde su pantalla: aquí no se sabría si es otro. */
  readonly esNuevo: boolean;
}

export function MasDetalles({ valores, alCambiar, recibo, aviso, esNuevo }: PropsMasDetalles) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, monedas } = useEnFinanzas();
  const conocidos = useNombresConocidos();
  const usadas = useMemo(() => loQueSeFiltra(finanzas.movimientos).etiquetas, [finanzas]);
  const { tipo, etiquetas, persona, nota, repite, cuando, ahorroId, moneda } = valores;
  // Pagar algo con lo que se había apartado para ello: no cuenta contra el presupuesto.
  const conAhorro = finanzas.ahorros.filter(
    ({ id, cerrado }) => id === ahorroId || (!cerrado && (libro.ahorros.get(id) ?? 0) > 0),
  );

  const hayAlgo = [etiquetas, persona, nota].some((algo) => algo !== '') || ahorroId !== null;
  const [abierto, setAbierto] = useState(hayAlgo || valores.conAdjuntos || repite || !esNuevo);
  if (!abierto) {
    return (
      <Boton
        variante="secundario"
        icono="desplegar"
        etiqueta={t('finanzas.movimientos.escribir.masDetalles')}
        onPress={() => {
          Keyboard.dismiss();
          setAbierto(true);
        }}
      />
    );
  }

  return (
    <View style={{ gap: espaciado.ml }}>
      {recibo}
      <CampoDeNombres
        etiqueta={t('finanzas.movimientos.escribir.persona')}
        opcional
        anadir={t('oracion.persona')}
        campo={t('oracion.nombreDePersona')}
        quitar={(nombre) => t('oracion.quitarPersona', { nombre })}
        conocidos={conocidos}
        valor={persona}
        alCambiar={(linea) => alCambiar({ persona: linea })}
      />
      <CampoDeNombres
        etiqueta={t('finanzas.movimientos.escribir.etiquetas')}
        opcional
        anadir={t('finanzas.movimientos.escribir.etiqueta')}
        campo={t('finanzas.movimientos.escribir.nuevaEtiqueta')}
        quitar={(nombre) => t('finanzas.movimientos.escribir.quitarEtiqueta', { nombre })}
        conocidos={usadas}
        valor={etiquetas}
        alCambiar={(linea) => alCambiar({ etiquetas: linea })}
      />
      <CampoTexto
        etiqueta={t('finanzas.movimientos.escribir.nota')}
        opcional
        value={nota}
        onChangeText={(escrita) => alCambiar({ nota: escrita })}
        maxLength={LARGO_DE_LA_NOTA}
        multiline
        lineas={2}
        autoCapitalize="sentences"
      />
      {tipo === 'gasto' && conAhorro.length > 0 ? (
        <Opciones<string | null>
          titulo={t('finanzas.movimientos.escribir.conLoApartado')}
          opcional
          opciones={[
            { valor: null, etiqueta: t('finanzas.movimientos.escribir.conNada') },
            ...conAhorro.map(({ id, nombre }) => ({ valor: id, etiqueta: nombre })),
          ]}
          valor={ahorroId}
          alElegir={(id) => alCambiar({ ahorroId: id })}
        />
      ) : null}
      {monedas.length === 1 && monedaQueManda(valores, finanzas) === undefined ? (
        <ElegirMoneda valor={moneda} alElegir={(otra) => alCambiar({ moneda: otra })} />
      ) : null}
      {esNuevo && puedeRepetirse(valores) ? (
        <Superficie separacion="md">
          <Interruptor
            icono="repetir"
            etiqueta={t('finanzas.movimientos.escribir.seRepite')}
            detalle={t('finanzas.movimientos.escribir.seRepiteDetalle')}
            valor={repite}
            alCambiar={(si) => alCambiar({ repite: si })}
          />
          {repite ? (
            <CuandoToca
              siempreVuelve
              etiqueta={t('finanzas.movimientos.escribir.primeraVez')}
              cuando={cuando}
              alCambiar={(nuevo) => alCambiar({ cuando: nuevo })}
              aviso={aviso}
            />
          ) : null}
        </Superficie>
      ) : null}
    </View>
  );
}
