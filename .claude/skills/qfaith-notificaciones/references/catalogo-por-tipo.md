# Catálogo de notificaciones por tipo

Detalle del [Documento 13](../../../../docs/master-prompt/13-notificaciones-y-tareas-fondo.md).

## Los doce tipos

1. Recordatorios de hábitos
2. Recordatorios de oración
3. Planes de lectura
4. Devocional diario
5. Revisión de sermón
6. Eventos de iglesia
7. Cursos y grupos
8. Sincronización o respaldo
9. Seguridad de cuenta
10. Suscripción y facturación
11. Modo crisis, únicamente bajo condiciones estrictas
12. Actualizaciones importantes de la aplicación

## Hábitos

Cada hábito define: días, hora, ventana horaria, repetición, zona horaria,
sonido, vibración, posponer, omitir hoy.

**Acciones desde la notificación:** marcar como completado, posponer, abrir
hábito, omitir hoy.

Por defecto **un recordatorio diario**. El usuario puede ampliar la frecuencia
dentro de límites seguros, nunca hasta un nivel abusivo.

## Oración

Cada petición puede tener: hora específica, días seleccionados, frecuencia
semanal, fecha especial, recordatorio único, periodo temporal.

La notificación **no muestra el texto privado** salvo que el usuario habilite
expresamente la vista previa. Texto por defecto: «Tienes una oración
programada.»

## Devocional diario

Opciones: mañana, tarde, noche, hora personalizada, sin recordatorio.

No enviar múltiples avisos por el mismo devocional. Si el usuario no lo abre,
no insistir automáticamente más de una vez salvo que él lo configure.

## Planes de lectura

Pueden indicar: lectura disponible, día del plan, tiempo estimado.

**No mostrar mensajes punitivos por atraso.** La lógica debe permitir pausar el
plan, reprogramar, recuperar días, continuar sin reiniciar y adaptar el
calendario.

Hoy avisa cada plan que tenga hora, los días en que se lee y todavía no se ha leído
(`recordatoriosDeLectura.ts`). Nunca con el pasaje ni con el nombre del plan.

## Revisión de sermón

Recordatorios opcionales: al día siguiente, a mitad de semana, antes del
siguiente culto, fecha personalizada.

Ejemplo: «Revisa la aplicación práctica que guardaste esta semana.»

Nunca incluir el contenido privado de la nota en la pantalla bloqueada.

## Eventos de iglesia

Por: inscripción confirmada, cambio de horario, cambio de lugar, cancelación,
inicio próximo, nuevo material.

El usuario puede desactivarlas por iglesia, grupo o evento. Sin anuncios
masivos sin límite.

Las iglesias deben respetar consentimiento, frecuencia, horario de silencio y
preferencias del usuario.

## Seguridad

Enviar cuando ocurra: inicio de sesión desde dispositivo nuevo, revocación de
dispositivo, cambio de correo, cambio de contraseña, modificación de
recuperación, fallo repetido de desbloqueo, desactivación del respaldo, riesgo
de pérdida de datos, acceso sospechoso.

Claras y accionables. Ejemplo: «Se inició sesión en un nuevo dispositivo.
Revisa la actividad.»

## Respaldo y sincronización

Notificar **solo** cuando: el respaldo lleva mucho tiempo detenido, no hay
clave de recuperación configurada, hay un conflicto que requiere decisión, un
dispositivo lleva demasiado tiempo sin sincronizar, hay un error persistente, o
se completó una restauración.

**No notificar cada sincronización exitosa.** Mostrar el éxito dentro de la app
de forma discreta.

## Suscripción

Permitidas para: compra confirmada, renovación próxima cuando la normativa lo
exija, pago rechazado, cambio de plan, cancelación, fin de prueba, restauración
de compra.

**Nunca usar notificaciones de pago para presionar espiritualmente.** Prohibido
comunicar «Paga para crecer en tu fe» o «Tu relación con Dios merece Premium».

## Promocionales

Desactivadas por defecto. Solo con consentimiento explícito. Desactivables sin
afectar a las operativas.

**Nunca segmentar por** ansiedad, oraciones, confesiones, crisis, diario,
estado espiritual, situación familiar ni dificultades económicas.

## Modo crisis

Máximo cuidado. No enviar mensajes automáticos que puedan agravar la
situación. No mostrar detalles en pantalla bloqueada. No crear seguimiento
invasivo sin consentimiento.

Cuando el usuario activa una acción de ayuda: facilitar contacto autorizado,
mostrar recursos relevantes, permitir recordatorios de seguridad elegidos por
él, **no fingir supervisión humana permanente**.

Ver `qfaith-ia` para el protocolo completo.

## Resumen diario y semanal

**Diario** (opcional): agrupa hábitos, lectura, oraciones, eventos y acciones de
sermón en una sola notificación. Ejemplo: «Tienes 3 actividades personales para
hoy.» Nunca detalles sensibles.

**Semanal** (opcional): ritmo semanal, hábitos completados, planes activos,
memoriales agregados, próximos eventos.

Nunca comparaciones con otros usuarios. Nunca calificaciones espirituales.
Nunca afirmar que alguien es mejor o peor cristiano.

## Posponer

Opciones recomendadas: 10 min · 30 min · 1 h · esta tarde · mañana · fecha
personalizada. El usuario puede definir sus favoritas.

## Menores de edad

Configuración de privacidad reforzada. Evitar notificaciones sensibles en
pantalla bloqueada. Sin marketing personalizado. No compartir información con
padres o iglesia sin base legal y consentimiento apropiado, salvo obligaciones
legales reales.
