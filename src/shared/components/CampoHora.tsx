// Escribir una hora como se lee en el teléfono de cada persona.
//
// Con el reloj de veinticuatro se escribe «17:30». Con el de doce, «5:30» y a su lado
// si es de la mañana o de la tarde: ver «5:30 p. m.» en toda la aplicación y que al
// cambiarla hubiera que escribir «17:30» acababa en una cita de madrugada.
//
// Hacia fuera siempre va en la de veinticuatro, que es como se guarda.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { conDocena } from '@shared/i18n/horas';
import { aHora, aMinutoDelDia, leerHora } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCampoHora {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** `HH:MM`, o lo que se lleve escrito si todavía no es una hora. */
  readonly valor: string;
  readonly opcional?: boolean;
  /** Debajo, cómo se escribe. En el segundo de una pareja sobra. */
  readonly conAyuda?: boolean;
  readonly alCambiar: (hora: string) => void;
}

const MEDIO_DIA = 12 * 60;

const enMinutos = (escrita: string): number | null => {
  const hora = leerHora(escrita);
  return hora === null ? null : aMinutoDelDia(hora);
};

const esDeTarde = (valor: string): boolean => (enMinutos(valor) ?? 0) >= MEDIO_DIA;

/** «17:30» como «5:30». Lo que no es una hora se queda como está. */
function enDocena(valor: string): string {
  const minutos = enMinutos(valor);
  if (minutos === null) return valor;
  const hora = Math.floor(minutos / 60) % 12;
  return `${hora === 0 ? 12 : hora}:${String(minutos % 60).padStart(2, '0')}`;
}

/** Lo escrito, en la de veinticuatro. «17:30» solo puede ser de la tarde, lo diga o no. */
function enVeinticuatro(escrito: string, tarde: boolean): string {
  const minutos = enMinutos(escrito);
  if (minutos === null) return escrito;
  if (minutos < 60 || minutos >= MEDIO_DIA + 60) return aHora(minutos);
  return aHora((minutos % MEDIO_DIA) + (tarde ? MEDIO_DIA : 0));
}

export function CampoHora({
  etiqueta,
  valor,
  opcional = false,
  conAyuda = false,
  alCambiar,
}: PropsCampoHora) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const deDoce = conDocena();
  // Lo que se teclea no se puede reescribir a cada letra: «1» no es todavía «1:00».
  const [tecleado, setTecleado] = useState({ valor, escrito: enDocena(valor), tarde: false });
  // Si la hora ha cambiado desde fuera, manda la de fuera.
  const { escrito, tarde: elegida } =
    tecleado.valor === valor ? tecleado : { escrito: enDocena(valor), tarde: false };
  const tarde = enMinutos(valor) === null ? elegida : esDeTarde(valor);

  const poner = (loEscrito: string, deTarde: boolean): void => {
    const nuevo = enVeinticuatro(loEscrito, deTarde);
    setTecleado({ valor: nuevo, escrito: loEscrito, tarde: deTarde });
    if (nuevo !== valor) alCambiar(nuevo);
  };

  const comun = {
    etiqueta,
    opcional,
    keyboardType: 'numbers-and-punctuation',
    maxLength: 5,
  } as const;
  if (!deDoce) {
    return (
      <CampoTexto
        {...comun}
        {...(conAyuda ? { ayuda: t('hora.ayuda') } : {})}
        value={valor}
        onChangeText={alCambiar}
      />
    );
  }

  const parte = (deTarde: boolean): string => t(deTarde ? 'hora.pm' : 'hora.am');
  return (
    <CampoTexto
      {...comun}
      {...(conAyuda ? { ayuda: t('hora.ayudaDeDoce') } : {})}
      value={escrito}
      onChangeText={(nuevo) => poner(nuevo, tarde)}
      accesorio={
        <Pulsable
          accessibilityLabel={t('hora.de', { campo: etiqueta, parte: parte(tarde) })}
          accessibilityHint={t('hora.cambiar', { parte: parte(!tarde) })}
          onPress={() => poner(enDocena(escrito), !tarde)}
          estiloInterior={{
            minWidth: AREA_TACTIL_MINIMA,
            minHeight: AREA_TACTIL_MINIMA,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: espaciado.md,
          }}
        >
          <Texto nivel="boton" tono="acento">
            {parte(tarde)}
          </Texto>
        </Pulsable>
      }
    />
  );
}
