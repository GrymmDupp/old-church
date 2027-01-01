-- Owner participates in the community app ("Leave My Office").
-- Lets admin accounts read and write ONLY their own personal community rows, exactly like a community member.
-- Privacy is preserved: every policy changed here is already scoped to the caller's own rows
-- (user_id / submitted_by / own journal entry / own upload folder = auth.uid()), so admin still cannot
-- read or modify other members' private journal, Book of Shadows, bookmarks or other personal rows.
-- Couple and vendor_guest accounts stay excluded. Admin moderation policies are unchanged.
-- Idempotent: create or replace + alter policy to the same expressions.

create or replace function public.is_community_participant()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_profile_role() in ('community', 'admin');
$$;
revoke all on function public.is_community_participant() from public;
grant execute on function public.is_community_participant() to authenticated, service_role;

alter policy ancestor_remembrances_own on public.ancestor_remembrances
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy audio_progress_own on public.audio_practice_progress
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy bos_guild_links_own on public.bos_entry_guild_links
  using ((EXISTS ( SELECT 1 FROM journal_entries j WHERE ((j.id = bos_entry_guild_links.journal_id) AND (j.user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))))
  with check ((EXISTS ( SELECT 1 FROM journal_entries j WHERE ((j.id = bos_entry_guild_links.journal_id) AND (j.user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))));

alter policy bos_entry_uploads_own on public.bos_entry_uploads
  using (((EXISTS ( SELECT 1 FROM journal_entries j WHERE ((j.id = bos_entry_uploads.journal_id) AND (j.user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))) AND (EXISTS ( SELECT 1 FROM member_uploads u WHERE ((u.id = bos_entry_uploads.upload_id) AND (u.user_id = ( SELECT auth.uid() AS uid)))))))
  with check (((EXISTS ( SELECT 1 FROM journal_entries j WHERE ((j.id = bos_entry_uploads.journal_id) AND (j.user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))) AND (EXISTS ( SELECT 1 FROM member_uploads u WHERE ((u.id = bos_entry_uploads.upload_id) AND (u.user_id = ( SELECT auth.uid() AS uid)))))));

alter policy bos_sections_own on public.bos_sections
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy bookmarks_own on public.community_bookmarks
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy candle_reports_insert_own on public.community_candle_reports
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy candles_insert_own on public.community_candles
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant() AND (hidden = false)));

alter policy candles_update_own on public.community_candles
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy rsvps_own on public.community_event_rsvps
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy map_pins_edit_own_pending on public.community_map_pins
  using (((submitted_by = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND public.is_community_participant()))
  with check (((submitted_by = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text)));

alter policy map_pins_read_own on public.community_map_pins
  using (((submitted_by = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy map_pins_submit on public.community_map_pins
  with check (((submitted_by = ( SELECT auth.uid() AS uid)) AND public.is_community_participant() AND (status = 'pending'::text) AND (source_feed = 'member_submission'::text) AND (reviewed_by IS NULL) AND (reviewed_at IS NULL)));

alter policy member_locale_own on public.community_member_locale
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy divination_draw_cards_own on public.divination_draw_cards
  using ((EXISTS ( SELECT 1 FROM divination_draws d WHERE ((d.id = divination_draw_cards.draw_id) AND (d.user_id = auth.uid()) AND public.is_community_participant()))))
  with check ((EXISTS ( SELECT 1 FROM divination_draws d WHERE ((d.id = divination_draw_cards.draw_id) AND (d.user_id = auth.uid()) AND public.is_community_participant()))));

alter policy divination_draws_own on public.divination_draws
  using (((user_id = auth.uid()) AND public.is_community_participant()))
  with check (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy divination_prefs_own on public.divination_prefs
  using (((user_id = auth.uid()) AND public.is_community_participant()))
  with check (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy foraging_log_own on public.foraging_log_entries
  using (((user_id = auth.uid()) AND public.is_community_participant()))
  with check (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy guild_adv_own on public.guild_advancement_requests
  using (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy guild_adv_own_delete on public.guild_advancement_requests
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant() AND (status = 'pending'::text)));

alter policy guild_adv_own_insert on public.guild_advancement_requests
  with check (((user_id = auth.uid()) AND public.is_community_participant() AND (status = 'pending'::text) AND (leader_approved_by IS NULL) AND (elder_approved_by IS NULL)));

alter policy guild_contrib_own on public.guild_contributions
  using (((user_id = auth.uid()) AND public.is_community_participant()))
  with check (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy guild_progress_own on public.guild_lesson_progress
  using (((user_id = auth.uid()) AND public.is_community_participant()))
  with check (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy guild_own_join on public.guild_memberships
  with check (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy guild_own_leave on public.guild_memberships
  using (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy guild_own_read on public.guild_memberships
  using (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy journal_own on public.journal_entries
  using (((user_id = auth.uid()) AND public.is_community_participant()))
  with check (((user_id = auth.uid()) AND public.is_community_participant()));

alter policy journal_links_own on public.journal_entry_links
  using ((EXISTS ( SELECT 1 FROM journal_entries j WHERE ((j.id = journal_entry_links.journal_id) AND (j.user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))))
  with check ((EXISTS ( SELECT 1 FROM journal_entries j WHERE ((j.id = journal_entry_links.journal_id) AND (j.user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))));

alter policy member_preferences_own on public.member_preferences
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy member_privacy_settings_own on public.member_privacy_settings
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy reminder_prefs_own on public.member_reminder_prefs
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy member_uploads_own on public.member_uploads
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy member_work_owner_all on storage.objects
  using (((bucket_id = 'member-work'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND public.is_community_participant()))
  with check (((bucket_id = 'member-work'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND ((storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'::text) AND public.is_community_participant()));

alter policy push_subscriptions_own on public.push_subscriptions
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy reminder_deliveries_own_read on public.reminder_deliveries
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));

alter policy upload_share_reports_insert_own on public.upload_share_reports
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant() AND (EXISTS ( SELECT 1 FROM upload_shares s WHERE ((s.id = upload_share_reports.share_id) AND (s.tier = 'community_showcase'::text) AND (s.revoked_at IS NULL))))));

alter policy upload_shares_own on public.upload_shares
  using (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND public.is_community_participant()));
