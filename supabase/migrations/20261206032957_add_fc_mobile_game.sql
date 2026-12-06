/*
# Add FC Mobile to the game catalog
*/

INSERT INTO public.games (name, slug, description, color, sort_order) VALUES
('FC Mobile', 'fcmobile', 'Mobile football by EA SPORTS. Play 1v1 matches using FC Mobile online head-to-head.', '#3b82f6', 3)
ON CONFLICT (slug) DO NOTHING;
