-- Beyond the Veil Shop Prototype Seeds (additive, idempotent)

-- 1. Shop admins: Grymm & Gussy (linked) + Maryanne Peterson (unassigned until account created)
INSERT INTO public.btv_shop_admins (user_id, display_name, role_label, email, is_active, notes)
VALUES
  ('16ba3d61-49b3-4cbb-abfe-5883ca9b1be8', 'Grymm & Gussy Dupp', 'Co-Owner & Shop Admin', 'gussyandgrymm@gmail.com', true, 'Primary owner account for Beyond the Veil.')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.btv_shop_admins (user_id, display_name, role_label, email, is_active, notes)
SELECT NULL, 'Maryanne Peterson', 'Business Partner & Shop Admin', NULL, true, 'Beyond the Veil business partner. Link her app user account once she signs up.'
WHERE NOT EXISTS (
  SELECT 1 FROM public.btv_shop_admins WHERE display_name = 'Maryanne Peterson'
);

-- 2. Shops: Anchor physical shop + LadyJayneStudio maker shop
INSERT INTO public.btv_shops (
  slug, name, tagline, description, shop_kind, address_line, town, phone, hours_summary,
  accepts_cash, accepts_barter_trade, stripe_account_id, commission_bps, status
)
VALUES
  (
    'beyond-the-veil',
    'Beyond the Veil',
    'A Bewitching Bespoke Boutique',
    'An old-world shoppe in Horton, Michigan offering hand-crafted altar supplies, ritual craft, hand-harvested herbs and custom teas, original art, and local makers’ goods. Cash, barter, and trade are warmly welcomed.',
    'anchor',
    '101 Main St, Horton, Michigan',
    'Horton, MI',
    '517-474-9611',
    'Monday–Saturday 11 AM–7 PM · Sunday 12–2 PM',
    true,
    true,
    NULL,
    0,
    'active'
  ),
  (
    'ladyjaynestudio',
    'LadyJayneStudio',
    'Small-batch botanical soaps, fused glass, and fine art from Hanover, Michigan',
    'Handcrafted cold-process soaps made with moon-charged water and infused botanicals, alongside original fine art prints, fused glass keepsakes, and seasonal kitchen-witch batches by Jessica Wilson.',
    'maker',
    NULL,
    'Hanover, MI',
    NULL,
    'Local pickup at Beyond the Veil (101 Main St, Horton) or area craft markets',
    true,
    true,
    NULL,
    0,
    'active'
  )
ON CONFLICT (slug) DO NOTHING;

-- 3. Pilot Maker: Jessica Wilson / LadyJayneStudio (approved, Hanover MI town only)
INSERT INTO public.btv_makers (
  user_id, shop_id, slug, display_name, studio_name, town, bio, craft_lanes,
  markets_schedule, external_links, attribution_note, artisan_guild_verified,
  approval_status, approved_at, is_featured, stripe_account_id, commission_bps
)
SELECT
  NULL,
  s.id,
  'ladyjaynestudio',
  'Jessica Wilson',
  'LadyJayneStudio',
  'Hanover, MI',
  'Jessica Wilson crafts small-batch cold-process botanical soaps using moon-charged water and infused oils, alongside original fine-art collage and oil prints, fused glass keepsakes, and seasonal kitchen-witch batches from Hanover, Michigan.',
  ARRAY['Cold-process botanical soap', 'Fine art prints', 'Fused glass', 'Shea lotion bars', 'Seasonal herbal batches'],
  'Area craft fairs and markets including Ingham County Fairgrounds, South Lansing Farmers Market, Winter Holistic Fair (Bay City), and Beyond the Veil events.',
  '{"etsy": "https://www.etsy.com/shop/LadyJayneStudio", "facebook": "https://facebook.com/babybluejayne.1618"}'::jsonb,
  'Catalog and descriptions attributed to Jessica Wilson / LadyJayneStudio (Hanover, MI), included with her permission for this prototype storefront.',
  true,
  'approved',
  now(),
  true,
  NULL,
  NULL
FROM public.btv_shops s
WHERE s.slug = 'ladyjaynestudio'
ON CONFLICT (slug) DO NOTHING;

-- 4. Example Artisan Guild Perks (seeded INACTIVE until Grymm defines actual perks)
INSERT INTO public.btv_artisan_perks (slug, title, description, perk_kind, config, is_active, sort_order)
VALUES
  (
    'featured-placement',
    'Featured storefront placement',
    'Highlight Purple Door Artisan makers near the top of the Beyond the Veil shop directory and seasonal collections.',
    'placement',
    '{"spotlight_slot": true}'::jsonb,
    false,
    10
  ),
  (
    'lower-commission',
    'Lower shop commission rate',
    'Reduced commission rate for Artisan Guild makers once live online payments or consignment splits are enabled.',
    'commission',
    '{"discount_bps": 0, "note": "Final rate to be set by Grymm and Maryanne"}'::jsonb,
    false,
    20
  ),
  (
    'early-batch-feed',
    'Early-batch community feed',
    'Share new small-batch releases with the community before general storefront launch.',
    'community_feed',
    '{"early_access_hours": 24}'::jsonb,
    false,
    30
  )
ON CONFLICT (slug) DO NOTHING;

-- 5. LadyJayneStudio — 13 Published Prototype Listings (from CLAUDE-27, no scraped photos)
WITH maker_ctx AS (
  SELECT m.id AS maker_id, m.shop_id AS shop_id
  FROM public.btv_makers m
  WHERE m.slug = 'ladyjaynestudio'
)
INSERT INTO public.btv_products (
  shop_id, maker_id, slug, title, subtitle, story, category, ingredients_materials,
  size_weight, price_cents, price_note, photos, variants, ownership_type,
  online_qty, instore_qty, low_stock_threshold, made_to_order, gift_wrap_available,
  pickup_main_st, pickup_market, pickup_notes, accepts_cash, accepts_barter_trade,
  moon_tags, botanical_tags, allergen_safety_notes, attribution_note, external_reference_url,
  status, approved_at, sort_order
)
SELECT
  maker_ctx.shop_id, maker_ctx.maker_id, v.slug, v.title, v.subtitle, v.story, v.category,
  v.ingredients_materials, v.size_weight, v.price_cents, v.price_note, '[]'::jsonb, v.variants,
  'maker_consignment', v.online_qty, v.instore_qty, 3, v.made_to_order, v.gift_wrap_available,
  true, true, 'Available for pickup at 101 Main St, Horton during shop hours, or at Jessica’s upcoming craft markets.',
  true, true, v.moon_tags, v.botanical_tags, v.allergen_safety_notes,
  'Listing details attributed to Jessica Wilson / LadyJayneStudio (Hanover, MI).',
  v.external_reference_url, 'published', now(), v.sort_order
FROM maker_ctx
CROSS JOIN (VALUES
  (
    'ladyjayne-lavender-shea-soap-special-3-bars',
    'Lavender and Shea Butter Soap Special (3 Bars)',
    'Two handmade lavender bars paired with one gentle unscented shea bar.',
    'A comforting three-bar bundle crafted in small batches: two lavender bars infused with lavender olive oil, cacao butter, and kaolin clay, plus one unscented shea bar infused with calendula.',
    'Botanical Soap',
    'Lavender-infused olive oil, coconut oil, cacao butter, shea butter, calendula-infused olive oil, kaolin clay, mica.',
    '3 bars, approx. 3 oz each',
    1800,
    NULL,
    '[{"name": "Bundle", "options": ["2 Lavender + 1 Unscented Shea"]}]'::jsonb,
    8, 2, false, true,
    ARRAY['Small-Batch'], ARRAY['Lavender', 'Calendula'],
    'Contains tree-nut-derived coconut oil and shea butter. For external use only; discontinue if irritation occurs.',
    'https://www.etsy.com/listing/4631843291/lavender-and-shea-butter-soap-special-3',
    1
  ),
  (
    'ladyjayne-honey-and-oats-natural-soap',
    'Honey and Oats Natural Soap',
    'Soothing bar with colloidal oats, sprouted oats, and raw honey.',
    'A gentle, skin-loving soap made with a rich blend of plant oils, raw honey, and both colloidal and sprouted oats for a soft, creamy lather.',
    'Botanical Soap',
    'Olive oil, coconut oil, shea butter, mango butter, castor oil, colloidal oats, sprouted oats, raw honey.',
    'Approx. 3 oz bar',
    800,
    NULL,
    '[]'::jsonb,
    2, 1, false, true,
    ARRAY['Small-Batch'], ARRAY['Oats', 'Honey'],
    'Contains honey, oats, coconut oil, and shea butter. External use only.',
    'https://www.etsy.com/listing/4483638386/honey-and-oats-natural-soap',
    2
  ),
  (
    'ladyjayne-natural-lemon-dish-soap-refills',
    'Natural Lemon Dish Soap Refills',
    'Bright, grease-cutting solid dish soap refills for 4 oz and 6 oz ramekins.',
    'A zero-waste kitchen staple scented with real lemon juice, lemon zest, and lemon essential oil, with aloe to stay kind to your hands while washing up.',
    'Kitchen & Home',
    'Coconut oil, lemon juice, lemon zest, aloe, lemon essential oil.',
    'Fits 4 oz or 6 oz ramekins',
    500,
    'Starting at $5 depending on refill size',
    '[{"name": "Refill Size", "options": ["4 oz refill ($5)", "6 oz refill"]}]'::jsonb,
    7, 2, false, false,
    ARRAY['Kitchen Witch'], ARRAY['Lemon', 'Aloe'],
    'Contains coconut oil and citrus essential oil. Keep out of eyes.',
    'https://www.etsy.com/listing/4448357938/natural-dish-soap-bars-and-refills',
    3
  ),
  (
    'ladyjayne-sage-and-cedar-cacao-butter-soap',
    'Natural Sage and Cedar Cacao Butter Soap',
    'Earthy, grounding bar with clary sage, cedarwood, and kaolin clay.',
    'Warm cedarwood meets herbal clary sage in a nourishing cacao butter bar with silky kaolin clay for everyday grounding.',
    'Botanical Soap',
    'Cacao butter, plant oils, clary sage essential oil, cedarwood essential oil, kaolin clay.',
    'Approx. 3 oz bar',
    800,
    NULL,
    '[]'::jsonb,
    10, 2, false, true,
    ARRAY['Grounding'], ARRAY['Clary Sage', 'Cedarwood'],
    'Contains essential oils (clary sage and cedarwood). External use only.',
    'https://www.etsy.com/listing/4439598208/natural-sage-and-cedar-cacao-butter-soap',
    4
  ),
  (
    'ladyjayne-vanilla-cacao-butter-soap',
    'Natural Vanilla Cacao Butter Soap',
    'Warm, cozy vanilla bar with cacao butter and kaolin clay.',
    'A soft, comforting soap bar made with cacao butter, kaolin clay, and warm vanilla essential oil.',
    'Botanical Soap',
    'Cacao butter, plant oils, vanilla essential oil, kaolin clay.',
    'Approx. 3 oz bar',
    800,
    NULL,
    '[]'::jsonb,
    5, 2, false, true,
    ARRAY['Small-Batch'], ARRAY['Vanilla', 'Cacao'],
    'External use only; patch test if you have sensitive skin.',
    'https://www.etsy.com/listing/4431506649/natural-vanilla-and-cacao-butter-soap',
    5
  ),
  (
    'ladyjayne-dish-soap-ramekin-and-scrub-brush',
    'Natural Dish Soap with Ramekin and Scrub Brush',
    'Solid lemon dish soap set in a ramekin with bamboo scrub brush, made with New Moon water.',
    'Jessica’s beloved kitchen-witch dish soap set: organic coconut oil, lemon, and aloe poured with water charged under the New Moon, paired with a reusable ramekin and scrub brush.',
    'Kitchen & Home',
    'Organic coconut oil, lemon, aloe, water charged under the New Moon; includes ramekin and scrub brush.',
    '4 oz or 6 oz ramekin set',
    1600,
    NULL,
    '[{"name": "Ramekin Size", "options": ["4 oz set", "6 oz set"]}]'::jsonb,
    1, 1, false, true,
    ARRAY['New Moon'], ARRAY['Lemon', 'Aloe'],
    'Contains coconut oil and citrus. Rinse brush and allow dish soap to dry between uses.',
    'https://www.etsy.com/listing/4395349775/natural-dish-soap-with-ramiken-and',
    6
  ),
  (
    'ladyjayne-unscented-shea-calendula-soap',
    'Unscented Shea Butter Face and Body Soap',
    'Gentle, fragrance-free bar infused with calendula petals.',
    'Created for sensitive skin with shea butter, cacao butter, calendula-infused olive oil, and dried calendula petals — no added fragrance or essential oils.',
    'Botanical Soap',
    'Shea butter, cacao butter, calendula-infused olive oil, dried calendula petals.',
    'Approx. 3 oz bar',
    800,
    NULL,
    '[]'::jsonb,
    6, 2, false, true,
    ARRAY['Small-Batch'], ARRAY['Calendula'],
    'Fragrance-free; contains shea butter and botanical petals (Asteraceae family). External use only.',
    'https://www.etsy.com/listing/4352702367/unscented-shea-butter-face-and-body-soap',
    7
  ),
  (
    'ladyjayne-handmade-lavender-soap',
    'Handmade Lavender Soap',
    'Classic calming lavender bar with infused olive oil and cacao butter.',
    'Slow-infused lavender olive oil blended with cacao butter, kaolin clay, and a touch of mica for a restful bath or evening wash.',
    'Botanical Soap',
    'Lavender-infused olive oil, cacao butter, kaolin clay, mica.',
    'Approx. 3 oz bar',
    800,
    NULL,
    '[]'::jsonb,
    5, 2, false, true,
    ARRAY['Small-Batch'], ARRAY['Lavender'],
    'External use only; discontinue use if skin irritation develops.',
    'https://www.etsy.com/listing/4352683674/handmade-lavender-soap-cacao-butter-and',
    8
  ),
  (
    'ladyjayne-natural-coffee-scrub-soap',
    'Natural Coffee Scrub Soap',
    'Exfoliating bar with organic coffee grounds, shea, and olive oil.',
    'A waking, gently scrubbing bar made with shea butter, olive oil, coconut oil, and real organic coffee grounds — wonderful for gardener’s hands or morning showers.',
    'Botanical Soap',
    'Shea butter, olive oil, coconut oil, organic coffee grounds.',
    'Approx. 3 oz bar',
    800,
    NULL,
    '[]'::jsonb,
    7, 2, false, true,
    ARRAY['Kitchen Witch'], ARRAY['Coffee'],
    'Contains exfoliating coffee grounds, coconut oil, and shea butter. External use only.',
    'https://www.etsy.com/listing/4352690769/natural-coffee-scrub-soap',
    9
  ),
  (
    'ladyjayne-fine-art-print-love-what-you-do',
    'Fine Art Print — Love What You Do',
    'Original collage fine art print on archival paper (23.5 × 18.5 in).',
    'An archival fine art print of Jessica’s original collage piece “Love What You Do.” Custom sizes can be requested made-to-order.',
    'Fine Art Print',
    'Archival fine art paper and pigment inks.',
    '23.5 × 18.5 in (custom sizes available)',
    4500,
    'Custom sizes made to order',
    '[{"name": "Sizing", "options": ["Standard 23.5 × 18.5 in", "Custom size inquiry"]}]'::jsonb,
    4, 0, true, true,
    ARRAY[]::text[], ARRAY[]::text[],
    'Unframed print; handle by edges to protect archival paper.',
    'https://www.etsy.com/listing/4320166186/fine-art-print-love-what-you-do',
    10
  ),
  (
    'ladyjayne-fine-art-print-blooming-mind',
    'Fine Art Print — Blooming Mind',
    'Original collage fine art print (13 × 25 in).',
    'A vertical botanical collage art print titled “Blooming Mind.” Standard 13 × 25 in edition, with custom sizing available on request.',
    'Fine Art Print',
    'Archival fine art paper and pigment inks.',
    '13 × 25 in (custom sizes available)',
    4500,
    'Custom sizes made to order',
    '[{"name": "Sizing", "options": ["Standard 13 × 25 in", "Custom size inquiry"]}]'::jsonb,
    4, 0, true, true,
    ARRAY[]::text[], ARRAY[]::text[],
    'Unframed print; keep out of direct sunlight to preserve color.',
    'https://www.etsy.com/listing/4320157900/fine-art-print-blooming-mind',
    11
  ),
  (
    'ladyjayne-fine-art-print-when-it-hits-you',
    'Fine Art Print — When It Hits You You Feel No Pain',
    'Very limited oil painting print (15 × 7.5 in) — last remaining copies.',
    'A rare limited print of Jessica’s original oil painting “When It Hits You You Feel No Pain.” Because the original painting and scan are no longer available, only these final prints remain.',
    'Fine Art Print',
    'Archival fine art print from original oil painting.',
    '15 × 7.5 in',
    3500,
    'Very limited — final copies',
    '[]'::jsonb,
    3, 0, false, true,
    ARRAY[]::text[], ARRAY[]::text[],
    'Unframed limited-edition print.',
    'https://www.etsy.com/listing/1881974129/fine-art-print-when-it-hits-you-you-feel',
    12
  ),
  (
    'ladyjayne-fine-art-print-series-1618-2',
    'Fine Art Print — Series 1.618 #2',
    'Oil painting print on heavy watercolor paper (15 × 7.5 in).',
    'Part of Jessica’s golden-ratio Series 1.618, printed from an original oil painting on heavy textured watercolor paper. Custom sizes are available.',
    'Fine Art Print',
    'Heavy watercolor paper and archival inks.',
    '15 × 7.5 in (custom sizes available)',
    2500,
    'Custom sizes made to order',
    '[{"name": "Sizing", "options": ["Standard 15 × 7.5 in", "Custom size inquiry"]}]'::jsonb,
    4, 0, true, true,
    ARRAY[]::text[], ARRAY[]::text[],
    'Unframed print on heavy watercolor paper.',
    'https://www.etsy.com/listing/1881965787/fine-art-print-series-1618-2',
    13
  )
) AS v(
  slug, title, subtitle, story, category, ingredients_materials, size_weight,
  price_cents, price_note, variants, online_qty, instore_qty, made_to_order,
  gift_wrap_available, moon_tags, botanical_tags, allergen_safety_notes,
  external_reference_url, sort_order
)
ON CONFLICT (slug) DO NOTHING;

-- 6. Beyond the Veil Anchor Shop — 11 DRAFT Products (from CLAUDE-29, hidden from public until Grymm/Maryanne confirm prices & photos)
WITH anchor_shop AS (
  SELECT id FROM public.btv_shops WHERE slug = 'beyond-the-veil'
)
INSERT INTO public.btv_products (
  shop_id, maker_id, slug, title, subtitle, story, category, ingredients_materials,
  size_weight, price_cents, price_note, photos, variants, ownership_type,
  online_qty, instore_qty, low_stock_threshold, made_to_order, gift_wrap_available,
  pickup_main_st, pickup_market, pickup_notes, accepts_cash, accepts_barter_trade,
  moon_tags, botanical_tags, allergen_safety_notes, attribution_note, status, sort_order
)
SELECT
  anchor_shop.id, NULL, v.slug, v.title, v.subtitle, v.story, v.category,
  v.ingredients_materials, v.size_weight, NULL, 'Price to be confirmed by Grymm & Maryanne',
  '[]'::jsonb, '[]'::jsonb, 'shop_owned', 0, 0, 2, v.made_to_order, false,
  true, false, 'Pickup at Beyond the Veil, 101 Main St, Horton during shop hours.',
  true, true, v.moon_tags, v.botanical_tags, v.allergen_safety_notes,
  'Draft seeded for Beyond the Veil shop review — confirm price, stock, and real shop photo before publishing.',
  'draft', v.sort_order
FROM anchor_shop
CROSS JOIN (VALUES
  (
    'btv-custom-spell-candles',
    'Custom Spell Candles (Made to Order)',
    'Handcrafted spell candles dressed to your intention.',
    'Made-to-order ritual candles crafted at Beyond the Veil. Draft awaiting confirmed pricing, wax details, and shop photos.',
    'Candles & Ritual',
    'Candle wax, cotton wick, botanicals, and ritual oils (to be confirmed).',
    'Custom',
    true,
    ARRAY['Custom Intention'], ARRAY[]::text[],
    'Never leave a burning candle unattended. Trim wick and burn on a heat-safe surface away from flammable botanicals.',
    1
  ),
  (
    'btv-moon-phase-votive-candle-set',
    'Moon Phase Votive Candle Set',
    'A set of votive candles honoring the phases of the moon.',
    'Curated moon-phase votive set from Beyond the Veil. Draft awaiting confirmed pricing, count, and shop photos.',
    'Candles & Ritual',
    'Wax votives with cotton wicks (details to be confirmed).',
    'Votive set',
    false,
    ARRAY['New Moon', 'Full Moon'], ARRAY[]::text[],
    'Burn in proper votive holders on a heat-safe surface; never leave unattended.',
    2
  ),
  (
    'btv-hand-dipped-chimes-goddess-blue',
    'Hand-Dipped 6-Inch Chime Candles — Goddess Blue',
    'Hand-dipped 6-inch ritual chime candles in Goddess Blue.',
    'Small-batch hand-dipped 6-inch chime candles in a rich Goddess Blue shade. Draft awaiting confirmed price, pack count, and shop photos.',
    'Candles & Ritual',
    'Hand-dipped wax, cotton wick.',
    '6 inches',
    false,
    ARRAY[]::text[], ARRAY[]::text[],
    'Use in a snug chime candle holder and never leave unattended.',
    3
  ),
  (
    'btv-hand-dipped-chime-pairs-natural',
    'Hand-Dipped Chime Candle Pairs (Natural Colors)',
    'Pairs of natural-color hand-dipped chime candles with cotton wicks.',
    'Hand-dipped ritual candle pairs in earthy natural colors with clean cotton wicks. Draft awaiting confirmed price and shop photos.',
    'Candles & Ritual',
    'Natural-color hand-dipped wax, cotton wick.',
    'Pair of chime candles',
    false,
    ARRAY[]::text[], ARRAY[]::text[],
    'Use on a heat-safe candle holder; keep away from drafts and pets.',
    4
  ),
  (
    'btv-summer-solstice-sabbat-cauldron-candles',
    'Summer Solstice Sabbat Cauldron Candles',
    'Glass cauldron candles dressed with seasonal herbs, oils, crystals, and charms.',
    'Seasonal Sabbat candles poured in glass cauldrons and dressed with herbs, oils, crystals, and charms. Draft awaiting confirmed price and photos.',
    'Candles & Ritual',
    'Glass cauldron vessel, wax, herbs, oils, crystals, charms.',
    'Glass cauldron',
    false,
    ARRAY['Litha (Midsummer)'], ARRAY['Seasonal Herbs'],
    'Remove loose charms or large botanicals before burning if needed; burn on a heat-safe surface and never leave unattended.',
    5
  ),
  (
    'btv-hand-harvested-herbs-custom-teas',
    'Hand-Harvested Herbs & Custom Tea Blends',
    'Small-batch herbal blends and custom teas from the shoppe.',
    'Hand-harvested herbs and bespoke tea blends prepared at Beyond the Veil. Draft awaiting confirmed blend list, allergen details, prices, and photos.',
    'Herbs & Teas',
    'Hand-harvested dried herbs and botanicals (specific blend ingredients to be confirmed per jar/bag).',
    'Loose-leaf pouches / jars',
    true,
    ARRAY[]::text[], ARRAY['Custom Herbal Blends'],
    'Always review full herb list for allergies, pregnancy, or medication interactions before steeping.',
    6
  ),
  (
    'btv-rainbow-chakra-crystal-bracelet',
    'Rainbow Chakra Crystal Bracelet',
    'Hand-strung bracelet with clear quartz, amethyst, lapis, green aventurine, citrine, carnelian, and red jasper.',
    'A vibrant handmade crystal bracelet featuring seven traditional chakra stones. Draft awaiting confirmed price, sizing, and shop photos.',
    'Crystal Jewelry',
    'Clear quartz, amethyst, lapis lazuli, green aventurine, citrine, carnelian, red jasper.',
    'Stretch / custom wrist size',
    false,
    ARRAY[]::text[], ARRAY[]::text[],
    'Remove before bathing or swimming to protect cord and stones.',
    7
  ),
  (
    'btv-tea-leaf-reading-bracelet',
    'Tea Leaf Reading Bracelet',
    'Black obsidian bracelet with pewter teacup and rose-copper leaf charms.',
    'A charming handmade bracelet pairing protective black obsidian beads with a pewter teacup and rose-copper leaf accent. Draft awaiting confirmed price and photos.',
    'Crystal Jewelry',
    'Black obsidian beads, pewter teacup charm, rose-copper leaf charm.',
    'Standard wrist size',
    false,
    ARRAY[]::text[], ARRAY[]::text[],
    'Contains pewter and copper-toned metal charms; note any metal sensitivities.',
    8
  ),
  (
    'btv-handmade-crystal-jewelry',
    'Handmade Crystal Jewelry',
    'One-of-a-kind crystal pendants, bracelets, and altar wear.',
    'Curated handmade crystal jewelry crafted for the Beyond the Veil cases. Draft awaiting individual item prices and photos.',
    'Crystal Jewelry',
    'Natural stones and hand-worked findings (details per piece).',
    'Varies by piece',
    false,
    ARRAY[]::text[], ARRAY[]::text[],
    'Details and metal types to be confirmed per piece.',
    9
  ),
  (
    'btv-certified-haunted-dolls',
    'Certified Haunted Dolls (With Spirit Notes)',
    'One-of-a-kind spirited vessels with re-homing notes from the shoppe.',
    'Individually documented haunted dolls seeking respectful re-homing, accompanied by spirit notes. Draft awaiting individual profiles, prices, and photos.',
    'Curios & Oddities',
    'Vintage/collector vessels with written spirit notes.',
    'One-of-a-kind',
    false,
    ARRAY[]::text[], ARRAY[]::text[],
    'Sold as adult collector curios; in-store pickup or inquiry preferred.',
    10
  ),
  (
    'btv-seasonal-curios-ghostly-heads',
    'Seasonal Altar Curios & Ghostly Heads',
    'Limited seasonal art and spooky handmade pieces from Beyond the Veil.',
    'Seasonal handcrafted oddities and altar curios featured at Beyond the Veil and autumn events. Draft awaiting confirmed pricing and photos.',
    'Curios & Oddities',
    'Hand-crafted mixed media art (details per piece).',
    'One-of-a-kind / seasonal',
    false,
    ARRAY['Samhain'], ARRAY[]::text[],
    'Decorative art piece; not a toy.',
    11
  )
) AS v(
  slug, title, subtitle, story, category, ingredients_materials, size_weight,
  made_to_order, moon_tags, botanical_tags, allergen_safety_notes, sort_order
)
ON CONFLICT (slug) DO NOTHING;
