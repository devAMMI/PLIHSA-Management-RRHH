
-- Create Jorge Castillo as superadmin in Supabase Auth
DO $$
DECLARE
  v_user_id uuid;
  v_company_id uuid := 'ef0cbe1b-06be-4587-a9a3-6233c14795f5';
BEGIN
  -- Create auth user
  v_user_id := extensions.uuid_generate_v4();

  INSERT INTO auth.users (
    id,
    instance_id,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    role,
    aud
  ) VALUES (
    v_user_id,
    '00000000-0000-0000-0000-000000000000',
    'jorge.castillo@plihsa.com',
    crypt('Zerreitug@15', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"name":"Jorge Castillo"}',
    now(),
    now(),
    'authenticated',
    'authenticated'
  );

  -- Register in system_users as superadmin
  INSERT INTO system_users (
    user_id,
    company_id,
    role,
    email,
    first_name,
    last_name,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    v_user_id,
    v_company_id,
    'superadmin',
    'jorge.castillo@plihsa.com',
    'Jorge',
    'Castillo',
    true,
    now(),
    now()
  );
END $$;
