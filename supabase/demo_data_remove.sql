-- Takes out everything supabase/demo_data.sql added: the 8 sample members (and with them their posts, comments, supports and votes) and the 3 sample events.
-- Run it in the Supabase SQL editor before real members use the app. It touches only the sample members (phone numbers starting 254799000) and
-- events created by "Demo data". The editor may ask you to confirm because the script removes rows.

delete from private.events where created_by = 'Demo data';
delete from auth.users where phone like '254799%' and id::text like '00000000-0000-4000-8000-0000000000%';
