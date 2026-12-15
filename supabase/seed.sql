-- Local / demo seed for the Old Church client app.
-- Safe to run repeatedly (fixed ids, on conflict do nothing). Never run against production data.
--
-- Demo share tokens (only their SHA-256 hashes are stored):
--   guest  : guest-demo-abc123
--   vendor : vendor-demo-abc123

-- Demo auth users (local only; passwords are not usable for login)
-- invited_at is set for the owner and the couple (owner invite). Community members self-register.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, invited_at, created_at, updated_at)
values
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@example.com', '', now(), now(), now(), now()),
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'alex.jordan@example.com', '', now(), now(), now(), now()),
  ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'community.demo@example.com', '', now(), null, now(), now()),
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'siege.demo@example.com', '', now(), null, now(), now())
on conflict (id) do nothing;

insert into public.admins (user_id, email)
values ('00000000-0000-0000-0000-00000000a001', 'owner@example.com')
on conflict (user_id) do nothing;

-- Bookings across the five proposed stages
insert into public.bookings (id, couple_names, primary_email, primary_phone, event_date, ceremony_time, event_type, package_tier, base_rate, reception_hold, notes, stage)
values
  ('10000000-0000-0000-0000-000000000001', 'Alex & Jordan', 'alex.jordan@example.com', '517-555-0123', '2027-06-15', '4:00 PM', 'Wedding', 'The Romantic Resonance', 700, true, 'Stained glass focus, floating candles discussed', 'inquiry'),
  ('10000000-0000-0000-0000-000000000002', 'Sam & Riley', 'sam.riley@example.com', '517-555-0144', '2027-09-04', '2:00 PM', 'Elopement', 'The Kindred Circle', 500, false, null, 'inquiry'),
  ('10000000-0000-0000-0000-000000000003', 'Morgan & Casey', 'morgan.casey@example.com', null, '2027-10-30', '5:00 PM', 'Wedding', 'The Joyful Gathering', 600, false, 'Tour scheduled', 'tour'),
  ('10000000-0000-0000-0000-000000000004', 'Taylor & Jamie', 'taylor.jamie@example.com', null, null, null, 'Wedding', null, 0, false, 'Asked about availability', 'inquiry')
on conflict (id) do nothing;

insert into public.payments (id, booking_id, kind, amount, method, paid_at)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'deposit', 100, 'check', '2026-12-01T15:00:00Z'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'deposit', 100, 'venmo', '2026-12-10T15:00:00Z')
on conflict (id) do nothing;

insert into public.couples (booking_id, user_id, email, invite_status, invited_at)
values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000c001', 'alex.jordan@example.com', 'accepted', '2026-12-01T15:05:00Z'),
  ('10000000-0000-0000-0000-000000000002', null, 'sam.riley@example.com', 'pending', null)
on conflict (booking_id) do nothing;

-- advance demo bookings now that deposits exist (stage history is written by trigger)
update public.bookings set stage = 'booked' where id in ('10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002') and stage = 'inquiry';
update public.bookings set stage = 'planning' where id = '10000000-0000-0000-0000-000000000001' and stage = 'booked';

insert into public.vendors (id, booking_id, name, role, email, notes)
values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Demo Photography', 'Photographer', 'photo@example.com', 'Arrive 45 minutes before the ceremony.')
on conflict (id) do nothing;

insert into public.share_links (id, booking_id, audience, vendor_id, token_hash, token, label, expires_at)
values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'guest', null,
   encode(sha256(convert_to('guest-demo-abc123', 'UTF8')), 'hex'), 'guest-demo-abc123', 'Guest page', '2027-07-15T00:00:00Z'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'vendor', '30000000-0000-0000-0000-000000000001',
   encode(sha256(convert_to('vendor-demo-abc123', 'UTF8')), 'hex'), 'vendor-demo-abc123', 'Demo Photography', '2027-07-15T00:00:00Z')
on conflict (id) do nothing;

-- ---------------------------------------------------------------- community + vendor assignment demo
-- A community member hired as a vendor on Alex & Jordan's booking (vendor view for that booking only).
insert into public.vendors (id, booking_id, name, role, email, notes, user_id)
values
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Community Vendor (demo)', 'Vendor', 'siege.demo@example.com',
   'Demo assignment: load-in details will appear here.', '00000000-0000-0000-0000-00000000e001')
on conflict (id) do nothing;

insert into public.share_links (id, booking_id, audience, vendor_id, token_hash, token, label, expires_at)
values
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'vendor', '30000000-0000-0000-0000-000000000002',
   encode(sha256(convert_to('vendor-community-demo', 'UTF8')), 'hex'), 'vendor-community-demo', 'Community Vendor (demo)', '2027-07-15T00:00:00Z')
on conflict (id) do nothing;

-- Community content (non-wedding). Facts follow the public site; descriptions are placeholders.
insert into public.community_items (id, kind, title, description, schedule, location)
values
  ('50000000-0000-0000-0000-000000000001', 'soul_care_sunday', 'Soul Care Sunday',
   'Informal potluck gathering open to all faiths. Free; donations gratefully accepted. Placeholder text: confirm wording.',
   'Every Sunday (the time rotates between noon and 5:00 PM)', '101 Main Street, Horton, MI'),
  ('50000000-0000-0000-0000-000000000002', 'event', 'Wytch Craft Night',
   'Make something with intention, led by the Artisan Guild. $20 or a donation of art supplies.',
   'Second Thursday of the month, 6:00 to 9:00 PM', '101 Main Street, Horton, MI'),
  ('50000000-0000-0000-0000-000000000003', 'event', 'Wheel of the Year gatherings',
   'Community sabbat gatherings. Placeholder: list upcoming dates here.', 'See the main site for dates', '101 Main Street, Horton, MI'),
  ('50000000-0000-0000-0000-000000000004', 'guild', 'Alchemists', 'Placeholder description.', null, null),
  ('50000000-0000-0000-0000-000000000005', 'guild', 'Healers', 'Placeholder description.', null, null),
  ('50000000-0000-0000-0000-000000000006', 'guild', 'Ancestors', 'Placeholder description.', null, null),
  ('50000000-0000-0000-0000-000000000007', 'guild', 'Eco-protectors', 'Placeholder description.', null, null),
  ('50000000-0000-0000-0000-000000000008', 'guild', 'Artisan Guild', 'Leads Wytch Craft Night. Placeholder description.', null, null),
  ('50000000-0000-0000-0000-000000000009', 'class', 'Classes', 'Placeholder: class list will appear here. See the Courses page on the main site for now.', null, null)
on conflict (id) do nothing;

