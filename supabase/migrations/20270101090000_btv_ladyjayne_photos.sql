-- Jessica Wilson / LadyJayneStudio product photos, used with permission for the prototype.
-- Sage & Cedar and the fine art prints keep their placeholders.
update btv_products p set photos = v.photos, updated_at = now() from (values ('ladyjayne-dish-soap-ramekin-and-scrub-brush', '["/beyond-the-veil/products/01-natural-dish-soap-ramekin-brush.webp"]'::jsonb),
('ladyjayne-natural-lemon-dish-soap-refills', '["/beyond-the-veil/products/02-natural-lemon-dish-soap-refills.webp"]'::jsonb),
('ladyjayne-vanilla-cacao-butter-soap', '["/beyond-the-veil/products/03-natural-vanilla-cacao-butter-soap.webp"]'::jsonb),
('ladyjayne-unscented-shea-calendula-soap', '["/beyond-the-veil/products/04-unscented-shea-butter-face-body-soap.webp"]'::jsonb),
('ladyjayne-natural-coffee-scrub-soap', '["/beyond-the-veil/products/05-natural-coffee-scrub-soap.webp"]'::jsonb),
('ladyjayne-handmade-lavender-soap', '["/beyond-the-veil/products/06-handmade-lavender-soap.webp"]'::jsonb),
('ladyjayne-lavender-shea-soap-special-3-bars', '["/beyond-the-veil/products/06-handmade-lavender-soap.webp"]'::jsonb),
('ladyjayne-honey-and-oats-natural-soap', '["/beyond-the-veil/products/07-honey-and-oats-natural-soap.webp"]'::jsonb)) as v(slug, photos) where p.slug = v.slug;
