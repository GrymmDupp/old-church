// Guild descriptions (Drive sheet cross-checked with the Codex), Drive folder names, Charm Quest outlines, art.
// Built by scripts/build-guilds.mjs into data/community/guilds/guilds.json.
import guildsJson from '@/data/community/guilds/guilds.json'

export type CharmQuest = { title: string; source: string; charms: { name: string; requirements: string[] }[] }
export type GuildInfo = {
  id: string; name: string; description: string; descriptionSource: string; codexDescription: string; agrees: boolean; note: string | null
  driveFolder: { name: string; id: string } | null; charmQuest: CharmQuest | null; art: string | null
  pipelineCounts: { submissions: number; inReview: number; approved: number }
}
const data = guildsJson as unknown as { guilds: GuildInfo[]; conflicts: { guild: string; issue: string; drive?: string; codex?: string }[] }
export const GUILD_INFO = data.guilds
export const GUILD_CONFLICTS = data.conflicts
export const guildInfo = (id: string) => GUILD_INFO.find(g => g.id === id)
