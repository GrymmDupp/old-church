-- Preserve original captions, tidy public descriptions, merge duplicate listings,
-- and publish the remaining older Beyond the Veil house items with prices pending.
ALTER TABLE public.btv_product_sources
  ADD COLUMN IF NOT EXISTS original_details jsonb;

DO $migration$
DECLARE
  item record;
  pair record;
  current_product public.btv_products%ROWTYPE;
  duplicate_product public.btv_products%ROWTYPE;
  canonical_product public.btv_products%ROWTYPE;
  n integer := 0;
BEGIN
  FOR item IN
    SELECT * FROM (VALUES
      ('ac7a833e-3709-4a32-9bdf-7432d0ca5618'::uuid, 'Individually documented haunted dolls seeking respectful re-homing, accompanied by spirit notes. Draft awaiting individual profiles, prices, and photos.', 'One-of-a-kind spirited vessels with re-homing notes from the shoppe.', 'Individually documented haunted dolls seeking respectful re-homing, accompanied by spirit notes.'),
      ('53087d2b-45db-4427-9973-23c3f6d84145'::uuid, 'Made-to-order ritual candles crafted at Beyond the Veil. Draft awaiting confirmed pricing, wax details, and shop photos.', 'Handcrafted spell candles dressed to your intention.', 'Made-to-order ritual candles crafted at Beyond the Veil.'),
      ('0993e359-3c68-4dee-b183-9516d8802301'::uuid, 'Hand-dipped ritual candle pairs in earthy natural colors with clean cotton wicks. Draft awaiting confirmed price and shop photos.', 'Pairs of natural-color hand-dipped chime candles with cotton wicks.', 'Hand-dipped ritual candle pairs in earthy natural colors with clean cotton wicks.'),
      ('09d53aa2-1af9-4126-9f91-4d8b52faabc0'::uuid, 'Small-batch hand-dipped 6-inch chime candles in a rich Goddess Blue shade. Draft awaiting confirmed price, pack count, and shop photos.', 'Hand-dipped 6-inch ritual chime candles in Goddess Blue.', 'Small-batch hand-dipped 6-inch chime candles in a rich Goddess Blue shade.'),
      ('15247f99-55a5-4bb4-86b8-c4f87916a4aa'::uuid, 'Hand-harvested herbs and bespoke tea blends prepared at Beyond the Veil. Draft awaiting confirmed blend list, allergen details, prices, and photos.', 'Small-batch herbal blends and custom teas from the shoppe.', 'Hand-harvested herbs and bespoke tea blends prepared at Beyond the Veil.'),
      ('454122cb-1672-4b54-a724-0b91ef0608b7'::uuid, 'Curated handmade crystal jewelry crafted for the Beyond the Veil cases. Draft awaiting individual item prices and photos.', 'One-of-a-kind crystal pendants, bracelets, and altar wear.', 'Curated handmade crystal jewelry crafted for the Beyond the Veil cases.'),
      ('08fef18f-3ebc-4c68-8fdd-3b3f76d5f068'::uuid, '✨️ Oh how our ghastly Ghostly Heads jingle and jangle in the night wind! 👻 Come join us out at DarkSyde Acres Haunted House every Fri & Sat evening through Halloween! 🎃', NULL, 'Oh how our ghastly Ghostly Heads jingle and jangle in the night wind! Come join us out at DarkSyde Acres Haunted House every Fri & Sat evening through Halloween!'),
      ('87326b6b-2e90-4b35-b57c-492c8fb1b67a'::uuid, '😅🎃 Some items that came to fruition during one of our Kreepy Krafting nights ~ where babydoll parts never go to waste! These little made over hands are now magnets 👐

Get them at our booth out at DarkSyde Acres Haunted House!', NULL, 'Some items that came to fruition during one of our Kreepy Krafting nights: where babydoll parts never go to waste! These little made over hands are now magnets.

Get them at our booth out at DarkSyde Acres Haunted House!'),
      ('249f4c8a-9c91-4794-865b-452f64ab34bb'::uuid, '✨️👻 Another little haunted dolly! What ghostly apparition has inhabited her? Each ''Certified Haunted Doll'' includes as much info as our experts can gather ~ we try to aquire the name and approximate age of the embodied spirit if made available, as well as any background clues into their story and past life.
Does the doll move or change positions? What about strange noises in the night? Do certain things upset or please them? Will you re-home one of our possessed pretties this scare season? 🥀
🎃 Come see our *Beyond the Veil* Vendor Booth out at DarkSyde Acres Haunted House any Fri or Sat from now through Halloween night!', NULL, 'Another little haunted dolly! What ghostly apparition has inhabited her? Each ''Certified Haunted Doll'' includes as much info as our experts can gather: we try to aquire the name and approximate age of the embodied spirit if made available, as well as any background clues into their story and past life.
Does the doll move or change positions? What about strange noises in the night? Do certain things upset or please them? Will you re-home one of our possessed pretties this scare season?
Come see our Beyond the Veil Vendor Booth out at DarkSyde Acres Haunted House any Fri or Sat from now through Halloween night!'),
      ('1d6be02e-8f6e-4951-b6ce-0c0f7ccc1a39'::uuid, 'Just a couple of our haunted beauties! 💚

Come out and see the whole collection at the ''Beyond the Veil'' Vendor Booth at DarkSyde Acres Haunted House in the Midway!', NULL, 'Just a couple of our haunted beauties!

Come out and see the whole collection at the ''Beyond the Veil'' Vendor Booth at DarkSyde Acres Haunted House in the Midway!'),
      ('051ea011-d6d3-4276-8191-22bcb458e028'::uuid, '✨️📖📚🕯 Handmade books, journals, and Grimoires! ~~~', NULL, 'Handmade books, journals, and Grimoires!'),
      ('21aa59a0-da13-4297-afd9-921b384b3401'::uuid, '✨️ We have quite an assortment of beautiful glass bottles over here Beyond the Veil!', NULL, 'We have quite an assortment of beautiful glass bottles over here Beyond the Veil!'),
      ('37b21c9a-0d14-4d46-b113-d7cbd000a217'::uuid, 'The Veil-Caster’s Amulet – Hand-Forged Reticulated Sterling Silver & Hand-Cut Moonstone Shield

Physical Description
Hand-crafted by master artisan Siege Dupp, this heirloom-quality pendant features an oval Rainbow Moonstone cabochon, cut and polished by hand from raw mineral stock (~0.25" W x 0.5" L). The gemstone exhibits a soft, ethereal blue adularescence (flash) that glows against a deeply textured, reticulated geometric silver shield.

Forged from re-sourced .925 sterling silver using hand tools and centuries-old metalworking techniques, the clean geometric outer frame anchors the organic, molten-rock reticulated surface. The pendant hangs balanced from an elongated, hand-textured bail. Stamped on the reverse with the .925 purity grade and Siege''s official maker''s mark.

Overall Pendant Dimensions: 1.0" W x 1.5" L

Stone Dimensions: Approx. 0.25" W x 0.5" L

Metals: Re-sourced .925 Sterling Silver (Silver Solder)

Handcraft Time: ~8 Hours (Lapidary cutting/polishing, hand-forging, reticulation, setting, and finishing)

Magickal & Metaphysical Properties
1. Sacred Metal: Sterling Silver (.925)
Elemental Association: Water

Planetary Energy: The Moon

Properties: Silver acts as a natural conductor for spiritual energy, amplifying the innate power of mounted gemstones while offering defensive psychic shielding. Its reflective nature absorbs atmospheric negativity and aligns the wearer with lunar tides and subtle intuitive shifts.

2. Focal Stone: Hand-Cut Rainbow Moonstone
Chakras: Third Eye & Crown

Magickal Intentions: Intuition, Lunar Magick, Dreamwork, Protection During Travel, Divine Feminine Alignment.

Properties: Known as a key stone for new beginnings and deep inner perception. Rainbow Moonstone brings mental clarity and emotional equilibrium, aiding in divination, scrying, and lucid dreaming. The blue flash acts as a beacon for spiritual guidance while shielding the aura against emotional exhaustion.

3. Elemental Metaphysics of Crafting & Form
Reticulated Shield Geometry: The contrast between the molten, raw texture and clean geometric edges creates an amulet of Boundaries & Transformation. It symbolizes the harmony between elemental chaos (raw primal energy) and refined willpower (structure).

Pure Provenance: Crafted using re-sourced metals and estate mineral collections, this piece carries a pure energetic frequency, free from modern industrial mining karma and ready to be attuned to its keeper''s intent.

Care & Cleansing Instructions
Cleansing: Safe to cleanse via smoke (cedar, sage, mugwort), sound bowl vibrations, or placing overnight under full moonlight. (Avoid harsh chemical dips or ultrasonic cleaners to protect the natural moonstone).

Attunement: Hold the pendant over your Third Eye during the Waxing Moon to program it with your personal intention.', NULL, 'The Veil-Caster’s Amulet – Hand-Forged Reticulated Sterling Silver & Hand-Cut Moonstone Shield

Physical Description
Hand-crafted by master artisan Siege Dupp, this heirloom-quality pendant features an oval Rainbow Moonstone cabochon, cut and polished by hand from raw mineral stock (~0.25" W x 0.5" L). The gemstone exhibits a soft, ethereal blue adularescence (flash) that glows against a deeply textured, reticulated geometric silver shield.

Forged from re-sourced .925 sterling silver using hand tools and centuries-old metalworking techniques, the clean geometric outer frame anchors the organic, molten-rock reticulated surface. The pendant hangs balanced from an elongated, hand-textured bail. Stamped on the reverse with the .925 purity grade and Siege''s official maker''s mark.

- Overall Pendant Dimensions: 1.0" W x 1.5" L
- Stone Dimensions: Approx. 0.25" W x 0.5" L
- Metals: Re-sourced .925 Sterling Silver (Silver Solder)
- Handcraft Time: ~8 Hours (Lapidary cutting/polishing, hand-forging, reticulation, setting, and finishing)

Magickal & Metaphysical Properties
1. Sacred Metal: Sterling Silver (.925)
- Elemental Association: Water
- Planetary Energy: The Moon

Properties: Silver acts as a natural conductor for spiritual energy, amplifying the innate power of mounted gemstones while offering defensive psychic shielding. Its reflective nature absorbs atmospheric negativity and aligns the wearer with lunar tides and subtle intuitive shifts.

2. Focal Stone: Hand-Cut Rainbow Moonstone
- Chakras: Third Eye & Crown
- Magickal Intentions: Intuition, Lunar Magick, Dreamwork, Protection During Travel, Divine Feminine Alignment.

Properties: Known as a key stone for new beginnings and deep inner perception. Rainbow Moonstone brings mental clarity and emotional equilibrium, aiding in divination, scrying, and lucid dreaming. The blue flash acts as a beacon for spiritual guidance while shielding the aura against emotional exhaustion.

3. Elemental Metaphysics of Crafting & Form
Reticulated Shield Geometry: The contrast between the molten, raw texture and clean geometric edges creates an amulet of Boundaries & Transformation. It symbolizes the harmony between elemental chaos (raw primal energy) and refined willpower (structure).

Pure Provenance: Crafted using re-sourced metals and estate mineral collections, this piece carries a pure energetic frequency, free from modern industrial mining karma and ready to be attuned to its keeper''s intent.

Care & Cleansing Instructions
Cleansing: Safe to cleanse via smoke (cedar, sage, mugwort), sound bowl vibrations, or placing overnight under full moonlight. (Avoid harsh chemical dips or ultrasonic cleaners to protect the natural moonstone).

Attunement: Hold the pendant over your Third Eye during the Waxing Moon to program it with your personal intention.'),
      ('f2838bed-f212-4bd8-9c58-ffddffee1c02'::uuid, '✨️🧙‍♀️ These hand-crocheted bubbly cauldron purses are SO cute!! Just in time for ''Spookt Season''

🎃😉🧹', NULL, 'These hand-crocheted bubbly cauldron purses are SO cute!! Just in time for ''Spookt Season'''),
      ('4352af6c-7c5c-4a87-b53e-94c002902765'::uuid, '✨️💎 Beautifully unique crystal & mineral specimens! ~~~', NULL, 'Beautifully unique crystal & mineral specimens!'),
      ('cf287d9c-7ab8-4d8b-b2c2-d6d0d6386169'::uuid, '✨️ Wire-wrapped pressed glass rings!! ✨️', NULL, 'Wire-wrapped pressed glass rings!!'),
      ('ce630853-b354-4906-a3d2-aaa6a04cb4fe'::uuid, '✨️💚 Uranium Glass Rings! 💚✨️', NULL, 'Uranium Glass Rings!'),
      ('9e1e86af-d362-4a80-a4ad-25014740f749'::uuid, '✨️ Some of the beautiful handmade bags we have in the shoppe! ~~~', NULL, 'Some of the beautiful handmade bags we have in the shoppe!'),
      ('762d8ea5-4066-4cb2-96f9-6212d19db0bf'::uuid, '💨🍃🥀🪻🌙 Hand-dipped incense packs are here!', NULL, 'Hand-dipped incense packs are here!'),
      ('9d6e2bb3-9f17-46a0-ba43-63dcdec075d4'::uuid, '✨️ Some beautiful little Corn Dollies! These three sisters are actually made from Bamboo leaves! 🌾🍂', NULL, 'Some beautiful little Corn Dollies! These three sisters are actually made from Bamboo leaves!'),
      ('e8747cfa-b6da-46a7-abb8-0d2a0d1518a6'::uuid, 'Adding two new beautiful handmade clasp-bracelets to the shoppe this week!

✨️🧿 Rainbow Chakra Bracelet ~ Crystals associated with each Chakra include:  Clear Quartz, Amethyst, Lapis Lazuli, Green Aventurine, Citrine, Carnelian, and Red Jasper!

🖤 Tea Leaf Reading Bracelet ~ Black Obsidian nuggets linked together with a pewter teacup charm and a rose copper plated filigree leaf charm!', NULL, 'Adding two new beautiful handmade clasp-bracelets to the shoppe this week!

Rainbow Chakra Bracelet: Crystals associated with each Chakra include:
- Clear Quartz
- Amethyst
- Lapis Lazuli
- Green Aventurine
- Citrine
- Carnelian
- Red Jasper

Tea Leaf Reading Bracelet: Black Obsidian nuggets linked together with a pewter teacup charm and a rose copper plated filigree leaf charm!'),
      ('1eb34bc8-1904-419c-927c-95ace2910917'::uuid, '✨️ Whimsical sets of vintage Goblets! 🥂

As we work on the Bridal Room portion of the shoppe (Victorian bohemian parlor full of beautiful gifts and oddities alike!) we are adding more handmade jewelry & vintage glassware, along with a Mermaid display that will be stunning! 🩵🌊', NULL, 'Whimsical sets of vintage Goblets!

As we work on the Bridal Room portion of the shoppe (Victorian bohemian parlor full of beautiful gifts and oddities alike!) we are adding more handmade jewelry & vintage glassware, along with a Mermaid display that will be stunning!'),
      ('179a6771-8fa8-4b00-ae6a-e11135ac467c'::uuid, '🌹Cinnabar Rose Rings🌹

**7 Majickal Properties**
~ Luck enhancement
~ Emotional calming
~ Manifest best self
~ Spiritual protection
~ Promote creativity
~ Crown Chakra (spiritual wisdom)
~ Associated with the Dragon
::::::::
Ancient rich red lacquer made from natural volcanic mineral ore! Beautifully carved large rose bead on Hematite coated copper wire ❤️ Handmade wire-wrapped rings, many sizes available!

$23', NULL, 'Cinnabar Rose Rings

7 Majickal Properties:
- Luck enhancement
- Emotional calming
- Manifest best self
- Spiritual protection
- Promote creativity
- Crown Chakra (spiritual wisdom)
- Associated with the Dragon

Ancient rich red lacquer made from natural volcanic mineral ore! Beautifully carved large rose bead on Hematite coated copper wire. Handmade wire-wrapped rings, many sizes available!'),
      ('ae72a8fb-e51f-4fe8-9c4f-d1fa8a5c4421'::uuid, '📖📚 Handmade journals & blank books! Have you been looking for a custom Grimmiore? Come see us! ✨️✨️✨️', NULL, 'Handmade journals & blank books! Have you been looking for a custom Grimmiore? Come see us!'),
      ('090f8db5-46bf-4076-a0af-9e718680d694'::uuid, 'Two paths, two perspectives, one seated space. 🕯️✨

When you sit at the table with Gussy and Grymm, you aren''t just getting a reading—you''re stepping into a dual-reading experience backed by years of dedicated practice.

As local spiritualists, practitioners of the Old Ways, and haunted historians, Gussy and Grymm have shared their insights across the country—including featured appearances on the Travel Channel''s Haunted Towns and Ghost Brothers. Beyond the screen, they are the hands and hearts behind Beyond the Veil, rooted right here in our community to offer authentic, intentional majick without the fluff.

Whether you seek the quiet, symbolic shapes revealed in a traditional tea leaf reading or the deep, layered guidance of a tarot session, experiencing a dual reading allows you to see your path through two distinct intuitive lenses simultaneously.

🖤 Two Readers for the Price of One!
At $75 an hour, you get the combined wisdom of both readers in a single session—making this a deeply insightful experience for individuals and perfect for couples looking to explore their path together.

⚠️ Due to the popularity of this particular offering, sessions are filling fast! Advance booking is required to reserve your time.

Experience what hundreds before you have shared—a sanctuary of clarity, connection, and real craft, exclusively at Beyond the Veil.', NULL, 'Two paths, two perspectives, one seated space.

When you sit at the table with Gussy and Grymm, you aren''t just getting a reading—you''re stepping into a dual-reading experience backed by years of dedicated practice.

As local spiritualists, practitioners of the Old Ways, and haunted historians, Gussy and Grymm have shared their insights across the country—including featured appearances on the Travel Channel''s Haunted Towns and Ghost Brothers. Beyond the screen, they are the hands and hearts behind Beyond the Veil, rooted right here in our community to offer authentic, intentional majick without the fluff.

Whether you seek the quiet, symbolic shapes revealed in a traditional tea leaf reading or the deep, layered guidance of a tarot session, experiencing a dual reading allows you to see your path through two distinct intuitive lenses simultaneously.

You get the combined wisdom of both readers in a single session—making this a deeply insightful experience for individuals and perfect for couples looking to explore their path together.

Due to the popularity of this particular offering, sessions are filling fast! Advance booking is required to reserve your time.

Experience what hundreds before you have shared—a sanctuary of clarity, connection, and real craft, exclusively at Beyond the Veil.'),
      ('fc681924-ad70-443d-bdc5-2df6b4cf796b'::uuid, '✨️📖📚✨️ Handmade books! Every one is uniquely one-of-a-kind!', NULL, 'Handmade books! Every one is uniquely one-of-a-kind!'),
      ('272f8a7f-1fef-49f4-9771-83c554c1ee50'::uuid, 'Our very newest make ~ Tiny hand-tinted glass Moon Charm Bottle🌛 So lovely!

Come on in and make it yours! 🫶💜', NULL, 'Our very newest make: Tiny hand-tinted glass Moon Charm Bottle. So lovely!

Come on in and make it yours!'),
      ('2c446c96-4baa-4406-9d78-42001c48b779'::uuid, '✨️ Have you seen our stunning selection of unique handmade jewelry? (Pictured here:  Blue Aura Quartz Points, Red Jade Faceted Teardrop, and Carved Labradorite Faerie Amulet!) 📿', NULL, 'Have you seen our stunning selection of unique handmade jewelry? Pictured here:
- Blue Aura Quartz Points
- Red Jade Faceted Teardrop
- Carved Labradorite Faerie Amulet'),
      ('c493c77c-05b2-42c0-8a17-a7312a52407d'::uuid, '✨️Kitty Teapots! 🐈‍⬛🫖', NULL, 'Kitty Teapots!'),
      ('05406974-7179-401a-b5f0-5e5d23466819'::uuid, '✨️🕯✨️ Working on some Custom Spell Candles this evening! ~ What are some specific herbs, uses, or properties you''ve been looking for? 🫰🔥', NULL, 'Working on some Custom Spell Candles this evening! What are some specific herbs, uses, or properties you''ve been looking for?'),
      ('80528497-abe1-481a-b439-ac6407c582e8'::uuid, 'Coming soon to Beyond the Veil, readings offered by the light of the moon.', NULL, 'Coming soon to Beyond the Veil, readings offered by the light of the moon.'),
      ('7110d435-8a85-436f-a3dd-7e86a931175f'::uuid, '✨️🪾 Honor the phases of the moon with a whimsical handmade triple-goddess wreath! 🧹

🌒🌕🌘', NULL, 'Honor the phases of the moon with a whimsical handmade triple-goddess wreath!'),
      ('da4f0250-37cf-456e-8ee3-dcb6a4d5e5ec'::uuid, 'Come and sit for a spell with Gussy and Grymm. Book a reading and see what is hidden Beyond the Veil.', NULL, 'Come and sit for a spell with Gussy and Grymm. Book a reading and see what is hidden Beyond the Veil.'),
      ('4f81c634-57b6-4bad-810f-5b9c421f346f'::uuid, '🌑🌒🌕🌘

Check out this beautiful handnade Moon Phase Votive Candle Set! 💙🍃', NULL, 'Check out this beautiful handnade Moon Phase Votive Candle Set!'),
      ('926e2de3-d029-4de1-9863-812bacd1955a'::uuid, '✨️ 🌹🕸 Handmade crystal jewelry!', NULL, 'Handmade crystal jewelry!'),
      ('e9f63548-0bf1-4c34-beba-a050b9120242'::uuid, '*~*~ Witchify your wardrobe! Handmade, vintage, and used clothing! 🖤✨️', NULL, 'Witchify your wardrobe! Handmade, vintage, and used clothing!'),
      ('434e3862-792f-4b37-b718-db80a25804f9'::uuid, 'Find dream pillows Beyond the Veil', NULL, 'Find dream pillows Beyond the Veil'),
      ('461d50db-96d6-4bcf-a64b-14211c723c0b'::uuid, '*~ Glass jars and bottles! ✨️', NULL, 'Glass jars and bottles!'),
      ('3ec4ef14-1abd-4de9-8353-fce06b2e4a39'::uuid, '*~ Lots of pretty tea things! ✨️🫖🏵', NULL, 'Lots of pretty tea things!'),
      ('2f23cab8-ddbd-41fb-8d62-97d0169ad963'::uuid, '✨️ Lots of beautifully unique and handmade jewelry in store! 💞', NULL, 'Lots of beautifully unique and handmade jewelry in store!'),
      ('4ac5e95c-6b4f-4fd9-bc4f-80e1f9a63f83'::uuid, '✨️ More hand-dipped candles ~ six inch chimes in Goddess Blue! 🕯🔥🌙', NULL, 'More hand-dipped candles: six inch chimes in Goddess Blue!'),
      ('d72d93f3-cdee-420c-b785-f95dcb9d4e4f'::uuid, '✨️✨️✨️ Lots of handmade witchy jewelry! Come see us July 3rd & 4th for our Grand Opening event! 💜', NULL, 'Lots of handmade witchy jewelry! Come see us July 3rd & 4th for our Grand Opening event!'),
      ('700aebcd-2126-4cbb-832a-36c17eb6ba7a'::uuid, '✨️📖🕯 We are excited to offer beautiful handmade books & journals by {Faeriepapers}', NULL, 'We are excited to offer beautiful handmade books & journals by Faeriepapers'),
      ('f47ba195-92f2-4ab4-9a12-c0213beb0e72'::uuid, '✨️ Hand-dipped candles in an array of natural colors, bound in traditional pairs with cotton wick cording! 🕯🔥🌙', NULL, 'Hand-dipped candles in an array of natural colors, bound in traditional pairs with cotton wick cording!'),
      ('d327f203-eb85-4161-9a78-26342d5c8921'::uuid, '🪡🕷 "I once made friends with a silver spider, who spun me a spool of silver thread..." 🕸🧵

(hand-dyed & embroidered doilies in multiple colors and sizes!)', NULL, '"I once made friends with a silver spider, who spun me a spool of silver thread..."

(hand-dyed & embroidered doilies in multiple colors and sizes!)'),
      ('e39c435a-8650-42d5-b486-14cbeec4e75f'::uuid, '✨️Summer Solstice Sabbat Candles✨️

Beautiful handmade candle in a glass cauldron holder ~ made with freshly dried herbs, oils, crystals, and charms 💛🌼🌾🍃🕯', NULL, 'Summer Solstice Sabbat Candles

Beautiful handmade candle in a glass cauldron holder: made with freshly dried herbs, oils, crystals, and charms'),
      ('e2b53b92-2d6f-4509-be22-4f3485a4e2f5'::uuid, 'Going through the first of several boxes of art supplies, altar supplies, and other objects of majick for everyone to enjoy.', NULL, 'Going through the first of several boxes of art supplies, altar supplies, and other objects of majick for everyone to enjoy.'),
      ('ba25efd6-cbc1-463b-92b6-8532f83c7d85'::uuid, 'Curated moon-phase votive set from Beyond the Veil. Draft awaiting confirmed pricing, count, and shop photos.', 'A set of votive candles honoring the phases of the moon.', 'Curated moon-phase votive set from Beyond the Veil.'),
      ('b60d7790-f12d-444e-9306-423f3ef9d6b1'::uuid, 'A vibrant handmade crystal bracelet featuring seven traditional chakra stones. Draft awaiting confirmed price, sizing, and shop photos.', 'Hand-strung bracelet with clear quartz, amethyst, lapis, green aventurine, citrine, carnelian, and red jasper.', 'A vibrant handmade crystal bracelet featuring seven traditional chakra stones.'),
      ('3b8ac070-19e2-4370-829d-0a20517a0424'::uuid, 'Seasonal handcrafted oddities and altar curios featured at Beyond the Veil and autumn events. Draft awaiting confirmed pricing and photos.', 'Limited seasonal art and spooky handmade pieces from Beyond the Veil.', 'Seasonal handcrafted oddities and altar curios featured at Beyond the Veil and autumn events.'),
      ('815248de-3665-42fd-8fb4-e739290e2213'::uuid, 'Seasonal Sabbat candles poured in glass cauldrons and dressed with herbs, oils, crystals, and charms. Draft awaiting confirmed price and photos.', 'Glass cauldron candles dressed with seasonal herbs, oils, crystals, and charms.', 'Seasonal Sabbat candles poured in glass cauldrons and dressed with herbs, oils, crystals, and charms.'),
      ('d4d57145-b671-4261-9f38-661f39a572d7'::uuid, 'A charming handmade bracelet pairing protective black obsidian beads with a pewter teacup and rose-copper leaf accent. Draft awaiting confirmed price and photos.', 'Black obsidian bracelet with pewter teacup and rose-copper leaf charms.', 'A charming handmade bracelet pairing protective black obsidian beads with a pewter teacup and rose-copper leaf accent.')
    ) AS v(id, original_story, original_subtitle, cleaned_story)
  LOOP
    SELECT * INTO current_product FROM public.btv_products WHERE id=item.id FOR UPDATE;
    IF NOT FOUND OR current_product.story IS DISTINCT FROM item.original_story
       OR current_product.subtitle IS DISTINCT FROM item.original_subtitle THEN
      RAISE EXCEPTION 'Product % changed since the description cleanup was prepared', item.id;
    END IF;

    INSERT INTO public.btv_product_sources(product_id, original_caption, original_subtitle, original_details)
    VALUES (
      item.id, item.original_story, item.original_subtitle,
      CASE WHEN current_product.status='draft' THEN to_jsonb(current_product) ELSE NULL END
    )
    ON CONFLICT (product_id) DO UPDATE
      SET original_caption=coalesce(public.btv_product_sources.original_caption, excluded.original_caption),
          original_subtitle=coalesce(public.btv_product_sources.original_subtitle, excluded.original_subtitle),
          original_details=coalesce(public.btv_product_sources.original_details, excluded.original_details);

    UPDATE public.btv_products
       SET story=item.cleaned_story, updated_at=now()
     WHERE id=item.id;
    n:=n+1;
  END LOOP;
  IF n<>52 THEN RAISE EXCEPTION 'Expected 52 products, updated %',n; END IF;

  FOR pair IN
    SELECT * FROM (VALUES
      ('ac7a833e-3709-4a32-9bdf-7432d0ca5618'::uuid, '249f4c8a-9c91-4794-865b-452f64ab34bb'::uuid),
      ('53087d2b-45db-4427-9973-23c3f6d84145'::uuid, '05406974-7179-401a-b5f0-5e5d23466819'::uuid),
      ('09d53aa2-1af9-4126-9f91-4d8b52faabc0'::uuid, '4ac5e95c-6b4f-4fd9-bc4f-80e1f9a63f83'::uuid),
      ('0993e359-3c68-4dee-b183-9516d8802301'::uuid, 'f47ba195-92f2-4ab4-9a12-c0213beb0e72'::uuid),
      ('454122cb-1672-4b54-a724-0b91ef0608b7'::uuid, '926e2de3-d029-4de1-9863-812bacd1955a'::uuid),
      ('ba25efd6-cbc1-463b-92b6-8532f83c7d85'::uuid, '4f81c634-57b6-4bad-810f-5b9c421f346f'::uuid),
      ('b60d7790-f12d-444e-9306-423f3ef9d6b1'::uuid, 'e8747cfa-b6da-46a7-abb8-0d2a0d1518a6'::uuid),
      ('d4d57145-b671-4261-9f38-661f39a572d7'::uuid, 'e8747cfa-b6da-46a7-abb8-0d2a0d1518a6'::uuid),
      ('815248de-3665-42fd-8fb4-e739290e2213'::uuid, 'e39c435a-8650-42d5-b486-14cbeec4e75f'::uuid)
    ) AS v(duplicate_id, canonical_id)
  LOOP
    SELECT * INTO duplicate_product FROM public.btv_products WHERE id=pair.duplicate_id FOR UPDATE;
    SELECT * INTO canonical_product FROM public.btv_products WHERE id=pair.canonical_id FOR UPDATE;

    -- The harvested listings have the maker's photos, descriptions and credits.
    -- Append any additional photos and preserve all Compendium references.
    UPDATE public.btv_products c SET
      photos=(
        SELECT coalesce(jsonb_agg(photo ORDER BY ord),'[]'::jsonb)
        FROM (
          SELECT photo, min(ord) AS ord
          FROM jsonb_array_elements(coalesce(canonical_product.photos,'[]'::jsonb) || coalesce(duplicate_product.photos,'[]'::jsonb))
               WITH ORDINALITY AS x(photo,ord)
          GROUP BY photo
        ) unique_photos
      ),
      related_compendium_ids=(
        SELECT coalesce(array_agg(v ORDER BY ord),'{}'::text[])
        FROM (
          SELECT v,min(ord) AS ord
          FROM unnest(coalesce(canonical_product.related_compendium_ids,'{}'::text[]) || coalesce(duplicate_product.related_compendium_ids,'{}'::text[]))
               WITH ORDINALITY AS x(v,ord)
          GROUP BY v
        ) unique_links
      ),
      maker_id=coalesce(canonical_product.maker_id, duplicate_product.maker_id),
      attribution_note=coalesce(canonical_product.attribution_note, duplicate_product.attribution_note),
      price_cents=coalesce(canonical_product.price_cents, duplicate_product.price_cents),
      price_note=CASE WHEN canonical_product.price_cents IS NULL AND duplicate_product.price_cents IS NOT NULL
                      THEN duplicate_product.price_note ELSE canonical_product.price_note END,
      made_to_order=canonical_product.made_to_order OR duplicate_product.made_to_order,
      featured_rank=coalesce(canonical_product.featured_rank,duplicate_product.featured_rank),
      updated_at=now()
    WHERE c.id=canonical_product.id;

    UPDATE public.btv_orders SET product_id=canonical_product.id WHERE product_id=duplicate_product.id;

    UPDATE public.btv_product_sources
       SET merged_into=canonical_product.id
     WHERE product_id=duplicate_product.id OR merged_into=duplicate_product.id;

    UPDATE public.btv_products
       SET status='archived', featured_rank=NULL, updated_at=now()
     WHERE id=duplicate_product.id;
  END LOOP;

  UPDATE public.btv_products
     SET status='published',
         price_pending=true,
         attribution_note='From Beyond the Veil.',
         ingredients_materials=CASE
           WHEN slug='btv-hand-harvested-herbs-custom-teas' THEN 'Hand-harvested dried herbs and botanicals.'
           WHEN slug='btv-seasonal-curios-ghostly-heads' THEN 'Hand-crafted mixed media art.'
           ELSE ingredients_materials END,
         approved_at=coalesce(approved_at,now()),
         updated_at=now()
   WHERE id IN ('15247f99-55a5-4bb4-86b8-c4f87916a4aa'::uuid, '3b8ac070-19e2-4370-829d-0a20517a0424'::uuid)
     AND status='draft';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>2 THEN RAISE EXCEPTION 'Expected to publish 2 remaining older products, published %',n; END IF;
END
$migration$;

CREATE INDEX IF NOT EXISTS btv_product_sources_merged_into_idx
  ON public.btv_product_sources(merged_into) WHERE merged_into IS NOT NULL;

NOTIFY pgrst, 'reload schema';
