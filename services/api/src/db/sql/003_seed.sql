-- Seed data for development and testing
-- Run this optionally after 002_policies.sql

-- Note: This assumes you have a test user created via Supabase Auth UI
-- Replace 'YOUR_TEST_USER_UUID' with actual UUID from auth.users

-- Example: Create admin user profile (replace with actual user ID)
-- insert into public.user_profiles (user_id, role) 
-- values ('YOUR_TEST_USER_UUID', 'admin')
-- on conflict (user_id) do update set role = 'admin';

-- Example: Create test API key for webhooks
-- insert into public.api_keys (token_hash, scopes) 
-- values (encode(sha256('test-webhook-key'::bytea), 'base64'), array['webhook']);

-- Example entries (optional, for testing)
-- insert into public.entries (user_id, source, status, title, body) values
--   ('YOUR_TEST_USER_UUID', 'web', 'ready', 'Test Entry 1', 'This is a test entry'),
--   ('YOUR_TEST_USER_UUID', 'web', 'ready', 'Test Entry 2', 'Another test entry');

-- You can add more seed data here as needed for local development

