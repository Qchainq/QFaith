// Onboarding: las seis pantallas del Documento 10.
//
// El contenido está en datos y no repetido en seis componentes, de modo que
// cambiar el orden o el texto de un paso no obliga a tocar la interfaz.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import type { NombreIcono } from '@shared/components/Icono';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

interface PasoOnboarding {
  readonly clave: string;
  readonly claveTitulo: string;
  readonly claveTexto: string;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}

/** Orden exacto del Documento 10. */
const PASOS: readonly PasoOnboarding[] = [
  {
    clave: 'bienvenida',
    claveTitulo: 'onboarding.bienvenidaTitulo',
    claveTexto: 'onboarding.bienvenidaTexto',
    icono: 'biblia',
    tinte: 'dorado',
  },
  {
    clave: 'privacidad',
    claveTitulo: 'onboarding.privacidadTitulo',
    claveTexto: 'onboarding.privacidadTexto',
    icono: 'seguridad',
    tinte: 'acento',
  },
  {
    clave: 'habitos',
    claveTitulo: 'onboarding.habitosTitulo',
    claveTexto: 'onboarding.habitosTexto',
    icono: 'habitos',
    tinte: 'oliva',
  },
  {
    clave: 'ia',
    claveTitulo: 'onboarding.iaTitulo',
    claveTexto: 'onboarding.iaTexto',
    icono: 'ia',
    tinte: 'acento',
  },
  {
    clave: 'iglesia',
    claveTitulo: 'onboarding.iglesiaTitulo',
    claveTexto: 'onboarding.iglesiaTexto',
    icono: 'iglesia',
    tinte: 'dorado',
  },
  {
    clave: 'cuenta',
    claveTitulo: 'onboarding.crearCuentaTitulo',
    claveTexto: 'onboarding.crearCuentaTexto',
    icono: 'diario',
    tinte: 'acento',
  },
];

export interface PropsPantallaOnboarding {
  readonly alTerminar: () => void;
}

export function PantallaOnboarding({ alTerminar }: PropsPantallaOnboarding) {
  const { t } = useTranslation();
  const tema = useTema();
  const [indice, setIndice] = useState(0);

  // En Android, «atrás» es el paso anterior; desde el primero, salir.
  useAtras(() => {
    if (indice === 0) return false;
    setIndice(indice - 1);
    return true;
  });

  const paso = PASOS[indice];
  if (paso === undefined) {
    return null;
  }

  const esUltimo = indice === PASOS.length - 1;

  return (
    <PantallaBase titulo={t(paso.claveTitulo)}>
      <View style={styles.cuerpo}>
        <Texto nivel="texto" tono="secundario">
          {t(paso.claveTexto)}
        </Texto>
        <View style={styles.dibujo}>
          <Ilustracion icono={paso.icono} tinte={paso.tinte} tamano="grande" />
        </View>
      </View>

      <View style={{ gap: tema.espaciado.sm, paddingBottom: tema.espaciado.md }}>
        {/* Indicador de progreso: informa sin gamificar. */}
        <View
          style={styles.progreso}
          // Se marca como elemento accesible para que el lector de pantalla
          // lo anuncie como una unidad con su valor; sin esto, la barra pasa
          // desapercibida y el usuario no sabe cuántos pasos quedan.
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: PASOS.length, now: indice + 1 }}
        >
          {PASOS.map((otro, posicion) => (
            <View
              key={otro.clave}
              style={{
                height: 4,
                flex: 1,
                borderRadius: tema.radios.completo,
                backgroundColor: posicion <= indice ? tema.colores.acento : tema.colores.separador,
              }}
            />
          ))}
        </View>

        <Boton
          etiqueta={esUltimo ? t('autenticacion.crearCuenta') : t('onboarding.siguiente')}
          onPress={() => (esUltimo ? alTerminar() : setIndice(indice + 1))}
        />

        {esUltimo ? null : (
          <Boton etiqueta={t('onboarding.saltar')} variante="texto" onPress={alTerminar} />
        )}
      </View>
    </PantallaBase>
  );
}

const styles = StyleSheet.create({
  cuerpo: { flex: 1 },
  dibujo: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  progreso: { flexDirection: 'row', gap: 6, marginBottom: 8 },
});
