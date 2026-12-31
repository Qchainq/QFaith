// «Gasté 45.000 pesos en mercado»: se escribe como se diría y, debajo, lo que se ha entendido.
//
// Nada se guarda sin verlo. Mientras hay una frase, lo demás del formulario no está: con las dos
// cosas a la vez no se sabría cuál vale.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import type { FormularioMovimiento } from '../../use-cases/formularioMovimiento';
import type { LoQueFalta } from '../../use-cases/movimientoEscrito';
import { EsDeDar } from './EsDeDar';

const LARGO = 200;

export interface PropsFraseRapida {
  readonly frase: string;
  readonly alEscribir: (frase: string) => void;
  /** Con lo que la frase dice ya puesto. */
  readonly quedaria: FormularioMovimiento;
  /** Lo que la frase no dice y hace falta. `null` si basta con confirmarlo. */
  readonly falta: LoQueFalta | null;
  readonly guardando: boolean;
  readonly alConfirmar: () => void;
  /** Pasa a los campos, con lo entendido puesto, y con otra categoría si se dice. */
  readonly alCompletar: (categoria?: string) => void;
}

export function FraseRapida({
  frase,
  alEscribir,
  quedaria,
  falta,
  guardando,
  alConfirmar,
  alCompletar,
}: PropsFraseRapida) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const hay = frase.trim() !== '';
  return (
    <View style={{ gap: espaciado.md }}>
      <CampoTexto
        etiqueta={t('finanzas.movimientos.frase.campo')}
        enPildora="idea"
        placeholder={t('finanzas.movimientos.frase.ejemplo')}
        value={frase}
        onChangeText={alEscribir}
        maxLength={LARGO}
        autoCapitalize="sentences"
        returnKeyType="done"
      />
      {hay ? (
        <Superficie separacion="md">
          <LoEntendido quedaria={quedaria} />
          <EsDeDar valores={quedaria} alPasarlo={() => alCompletar('generosidad')} />
          {falta === null ? null : (
            <Texto nivel="nota" tono="secundario">
              {t(`finanzas.movimientos.falta.${falta}`)}
            </Texto>
          )}
          {falta === null ? (
            <Boton
              icono="hecho"
              etiqueta={t('finanzas.movimientos.frase.guardar')}
              cargando={guardando}
              onPress={alConfirmar}
            />
          ) : null}
          <Boton
            variante={falta === null ? 'texto' : 'primario'}
            etiqueta={t(`finanzas.movimientos.frase.${falta === null ? 'cambiar' : 'completar'}`)}
            onPress={() => alCompletar()}
          />
        </Superficie>
      ) : null}
    </View>
  );
}

function LoEntendido({ quedaria }: { readonly quedaria: FormularioMovimiento }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  // Es lo que se acaba de escribir: tiene que verse, también con las cifras tapadas.
  const { aLaVista } = useDinero();
  const { deCategoria, deCuenta, deDeuda, deAhorro } = useNombres();
  const { suelto } = useDiaDicho();
  const { tipo, valor, moneda, categoria, dar, dia, descripcion } = quedaria;
  const deQue =
    tipo === 'gasto' && dar !== null
      ? t(`finanzas.destinos.${dar}`)
      : tipo === 'gasto' || tipo === 'ingreso'
        ? deCategoria(categoria ?? (tipo === 'gasto' ? 'otros' : 'otrosIngresos'))
        : tipo === 'pago' || tipo === 'prestamo'
          ? deDeuda(quedaria.deudaId)
          : tipo === 'aporte' || tipo === 'retiro'
            ? deAhorro(quedaria.ahorroId)
            : null;
  const cuenta = [
    deCuenta(quedaria.cuenta) ?? (tipo === 'gasto' ? deDeuda(quedaria.deudaId) : null),
    tipo === 'traspaso' ? deCuenta(quedaria.cuentaDestino) : null,
  ]
    .filter((una) => una !== null)
    .join(' → ');
  const partes = [t(`finanzas.tipos.${tipo}`), deQue, suelto(dia), cuenta].filter(
    (parte): parte is string => parte !== null && parte !== '',
  );
  return (
    <View accessible accessibilityLiveRegion="polite" style={{ gap: espaciado.xs }}>
      <Texto nivel="nota" tono="secundario">
        {t('finanzas.movimientos.frase.entendi')}
      </Texto>
      {valor === null ? null : (
        <Texto nivel="tituloPrincipal" serif>
          {aLaVista(valor, moneda, { conCodigo: true })}
        </Texto>
      )}
      <Texto>{partes.join(' · ')}</Texto>
      {descripcion === '' ? null : <Texto tono="secundario">{descripcion}</Texto>}
    </View>
  );
}
