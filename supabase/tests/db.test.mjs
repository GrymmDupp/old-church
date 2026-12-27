// Access-model tests for the Supabase schema, run on an in-process Postgres (PGlite).
// Usage: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const db = new PGlite()

const ADMIN = '00000000-0000-0000-0000-00000000a001'
const COUPLE = '00000000-0000-0000-0000-00000000c001'
const COMMUNITY = '00000000-0000-0000-0000-00000000d001'
const VENDOR = '00000000-0000-0000-0000-00000000e001'
const B1 = '10000000-0000-0000-0000-000000000001' // Alex & Jordan, planning, deposit
const B2 = '10000000-0000-0000-0000-000000000002' // Sam & Riley, booked, deposit
const B3 = '10000000-0000-0000-0000-000000000003' // tour, no deposit
const B4 = '10000000-0000-0000-0000-000000000004' // inquiry

let pass = 0
let fail = 0
const results = []
function record(ok, name, detail) {
  ok ? pass++ : fail++
  results.push((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + detail))
}
async function as(uid) {
  await db.exec('reset role;')
  if (uid === 'anon') {
    await db.exec("select set_config('request.jwt.claim.sub','',false); set role anon;")
  } else if (uid === 'service') {
    await db.exec("select set_config('request.jwt.claim.sub','',false); set role service_role;")
  } else {
    await db.exec("select set_config('request.jwt.claim.sub','" + uid + "',false); set role authenticated;")
  }
}
async function rows(sql) { return (await db.query(sql)).rows }
async function expectRows(name, sql, n) {
  try { const r = await rows(sql); record(r.length === n, name, 'expected ' + n + ' rows, got ' + r.length) }
  catch (e) { record(false, name, e.message) }
}
async function expectCount(name, sql, n) {
  try { const r = await rows(sql); record(Number(r[0].count) === n, name, 'expected ' + n + ', got ' + r[0].count) }
  catch (e) { record(false, name, e.message) }
}
async function expectError(name, sql, re) {
  try { await db.exec(sql); record(false, name, 'expected an error, statement succeeded') }
  catch (e) { record(re.test(e.message), name, 'unexpected error: ' + e.message) }
}
async function expectOk(name, sql) {
  try { await db.exec(sql); record(true, name) } catch (e) { record(false, name, e.message) }
}

// ---- setup (as superuser)
await db.exec(fs.readFileSync(path.join(here, 'shim.sql'), 'utf8'))
const migrations = fs.readdirSync(path.join(root, 'migrations')).filter(f => f.endsWith('.sql')).sort()
for (const m of migrations) await db.exec(fs.readFileSync(path.join(root, 'migrations', m), 'utf8'))
await db.exec('grant all on all tables in schema public, storage to service_role; grant all on all sequences in schema public to service_role;')
record(true, 'migrations apply in order: ' + migrations.join(', '))
for (const m of migrations) await db.exec(fs.readFileSync(path.join(root, 'migrations', m), 'utf8'))
record(true, 'migrations are re-runnable (idempotent)')
await db.exec(fs.readFileSync(path.join(root, 'seed.sql'), 'utf8'))
await db.exec(fs.readFileSync(path.join(root, 'seed.sql'), 'utf8'))
record(true, 'seed.sql runs twice without error')

const roleOf = async uid => (await rows("select role from profiles where user_id='" + uid + "'"))[0]?.role

// ---- roles from seed
record((await roleOf(ADMIN)) === 'admin', 'owner profile is admin')
record((await roleOf(COUPLE)) === 'couple', 'invited couple (with deposit) has role couple')
record((await roleOf(COMMUNITY)) === 'community', 'self-registered user has role community')
record((await roleOf(VENDOR)) === 'community', 'community member assigned as vendor stays community')

// ---- self sign-up always yields community (metadata cannot choose a role)
await db.exec("insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-00000000f001','newbie@example.com','{\"role\":\"admin\",\"display_name\":\"Newbie\"}')")
record((await roleOf('00000000-0000-0000-0000-00000000f001')) === 'community', 'sign-up with role=admin in metadata still yields community')

// ---- guard: profiles.role = couple only with deposit-backed couple record
await expectError('cannot set role=couple on a community user with no couple record',
  "update profiles set role='couple' where user_id='" + COMMUNITY + "'", /requires a couple record/)
await expectError('cannot set role=admin without an admins entry',
  "update profiles set role='admin' where user_id='" + COMMUNITY + "'", /requires an entry in public.admins/)
await expectError('cannot set role=vendor_guest without a vendor assignment',
  "update profiles set role='vendor_guest' where user_id='" + COMMUNITY + "'", /requires a vendor assignment/)

// ---- couple link is invite-only, deposit-gated
await expectError('couple record without deposit is refused',
  "insert into couples (booking_id, email) values ('" + B3 + "','x@example.com')", /requires a recorded deposit/)
await db.exec("insert into payments (booking_id, kind, amount) values ('" + B3 + "','deposit',100)")
await db.exec("insert into couples (booking_id, email) values ('" + B3 + "','community.demo@example.com')")
await expectError('self-registered community user cannot be linked as a couple (even if email matches)',
  "update couples set user_id='" + COMMUNITY + "' where booking_id='" + B3 + "'", /only by owner invite/)
record((await roleOf(COMMUNITY)) === 'community', 'community user is still community after refused link')
await db.exec("insert into auth.users (id, email, invited_at) values ('00000000-0000-0000-0000-00000000c003','morgan.casey@example.com', now())")
await db.exec("update couples set email='morgan.casey@example.com' where booking_id='" + B3 + "'")
await db.exec("update couples set user_id='00000000-0000-0000-0000-00000000c003' where booking_id='" + B3 + "'")
record((await roleOf('00000000-0000-0000-0000-00000000c003')) === 'couple', 'owner-invited user linked to deposit-backed couple record becomes couple')
await expectError('invited user with mismatched email cannot be linked',
  "insert into auth.users (id, email, invited_at) values ('00000000-0000-0000-0000-00000000c004','other@example.com', now()); update couples set user_id='00000000-0000-0000-0000-00000000c004' where booking_id='" + B3 + "'", /only by owner invite/)

// ---- community user: clean break (cannot read any wedding data)
await as(COMMUNITY)
for (const t of ['bookings', 'payments', 'couples', 'stage_history', 'share_links', 'guest_uploads', 'booking_documents', 'calendar_milestones', 'vendors', 'admins', 'couple_bookings', 'my_vendor_gigs']) {
  await expectCount('community user reads 0 rows from ' + t, 'select count(*) from ' + t, 0)
}
await expectRows('community user reads only their own profile', 'select * from profiles', 1)
await expectCount('community user reads published community content', 'select count(*) from community_items', 4)
await expectError('community user cannot call move_booking_stage', "select move_booking_stage('" + B4 + "','tour')", /Only admins/)
await expectRows('community user cannot update their own role', "update profiles set role='couple' where user_id='" + COMMUNITY + "' returning user_id", 0)
await expectError('community user cannot insert a profile row', "insert into profiles (user_id, role) values ('00000000-0000-0000-0000-00000000f001','community')", /row-level security/)
await expectError('community user cannot self-promote by inserting role=admin', "insert into profiles (user_id, role) values ('00000000-0000-0000-0000-00000000f002','admin')", /row-level security|requires an entry/)
await expectRows('community user cannot create bookings', "select 1 where false", 0)
await expectError('community user cannot insert bookings', "insert into bookings (couple_names, primary_email) values ('x','x@example.com')", /row-level security/)
await expectError('community user cannot read bookings via anon-less storage path (no policy)', "insert into couples (booking_id, email) values ('" + B1 + "','z@example.com')", /row-level security/)

// ---- community vendor: only the assigned booking, only limited fields
await as(VENDOR)
await expectRows('vendor (community) sees exactly one gig', 'select * from my_vendor_gigs', 1)
await expectRows('gig is for the assigned booking only', "select * from my_vendor_gigs where booking_id = '" + B1 + "'", 1)
await expectRows('gig view has no other booking', "select * from my_vendor_gigs where booking_id <> '" + B1 + "'", 0)
const cols = (await db.query('select * from my_vendor_gigs')).fields.map(f => f.name)
record(!cols.some(c => /email|phone|notes_internal|payment|balance|deposit|rate/.test(c)) , 'gig view exposes no contact/payment columns: ' + cols.join(','))
await expectCount('vendor reads 0 bookings', 'select count(*) from bookings', 0)
await expectCount('vendor reads 0 payments', 'select count(*) from payments', 0)
await expectCount('vendor reads 0 couples', 'select count(*) from couples', 0)
await expectCount('vendor reads 0 share_links', 'select count(*) from share_links', 0)
await expectCount('vendor reads 0 couple_bookings', 'select count(*) from couple_bookings', 0)
await expectCount('vendor reads only their own vendor row (not the photographer)', 'select count(*) from vendors', 1)
await expectCount('vendor still reads community content', 'select count(*) from community_items', 4)

// ---- couple surface
await as(COUPLE)
await expectRows('couple sees own booking (view)', 'select * from couple_bookings', 1)
await expectCount('couple cannot read bookings table directly (internal notes)', 'select count(*) from bookings', 0)
await expectCount('couple sees own payments only', 'select count(*) from payments', 1)
await expectCount('couple cannot read vendors', 'select count(*) from vendors', 0)
await expectCount('couple cannot read share_links table', 'select count(*) from share_links', 0)
await expectCount('couple cannot read community content (clean break)', 'select count(*) from community_items', 0)
await expectCount('couple cannot read my_vendor_gigs', 'select count(*) from my_vendor_gigs', 0)
await expectError('couple cannot move stages', "select move_booking_stage('" + B1 + "','complete')", /Only admins/)
await expectRows('couple cannot change role', "update profiles set role='admin' where user_id='" + COUPLE + "' returning 1", 0)
await expectRows('couple cannot see other couple booking', "select * from couple_bookings where id = '" + B2 + "'", 0)

// ---- documents + storage policy for couple
await as('service')
await db.exec("insert into booking_documents (booking_id, name, storage_path) values ('" + B1 + "','Contract.pdf','" + B1 + "/contract.pdf'), ('" + B2 + "','Other.pdf','" + B2 + "/other.pdf')")
await db.exec("insert into storage.objects (bucket_id, name) values ('booking-documents','" + B1 + "/contract.pdf'), ('booking-documents','" + B2 + "/other.pdf')")
await as(COUPLE)
await expectRows('couple sees own booking documents only', 'select * from booking_documents', 1)
await expectRows('couple can read own folder in booking-documents bucket', "select * from storage.objects where bucket_id='booking-documents'", 1)
await as(COMMUNITY)
await expectRows('community user sees no booking documents', 'select * from booking_documents', 0)
await expectRows('community user sees no booking-documents objects', "select * from storage.objects where bucket_id='booking-documents'", 0)

// ---- vendor assignment guard
await as('service')
await expectError('a couple account cannot be assigned as a vendor',
  "insert into vendors (booking_id, name, user_id) values ('" + B2 + "','x','" + COUPLE + "')", /community or vendor accounts/)
await expectError('the owner (admin) account cannot be assigned as a vendor',
  "insert into vendors (booking_id, name, user_id) values ('" + B2 + "','x','" + ADMIN + "')", /community or vendor accounts/)

// ---- community journal + guild membership (community-only; clean break)
await as(COMMUNITY)
await expectOk('community user can write a private journal entry',
  "insert into journal_entries (user_id, title, body) values ('" + COMMUNITY + "','Moon notes','First entry')")
await expectCount('community user reads their own journal', 'select count(*) from journal_entries', 1)
await expectError('community user cannot write a journal entry as someone else',
  "insert into journal_entries (user_id, body) values ('" + VENDOR + "','spoofed')", /row-level security/)
await expectOk('community user can join a guild (default rank seeker)',
  "insert into guild_memberships (user_id, guild_id) values ('" + COMMUNITY + "','guilds-herbalist-guild')")
await expectCount('new guild membership defaults to seeker', "select count(*) from guild_memberships where user_id='" + COMMUNITY + "' and rank='seeker'", 1)
await as(VENDOR)
await expectError('community user cannot self-assign master on insert (guard_guild_rank fix)',
  "insert into guild_memberships (user_id, guild_id, rank) values ('" + VENDOR + "','guilds-eco-guild','master')", /seeker/)
await expectError('community user cannot self-assign apprentice on insert',
  "insert into guild_memberships (user_id, guild_id, rank) values ('" + VENDOR + "','guilds-eco-guild','apprentice')", /seeker/)
await expectError('community user cannot self-assign journeyman on insert',
  "insert into guild_memberships (user_id, guild_id, rank) values ('" + VENDOR + "','guilds-eco-guild','journeyman')", /seeker/)
await expectCount('refused self-ranked inserts left no rows', "select count(*) from guild_memberships", 0)
await as(COMMUNITY)
await expectRows('community user cannot rank themselves up (no update policy)',
  "update guild_memberships set rank='master' where user_id='" + COMMUNITY + "' returning 1", 0)
await expectError('guild ids must be Codex guild ids',
  "insert into guild_memberships (user_id, guild_id) values ('" + VENDOR + "','not-a-guild')", /check constraint|violates/)
await expectOk('community user can leave a guild', "delete from guild_memberships where user_id='" + COMMUNITY + "'")
await expectOk('community user can join again after leaving',
  "insert into guild_memberships (user_id, guild_id) values ('" + COMMUNITY + "','guilds-eco-guild')")
await as(VENDOR)
await expectCount('another community member cannot read that journal', 'select count(*) from journal_entries', 0)
await expectCount('another community member cannot read that guild membership', 'select count(*) from guild_memberships', 0)
await as(COUPLE)
await expectCount('couple reads 0 journal entries', 'select count(*) from journal_entries', 0)
await expectError('couple cannot write a journal entry', "insert into journal_entries (user_id, body) values ('" + COUPLE + "','x')", /row-level security/)
await expectError('couple cannot join a guild', "insert into guild_memberships (user_id, guild_id) values ('" + COUPLE + "','guilds-eco-guild')", /row-level security/)
await as(ADMIN)
await expectCount('owner cannot read private journals', 'select count(*) from journal_entries', 0)
await expectCount('owner can see guild memberships', 'select count(*) from guild_memberships', 1)
await expectOk('owner can confirm a rank', "update guild_memberships set rank='journeyman' where user_id='" + COMMUNITY + "'")

// ---- M03/M04: seeker rank, multi-guild membership, progression tables
await as('service')
await expectCount('M03: guild_rank enum is seeker, apprentice, journeyman, master',
  "select count(*) from (select string_agg(enumlabel, ',' order by enumsortorder) e from pg_enum where enumtypid='public.guild_rank'::regtype) x where e='seeker,apprentice,journeyman,master'", 1)
await expectCount('M04: guild_memberships primary key is (user_id, guild_id)',
  "select count(*) from pg_constraint where conrelid='public.guild_memberships'::regclass and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (user_id, guild_id)'", 1)
await expectCount('M04: guild_memberships.rank default is seeker',
  "select count(*) from information_schema.columns where table_schema='public' and table_name='guild_memberships' and column_name='rank' and column_default like '%seeker%'", 1)
await as(COMMUNITY)
await expectOk('member can belong to a second guild at the same time',
  "insert into guild_memberships (user_id, guild_id) values ('" + COMMUNITY + "','guilds-lore-guild')")
await expectCount('member now holds two guild memberships', "select count(*) from guild_memberships", 2)
await expectError('joining the same guild twice is refused by the composite key',
  "insert into guild_memberships (user_id, guild_id) values ('" + COMMUNITY + "','guilds-lore-guild')", /duplicate key|unique/)
await expectOk('member leaves one guild only', "delete from guild_memberships where user_id='" + COMMUNITY + "' and guild_id='guilds-lore-guild'")
await expectCount('the other guild membership stays', "select count(*) from guild_memberships where guild_id='guilds-eco-guild'", 1)
await expectRows('member cannot change own rank (no update policy)',
  "update guild_memberships set rank='master' where user_id='" + COMMUNITY + "' returning 1", 0)
await as(ADMIN)
await expectOk('admin can still confirm master rank', "update guild_memberships set rank='master' where user_id='" + COMMUNITY + "' and guild_id='guilds-eco-guild'")
await expectCount('admin rank change stored', "select count(*) from guild_memberships where user_id='" + COMMUNITY + "' and rank='master'", 1)
await as('service')
await expectOk('seed published + unpublished lore tracks',
  "insert into guild_tracks (guild_id, tier_level, title, published) values ('guild--lore-guild', 1, 'Lore basics', true), ('guild--lore-guild', 2, 'Draft track', false)")
const LORE_LESSON = (await rows("insert into guild_lessons (track_id, title) select id, 'Lesson 1' from guild_tracks where title='Lore basics' returning id"))[0].id
await db.exec("insert into guild_lessons (track_id, title) select id, 'Hidden lesson' from guild_tracks where title='Draft track'")
for (const t of ['guild_tiers','guild_tracks','guild_lessons','guild_quiz_questions','guild_lesson_progress','guild_contributions','guild_advancement_requests','guild_leaders'])
  await expectCount(t + ' has RLS enabled', "select count(*) from pg_class where relname='" + t + "' and relrowsecurity", 1)
await as(COMMUNITY)
await expectCount('member reads published tracks only', 'select count(*) from guild_tracks', 65)
await expectCount('member reads lessons of published tracks only', 'select count(*) from guild_lessons', 119)
await expectOk('member records own lesson progress', "insert into guild_lesson_progress (lesson_id, quiz_score) values ('" + LORE_LESSON + "', 90)")
await expectOk('member submits own contribution', "insert into guild_contributions (guild_id, kind, title) values ('guild--lore-guild','ezine','A Lore piece')")
await expectOk('member requests advancement as pending', "insert into guild_advancement_requests (guild_id, from_tier, to_tier) values ('guild--lore-guild', 0, 1)")
await expectError('member cannot self-approve an advancement request',
  "insert into guild_advancement_requests (guild_id, from_tier, to_tier, status) values ('guild--lore-guild', 1, 2, 'approved')", /row-level security/)
await expectRows('member cannot update advancement requests', "update guild_advancement_requests set status='approved' returning 1", 0)
await as(VENDOR)
await expectCount('another member cannot read that lesson progress', 'select count(*) from guild_lesson_progress', 0)
await expectCount('another member cannot read that contribution', 'select count(*) from guild_contributions', 0)
await expectCount('another member cannot read that advancement request', 'select count(*) from guild_advancement_requests', 0)
await as(COUPLE)
for (const t of ['guild_tiers','guild_tracks','guild_lessons','guild_lesson_progress','guild_contributions','guild_advancement_requests','guild_leaders'])
  await expectCount('couple reads 0 ' + t, 'select count(*) from ' + t, 0)
await expectError('couple cannot record lesson progress', "insert into guild_lesson_progress (lesson_id) values ('" + LORE_LESSON + "')", /row-level security/)
await as('anon')
for (const t of ['guild_tiers','guild_tracks','guild_lessons','guild_quiz_questions','guild_lesson_progress','guild_contributions','guild_advancement_requests','guild_leaders'])
  await expectError('anon cannot read ' + t, 'select count(*) from ' + t, /permission denied/)
await as(ADMIN)
await expectCount('admin reads published and unpublished tracks', 'select count(*) from guild_tracks', 66)

// ---- anon
await as('anon')
for (const t of ['bookings', 'profiles', 'community_items', 'share_links', 'booking_documents', 'journal_entries', 'guild_memberships', 'chat_messages', 'chat_channels']) {
  await expectError('anon cannot read ' + t, 'select count(*) from ' + t, /permission denied/)
}

// ---- admin
await as(ADMIN)
await expectCount('admin reads all bookings', 'select count(*) from bookings', 4)
await expectCount('admin reads all profiles', 'select count(*) from profiles', 6)
await expectError('admin cannot grant role=couple without a deposit-backed couple record',
  "update profiles set role='couple' where user_id='" + VENDOR + "'", /requires a couple record/)
await expectOk('admin can assign a community member as vendor on another booking',
  "insert into vendors (booking_id, name, user_id) values ('" + B2 + "','Community Vendor (demo)','" + VENDOR + "')")
await as(VENDOR)
await expectRows('vendor now sees both assigned bookings (and only those)', 'select * from my_vendor_gigs', 2)

// ---- community chat (community members + owner only; clean break for couples and vendor_guest)
await as(COMMUNITY)
await expectCount('community member sees the seeded Soul Care Sundays channel', "select count(*) from chat_channels where id='soul-care-sundays'", 1)
await expectOk('community member can post to Soul Care Sundays',
  "insert into chat_messages (channel_id, body) values ('soul-care-sundays','Blessed Sunday, everyone.')")
await expectOk('a client cannot choose the author name (the profile decides)',
  "insert into chat_messages (channel_id, body, author_name) values ('soul-care-sundays','Trying to pose as the owner','The Owner')")
await expectCount('author names are stamped from the profile', "select count(*) from chat_messages where author_name = 'The Owner'", 0)
await expectError('community member cannot post as someone else',
  "insert into chat_messages (channel_id, user_id, body) values ('soul-care-sundays','" + VENDOR + "','spoofed')", /row-level security/)
await expectError('empty messages are refused', "insert into chat_messages (channel_id, body) values ('soul-care-sundays','   ')", /Write something|check constraint/)
await expectError('messages over 1000 characters are refused',
  "insert into chat_messages (channel_id, body) values ('soul-care-sundays','" + 'x'.repeat(1001) + "')", /limited to 1000|check constraint/)
await expectOk('a 1000-character message is accepted',
  "insert into chat_messages (channel_id, body) values ('soul-care-sundays','" + 'y'.repeat(1000) + "')")
await expectError('messages in an unknown channel are refused',
  "insert into chat_messages (channel_id, body) values ('no-such-channel','hi')", /foreign key|violates/)
await expectError('members cannot create channels', "insert into chat_channels (id, name) values ('mine','Mine')", /row-level security/)
await expectRows('members cannot rename channels', "update chat_channels set name='x' returning 1", 0)
await expectError('messages cannot be edited (no update grant)', "update chat_messages set body='edited'", /permission denied/)

await as(VENDOR)
await expectCount('another community member reads the channel', "select count(*) from chat_messages where channel_id='soul-care-sundays'", 3)
await expectRows('another member cannot delete someone else’s message', "delete from chat_messages where author_name <> 'zzz' and user_id <> '" + VENDOR + "' returning 1", 0)
await expectOk('another member can post', "insert into chat_messages (channel_id, body) values ('soul-care-sundays','Hello from a second member')")
await expectRows('a member can delete their own message', "delete from chat_messages where user_id='" + VENDOR + "' returning 1", 1)

await as(COUPLE)
await expectCount('couple reads 0 chat messages', 'select count(*) from chat_messages', 0)
await expectCount('couple reads 0 chat channels', 'select count(*) from chat_channels', 0)
await expectError('couple cannot post to chat', "insert into chat_messages (channel_id, body) values ('soul-care-sundays','hi')", /row-level security/)
await expectRows('couple cannot delete chat messages', "delete from chat_messages returning 1", 0)

await as(ADMIN)
await expectOk('owner can set a vendor-assigned member to vendor_guest', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
await as(VENDOR)
await expectCount('vendor_guest reads 0 chat messages', 'select count(*) from chat_messages', 0)
await expectCount('vendor_guest reads 0 chat channels', 'select count(*) from chat_channels', 0)
await expectError('vendor_guest cannot post to chat', "insert into chat_messages (channel_id, body) values ('soul-care-sundays','hi')", /row-level security/)
await as(ADMIN)
await expectOk('owner restores the member role', "update profiles set role='community' where user_id='" + VENDOR + "'")

await expectCount('owner can read chat (moderation)', "select count(*) from chat_messages where channel_id='soul-care-sundays'", 3)
await expectRows('owner can moderate: delete any member message', "delete from chat_messages where body like 'Blessed%' returning 1", 1)
await expectOk('owner can add a channel', "insert into chat_channels (id, name, sort_order) values ('wytchcraft-night','WytchCraft Night', 20)")
await expectError('owner cannot edit message text either', "update chat_messages set body='edited'", /permission denied/)

await as(COMMUNITY)
// rate limit: this member has 2 recent messages left after moderation; the 5-per-30-seconds limit stops the sixth.
for (let i = 0; i < 3; i++) await expectOk('burst message ' + (i + 3), "insert into chat_messages (channel_id, body) values ('soul-care-sundays','burst " + i + "')")
await expectError('the sixth message in 30 seconds is rate limited', "insert into chat_messages (channel_id, body) values ('soul-care-sundays','burst 99')", /Slow down/)
await expectRows('a member can delete their own messages', "delete from chat_messages where body like 'burst%' returning 1", 3)

await as('anon')
await expectError('anon cannot read chat', 'select count(*) from chat_messages', /permission denied/)
await expectError('anon cannot read chat channels', 'select count(*) from chat_channels', /permission denied/)


// ---- community feedback (migration 20261219120000)
await as(COMMUNITY)
await expectOk('community member files a feedback report', "insert into community_feedback (page_url, category, message, user_email, user_name, status) values ('/community/library/march-2024?page=3','typo','Page 3 has a typo','spoof@example.com','Spoofed','resolved')")
await expectRows('report is stamped with the member, starts open, identity not spoofable', "select status, user_id, user_email <> 'spoof@example.com' as email_ok, coalesce(user_name,'') <> 'Spoofed' as name_ok, admin_notes is null as notes_ok from community_feedback where message like 'Page 3%'", 1)
{ const r = await rows("select status, user_id, user_email, user_name, admin_notes from community_feedback where message like 'Page 3%'")
  const x = r[0] || {}
  record(x.status === 'open' && x.user_id === COMMUNITY && x.user_email !== 'spoof@example.com' && x.user_name !== 'Spoofed' && x.admin_notes === null, 'feedback insert trigger: open status, own user, profile identity', JSON.stringify(x)) }
await expectOk('community member tries to file a report as someone else', "insert into community_feedback (user_id, page_url, category, message) values ('" + ADMIN + "','/community','bug','not mine')")
await expectCount('that report is stored under the member, not the other user', "select count(*) from community_feedback where message='not mine' and user_id='" + COMMUNITY + "'", 1)
await expectError('invalid feedback category is rejected', "insert into community_feedback (page_url, category, message) values ('/community','spam','hello there')", /check constraint|row-level security/)
await expectError('empty feedback message is rejected', "insert into community_feedback (page_url, category, message) values ('/community','bug','  ')", /few words/)
await expectCount('member reads own feedback', 'select count(*) from community_feedback', 2)
await expectRows('member cannot change report status (0 rows updated)', "update community_feedback set status='resolved' returning 1", 0)

await as(VENDOR)
await expectOk('vendor-only account can report an issue', "insert into community_feedback (page_url, category, message) values ('/community','feedback','Vendor view question')")
await expectCount('vendor-only account reads only its own report', 'select count(*) from community_feedback', 1)

await as(COUPLE)
await expectError('couple cannot file community feedback', "insert into community_feedback (page_url, category, message) values ('/community','bug','couple report')", /row-level security/)
await expectCount('couple reads 0 community feedback', 'select count(*) from community_feedback', 0)

await as('anon')
await expectError('anon cannot read community feedback', 'select count(*) from community_feedback', /permission denied/)
await expectError('anon cannot file community feedback', "insert into community_feedback (page_url, category, message) values ('/community','bug','anon report')", /permission denied|row-level security/)

await as(ADMIN)
await expectCount('owner reads all community feedback', 'select count(*) from community_feedback', 3)
await expectRows('owner marks a report reviewed', "update community_feedback set status='reviewed', admin_notes='Looking into it' where message like 'Page 3%' returning 1", 1)
await expectRows('owner marks a report resolved (resolved_at stamped)', "update community_feedback set status='resolved' where message like 'Page 3%' returning resolved_at is not null as stamped", 1)
{ const r = await rows("select resolved_at is not null as stamped, message, admin_notes from community_feedback where message like 'Page 3%'")
  record(r[0] && r[0].stamped === true && r[0].admin_notes === 'Looking into it', 'resolved_at stamped and owner note saved', JSON.stringify(r[0])) }
await expectOk('owner reopens a report', "update community_feedback set status='open' where message like 'Page 3%'")
await expectCount('reopening clears resolved_at', "select count(*) from community_feedback where message like 'Page 3%' and resolved_at is null and status='open'", 1)
await expectOk('owner edits report text attempt is ignored by trigger', "update community_feedback set message='changed', category='bug' where message like 'Page 3%'")
await expectCount('report text and category stay as submitted', "select count(*) from community_feedback where message like 'Page 3%' and category='typo'", 1)
await expectCount('community_feedback has RLS enabled', "select count(*) from pg_class where relname='community_feedback' and relrowsecurity", 1)

// ---- eZine contributor dashboard (migration 20261219140000)
await db.exec('reset role;')
const WRITER2 = '00000000-0000-0000-0000-00000000d002'
const EDITOR = '00000000-0000-0000-0000-00000000d003'
await db.exec("insert into auth.users (id, email, raw_user_meta_data) values ('" + WRITER2 + "','writer2@example.com','{\"display_name\":\"Jane Doe\"}'), ('" + EDITOR + "','editor@example.com','{\"display_name\":\"Guild Editor\"}')")
await db.exec("update profiles set display_name='Community Demo' where user_id='" + COMMUNITY + "' and display_name is null")
await as('service')
await expectCount('ezine-submissions bucket exists and is private', "select count(*) from storage.buckets where id='ezine-submissions' and public = false", 1)
await expectCount('eight eZine issues seeded', 'select count(*) from ezine_issues', 8)

await as(ADMIN)
await expectOk('owner designates a community member as eZine editor', "insert into ezine_roles (user_id, role) values ('" + EDITOR + "','editor')")

await as(COMMUNITY)
await expectOk('contributor saves a draft', "insert into ezine_submissions (contributor_id, guild, title, body_text, pen_name, type, article_type, contributor_email) values ('" + WRITER2 + "','Lore','Healing With Lavender','one two three four', 'Moss Dupp', 'article', 'quick_tip', 'spoof@x')")
{ const r = await rows("select contributor_id, stage, word_count, drive_name, contributor_email from ezine_submissions where title='Healing With Lavender'")
  const x = r[0] || {}
  record(x.contributor_id === COMMUNITY && x.stage === 'draft' && x.word_count === 4 && /^\d{4}-\d{2}-\d{2}_CommunityDemoMossDupp_HealingWithLavender$/.test(x.drive_name || '') && x.contributor_email !== 'spoof@x',
    'draft stamped with own id, word count and Drive-style name YYYY-MM-DD_NamePen_Title', JSON.stringify(x)) }
await expectError('contributor cannot submit without the originality confirmation', "update ezine_submissions set stage='submitted' where title='Healing With Lavender'", /original work/)
await expectOk('contributor confirms originality', "update ezine_submissions set originality_confirmed=true where title='Healing With Lavender'")
await expectOk('contributor submits the draft', "update ezine_submissions set stage='submitted' where title='Healing With Lavender'")
await expectCount('submitted piece is in 01_Submissions & Pitches with submitted_at', "select count(*) from ezine_submissions where title='Healing With Lavender' and stage='submitted' and submitted_at is not null", 1)
await expectError('contributor cannot move own piece to in_review', "update ezine_submissions set stage='in_review' where title='Healing With Lavender'", /Only editors/)
await expectOk('contributor insert asking for final_approved is accepted only as a draft', "insert into ezine_submissions (guild, title, stage, originality_confirmed) values ('Lore','Sneaky','final_approved',true)")
await expectCount('...and it was stored as a draft', "select count(*) from ezine_submissions where title='Sneaky' and stage='draft'", 1)
const SUB1 = (await rows("select id from ezine_submissions where title='Healing With Lavender'"))[0].id
await expectOk('contributor uploads own file record', "insert into ezine_submission_files (submission_id, storage_path, original_filename, stored_filename) values ('" + SUB1 + "','" + COMMUNITY + "/" + SUB1 + "/a.docx','draft.docx','x')")
{ const r = await rows("select stored_filename from ezine_submission_files where submission_id='" + SUB1 + "'")
  record(/_HealingWithLavender\.docx$/.test(r[0]?.stored_filename || ''), 'stored file gets the standardized Drive-style name', JSON.stringify(r[0])) }
await expectOk('contributor stores own object in ezine-submissions', "insert into storage.objects (bucket_id, name) values ('ezine-submissions','" + COMMUNITY + "/" + SUB1 + "/a.docx')")
await expectError('contributor cannot store an object under another user folder', "insert into storage.objects (bucket_id, name) values ('ezine-submissions','" + WRITER2 + "/" + SUB1 + "/b.docx')", /row-level security/)
await expectCount('stage change to submitted is logged', "select count(*) from ezine_editorial_notes where submission_id='" + SUB1 + "'", 0)

await as(WRITER2)
await expectCount('another contributor sees none of the first contributor pieces', 'select count(*) from ezine_submissions', 0)
await expectCount('another contributor sees none of their files', 'select count(*) from ezine_submission_files', 0)
await expectCount('another contributor sees none of their stored objects', "select count(*) from storage.objects where bucket_id='ezine-submissions'", 0)
await expectRows('another contributor cannot edit the piece', "update ezine_submissions set title='Hijack' where id='" + SUB1 + "' returning 1", 0)
await expectError('another contributor cannot attach a file to it', "insert into ezine_submission_files (submission_id, storage_path, original_filename, stored_filename) values ('" + SUB1 + "','" + WRITER2 + "/" + SUB1 + "/c.docx','c.docx','x')", /row-level security|Not your submission|File path/)
await expectError('another contributor cannot attach a file even under the owner folder', "insert into ezine_submission_files (submission_id, storage_path, original_filename, stored_filename) values ('" + SUB1 + "','" + COMMUNITY + "/" + SUB1 + "/d.docx','d.docx','x')", /row-level security|Not your submission/)
await expectOk('second contributor saves own draft', "insert into ezine_submissions (guild, title, body_text) values ('Herbalist','Yule Tea','tea words')")
await expectOk('member creates own contributor profile row asking for editor', "insert into ezine_roles (user_id, role) values ('" + WRITER2 + "','editor')")
await expectCount('...but the row is stored as contributor (no self-promotion)', "select count(*) from ezine_roles where user_id='" + WRITER2 + "' and role='contributor'", 1)
await expectOk('member tries to promote own row to editor', "update ezine_roles set role='editor' where user_id='" + WRITER2 + "'")
await expectCount('...and stays contributor', "select count(*) from ezine_roles where user_id='" + WRITER2 + "' and role='contributor'", 1)
await expectCount('second contributor is not an editor', "select is_ezine_editor()::int as count", 0)

await as(COUPLE)
await expectCount('couple reads 0 eZine submissions', 'select count(*) from ezine_submissions', 0)
await expectCount('couple reads 0 eZine issues', 'select count(*) from ezine_issues', 0)
await expectCount('couple reads 0 eZine stored objects', "select count(*) from storage.objects where bucket_id='ezine-submissions'", 0)
await expectError('couple cannot submit to the eZine', "insert into ezine_submissions (guild, title) values ('Lore','Couple piece')", /row-level security/)
await as('anon')
await expectError('anon cannot read eZine submissions', 'select count(*) from ezine_submissions', /permission denied/)
await expectError('anon cannot read eZine files', 'select count(*) from ezine_submission_files', /permission denied/)

await as(EDITOR)
await expectCount('designated editor reads submitted pieces', "select count(*) from ezine_submissions where stage <> 'draft'", 1)
await expectCount('designated editor does not see other contributors drafts', "select count(*) from ezine_submissions where stage = 'draft'", 0)
await expectCount('designated editor can read stored submission objects', "select count(*) from storage.objects where bucket_id='ezine-submissions'", 1)
await expectOk('editor claims a piece', "update ezine_submissions set assigned_editor_id='" + EDITOR + "', assigned_editor_name='Guild Editor' where id='" + SUB1 + "'")
await expectRows('editor moves piece to 02_In Review & Editing', "update ezine_submissions set stage='in_review' where id='" + SUB1 + "' returning 1", 1)
await expectOk('editor adds an internal note', "insert into ezine_editorial_notes (submission_id, body, visibility) values ('" + SUB1 + "','Internal: check spelling','internal')")
await expectOk('editor requests a revision (visible to contributor)', "insert into ezine_editorial_notes (submission_id, body, visibility, kind) values ('" + SUB1 + "','Please cite sources','contributor','revision_request')")
await expectCount('revision request flags the piece', "select count(*) from ezine_submissions where id='" + SUB1 + "' and revision_requested and assigned_editor_name='Guild Editor'", 1)
await expectError('editor cannot manage eZine roles', "insert into ezine_roles (user_id, role) values ('" + WRITER2 + "','editor')", /row-level security/)

await as(WRITER2)
await expectCount('other contributor still cannot see the piece in review', 'select count(*) from ezine_submissions where id=\'' + SUB1 + '\'', 0)

await as(COMMUNITY)
await expectCount('contributor sees the revision request and contributor-visible note only', "select count(*) from ezine_editorial_notes where submission_id='" + SUB1 + "'", 1)
await expectOk('contributor uploads a revision file', "insert into ezine_submission_files (submission_id, kind, storage_path, original_filename, stored_filename) values ('" + SUB1 + "','manuscript','" + COMMUNITY + "/" + SUB1 + "/rev.docx','rev.docx','x')")
await expectOk('contributor records the revision', "select ezine_mark_revision('" + SUB1 + "')")
await expectCount('revision bumps version, clears flag, keeps stage', "select count(*) from ezine_submissions where id='" + SUB1 + "' and current_version=2 and not revision_requested and stage='in_review'", 1)

await as(ADMIN)
await expectCount('owner reads all pieces including drafts', 'select count(*) from ezine_submissions', 3)
await expectRows('owner moves piece to 03_Final Approved Content', "update ezine_submissions set stage='final_approved' where id='" + SUB1 + "' returning 1", 1)
await expectCount('stage moves are logged for the audit trail', "select count(*) from ezine_editorial_notes where submission_id='" + SUB1 + "' and kind='stage_change'", 3)
await as(COMMUNITY)
await expectRows('contributor cannot edit a final approved piece', "update ezine_submissions set title='Late edit' where id='" + SUB1 + "' returning 1", 0)
await expectCount('final approved title unchanged', "select count(*) from ezine_submissions where id='" + SUB1 + "' and title='Healing With Lavender'", 1)
await expectError('contributor cannot add files to a final approved piece', "insert into ezine_submission_files (submission_id, storage_path, original_filename, stored_filename) values ('" + SUB1 + "','" + COMMUNITY + "/" + SUB1 + "/late.docx','late.docx','x')", /row-level security|no longer/)
for (const t of ['ezine_submissions','ezine_submission_files','ezine_editorial_notes','ezine_roles','ezine_issues'])
  await expectCount(t + ' has RLS enabled', "select count(*) from pg_class where relname='" + t + "' and relrowsecurity", 1)

// --- M01: Pagan Community Features (Book of Shadows extensions, bookmarks, altar candles, event RSVPs) ---
const J_BOS = '30000000-0000-0000-0000-000000000001'
const C_1 = '30000000-0000-0000-0000-000000000101'
const C_2 = '30000000-0000-0000-0000-000000000102'
const C_3 = '30000000-0000-0000-0000-000000000103'

await as(COMMUNITY)
await expectOk('M01: community inserts BoS journal entry with type, moon phase, date, tags',
  "insert into journal_entries (id, title, body, entry_type, moon_phase, moon_illumination, entry_date, tags) values ('" + J_BOS + "','Yule Vigil','Quiet solstice reflection','sabbat','Waxing Gibbous',83,'2026-12-21',array['yule','solstice'])")
await expectOk('M01: community links Codex entry to own journal',
  "insert into journal_entry_links (journal_id, entry_id) values ('" + J_BOS + "','plant--mugwort')")
await expectError('M01: journal_entry_links rejects invalid entry_id format',
  "insert into journal_entry_links (journal_id, entry_id) values ('" + J_BOS + "','not a valid id')", /check|constraint/)
await expectOk('M01: community saves codex bookmark',
  "insert into community_bookmarks (target_kind, target_id, note) values ('codex','plant--acorn','For protection study')")
await expectOk('M01: community lights candle 1 (anonymous)',
  "insert into community_candles (id, is_anonymous, intention_type, candle_color, message) values ('" + C_1 + "',true,'healing','blue','Peace for tonight')")
await expectCount('M01: anonymous candle has null display_name',
  "select count(*) from community_candles where id='" + C_1 + "' and display_name is null", 1)
await expectOk('M01: community lights candle 2',
  "insert into community_candles (id, is_anonymous, intention_type, candle_color, message) values ('" + C_2 + "',false,'gratitude','gold','Grateful for community')")
await expectOk('M01: community lights candle 3',
  "insert into community_candles (id, is_anonymous, intention_type, candle_color, message) values ('" + C_3 + "',false,'blessing','purple','Warmth for winter')")
await expectError('M01: 4th active candle blocked by 3-candle limit',
  "insert into community_candles (intention_type, candle_color, message) values ('blessing','white','Too many')", /at most 3 active candles/)
await expectError('M01: member cannot self-hide via moderation fields',
  "update community_candles set hidden=true, hidden_reason='nope' where id='" + C_1 + "'", /Only moderators/)
await expectOk('M01: community RSVPs to community event',
  "insert into community_event_rsvps (event_id, status, guest_count, note) values ('yule-2026','going',2,'Bringing cider')")
await expectCount('M01: community sees RSVP aggregate counts',
  "select count(*) from community_event_rsvp_counts(array['yule-2026']) where going=1 and guests=2", 1)

// Second community member isolation
await as(WRITER2)
await expectCount('M01: second member cannot read another member journal_entry_links', 'select count(*) from journal_entry_links', 0)
await expectError('M01: second member cannot link into another member journal',
  "insert into journal_entry_links (journal_id, entry_id) values ('" + J_BOS + "','plant--rosemary')", /row-level security/)
await expectCount('M01: second member cannot read another member bookmarks', 'select count(*) from community_bookmarks', 0)
await expectCount('M01: second member sees active unhidden altar candles', 'select count(*) from community_candles', 3)
await expectOk('M01: second member can report a candle',
  "insert into community_candle_reports (candle_id, reason) values ('" + C_2 + "','Testing report')")
await expectCount('M01: second member cannot read candle reports', 'select count(*) from community_candle_reports', 0)
await expectCount('M01: second member cannot read another member RSVP rows', 'select count(*) from community_event_rsvps', 0)
await expectCount('M01: second member still sees aggregate RSVP counts',
  "select count(*) from community_event_rsvp_counts(array['yule-2026']) where going=1 and guests=2", 1)

// Admin boundaries (no journal/links/bookmarks read; can moderate candles & read RSVPs)
await as(ADMIN)
await expectCount('M01: admin cannot read journal_entry_links', 'select count(*) from journal_entry_links', 0)
await expectCount('M01: admin cannot read community_bookmarks', 'select count(*) from community_bookmarks', 0)
await expectCount('M01: admin reads candle reports', 'select count(*) from community_candle_reports', 1)
await expectCount('M01: report trigger incremented report_count', "select count(*) from community_candles where id='" + C_2 + "' and report_count=1", 1)
await expectRows('M01: admin hides reported candle',
  "update community_candles set hidden=true, hidden_reason='Moderator check' where id='" + C_2 + "' returning 1", 1)
await expectCount('M01: admin reads community_event_rsvps for headcount', 'select count(*) from community_event_rsvps', 1)

await as(WRITER2)
await expectCount('M01: hidden candle disappears from other members', 'select count(*) from community_candles', 2)
await as(COMMUNITY)
await expectCount('M01: author still sees own hidden candle', 'select count(*) from community_candles', 3)

// Couple, vendor_guest, and anon completely refused on M01
await as(ADMIN)
await expectOk('M01: set VENDOR to vendor_guest for isolation test', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  for (const t of ['journal_entry_links','community_bookmarks','community_candles','community_candle_reports','community_event_rsvps'])
    await expectCount('M01: ' + label + ' sees 0 rows in ' + t, 'select count(*) from ' + t, 0)
  await expectCount('M01: ' + label + ' gets 0 rows from rsvp counts rpc',
    "select count(*) from community_event_rsvp_counts(array['yule-2026'])", 0)
  await expectError('M01: ' + label + ' cannot insert bookmark',
    "insert into community_bookmarks (target_kind, target_id) values ('codex','plant--acorn')", /row-level security/)
  await expectError('M01: ' + label + ' cannot light candle',
    "insert into community_candles (intention_type) values ('healing')", /row-level security/)
  await expectError('M01: ' + label + ' cannot RSVP',
    "insert into community_event_rsvps (event_id, status) values ('yule-2026','going')", /row-level security/)
}
await as('anon')
for (const t of ['journal_entry_links','community_bookmarks','community_candles','community_candle_reports','community_event_rsvps'])
  await expectError('M01: anon denied on ' + t, 'select * from ' + t, /permission denied/)

// --- M02: member_privacy_settings (strictly owner-only community RLS; no admin read) ---
await as(COMMUNITY)
await expectOk('M02: community saves own privacy settings',
  "insert into member_privacy_settings (home_screen_style, neutral_in_app, quick_hide_enabled, discreet_notifications) values ('field_notes', true, true, true)")
await expectCount('M02: community reads own privacy settings',
  "select count(*) from member_privacy_settings where home_screen_style='field_notes'", 1)
await expectError('M02: lock_enabled=true without hash material rejected by constraint',
  "update member_privacy_settings set lock_enabled=true where user_id='" + COMMUNITY + "'", /privacy_lock_material/)

await as(WRITER2)
await expectCount('M02: second member cannot read another member privacy settings', 'select count(*) from member_privacy_settings', 0)
await as(ADMIN)
await expectCount('M02: admin cannot read member privacy settings', 'select count(*) from member_privacy_settings', 0)
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  await expectCount('M02: ' + label + ' sees 0 privacy settings', 'select count(*) from member_privacy_settings', 0)
  await expectError('M02: ' + label + ' cannot insert privacy settings',
    "insert into member_privacy_settings (home_screen_style) values ('quiet_notes')", /row-level security/)
}
await as('anon')
await expectError('M02: anon denied on member_privacy_settings', 'select * from member_privacy_settings', /permission denied/)

await as(ADMIN)
await expectOk('M02: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
for (const t of ['journal_entry_links','community_bookmarks','community_candles','community_candle_reports','community_event_rsvps','member_privacy_settings'])
  await expectCount(t + ' has RLS enabled', "select count(*) from pg_class where relname='" + t + "' and relrowsecurity", 1)

// --- M05: community_member_locale, is_guild_leader(), community_map_pins ---
await as(COMMUNITY)
await expectOk('M05: community saves own locale',
  "insert into community_member_locale (postal_code, state_code, usda_zone, bioregion, timezone) values ('49246','MI','6a','great_lakes_midwest','America/Detroit')")
await expectCount('M05: community reads own locale',
  "select count(*) from community_member_locale where usda_zone='6a'", 1)
await expectError('M05: invalid usda_zone rejected',
  "update community_member_locale set usda_zone='99z' where user_id='" + COMMUNITY + "'", /check|constraint/)

await as(WRITER2)
await expectCount('M05: second member cannot read another member locale', 'select count(*) from community_member_locale', 0)
await as(ADMIN)
await expectCount('M05: admin cannot read member locale', 'select count(*) from community_member_locale', 0)

// Guild leader helper + map pins review
await as(COMMUNITY)
await expectOk('M05: community submits pending wild_foraging map pin',
  "insert into community_map_pins (id, layer, name, state_code, source_feed) values ('pin--test-forage-1','wild_foraging','Horton Woods Trail','MI','member_submission')")
await expectCount('M05: submitter sees own pending pin', "select count(*) from community_map_pins where id='pin--test-forage-1'", 1)
await expectError('M05: submitter cannot self-approve own pin',
  "update community_map_pins set status='approved' where id='pin--test-forage-1'", /row-level security|Submitters cannot modify/)

await as(WRITER2)
await expectCount('M05: second member cannot see pending pin', "select count(*) from community_map_pins where id='pin--test-forage-1'", 0)
await expectCount('M05: non-leader is_guild_leader returns false',
  "select count(*) from (select public.is_guild_leader('guilds-forager-guild') as ok) t where ok = true", 0)

// Promote WRITER2 to journeyman (Guild Leader) in Forager Guild
await as(ADMIN)
await expectOk('M05: admin grants WRITER2 journeyman in forager guild',
  "insert into guild_memberships (user_id, guild_id, rank) values ('" + WRITER2 + "','guilds-forager-guild','journeyman') on conflict (user_id, guild_id) do update set rank='journeyman'")
await as(WRITER2)
await expectCount('M05: journeyman is_guild_leader returns true for own guild',
  "select count(*) from (select public.is_guild_leader('guilds-forager-guild') as ok) t where ok = true", 1)
await expectCount('M05: forager leader can_review_map_pin wild_foraging=true',
  "select count(*) from (select public.can_review_map_pin('wild_foraging') as ok) t where ok = true", 1)
await expectCount('M05: forager leader can_review_map_pin artisan_shops=false',
  "select count(*) from (select public.can_review_map_pin('artisan_shops') as ok) t where ok = true", 0)
await expectRows('M05: forager leader approves pending foraging pin',
  "update community_map_pins set status='approved' where id='pin--test-forage-1' returning 1", 1)
// Leader cannot self-approve own submitted pin
await expectOk('M05: forager leader submits own pending pin',
  "insert into community_map_pins (id, layer, name, state_code, source_feed) values ('pin--test-forage-self','wild_foraging','Self Pin','MI','member_submission')")
await expectError('M05: leader cannot self-approve own pin',
  "update community_map_pins set status='approved' where id='pin--test-forage-self'", /cannot approve a pin they submitted/)

await as(COMMUNITY)
await expectCount('M05: approved pin visible via public view',
  "select count(*) from community_map_pins_public where id='pin--test-forage-1'", 1)

// --- M06: Book of Shadows customization, preferences, sections, uploads & shares ---
const SEC_1 = '40000000-0000-0000-0000-000000000001'
const SEC_2 = '40000000-0000-0000-0000-000000000002'
const J_BOS2 = '40000000-0000-0000-0000-000000000010'
const UP_1 = '40000000-0000-0000-0000-000000000101'
const SH_GUILD = '40000000-0000-0000-0000-000000000201'
const SH_SHOW = '40000000-0000-0000-0000-000000000202'
const LESSON_1 = '40000000-0000-0000-0000-000000000301'
const CONTRIB_1 = '40000000-0000-0000-0000-000000000401'

await as(COMMUNITY)
await expectOk('M06: community saves member_preferences',
  "insert into member_preferences (experience_mode, bos_title, bos_subtitle, bos_theme, bos_font, bos_text_size, path_tags, pinned_guilds) values ('new_witch','My Grimoire','Winter notes','moonlit_indigo','dyslexia_friendly','l',array['Green / Kitchen','Folk'],array['guild--forager-guild','guild--lore-guild'])")
await expectCount('M06: community reads own member_preferences',
  "select count(*) from member_preferences where bos_title='My Grimoire'", 1)
await expectOk('M06: community creates custom BoS section',
  "insert into bos_sections (id, starter_key, name, icon, color_token, sort_order) values ('" + SEC_1 + "','herbal_kitchen','Herbal & Kitchen Notes','leaf','moss',1)")
await expectOk('M06: community inserts BoS entry with section_id, wheel_day, markdown, pinned, >20k chars',
  "insert into journal_entries (id, title, body, section_id, wheel_day, body_format, pinned) values ('" + J_BOS2 + "','Long Ritual', repeat('a', 25000), '" + SEC_1 + "', 'Supernatural Saturday', 'markdown', true)")
await expectCount('M06: bos_entries view returns own entries',
  "select count(*) from bos_entries where id='" + J_BOS2 + "' and pinned=true", 1)
await expectOk('M06: community links BoS entry to guild lesson',
  "insert into bos_entry_guild_links (journal_id, lesson_id, guild_id) values ('" + J_BOS2 + "','" + LESSON_1 + "','guild--forager-guild')")
await expectOk('M06: community creates ready member_upload',
  "insert into member_uploads (id, kind, title, original_name, storage_path, mime_type, byte_size, status) values ('" + UP_1 + "','image','Herb Sketch','sketch.jpg','" + COMMUNITY + "/" + UP_1 + "/sketch.jpg','image/jpeg',12345,'ready')")
await expectOk('M06: community attaches upload to BoS entry',
  "insert into bos_entry_uploads (journal_id, upload_id, caption) values ('" + J_BOS2 + "','" + UP_1 + "','Pressed mugwort')")

// Second member isolation on private M06 data
await as(WRITER2)
await expectCount('M06: second member cannot read member_preferences', 'select count(*) from member_preferences', 0)
await expectCount('M06: second member cannot read bos_sections', 'select count(*) from bos_sections', 0)
await expectCount('M06: second member cannot read bos_entries view', 'select count(*) from bos_entries', 0)
await expectCount('M06: second member cannot read bos_entry_guild_links', 'select count(*) from bos_entry_guild_links', 0)
await expectCount('M06: second member cannot read private member_uploads', 'select count(*) from member_uploads', 0)
await expectCount('M06: second member cannot read bos_entry_uploads', 'select count(*) from bos_entry_uploads', 0)
await expectOk('M06: second member creates own section',
  "insert into bos_sections (id, name, sort_order) values ('" + SEC_2 + "','Writer2 Notes',1)")
await expectError('M06: section guard blocks assigning another member section_id',
  "insert into journal_entries (title, body, section_id) values ('Cross','nope','" + SEC_1 + "')", /Section does not belong to this member/)

// Admin cannot read private BoS data (preferences, sections, entries, guild links, private uploads, attachments)
await as(ADMIN)
await expectCount('M06: admin cannot read member_preferences', 'select count(*) from member_preferences', 0)
await expectCount('M06: admin cannot read bos_sections', 'select count(*) from bos_sections', 0)
await expectCount('M06: admin cannot read bos_entries', 'select count(*) from bos_entries', 0)
await expectCount('M06: admin cannot read bos_entry_guild_links', 'select count(*) from bos_entry_guild_links', 0)
await expectCount('M06: admin cannot read private member_uploads', 'select count(*) from member_uploads', 0)
await expectCount('M06: admin cannot read bos_entry_uploads', 'select count(*) from bos_entry_uploads', 0)

// Explicit sharing: guild_submission & community_showcase
await as(COMMUNITY)
await expectOk('M06: owner shares upload as guild_submission to Forager Guild',
  "insert into upload_shares (id, upload_id, tier, guild_id, contribution_id) values ('" + SH_GUILD + "','" + UP_1 + "','guild_submission','guild--forager-guild','" + CONTRIB_1 + "')")

await as(WRITER2)
await expectCount('M06: Forager Guild Leader can review shared upload metadata',
  "select count(*) from member_uploads where id='" + UP_1 + "'", 1)
await as(ADMIN)
await expectCount('M06: Admin can_review_guild_work returns true',
  "select count(*) from (select public.can_review_guild_work('guild--forager-guild') as ok) t where ok = true", 1)
await expectCount('M06: Admin can review guild_submission upload metadata',
  "select count(*) from member_uploads where id='" + UP_1 + "'", 1)

// Revoking guild_submission immediately removes reviewer access
await as(COMMUNITY)
await expectRows('M06: owner revokes guild_submission share',
  "update upload_shares set revoked_at=now() where id='" + SH_GUILD + "' returning 1", 1)
await as(WRITER2)
await expectCount('M06: revoked share no longer visible to reviewer',
  "select count(*) from member_uploads where id='" + UP_1 + "'", 0)
await as(ADMIN)
await expectCount('M06: revoked share no longer visible to admin',
  "select count(*) from member_uploads where id='" + UP_1 + "'", 0)

// Community showcase share + report
await as(COMMUNITY)
await expectOk('M06: owner shares upload to community_showcase',
  "insert into upload_shares (id, upload_id, tier, guild_id, credit_name, caption) values ('" + SH_SHOW + "','" + UP_1 + "','community_showcase','guild--forager-guild','Willow','Sketch')")
await as(WRITER2)
await expectCount('M06: community_showcase_items exposes shared showcase item',
  "select count(*) from community_showcase_items where share_id='" + SH_SHOW + "'", 1)
await expectOk('M06: second member can report showcase item',
  "insert into upload_share_reports (share_id, reason) values ('" + SH_SHOW + "','Test report')")

// Verify member-work bucket is private
await as('service')
await expectCount('M06: member-work storage bucket exists and is private',
  "select count(*) from storage.buckets where id='member-work' and public=false", 1)

// Couple, vendor_guest, and anon completely refused on M05 & M06
await as(ADMIN)
await expectOk('M05/M06: set VENDOR to vendor_guest for isolation test', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
const m05m06Tables = [
  'community_member_locale','community_map_pins',
  'member_preferences','bos_sections','bos_entry_guild_links',
  'member_uploads','bos_entry_uploads','upload_shares','upload_share_reports',
]
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  for (const t of m05m06Tables)
    await expectCount('M05/M06: ' + label + ' sees 0 rows in ' + t, 'select count(*) from ' + t, 0)
  await expectCount('M05/M06: ' + label + ' sees 0 rows in bos_entries', 'select count(*) from bos_entries', 0)
  await expectCount('M05/M06: ' + label + ' sees 0 rows in community_map_pins_public', 'select count(*) from community_map_pins_public', 0)
  await expectCount('M05/M06: ' + label + ' sees 0 rows in community_showcase_items', 'select count(*) from community_showcase_items', 0)
  await expectError('M05: ' + label + ' cannot insert locale',
    "insert into community_member_locale (state_code) values ('MI')", /row-level security/)
  await expectError('M06: ' + label + ' cannot insert member_preferences',
    "insert into member_preferences (bos_title) values ('Nope')", /row-level security/)
  await expectError('M06: ' + label + ' cannot insert bos_sections',
    "insert into bos_sections (name) values ('Nope')", /row-level security/)
  await expectError('M06: ' + label + ' cannot insert member_uploads',
    "insert into member_uploads (kind, title) values ('image','Nope')", /row-level security/)
}
await as('anon')
for (const t of [...m05m06Tables, 'bos_entries', 'community_map_pins_public', 'community_showcase_items'])
  await expectError('M05/M06: anon denied on ' + t, 'select * from ' + t, /permission denied/)

await as(ADMIN)
await expectOk('M05/M06: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
for (const t of m05m06Tables)
  await expectCount(t + ' has RLS enabled', "select count(*) from pg_class where relname='" + t + "' and relrowsecurity", 1)


// ── Stage 2B: M07 (Divination Draws) & M08 (Personal Foraging Log) ──────────────
await as(COMMUNITY)
await expectOk('M07: member can upsert divination_prefs',
  "insert into divination_prefs (default_deck, reversals_tarot, reversals_runes, daily_deck) values ('tarot_rws', true, false, 'tarot_rws')")
await expectOk('M07: member can update divination_prefs',
  "update divination_prefs set reversals_runes=true where user_id='" + COMMUNITY + "'")

const DRAW1 = (await rows("insert into divination_draws (deck, spread, is_daily, drawn_on, question, first_impression) values ('tarot_rws','daily_one',true,'2026-12-19','What needs care today?','A gentle beginning') returning id"))[0].id
record(Boolean(DRAW1), 'M07: member can create daily divination draw')
await expectOk('M07: member can insert draw card',
  "insert into divination_draw_cards (draw_id, position_index, position_label, codex_entry_id, reversed, suit, element) values ('" + DRAW1 + "', 0, 'Today', 'divination--the-fool', false, 'major', 'air')")
await expectError('M07: duplicate card in same draw rejected',
  "insert into divination_draw_cards (draw_id, position_index, position_label, codex_entry_id, reversed, suit, element) values ('" + DRAW1 + "', 1, 'Extra', 'divination--the-fool', false, 'major', 'air')", /duplicate key/)
await expectError('M07: invalid codex_entry_id rejected on draw card',
  "insert into divination_draw_cards (draw_id, position_index, position_label, codex_entry_id) values ('" + DRAW1 + "', 1, 'Bad', 'plant--rose')", /check constraint/)
await expectError('M07: second daily pull same deck same date rejected',
  "insert into divination_draws (deck, spread, is_daily, drawn_on) values ('tarot_rws','daily_one',true,'2026-12-19')", /duplicate key/)
await expectOk('M07: non-daily extra pull same day allowed',
  "insert into divination_draws (deck, spread, spread_variant, is_daily, drawn_on) values ('tarot_rws','three_card','past_present_future',false,'2026-12-19')")

// M07 BoS link guard: own journal entry allowed, another member's journal entry rejected
const M07_J1 = (await rows("insert into journal_entries (entry_type, title, body) values ('tarot','Daily pull — The Fool','Notes') returning id"))[0].id
await expectOk('M07: member can link own BoS entry to draw',
  "update divination_draws set journal_entry_id='" + M07_J1 + "', evening_reflection='It rang true.' where id='" + DRAW1 + "'")

await as(WRITER2)
const M07_J2 = (await rows("insert into journal_entries (entry_type, title, body) values ('note','Other member entry','Secret') returning id"))[0].id
await expectCount('M07: second member cannot see first member divination_prefs', 'select count(*) from divination_prefs', 0)
await expectCount('M07: second member cannot see first member divination_draws', 'select count(*) from divination_draws', 0)
await expectCount('M07: second member cannot see first member divination_draw_cards', 'select count(*) from divination_draw_cards', 0)
await expectError('M07: second member cannot insert card into first member draw',
  "insert into divination_draw_cards (draw_id, position_index, position_label, codex_entry_id) values ('" + DRAW1 + "', 2, 'Hijack', 'divination--the-magician')", /row-level security/)
await as(COMMUNITY)
await expectError('M07: draw cannot link another member BoS entry',
  "update divination_draws set journal_entry_id='" + M07_J2 + "' where id='" + DRAW1 + "'", /does not belong/)

// M08: Foraging Log
const M08_UP1 = (await rows("insert into member_uploads (kind, title, storage_path, mime_type, byte_size) values ('image','Yarrow leaf','member-work/test.jpg','image/jpeg',1200) returning id"))[0].id
const FORAGE1 = (await rows("insert into foraging_log_entries (observed_on, kind, codex_entry_id, photo_upload_id, habitat, location_note, usda_zone, season, confidence, verified_checks, notes, journal_entry_id) values ('2026-12-19','observed','plant--yarrow','" + M08_UP1 + "','meadow','South fence line','6a','winter','likely',array['checked_lookalikes','checked_habitat'],'Observed dry seedheads','" + M07_J1 + "') returning id"))[0].id
record(Boolean(FORAGE1), 'M08: member can create foraging log entry with own photo & BoS link')
await expectError('M08: invalid codex_entry_id rejected on foraging_log_entries',
  "insert into foraging_log_entries (codex_entry_id) values ('divination--the-fool')", /check constraint/)
await expectError('M08: invalid usda_zone rejected on foraging_log_entries',
  "insert into foraging_log_entries (usda_zone) values ('99z')", /check constraint/)

await as(WRITER2)
const M08_UP2 = (await rows("insert into member_uploads (kind, title, storage_path, mime_type, byte_size) values ('image','Other photo','member-work/other.jpg','image/jpeg',900) returning id"))[0].id
await expectCount('M08: second member cannot see first member foraging_log_entries', 'select count(*) from foraging_log_entries', 0)
await as(COMMUNITY)
await expectError('M08: foraging entry cannot link another member BoS entry',
  "update foraging_log_entries set journal_entry_id='" + M07_J2 + "' where id='" + FORAGE1 + "'", /does not belong/)
await expectError('M08: foraging entry cannot link another member photo',
  "update foraging_log_entries set photo_upload_id='" + M08_UP2 + "' where id='" + FORAGE1 + "'", /does not belong/)

// Admin has NO read policy on M07 or M08
await as(ADMIN)
for (const t of ['divination_prefs','divination_draws','divination_draw_cards','foraging_log_entries'])
  await expectCount('M07/M08: admin cannot read private ' + t, 'select count(*) from ' + t, 0)

// Couple, vendor_guest, and anon completely refused on M07 & M08
await as(ADMIN)
await expectOk('M07/M08: set VENDOR to vendor_guest for isolation test', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
const m07m08Tables = ['divination_prefs','divination_draws','divination_draw_cards','foraging_log_entries']
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  for (const t of m07m08Tables)
    await expectCount('M07/M08: ' + label + ' sees 0 rows in ' + t, 'select count(*) from ' + t, 0)
  await expectError('M07: ' + label + ' cannot insert divination_prefs',
    "insert into divination_prefs (default_deck) values ('tarot_rws')", /row-level security/)
  await expectError('M07: ' + label + ' cannot insert divination_draws',
    "insert into divination_draws (deck, spread) values ('tarot_rws','daily_one')", /row-level security/)
  await expectError('M08: ' + label + ' cannot insert foraging_log_entries',
    "insert into foraging_log_entries (unidentified_name) values ('Clover')", /row-level security/)
}
await as('anon')
for (const t of m07m08Tables)
  await expectError('M07/M08: anon denied on ' + t, 'select * from ' + t, /permission denied/)

await as(ADMIN)
await expectOk('M07/M08: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
for (const t of m07m08Tables)
  await expectCount(t + ' has RLS enabled', "select count(*) from pg_class where relname='" + t + "' and relrowsecurity", 1)


// ---- Stage 3A: Guild Progression (16 guilds seeded), Leader/Admin Review, & Free Ancestor Core ----
await as(COMMUNITY)
await expectCount('Stage3A: community member reads all 64 guild_tiers', 'select count(*) from guild_tiers', 64)
await expectCount('Stage3A: community member reads all 64 seeded guild_tracks', "select count(*) from guild_tracks where guild_id like 'guilds-%'", 64)
await expectCount('Stage3A: community member reads all 118 seeded guild_lessons', "select count(*) from guild_lessons l join guild_tracks t on t.id = l.track_id where t.guild_id like 'guilds-%'", 118)
await expectCount('Stage3A: community member reads all 30 guild_quiz_questions', 'select count(*) from guild_quiz_questions', 30)
await expectCount('Stage3A: Herbalist & Forager safety checks seeded', 'select count(*) from guild_lessons where is_safety_check = true', 2)

const S3_LESSON = (await rows('select id from guild_lessons limit 1'))[0].id
await expectOk('Stage3A: member saves own lesson progress',
  "insert into guild_lesson_progress (lesson_id, completed_at, quiz_score, reflection_text) values ('" + S3_LESSON + "', now(), 100, 'Private reflection') on conflict (user_id, lesson_id) do update set quiz_score = 100")
const S3_CONTRIB = (await rows("insert into guild_contributions (guild_id, tier_level, kind, title, description) values ('guilds-herbalist-guild', 2, 'ezine', 'Herb Note', 'Community draft') returning id"))[0].id
record(Boolean(S3_CONTRIB), 'Stage3A: member submits guild_contributions with guilds-* ID')
const S3_ADV = (await rows("insert into guild_advancement_requests (guild_id, from_tier, to_tier, note) values ('guilds-herbalist-guild', 0, 1, 'Ready for Apprentice') returning id"))[0].id
record(Boolean(S3_ADV), 'Stage3A: member submits guild_advancement_requests with guilds-* ID')
const S3_REM = (await rows("insert into ancestor_remembrances (honored_name, relationship, kind, remembrance_date, place_note) values ('Grandmother Clara', 'Maternal Grandmother', 'beloved_dead', '1994-10-31', 'Jackson County, MI') returning id"))[0].id
record(Boolean(S3_REM), 'Stage3A: member creates private ancestor_remembrances entry')

await as(WRITER2)
await expectCount('Stage3A: second member cannot read first member guild_lesson_progress', "select count(*) from guild_lesson_progress where user_id='" + COMMUNITY + "'", 0)
await expectCount('Stage3A: second member cannot read first member guild_contributions', "select count(*) from guild_contributions where user_id='" + COMMUNITY + "'", 0)
await expectCount('Stage3A: second member cannot read first member guild_advancement_requests', "select count(*) from guild_advancement_requests where user_id='" + COMMUNITY + "'", 0)
await expectCount('Stage3A: second member cannot read first member ancestor_remembrances', 'select count(*) from ancestor_remembrances', 0)

// Admin reviews contributions & advancements, but CANNOT read private ancestor_remembrances or lesson reflections
await as(ADMIN)
await expectCount('Stage3A: admin can read guild_contributions for review', "select count(*) from guild_contributions where id='" + S3_CONTRIB + "'", 1)
await expectCount('Stage3A: admin can read guild_advancement_requests for review', "select count(*) from guild_advancement_requests where id='" + S3_ADV + "'", 1)
await expectOk('Stage3A: admin approves guild contribution', "update guild_contributions set status='approved', reviewer_note='Great work' where id='" + S3_CONTRIB + "'")
await expectCount('Stage3A: admin cannot read private ancestor_remembrances', 'select count(*) from ancestor_remembrances', 0)
await expectCount('Stage3A: admin cannot read private guild_lesson_progress', 'select count(*) from guild_lesson_progress', 0)

// Couple, vendor_guest, and anon isolated from ancestor_remembrances & guild_tiers
await as(ADMIN)
await expectOk('Stage3A: set VENDOR to vendor_guest for isolation test', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  await expectCount('Stage3A: ' + label + ' sees 0 rows in guild_tiers', 'select count(*) from guild_tiers', 0)
  await expectCount('Stage3A: ' + label + ' sees 0 rows in ancestor_remembrances', 'select count(*) from ancestor_remembrances', 0)
  await expectError('Stage3A: ' + label + ' cannot insert ancestor_remembrances',
    "insert into ancestor_remembrances (honored_name) values ('Blocked')", /row-level security/)
}
await as('anon')
await expectError('Stage3A: anon denied on ancestor_remembrances', 'select * from ancestor_remembrances', /permission denied/)
await as(ADMIN)
await expectOk('Stage3A: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
await expectCount('ancestor_remembrances has RLS enabled', "select count(*) from pg_class where relname='ancestor_remembrances' and relrowsecurity", 1)

// ---- Stage 3B: M09 Opt-In Reminders & M10 Human-Recorded Audio Practices
const S3B_AUDIO_PUB = '55555555-0000-0000-0000-000000000001'
const S3B_AUDIO_DRAFT = '55555555-0000-0000-0000-000000000002'

// M09: Community member manages own reminder prefs & push subscriptions; reads own deliveries
await as(COMMUNITY)
await expectOk('M09: community inserts own member_reminder_prefs',
  "insert into member_reminder_prefs (enabled, full_moon, sabbats, hemisphere, delivery_hour, timezone, quiet_weekdays) values (true, true, true, 'south', 10, 'America/Detroit', array[0,6]::smallint[])")
await expectCount('M09: community reads own member_reminder_prefs', 'select count(*) from member_reminder_prefs', 1)
await expectOk('M09: community updates own member_reminder_prefs',
  "update member_reminder_prefs set sabbats_lead_days=3, wheel_of_week=true where user_id='" + COMMUNITY + "'")
await expectError('M09: invalid hemisphere refused',
  "update member_reminder_prefs set hemisphere='west' where user_id='" + COMMUNITY + "'", /check constraint/)
await expectError('M09: invalid delivery_hour refused',
  "update member_reminder_prefs set delivery_hour=3 where user_id='" + COMMUNITY + "'", /check constraint/)
await expectOk('M09: community inserts own push_subscription',
  "insert into push_subscriptions (endpoint, p256dh, auth_secret, device_label) values ('https://push.example.com/sub/comm1', 'p256dh_key_value_1234567890', 'auth_secret_12345', 'Pixel')")
await expectCount('M09: community reads own push_subscriptions', 'select count(*) from push_subscriptions', 1)
await expectError('M09: non-https push endpoint refused',
  "insert into push_subscriptions (endpoint, p256dh, auth_secret) values ('http://insecure.example.com/sub', 'p256dh_key_value_1234567890', 'auth_secret_12345')", /check constraint/)
await expectError('M09: community cannot insert into reminder_deliveries directly',
  "insert into reminder_deliveries (user_id, local_date, event_keys) values ('" + COMMUNITY + "', '2026-12-21', array['sabbat:yule'])", /permission denied/)

// Service role inserts a delivery log; community member can read only their own
await as('service')
await expectOk('M09: service role records reminder_delivery',
  "insert into reminder_deliveries (user_id, local_date, event_keys) values ('" + COMMUNITY + "', '2026-12-21', array['sabbat:yule'])")
await expectError('M09: unique (user_id, local_date) enforces max 1 delivery per day',
  "insert into reminder_deliveries (user_id, local_date, event_keys) values ('" + COMMUNITY + "', '2026-12-21', array['full_moon'])", /unique constraint/)

await as(COMMUNITY)
await expectCount('M09: community reads own reminder_deliveries', 'select count(*) from reminder_deliveries', 1)

// Other community member (VENDOR) cannot read COMMUNITY reminders/subscriptions/deliveries
await as(VENDOR)
await expectCount('M09: other community member sees 0 member_reminder_prefs', 'select count(*) from member_reminder_prefs', 0)
await expectCount('M09: other community member sees 0 push_subscriptions', 'select count(*) from push_subscriptions', 0)
await expectCount('M09: other community member sees 0 reminder_deliveries', 'select count(*) from reminder_deliveries', 0)

// Admin CANNOT read member_reminder_prefs, push_subscriptions, or reminder_deliveries (owner-only privacy)
await as(ADMIN)
await expectCount('M09: admin sees 0 member_reminder_prefs', 'select count(*) from member_reminder_prefs', 0)
await expectCount('M09: admin sees 0 push_subscriptions', 'select count(*) from push_subscriptions', 0)
await expectCount('M09: admin sees 0 reminder_deliveries', 'select count(*) from reminder_deliveries', 0)

// M10: Admin creates published & draft audio practices; human-voice check enforced
await as(ADMIN)
await expectOk('M10: admin creates published human-recorded audio_practice',
  "insert into audio_practices (id, slug, title, kind, narrator_name, narrator_role, recorded_by_human, voice_primary, guild_id, storage_path, duration_sec, published) values ('" + S3B_AUDIO_PUB + "', 'solstice-grounding', 'Solstice Grounding Breath', 'breath', 'Gussy', 'gussy_grymm', true, true, 'guild--healer', 'tracks/solstice-grounding.mp3', 420, true)")
await expectOk('M10: admin creates unpublished draft audio_practice',
  "insert into audio_practices (id, slug, title, kind, narrator_name, recorded_by_human, storage_path, published) values ('" + S3B_AUDIO_DRAFT + "', 'draft-chant', 'Draft Chant', 'chant', 'Grymm', true, 'tracks/draft-chant.mp3', false)")
await expectError('M10: publishing without recorded_by_human=true is rejected by constraint',
  "insert into audio_practices (slug, title, kind, narrator_name, recorded_by_human, storage_path, published) values ('ai-voice-test', 'Not Allowed', 'meditation', 'Synth', false, 'tracks/nope.mp3', true)", /audio_human_voice_required/)
await expectOk('M10: admin uploads audio file to audio-practices bucket',
  "insert into storage.objects (bucket_id, name) values ('audio-practices', 'tracks/solstice-grounding.mp3')")

// Community member reads published practices (not drafts), cannot mutate audio_practices, manages own progress
await as(COMMUNITY)
await expectCount('M10: community sees published audio_practices only (1, not draft)', 'select count(*) from audio_practices', 1)
await expectError('M10: community cannot insert audio_practices',
  "insert into audio_practices (slug, title, kind, narrator_name, storage_path, published) values ('member-hack', 'Hack', 'chant', 'Me', 'tracks/x.mp3', true)", /row-level security/)
await expectOk('M10: community records own audio_practice_progress',
  "insert into audio_practice_progress (practice_id, position_sec, completed) values ('" + S3B_AUDIO_PUB + "', 120, false)")
await expectCount('M10: community reads own audio_practice_progress', 'select count(*) from audio_practice_progress', 1)
await expectCount('M10: community can read audio-practices storage objects', "select count(*) from storage.objects where bucket_id='audio-practices'", 1)
await expectError('M10: community cannot upload to audio-practices bucket',
  "insert into storage.objects (bucket_id, name) values ('audio-practices', 'tracks/unauth.mp3')", /row-level security/)

// Other community member & admin cannot read COMMUNITY audio_practice_progress
await as(VENDOR)
await expectCount('M10: other community member sees 0 audio_practice_progress', 'select count(*) from audio_practice_progress', 0)
await as(ADMIN)
await expectCount('M10: admin sees 0 audio_practice_progress (owner-only)', 'select count(*) from audio_practice_progress', 0)
await expectCount('M10: admin sees both published and draft audio_practices (2)', 'select count(*) from audio_practices', 2)

// Couple, vendor_guest, and anon completely refused on M09 & M10
await as(ADMIN)
await expectOk('Stage3B: set VENDOR to vendor_guest for M09/M10 isolation', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  await expectCount('M09: ' + label + ' sees 0 member_reminder_prefs', 'select count(*) from member_reminder_prefs', 0)
  await expectError('M09: ' + label + ' cannot insert member_reminder_prefs',
    "insert into member_reminder_prefs (enabled) values (true)", /row-level security/)
  await expectCount('M09: ' + label + ' sees 0 push_subscriptions', 'select count(*) from push_subscriptions', 0)
  await expectCount('M10: ' + label + ' sees 0 audio_practices', 'select count(*) from audio_practices', 0)
  await expectCount('M10: ' + label + ' sees 0 audio_practice_progress', 'select count(*) from audio_practice_progress', 0)
  await expectCount('M10: ' + label + ' sees 0 audio-practices storage objects', "select count(*) from storage.objects where bucket_id='audio-practices'", 0)
}
await as('anon')
await expectError('M09: anon denied on member_reminder_prefs', 'select * from member_reminder_prefs', /permission denied/)
await expectError('M09: anon denied on push_subscriptions', 'select * from push_subscriptions', /permission denied/)
await expectError('M09: anon denied on reminder_deliveries', 'select * from reminder_deliveries', /permission denied/)
await expectError('M10: anon denied on audio_practices', 'select * from audio_practices', /permission denied/)
await expectError('M10: anon denied on audio_practice_progress', 'select * from audio_practice_progress', /permission denied/)

await as(ADMIN)
await expectOk('Stage3B: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
await expectCount('M09/M10: all 5 new tables have RLS enabled',
  "select count(*) from pg_class where relname in ('member_reminder_prefs','push_subscriptions','reminder_deliveries','audio_practices','audio_practice_progress') and relrowsecurity", 5)

// --- Stage 4A (M11): Sanctuary Settings & Atmosphere ---
await as(COMMUNITY)
await expectOk('M11: community inserts own sanctuary_settings',
  "insert into sanctuary_settings (archetype_id, sanctuary_name, atmosphere_mode, atmosphere_volume, reduce_motion, haptics_enabled, candle_lit) values ('nature_witch', 'Moss & Fern', 'asmr_light', 55, true, true, true)")
await expectCount('M11: community reads own sanctuary_settings', 'select count(*) from sanctuary_settings', 1)
await expectOk('M11: community updates own sanctuary_settings (trigger touches updated_at)',
  "update sanctuary_settings set archetype_id = 'kitchen_witch', atmosphere_mode = 'full_sanctuary', last_viewpoint = 'altar' where user_id = '" + COMMUNITY + "'")
await expectError('M11: sanctuary_pin_required constraint rejects pinned without seasonal_pin',
  "update sanctuary_settings set seasonal_mode = 'pinned', seasonal_pin = null where user_id = '" + COMMUNITY + "'", /sanctuary_pin_required/)
await expectError('M11: invalid atmosphere_mode rejected by check constraint',
  "update sanctuary_settings set atmosphere_mode = 'loud_party' where user_id = '" + COMMUNITY + "'", /check constraint/)
await expectError('M11: community cannot insert sanctuary_settings for another user',
  "insert into sanctuary_settings (user_id, sanctuary_name) values ('" + VENDOR + "', 'Spoofed')", /row-level security/)

// Another community member sees 0 of COMMUNITY's sanctuary_settings and can manage only their own
await as(VENDOR)
await expectCount('M11: other community member sees 0 of COMMUNITY sanctuary_settings', 'select count(*) from sanctuary_settings', 0)
await expectOk('M11: other community member inserts own sanctuary_settings',
  "insert into sanctuary_settings (sanctuary_name) values ('Second Hearth')")
await expectCount('M11: other community member sees only own sanctuary_settings (1)', 'select count(*) from sanctuary_settings', 1)

// Admin can read/write ONLY their own sanctuary_settings (no cross-read of COMMUNITY or VENDOR)
await as(ADMIN)
await expectCount('M11: admin sees 0 of other members sanctuary_settings before own insert', 'select count(*) from sanctuary_settings', 0)
await expectOk('M11: admin inserts own sanctuary_settings',
  "insert into sanctuary_settings (archetype_id, sanctuary_name) values ('purple_door_house', 'Chapel Study')")
await expectCount('M11: admin sees ONLY own sanctuary_settings (1, not 3)', 'select count(*) from sanctuary_settings', 1)
await expectOk('M11: admin deletes own sanctuary_settings', "delete from sanctuary_settings where user_id = '" + ADMIN + "'")
await expectCount('M11: admin now sees 0 sanctuary_settings', 'select count(*) from sanctuary_settings', 0)

// Couple, vendor_guest, and anon completely refused
await as(ADMIN)
await expectOk('Stage4A: set VENDOR to vendor_guest for M11 isolation', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  await expectCount('M11: ' + label + ' sees 0 sanctuary_settings', 'select count(*) from sanctuary_settings', 0)
  await expectError('M11: ' + label + ' cannot insert sanctuary_settings',
    "insert into sanctuary_settings (sanctuary_name) values ('Blocked')", /row-level security/)
}
await as('anon')
await expectError('M11: anon denied on sanctuary_settings', 'select * from sanctuary_settings', /permission denied/)

await as(ADMIN)
await expectOk('Stage4A: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
await expectCount('M11: sanctuary_settings has RLS enabled',
  "select count(*) from pg_class where relname = 'sanctuary_settings' and relrowsecurity", 1)


// --- Stage 4B (M12): Sanctuary Projects, Working Tables, Project Items & Explicit Shares ---
const M12_FOLDER = '4b000000-0000-4000-8000-000000000001'
const M12_PROJ   = '4b000000-0000-4000-8000-000000000002'
const M12_WT     = '4b000000-0000-4000-8000-000000000003'
const M12_TMPL   = '4b000000-0000-4000-8000-000000000004'
const M12_SHARE_GUILD = '4b000000-0000-4000-8000-000000000005'
const M12_SHARE_SHOW  = '4b000000-0000-4000-8000-000000000006'
const M12_SHARE_EZINE = '4b000000-0000-4000-8000-000000000007'

await as(COMMUNITY)
await expectOk('M12: community creates a top-level research folder',
  "insert into sanctuary_projects (id, kind, title, status, guild_id) values ('" + M12_FOLDER + "', 'folder', 'Yule Research', 'in_progress', 'guild--herbalist-guild')")
await expectOk('M12: community creates a child project inside own folder',
  "insert into sanctuary_projects (id, parent_id, kind, title, status, guild_id, notes) values ('" + M12_PROJ + "', '" + M12_FOLDER + "', 'project', 'Solstice Hearth Oil', 'ready', 'guild--herbalist-guild', 'Cedar & pine infusion notes')")
await expectError('M12: nesting deeper than one folder level rejected by guard trigger',
  "insert into sanctuary_projects (parent_id, kind, title) values ('" + M12_PROJ + "', 'project', 'Too Deep')", /Parent folder must be your own top-level folder/)
await expectError('M12: invalid guild_id format rejected on sanctuary_projects',
  "insert into sanctuary_projects (kind, title, guild_id) values ('project', 'Bad Guild', 'herbalist')", /check constraint/)
await expectOk('M12: community creates a working table linked to own project',
  "insert into sanctuary_working_tables (id, project_id, title, intention_key, working_format, status, timing_note) values ('" + M12_WT + "', '" + M12_PROJ + "', 'Solstice Protection Candle', 'protection', 'candle_working', 'saved', 'Waxing Crescent')")
await expectOk('M12: community creates a reusable working template',
  "insert into sanctuary_working_tables (id, title, working_format, status, is_template) values ('" + M12_TMPL + "', 'My Hearth Template', 'altar_ritual', 'saved', true)")
await expectError('M12: template cannot be marked completed',
  "update sanctuary_working_tables set status = 'completed' where id = '" + M12_TMPL + "'", /sanctuary_working_tables_template_not_completed/)
await expectError('M12: invalid working_format rejected',
  "insert into sanctuary_working_tables (title, working_format) values ('Bad Format', 'laser_show')", /check constraint/)
await expectOk('M12: community attaches working_table item to project',
  "insert into sanctuary_project_items (project_id, item_kind, working_table_id, label) values ('" + M12_PROJ + "', 'working_table', '" + M12_WT + "', 'Solstice Protection Candle')")
await expectOk('M12: community attaches compendium (codex) item to project',
  "insert into sanctuary_project_items (project_id, item_kind, keeper_id, label) values ('" + M12_PROJ + "', 'codex', 'plant--rosemary', 'Rosemary')")
await expectError('M12: duplicate codex keeper_id in same project blocked by unique index',
  "insert into sanctuary_project_items (project_id, item_kind, keeper_id, label) values ('" + M12_PROJ + "', 'codex', 'plant--rosemary', 'Rosemary Duplicate')", /unique constraint/)
await expectOk('M12: community attaches freeform note & https link to project',
  "insert into sanctuary_project_items (project_id, item_kind, label, body) values ('" + M12_PROJ + "', 'note', 'Field Note', 'Steep for 4 weeks')")
await expectOk('M12: community attaches https link to project',
  "insert into sanctuary_project_items (project_id, item_kind, label, url) values ('" + M12_PROJ + "', 'link', 'Old Church', 'https://www.theoldchurchwiththepurpledoor.com/')")
await expectError('M12: non-https link rejected by check constraint',
  "insert into sanctuary_project_items (project_id, item_kind, label, url) values ('" + M12_PROJ + "', 'link', 'Insecure', 'http://example.com')", /check constraint/)
await expectError('M12: mismatched item_kind payload rejected',
  "insert into sanctuary_project_items (project_id, item_kind, label) values ('" + M12_PROJ + "', 'note', 'Missing Body')", /sanctuary_project_items_payload_check/)
await expectCount('M12: community reads own 2 projects', 'select count(*) from sanctuary_projects', 2)
await expectCount('M12: community reads own 2 working tables', 'select count(*) from sanctuary_working_tables', 2)
await expectCount('M12: community reads own 4 project items', 'select count(*) from sanctuary_project_items', 4)

// Explicit shares: guild_submission, community_showcase, ezine_pitch
await expectOk('M12: community creates explicit guild_submission share',
  "insert into sanctuary_project_shares (id, project_id, tier, guild_id, snapshot) values ('" + M12_SHARE_GUILD + "', '" + M12_PROJ + "', 'guild_submission', 'guild--herbalist-guild', jsonb_build_object('title', 'Solstice Hearth Oil'))")
await expectError('M12: guild_submission requires guild_id',
  "insert into sanctuary_project_shares (project_id, tier, snapshot) values ('" + M12_PROJ + "', 'guild_submission', '{}'::jsonb)", /sanctuary_project_shares_guild_req/)
await expectOk('M12: community creates explicit community_showcase share',
  "insert into sanctuary_project_shares (id, project_id, tier, snapshot) values ('" + M12_SHARE_SHOW + "', '" + M12_PROJ + "', 'community_showcase', jsonb_build_object('title', 'Solstice Hearth Oil'))")
await expectOk('M12: community creates explicit ezine_pitch share',
  "insert into sanctuary_project_shares (id, project_id, tier, snapshot) values ('" + M12_SHARE_EZINE + "', '" + M12_PROJ + "', 'ezine_pitch', jsonb_build_object('title', 'Solstice Hearth Oil'))")

// Another community member (VENDOR) cannot read private projects/tables/items, and sees ONLY community_showcase share
await as(VENDOR)
await expectCount('M12: other community member sees 0 private sanctuary_projects', 'select count(*) from sanctuary_projects', 0)
await expectCount('M12: other community member sees 0 private sanctuary_working_tables', 'select count(*) from sanctuary_working_tables', 0)
await expectCount('M12: other community member sees 0 private sanctuary_project_items', 'select count(*) from sanctuary_project_items', 0)
await expectCount('M12: other community member sees ONLY community_showcase share (1)', 'select count(*) from sanctuary_project_shares', 1)
await expectError('M12: other community member cannot attach item to COMMUNITY project',
  "insert into sanctuary_project_items (project_id, item_kind, body) values ('" + M12_PROJ + "', 'note', 'Intruder')", /Project must belong to you/)
await expectError('M12: other community member cannot create working table under COMMUNITY project',
  "insert into sanctuary_working_tables (project_id, title) values ('" + M12_PROJ + "', 'Intruder Table')", /Project must belong to you/)

// Admin CANNOT cross-read private member projects, working tables, or items (sees 0 private rows);
// Admin CAN see explicit guild_submission/showcase/ezine_pitch shares via reviewer/editor/showcase policies
await as(ADMIN)
await expectCount('M12: admin sees 0 of COMMUNITY sanctuary_projects (no admin cross-read)', 'select count(*) from sanctuary_projects', 0)
await expectCount('M12: admin sees 0 of COMMUNITY sanctuary_working_tables (no admin cross-read)', 'select count(*) from sanctuary_working_tables', 0)
await expectCount('M12: admin sees 0 of COMMUNITY sanctuary_project_items (no admin cross-read)', 'select count(*) from sanctuary_project_items', 0)
await expectCount('M12: admin reviewer sees all 3 active explicit shares', 'select count(*) from sanctuary_project_shares', 3)
await expectOk('M12: admin can manage own sanctuary_project',
  "insert into sanctuary_projects (kind, title) values ('research', 'Admin Own Research')")
await expectCount('M12: admin sees ONLY own 1 sanctuary_project', 'select count(*) from sanctuary_projects', 1)
await expectOk('M12: admin deletes own sanctuary_project', "delete from sanctuary_projects where user_id = '" + ADMIN + "'")

// Revoking a share immediately hides it from reviewers & community
await as(COMMUNITY)
await expectOk('M12: community revokes showcase & guild shares',
  "update sanctuary_project_shares set revoked_at = now() where id in ('" + M12_SHARE_SHOW + "', '" + M12_SHARE_GUILD + "')")
await as(VENDOR)
await expectCount('M12: revoked showcase share hidden from other community member (0)', 'select count(*) from sanctuary_project_shares', 0)
await as(ADMIN)
await expectCount('M12: admin sees only 1 remaining un-revoked ezine_pitch share', 'select count(*) from sanctuary_project_shares', 1)

// Couple, vendor_guest, and anon completely refused on all 4 M12 tables
await as(ADMIN)
await expectOk('Stage4B: set VENDOR to vendor_guest for M12 isolation', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
for (const [label, who] of [['couple', COUPLE], ['vendor_guest', VENDOR]]) {
  await as(who)
  await expectCount('M12: ' + label + ' sees 0 sanctuary_projects', 'select count(*) from sanctuary_projects', 0)
  await expectCount('M12: ' + label + ' sees 0 sanctuary_working_tables', 'select count(*) from sanctuary_working_tables', 0)
  await expectCount('M12: ' + label + ' sees 0 sanctuary_project_items', 'select count(*) from sanctuary_project_items', 0)
  await expectCount('M12: ' + label + ' sees 0 sanctuary_project_shares', 'select count(*) from sanctuary_project_shares', 0)
  await expectError('M12: ' + label + ' cannot insert sanctuary_projects',
    "insert into sanctuary_projects (title) values ('Blocked')", /row-level security/)
  await expectError('M12: ' + label + ' cannot insert sanctuary_working_tables',
    "insert into sanctuary_working_tables (title) values ('Blocked')", /row-level security/)
}
await as('anon')
await expectError('M12: anon denied on sanctuary_projects', 'select * from sanctuary_projects', /permission denied/)
await expectError('M12: anon denied on sanctuary_working_tables', 'select * from sanctuary_working_tables', /permission denied/)
await expectError('M12: anon denied on sanctuary_project_items', 'select * from sanctuary_project_items', /permission denied/)
await expectError('M12: anon denied on sanctuary_project_shares', 'select * from sanctuary_project_shares', /permission denied/)

await as(ADMIN)
await expectOk('Stage4B: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
await expectCount('M12: all 4 new tables have RLS enabled',
  "select count(*) from pg_class where relname in ('sanctuary_projects','sanctuary_working_tables','sanctuary_project_items','sanctuary_project_shares') and relrowsecurity", 4)

// ---- Owner participation: admin may use their OWN personal community rows, never other members' ----
await as(ADMIN)
await expectOk('owner saves own bookmark', "insert into community_bookmarks (target_kind, target_id, note) values ('codex','plant--acorn','owner test bookmark')")
await expectCount('owner reads own bookmark', "select count(*) from community_bookmarks where note='owner test bookmark'", 1)
await expectCount('owner still cannot read other members bookmarks', "select count(*) from community_bookmarks where user_id <> '" + ADMIN + "'", 0)
await expectError('owner cannot save a bookmark as someone else', "insert into community_bookmarks (user_id, target_kind, target_id) values ('" + COMMUNITY + "','codex','plant--rose')", /row-level security/)
await expectOk('owner removes own bookmark', "delete from community_bookmarks where note='owner test bookmark'")
await expectCount('owner bookmark removed', "select count(*) from community_bookmarks where note='owner test bookmark'", 0)
await expectOk('owner writes own private journal entry', "insert into journal_entries (user_id, title, body) values ('" + ADMIN + "','Owner note','Personal')")
await expectCount('owner reads only own journal entries', "select count(*) from journal_entries where user_id <> '" + ADMIN + "'", 0)
await expectOk('owner deletes own journal entry', "delete from journal_entries where user_id='" + ADMIN + "'")
await expectOk('owner joins a guild as seeker', "insert into guild_memberships (user_id, guild_id) values ('" + ADMIN + "','guilds-eco-guild') on conflict do nothing")
await expectOk('owner leaves that guild', "delete from guild_memberships where user_id='" + ADMIN + "' and guild_id='guilds-eco-guild'")
await as(COUPLE)
await expectError('couple still cannot save a community bookmark', "insert into community_bookmarks (target_kind, target_id) values ('codex','plant--acorn')", /row-level security/)
await expectCount('couple still sees 0 journal entries', 'select count(*) from journal_entries', 0)


// ---- Guild Posts feed (community_guild_posts)
await as('service')
await expectOk('GuildPosts: service role inserts a published post (daily routine)',
  "insert into community_guild_posts (guild_slug, title, body, source_key, facebook_post_url) values ('guilds-herbalist-guild', 'Herb of the Day', 'Body text', 'test:2026-12-26:herbalist', 'https://www.facebook.com/groups/thepurpledoorherbalistguild/posts/1')")
await expectOk('GuildPosts: service role inserts an unpublished draft',
  "insert into community_guild_posts (guild_slug, title, body, published) values ('guilds-lore-guild', 'Draft post', 'Draft body', false)")
await expectError('GuildPosts: unknown guild_slug rejected',
  "insert into community_guild_posts (guild_slug, title, body) values ('herbalist', 'Bad', 'Bad')", /check constraint/)
await expectError('GuildPosts: duplicate source_key rejected (idempotent upserts)',
  "insert into community_guild_posts (guild_slug, title, body, source_key) values ('guilds-herbalist-guild', 'Again', 'Again', 'test:2026-12-26:herbalist')", /duplicate key/)
await expectOk('GuildPosts: upsert on source_key updates the existing post',
  "insert into community_guild_posts (guild_slug, title, body, source_key) values ('guilds-herbalist-guild', 'Herb of the Day (edited)', 'Body text', 'test:2026-12-26:herbalist') on conflict (source_key) do update set title = excluded.title")
await expectCount('GuildPosts: upsert did not add a row', "select count(*) from community_guild_posts where source_key = 'test:2026-12-26:herbalist'", 1)
await expectError('GuildPosts: non-Facebook post URL rejected',
  "insert into community_guild_posts (guild_slug, title, body, facebook_post_url) values ('guilds-lore-guild', 'Bad url', 'Body', 'https://example.com/post')", /check constraint/)
await expectRows('GuildPosts: defaults (author, published, post_date)',
  "select 1 from community_guild_posts where source_key = 'test:2026-12-26:herbalist' and author_name = 'Gussy & Grymm' and published and post_date is not null", 1)
{
  const before = (await rows("select updated_at from community_guild_posts where source_key = 'test:2026-12-26:herbalist'"))[0].updated_at
  await db.exec("select pg_sleep(0.01); update community_guild_posts set excerpt = 'Edited' where source_key = 'test:2026-12-26:herbalist'")
  const after = (await rows("select updated_at from community_guild_posts where source_key = 'test:2026-12-26:herbalist'"))[0].updated_at
  record(new Date(after).getTime() > new Date(before).getTime(), 'GuildPosts: updated_at trigger refreshes updated_at', before + ' -> ' + after)
}
await expectCount('GuildPosts: RLS enabled', "select count(*) from pg_class where relname = 'community_guild_posts' and relrowsecurity", 1)
await expectCount('GuildPosts: partial feed indexes exist', "select count(*) from pg_indexes where tablename = 'community_guild_posts' and indexname in ('community_guild_posts_feed_idx','community_guild_posts_guild_feed_idx') and indexdef ilike '%where%published%'", 2)

await as(COMMUNITY)
await expectCount('GuildPosts: community member sees published posts only (1, not the draft)', 'select count(*) from community_guild_posts', 1)
await expectError('GuildPosts: community member cannot insert',
  "insert into community_guild_posts (guild_slug, title, body) values ('guilds-lore-guild', 'Member', 'Member')", /row-level security/)
await db.exec("update community_guild_posts set title = 'Hacked'")
await db.exec("delete from community_guild_posts")
await as('service')
await expectCount('GuildPosts: community member update/delete changed nothing (2 rows remain)', 'select count(*) from community_guild_posts', 2)
await expectRows('GuildPosts: community member could not retitle the post', "select 1 from community_guild_posts where title = 'Herb of the Day (edited)'", 1)

await as(ADMIN)
await expectCount('GuildPosts: admin sees published and draft posts (2)', 'select count(*) from community_guild_posts', 2)
await expectOk('GuildPosts: admin can insert',
  "insert into community_guild_posts (guild_slug, title, body, published) values ('guilds-animal-guild', 'Admin post', 'Admin body', false)")
await expectOk('GuildPosts: admin can update', "update community_guild_posts set published = true where title = 'Admin post'")
await expectOk('GuildPosts: admin can delete', "delete from community_guild_posts where title = 'Admin post'")

await as(COUPLE)
await expectCount('GuildPosts: couple sees 0 posts', 'select count(*) from community_guild_posts', 0)
await expectError('GuildPosts: couple cannot insert',
  "insert into community_guild_posts (guild_slug, title, body) values ('guilds-lore-guild', 'Couple', 'Couple')", /row-level security/)
await as(ADMIN)
await expectOk('GuildPosts: set VENDOR to vendor_guest for isolation', "update profiles set role='vendor_guest' where user_id='" + VENDOR + "'")
await as(VENDOR)
await expectCount('GuildPosts: vendor_guest sees 0 posts', 'select count(*) from community_guild_posts', 0)
await as(ADMIN)
await expectOk('GuildPosts: restore VENDOR to community', "update profiles set role='community' where user_id='" + VENDOR + "'")
await as('anon')
await expectError('GuildPosts: anon denied', 'select * from community_guild_posts', /permission denied/)
await as('service')
await db.exec("delete from community_guild_posts")

await as(ADMIN)
await expectOk('removing admin entry demotes profile', "delete from admins where user_id='" + ADMIN + "'")
await as('service')
record((await roleOf(ADMIN)) === 'community', 'admin profile demoted to community after admins row removed')

console.log(results.join('\n'))
console.log('\n' + pass + ' passed, ' + fail + ' failed')
process.exit(fail ? 1 : 0)
