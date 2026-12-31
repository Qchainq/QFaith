// Tener a alguien más presente y las notas protegidas tal como se ven, para las pruebas que miran
// todas las pantallas.
import { EscribirNota } from '../components/EscribirNota';
import type { PropsVista } from '../screens/vista';
import { VistaAtencion } from '../screens/vistas/VistaAtencion';
import { VistaNotas } from '../screens/vistas/VistaNotas';

const nada = () => undefined;
const HOY = '2026-12-29';

const VISTA: PropsVista = {
  persona: { id: 'marta', nombre: 'Marta' },
  hoy: HOY,
  agenda: null,
  alAbrir: nada,
  alVolver: nada,
  alLeer: nada,
  alTocar: nada,
};

export const PANTALLAS_DE_CUIDAR = [
  ['Tener a alguien más presente', () => <VistaAtencion {...VISTA} />],
  ['Las notas protegidas', () => <VistaNotas {...VISTA} />],
  [
    'Una nota protegida nueva',
    () => <EscribirNota nombre="Marta" hoy={HOY} alGuardar={async () => nada()} alVolver={nada} />,
  ],
  [
    'Una nota protegida por repasar, con algo que puede ser grave',
    () => (
      <EscribirNota
        nombre="Marta"
        hoy={HOY}
        nota={{
          dia: '2026-09-20',
          repasar: '2026-12-20',
          texto: 'Dice que a veces no quiere vivir',
          consentimiento: 'mePidio',
        }}
        alGuardar={async () => nada()}
        alEliminar={async () => nada()}
        alVolver={nada}
      />
    ),
  ],
] as const;
