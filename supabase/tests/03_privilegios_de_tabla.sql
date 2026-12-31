-- Privilegios de tabla, por debajo de RLS.
--
-- Las baterías 01 y 02 comprueban que las políticas filtran las filas. Esta
-- comprueba la capa anterior: que los roles ni siquiera tengan concedida la
-- operación. Son cosas distintas y hacen falta las dos.
--
-- Sin esto, un `DELETE` sin política de borrado devuelve «correcto, cero
-- filas» en lugar de «no tienes permiso»: RLS lo filtra y queda un privilegio
-- concedido que nada justifica. Si algún día se añadiera una política de
-- lectura amplia por descuido, ese privilegio pasaría de inofensivo a pérdida
-- de datos.
--
-- Supabase concede ALL sobre las tablas nuevas de `public` a `anon` y
-- `authenticated`, así que revocarlo es una acción explícita, no el estado de
-- partida.

\set ON_ERROR_STOP on

do $$
declare
  v_tabla text;
  v_operacion text;
  v_rol text;
  -- Operaciones que cada rol NO debe tener sobre cada tabla.
  v_prohibido text[][] := array[
    -- El diario solo se borra de forma lógica (invariante 6).
    ['authenticated', 'journal_entries', 'DELETE'],
    -- El perfil no se borra: lo retira el proceso de eliminación de cuenta.
    ['authenticated', 'profiles', 'DELETE'],
    ['authenticated', 'user_settings', 'DELETE'],
    ['authenticated', 'recovery_configurations', 'DELETE'],
    ['authenticated', 'account_deletion_requests', 'DELETE'],
    -- Un dispositivo se retira y un sobre de clave se queda (0032). Si se pudieran
    -- borrar, a quien le robaran una sesión le bastaría un momento para perder lo
    -- escrito en cuanto cambiara de teléfono.
    ['authenticated', 'devices', 'DELETE'],
    ['authenticated', 'user_key_envelopes', 'UPDATE'],
    ['authenticated', 'user_key_envelopes', 'DELETE'],
    -- Se inserta por columnas: ver más abajo.
    ['authenticated', 'user_key_envelopes', 'INSERT'],
    -- Lo que se ha preguntado hoy al asistente lo cuenta la base.
    ['authenticated', 'assistant_usage', 'SELECT'],
    ['authenticated', 'assistant_usage', 'INSERT'],
    ['authenticated', 'assistant_usage', 'UPDATE'],
    ['authenticated', 'assistant_usage', 'DELETE'],
    -- De una respuesta del asistente se avisa con una función, que pone el tope (0036).
    ['authenticated', 'ai_response_reports', 'SELECT'],
    ['authenticated', 'ai_response_reports', 'INSERT'],
    ['authenticated', 'ai_response_reports', 'UPDATE'],
    ['authenticated', 'ai_response_reports', 'DELETE'],
    -- La bitácora la escribe el trigger. Si el usuario pudiera tocarla,
    -- podría falsear revisiones y provocar que otro de sus dispositivos se
    -- saltara cambios.
    ['authenticated', 'sync_change_log', 'INSERT'],
    ['authenticated', 'sync_change_log', 'UPDATE'],
    ['authenticated', 'sync_change_log', 'DELETE'],
    -- Una auditoría que el auditado puede editar no sirve de nada.
    ['authenticated', 'audit_events', 'INSERT'],
    ['authenticated', 'audit_events', 'UPDATE'],
    ['authenticated', 'audit_events', 'DELETE'],
    -- La oración se archiva o se marca respondida; nunca se borra de golpe.
    ['authenticated', 'prayers', 'DELETE'],
    ['authenticated', 'prayer_updates', 'DELETE'],
    ['authenticated', 'habits', 'DELETE'],
    ['authenticated', 'habit_logs', 'DELETE'],
    ['authenticated', 'bible_notes', 'DELETE'],
    -- El texto bíblico lo carga un proceso administrativo. Un cliente que
    -- pudiera escribirlo corrompería la Escritura para todo el mundo.
    ['authenticated', 'bible_verses', 'INSERT'],
    ['authenticated', 'bible_verses', 'UPDATE'],
    ['authenticated', 'bible_verses', 'DELETE'],
    ['authenticated', 'bible_books', 'INSERT'],
    ['authenticated', 'bible_books', 'UPDATE'],
    ['authenticated', 'bible_translations', 'INSERT'],
    ['authenticated', 'bible_translations', 'UPDATE'],
    ['authenticated', 'life_library_items', 'DELETE'],
    ['authenticated', 'ai_conversations', 'DELETE'],
    ['authenticated', 'ai_messages', 'DELETE'],
    -- El memorial es lo último que debería poder borrarse de golpe: alguien
    -- puede retirarlo en un mal día y quererlo de vuelta al siguiente.
    ['authenticated', 'memorials', 'DELETE'],
    -- Iglesia: nada se borra de golpe. Las membresías se marcan, los eventos
    -- se cancelan y las comparticiones se revocan. Un borrado físico dejaría
    -- al otro lado sin forma de saber que algo cambió.
    ['authenticated', 'churches', 'DELETE'],
    -- La iglesia, sus grupos y sus eventos se escriben con las funciones de la 0039,
    -- que miran quién lo pide. Con la tabla, quien lidera cambiaría también el código,
    -- el estado o a qué iglesia pertenece un grupo.
    -- Se lee por columnas (0042): dónde está y cómo se le escribe, solo desde dentro.
    ['authenticated', 'churches', 'SELECT'],
    ['authenticated', 'churches', 'INSERT'],
    ['authenticated', 'churches', 'UPDATE'],
    ['authenticated', 'church_groups', 'INSERT'],
    ['authenticated', 'church_groups', 'UPDATE'],
    ['authenticated', 'church_events', 'INSERT'],
    ['authenticated', 'church_events', 'UPDATE'],
    ['authenticated', 'church_memberships', 'DELETE'],
    ['authenticated', 'church_groups', 'DELETE'],
    ['authenticated', 'group_memberships', 'DELETE'],
    ['authenticated', 'church_events', 'DELETE'],
    ['authenticated', 'event_registrations', 'DELETE'],
    ['authenticated', 'mentor_relationships', 'DELETE'],
    ['authenticated', 'prayer_shares', 'DELETE'],
    -- Se inserta y se retira por columnas (0026). Con la tabla entera se podría
    -- cambiar a quién va una copia después de comprobarlo.
    ['authenticated', 'prayer_shares', 'INSERT'],
    ['authenticated', 'prayer_shares', 'UPDATE'],
    -- Borrar la clave pública de alguien le dejaría sin poder recibir nada.
    ['authenticated', 'user_sharing_keys', 'DELETE'],
    ['authenticated', 'sermons', 'DELETE'],
    -- Las notas del sermón son del usuario: papelera de 30 días, nunca un
    -- DELETE directo (invariante 6).
    ['authenticated', 'sermon_notes', 'DELETE'],
    ['authenticated', 'sermon_actions', 'DELETE'],
    -- Una cita borrada sin querer se recupera de la papelera, como todo.
    ['authenticated', 'agenda_items', 'DELETE'],
    ['authenticated', 'encounters', 'DELETE'],
    ['authenticated', 'people', 'DELETE'],
    ['authenticated', 'teachings', 'DELETE'],
    ['authenticated', 'goals', 'DELETE'],
    ['authenticated', 'agenda_plans', 'DELETE'],
    ['authenticated', 'accompaniment_records', 'DELETE'],
    ['authenticated', 'finance_records', 'DELETE'],
    -- Se escriben y se leen con las funciones de la 0047, que miran quién llama.
    ['authenticated', 'accompaniment_invites', 'SELECT'],
    ['authenticated', 'accompaniment_invites', 'INSERT'],
    ['authenticated', 'accompaniment_invites', 'UPDATE'],
    ['authenticated', 'accompaniment_invites', 'DELETE'],
    ['authenticated', 'accompaniment_sheets', 'SELECT'],
    ['authenticated', 'accompaniment_sheets', 'INSERT'],
    ['authenticated', 'accompaniment_sheets', 'UPDATE'],
    ['authenticated', 'accompaniment_sheets', 'DELETE'],
    -- Las notificaciones las escribe el servidor. Si el cliente pudiera,
    -- cualquiera se fabricaría un aviso de seguridad falso a nombre de otro.
    ['authenticated', 'notifications', 'INSERT'],
    ['authenticated', 'notifications', 'DELETE'],
    ['authenticated', 'spiritual_pulses', 'DELETE'],
    -- La ficha de un archivo se retira a la papelera; el blob del cubo lo
    -- borra la purga, no el cliente.
    ['authenticated', 'private_media', 'DELETE'],
    -- El catálogo de planes lo publica un proceso administrativo, como el
    -- texto bíblico. Un cliente que pudiera escribirlo repartiría contenido
    -- espiritual sin revisar a todo el mundo.
    --
    -- Sin esta comprobación, conceder el privilegio pasaría inadvertido: no
    -- hay política de inserción, así que RLS lo frena igual y el rechazo se
    -- ve idéntico. Queda un privilegio de más esperando a que alguien añada
    -- una política amplia.
    ['authenticated', 'reading_plans', 'INSERT'],
    ['authenticated', 'reading_plans', 'UPDATE'],
    ['authenticated', 'reading_plans', 'DELETE'],
    ['authenticated', 'reading_plan_days', 'INSERT'],
    ['authenticated', 'reading_plan_days', 'UPDATE'],
    ['authenticated', 'reading_plan_days', 'DELETE'],
    ['authenticated', 'user_reading_plans', 'DELETE'],
    ['authenticated', 'reading_progress', 'DELETE'],
    -- Quitar un subrayado por error y no poder recuperar la nota que llevaba
    -- dentro sería una pérdida real: papelera, nunca DELETE.
    ['authenticated', 'bible_highlights', 'DELETE'],
    ['authenticated', 'bible_bookmarks', 'DELETE'],
    -- La suscripción la escribe un proceso de servidor tras validar el recibo.
    -- Si el cliente pudiera, cualquiera se concedería acceso de pago.
    ['authenticated', 'subscriptions', 'INSERT'],
    ['authenticated', 'subscriptions', 'UPDATE'],
    ['authenticated', 'subscriptions', 'DELETE']
  ];
begin
  for i in 1 .. array_length(v_prohibido, 1) loop
    v_rol := v_prohibido[i][1];
    v_tabla := v_prohibido[i][2];
    v_operacion := v_prohibido[i][3];

    if has_table_privilege(v_rol, format('public.%I', v_tabla), v_operacion) then
      raise exception
        '% conserva el privilegio % sobre %. Revócalo: RLS no debe ser la única defensa.',
        v_rol, v_operacion, v_tabla;
    end if;
  end loop;
end
$$;

-- El rol anónimo no alcanza absolutamente nada.
do $$
declare
  v_tabla text;
  v_operacion text;
begin
  for v_tabla in
    select tablename from pg_tables where schemaname = 'public'
  loop
    foreach v_operacion in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
      if has_table_privilege('anon', format('public.%I', v_tabla), v_operacion) then
        raise exception 'anon conserva el privilegio % sobre %.', v_operacion, v_tabla;
      end if;
    end loop;
  end loop;
end
$$;

-- Y sí conserva lo que necesita para funcionar: negarlo todo sería igual de
-- erróneo, solo que el fallo aparecería en tiempo de ejecución.
do $$
declare
  v_tabla text;
  v_operacion text;
  v_necesario text[][] := array[
    ['profiles', 'SELECT'],
    ['journal_entries', 'SELECT'], ['journal_entries', 'INSERT'], ['journal_entries', 'UPDATE'],
    ['sync_change_log', 'SELECT'],
    ['audit_events', 'SELECT'],
    ['devices', 'SELECT'], ['devices', 'INSERT'], ['devices', 'UPDATE'],
    ['user_key_envelopes', 'SELECT'],
    ['sync_conflicts', 'SELECT'], ['sync_conflicts', 'INSERT'], ['sync_conflicts', 'DELETE'],
    ['prayers', 'SELECT'], ['prayers', 'INSERT'], ['prayers', 'UPDATE'],
    ['prayer_updates', 'SELECT'], ['prayer_updates', 'INSERT'], ['prayer_updates', 'UPDATE'],
    ['habits', 'SELECT'], ['habits', 'INSERT'], ['habits', 'UPDATE'],
    ['habit_logs', 'SELECT'], ['habit_logs', 'INSERT'], ['habit_logs', 'UPDATE'],
    ['bible_translations', 'SELECT'], ['bible_books', 'SELECT'], ['bible_verses', 'SELECT'],
    ['bible_notes', 'SELECT'], ['bible_notes', 'INSERT'], ['bible_notes', 'UPDATE'],
    ['life_library_items', 'SELECT'], ['life_library_items', 'INSERT'],
    ['life_library_items', 'UPDATE'],
    ['ai_conversations', 'SELECT'], ['ai_conversations', 'INSERT'],
    ['ai_conversations', 'UPDATE'],
    ['ai_messages', 'SELECT'], ['ai_messages', 'INSERT'], ['ai_messages', 'UPDATE'],
    ['memorials', 'SELECT'], ['memorials', 'INSERT'], ['memorials', 'UPDATE'],
    ['church_memberships', 'SELECT'], ['church_memberships', 'INSERT'],
    ['church_memberships', 'UPDATE'],
    ['church_groups', 'SELECT'],
    ['group_memberships', 'SELECT'], ['group_memberships', 'INSERT'],
    ['group_memberships', 'UPDATE'],
    ['church_events', 'SELECT'],
    ['event_registrations', 'SELECT'], ['event_registrations', 'INSERT'],
    ['event_registrations', 'UPDATE'],
    ['mentor_relationships', 'SELECT'], ['mentor_relationships', 'INSERT'],
    ['mentor_relationships', 'UPDATE'],
    ['prayer_shares', 'SELECT'],
    ['user_sharing_keys', 'SELECT'], ['user_sharing_keys', 'INSERT'],
    ['user_sharing_keys', 'UPDATE'],
    ['sermons', 'SELECT'], ['sermons', 'INSERT'], ['sermons', 'UPDATE'],
    ['sermon_notes', 'SELECT'], ['sermon_notes', 'INSERT'], ['sermon_notes', 'UPDATE'],
    ['sermon_actions', 'SELECT'], ['sermon_actions', 'INSERT'], ['sermon_actions', 'UPDATE'],
    ['agenda_items', 'SELECT'], ['agenda_items', 'INSERT'], ['agenda_items', 'UPDATE'],
    ['encounters', 'SELECT'], ['encounters', 'INSERT'], ['encounters', 'UPDATE'],
    ['people', 'SELECT'], ['people', 'INSERT'], ['people', 'UPDATE'],
    ['teachings', 'SELECT'], ['teachings', 'INSERT'], ['teachings', 'UPDATE'],
    ['goals', 'SELECT'], ['goals', 'INSERT'], ['goals', 'UPDATE'],
    ['agenda_plans', 'SELECT'], ['agenda_plans', 'INSERT'], ['agenda_plans', 'UPDATE'],
    ['finance_records', 'SELECT'], ['finance_records', 'INSERT'],
    ['finance_records', 'UPDATE'],
    ['notifications', 'SELECT'], ['notifications', 'UPDATE'],
    ['spiritual_pulses', 'SELECT'], ['spiritual_pulses', 'INSERT'],
    ['spiritual_pulses', 'UPDATE']
  ];
begin
  for i in 1 .. array_length(v_necesario, 1) loop
    v_tabla := v_necesario[i][1];
    v_operacion := v_necesario[i][2];

    if not has_table_privilege('authenticated', format('public.%I', v_tabla), v_operacion) then
      raise exception
        'authenticated ha perdido el privilegio % sobre %, que sí necesita.',
        v_operacion, v_tabla;
    end if;
  end loop;
end
$$;

-- De una iglesia, lo que ya da su código. Lo demás, con `ficha_de_iglesia` (0042).
do $$
declare
  v_columna text;
begin
  for v_columna in
    select column_name from information_schema.columns
     where table_schema = 'public' and table_name = 'churches'
  loop
    if has_column_privilege('authenticated', 'public.churches', v_columna, 'SELECT')
       <> (v_columna in ('id', 'name', 'slug', 'description', 'city', 'country_code',
                         'timezone', 'status', 'created_at', 'updated_at')) then
      raise exception 'FALLO: quien no está en una iglesia lee de ella % (o ya no puede y le hace falta).', v_columna;
    end if;
  end loop;
end
$$;

-- De lo que se comparte, después solo se toca cuándo deja de valer.
do $$
declare
  v_columna text;
begin
  for v_columna in
    select attname from pg_attribute
     where attrelid = 'public.prayer_shares'::regclass and attnum > 0 and not attisdropped
  loop
    if has_column_privilege('authenticated', 'public.prayer_shares', v_columna, 'UPDATE')
       <> (v_columna in ('revoked_at', 'expires_at')) then
      raise exception 'prayer_shares.%: permiso de cambio inesperado', v_columna;
    end if;
  end loop;
  if not has_column_privilege('authenticated', 'public.prayer_shares', 'shared_via', 'INSERT') then
    raise exception 'authenticated necesita poder compartir';
  end if;
end
$$;

-- De un sobre de clave se sube lo que es. Cuándo llegó lo dice el servidor: al haber
-- dos de la misma clave vale el más antiguo, y uno falso no puede adelantarse.
do $$
declare
  v_columna text;
begin
  for v_columna in
    select attname from pg_attribute
     where attrelid = 'public.user_key_envelopes'::regclass and attnum > 0 and not attisdropped
  loop
    if has_column_privilege('authenticated', 'public.user_key_envelopes', v_columna, 'INSERT')
       <> (v_columna not in ('created_at', 'revoked_at')) then
      raise exception 'user_key_envelopes.%: permiso de alta inesperado', v_columna;
    end if;
    if has_column_privilege('authenticated', 'public.user_key_envelopes', v_columna, 'UPDATE') then
      raise exception 'user_key_envelopes.%: se puede cambiar un sobre', v_columna;
    end if;
  end loop;
end
$$;

-- Del perfil, lo que rellena la persona. El estado de la cuenta no es suyo.
do $$
declare
  v_columna text;
  v_operacion text;
begin
  for v_columna in
    select attname from pg_attribute
     where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
  loop
    foreach v_operacion in array array['INSERT', 'UPDATE'] loop
      if has_column_privilege('authenticated', 'public.profiles', v_columna, v_operacion)
         <> (v_columna in ('id', 'display_name', 'avatar_path', 'language_code', 'timezone',
                           'country_code', 'birth_year', 'onboarding_completed')) then
        raise exception 'profiles.%: permiso % inesperado', v_columna, v_operacion;
      end if;
    end loop;
  end loop;
end
$$;

-- La secuencia de revisiones la consume el trigger, que es SECURITY DEFINER y
-- corre como propietario. Ningún cliente necesita tocarla, y si pudiera
-- podría agotarla o desordenar los cursores de sincronización.
do $$
begin
  if has_sequence_privilege('authenticated', 'public.sync_revision_seq', 'USAGE')
     or has_sequence_privilege('anon', 'public.sync_revision_seq', 'USAGE') then
    raise exception 'la secuencia de revisiones no debe ser accesible a los clientes.';
  end if;
end
$$;

select 'privilegios de tabla verificados' as resultado;
