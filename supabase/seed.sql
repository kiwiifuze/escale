-- Données de développement LOCAL uniquement (supabase db reset). Jamais appliqué en production.
--
-- Compte de développement : Escale est mono-utilisateur et les inscriptions sont fermées,
-- ce compte permet de se connecter à l'instance locale (http://localhost:5173).
--   e-mail       : dev@escale.test
--   mot de passe : DevbSJfqgkTBbwWrb7a

do $$
declare
  dev_id uuid := '00000000-0000-4000-a000-000000000001';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', dev_id, 'authenticated', 'authenticated',
    'dev@escale.test', extensions.crypt('DevbSJfqgkTBbwWrb7a', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), dev_id, dev_id::text,
    jsonb_build_object('sub', dev_id::text, 'email', 'dev@escale.test', 'email_verified', true),
    'email', now(), now(), now()
  );
end
$$;