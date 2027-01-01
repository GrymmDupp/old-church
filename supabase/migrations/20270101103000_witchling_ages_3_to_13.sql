-- Witchling Guild is for ages 3–13 only. Remove the Teen Seekers band (12–17)
-- from Witchling and keep the Journeyman rank for the guild's older children, ages 12–13.
-- Teens ages 14–17 will get their own group; that group is not launched here.

update public.guild_tiers
   set name = 'Journeyman — Older Children (Ages 12–13, Guardian-Guided)',
       description = 'Creative journal, Sabbat study, kindness and consent, and family projects guided by parents. No self-serve minor accounts.'
 where id = 'dfeeb6b3-b815-4bcb-be29-40730ecef90f'
   and guild_id = 'guilds-witchling-guild';

update public.guild_tracks
   set title = 'Older Children (Ages 12–13) — Reflect, Kindness & Family Sabbats',
       summary = 'Guardian-guided kindness, consent, and helping with family Sabbats.'
 where id = '770092cc-aa2f-4893-a72a-378e7285c2cc'
   and guild_id = 'guilds-witchling-guild';

update public.guild_lessons
   set title = 'Kindness, Consent & Helping With Family Sabbats',
       body_md = 'Children ages 12–13 explore personal journaling, consent, cultural care, and helping plan family Sabbats under guardian guidance. Teens ages 14–17 will get their own group.',
       reflection_prompt = 'Parent/guardian note: What family Sabbat or community kindness project did your child help plan?'
 where id = 'ce255e16-84cf-4bd3-bdc0-156af6768117'
   and track_id = '770092cc-aa2f-4893-a72a-378e7285c2cc';

update public.guild_lessons
   set body_md = replace(body_md, 'children and teens never create self-serve accounts.', 'children never create self-serve accounts.')
 where id = '8d6ba108-549c-4ce3-9d67-fcb7c2b479fb';
