export interface IntentionTile {
  title: string
  key: string
  image: string
  meaning: string
}

/** The twelve intention tiles shown on /community/intentions. Shared with the shop. */
export const INTENTION_TILES: IntentionTile[] = [
  { title: 'Protection', key: 'protection', image: '/planner-2027/flower-11.webp', meaning: 'Protection is for feeling safe, shielded, and looked after.' },
  { title: 'Love', key: 'love', image: '/planner-2027/flower-06.webp', meaning: 'Love is for romance, friendship, family, and kindness toward yourself.' },
  { title: 'Healing', key: 'healing', image: '/planner-2027/flower-04.webp', meaning: 'Healing is for recovery, rest, and feeling whole again.' },
  { title: 'Prosperity', key: 'prosperity-abundance', image: '/planner-2027/flower-10.webp', meaning: 'Prosperity is for money, work, and the abundance you hope to welcome.' },
  { title: 'Peace & Calm', key: 'peace-calm', image: '/planner-2027/flower-09.webp', meaning: 'Peace and calm are for quieting a busy mind and settling your heart.' },
  { title: 'Clarity', key: 'wisdom', image: '/planner-2027/flower-07.webp', meaning: 'Clarity is for seeing a situation more clearly and learning what you need to know.' },
  { title: 'Courage', key: 'courage', image: '/planner-2027/flower-08.webp', meaning: 'Courage is for bravery, confidence, and taking the next step.' },
  { title: 'Cleansing', key: 'purification-cleansing', image: '/planner-2027/flower-05.webp', meaning: 'Cleansing is for clearing a space, a habit, or a heavy feeling.' },
  { title: 'Luck', key: 'luck', image: '/planner-2027/flower-02.webp', meaning: 'Luck is for good fortune and a little help from chance.' },
  { title: 'Sleep & Dreams', key: 'sleep-dreams', image: '/planner-2027/flower-03.webp', meaning: 'Sleep and dreams are for rest at night and the dreams that come with it.' },
  { title: 'Grief & Comfort', key: 'grief-loss-remembrance', image: '/planner-2027/flower-01.webp', meaning: 'Grief and comfort are for loss, remembrance, and being gentle with yourself.' },
  { title: 'New Beginnings', key: 'new-beginnings', image: '/planner-2027/flower-12.webp', meaning: 'New beginnings are for a fresh start and the first steps of something new.' },
]
