// Una línea que lleva a otra pantalla o hace algo, dentro de un `GrupoFilas`.
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Renglon, type PropsRenglon } from '@shared/components/Renglon';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsFila extends PropsRenglon {
  readonly alPulsar: () => void;
  readonly deshabilitada?: boolean;
}

export function Fila({ alPulsar, deshabilitada = false, ...renglon }: PropsFila) {
  const tema = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={deshabilitada}
      accessibilityLabel={renglon.titulo}
      accessibilityState={{ disabled: deshabilitada }}
      // Un nombre que se tapa al leerlo entero no ayuda: el detalle va aparte.
      {...(renglon.detalle === undefined ? {} : { accessibilityHint: renglon.detalle })}
      estiloInterior={{ opacity: deshabilitada ? 0.5 : 1 }}
    >
      <Renglon
        {...renglon}
        fin={renglon.fin ?? <Icono nombre="seguir" color={tema.colores.textoTenue} tamano={20} />}
      />
    </Pulsable>
  );
}
