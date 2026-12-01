-- Stable IDs let existing showcases get the new catalog without replacing organizer edits.
WITH catalog(slot, name, description, days_ahead, starts_at, duration, city, venue, category, capacity, online_url, photo) AS (
  VALUES
    (1, 'Pond Explorers at Văcărești',
      'A slow walk for young kids and their grown-ups in a Bucharest wetland. Borrow binoculars, look for frogs, and finish with an outdoor picnic. Suitable for ages four to eight.',
      4, '10:00', '2 hours', 'Bucharest', 'Văcărești Nature Park', 'Family', 30, NULL, NULL),
    (2, 'Founders & Models Meetup',
      'Cluj startup founders share what they learned building AI products. Three short talks cover model evaluation, real customer feedback, and what went wrong. Stay to meet other builders over pizza.',
      7, '18:30', '3 hours', 'Cluj-Napoca', 'Someș Innovation Hub', 'Technology', 90, NULL, 'photo-1540575467063-178a50c2df87'),
    (3, 'Watercolor Basics, Live Online',
      'A relaxed evening painting workshop you can join from home after work. An illustrator demonstrates washes and color mixing. Beginners only need paper, a brush, and a small set of paints.',
      5, '19:00', '90 minutes', NULL, NULL, 'Art', 35, 'https://meet.nibiru.test/watercolor-basics', 'photo-1460661419201-fd4cecdf8a8b'),
    (4, 'Slow Food Market & Wine Tasting',
      'Meet farmers and winemakers from the Carpathian foothills. Try regional cheeses and natural wines, then sit down to a long-table lunch made with produce from the market.',
      10, '11:00', '5 hours', 'Brașov', 'Piața Sfatului Hall', 'Food & Drink', 180, NULL, 'photo-1488459716781-31db52582fe9'),
    (5, 'Rooftop Disco at Golden Hour',
      'Disco and house DJs play above the Bucharest skyline as the sun goes down. Expect a busy dance floor, city views, and music well into the night.',
      11, '19:30', '6 hours', 'Bucharest', 'Skyline Terrace', 'Nightlife', 240, NULL, 'photo-1459749411175-04bf5292ceea'),
    (6, 'Apuseni Gorge Hike',
      'A guided full-day hike through limestone gorges and beech forest. Steep sections and river crossings suit hikers with some experience. Bring boots, water, and a packed lunch.',
      12, '08:00', '9 hours', 'Gârda de Sus', 'Scărișoara trailhead', 'Outdoors', 18, NULL, 'photo-1551632811-561732d1e306'),
    (7, 'Strings Among the Greenhouses',
      'A daytime acoustic strings concert for families in the botanical garden. Kids can move around, and the musicians introduce each instrument between short sets. Bring a blanket for the lawn.',
      8, '11:30', '2 hours', 'Bucharest', 'Dimitrie Brândză Botanical Garden', 'Music', 95, NULL, NULL),
    (8, 'Indie Film Night & Director Q&A',
      'Watch a Romanian road movie and stay for a conversation with the director. English subtitles and a small seated audience make it a relaxed evening for film lovers.',
      9, '20:00', '2 hours 30 minutes', 'Bucharest', 'Cinema Pro Studio', 'Film', 90, NULL, NULL),
    (9, 'Sunrise Stretch by the Bega',
      'A gentle beginner yoga session on the riverbank, followed by herbal tea. Loan mats are available. The group is small and the pace is easy.',
      6, '08:00', '75 minutes', 'Timișoara', 'Bega Riverside Deck', 'Wellness', 25, NULL, 'photo-1544367567-0f2fcb009e0b'),
    (10, 'Freshwater Lab',
      'School-age children build a miniature water filter and examine pond samples under a microscope. The indoor science workshop is supervised and built for ages eight to twelve.',
      14, '10:30', '2 hours', 'Iași', 'Palace Science Studio', 'Science', 28, NULL, NULL),
    (11, 'Maker Night: Practical AI',
      'A hands-on coding workshop for developers who already know basic Python. Build a small document search app and compare the results with your table. Bring a laptop.',
      15, '18:00', '3 hours', 'Bucharest', 'Hub 32', 'Technology', 42, NULL, 'photo-1522071820081-009f0129c71c'),
    (12, 'Stargazing in the Carpathians',
      'An astronomer guides a small group through Saturn, star clusters, and nebulae with telescopes. A dark ridgeline outside Bran, hot tea, and plenty of time for questions.',
      17, '20:30', '3 hours', 'Bran', 'Bran Ridge Observatory', 'Science', 22, NULL, 'photo-1519681393784-d120267933ba'),
    (13, 'Listening Room: Soul on Vinyl',
      'Spend a mellow evening listening to rare soul and jazz records in a candlelit room. Tables seat two to four, and the host keeps the volume low enough for conversation.',
      19, '20:00', '2 hours', 'Bucharest', 'Side B Listening Room', 'Music', 32, NULL, 'photo-1475721027785-f74eccf877e2'),
    (14, 'Warehouse Techno Night',
      'All-night techno in a converted warehouse with heavy bass, a strobe show, and standing room. Sets get louder and faster after midnight.',
      21, '23:00', '7 hours', 'Timișoara', 'Depozitul', 'Nightlife', 550, NULL, 'photo-1514525253161-7a46d19cd819'),
    (15, 'Printmaking at the Old Mill',
      'Carve and ink your own linocut with a local printmaker. Materials are included, and beginners take home a small series of hand-printed cards.',
      23, '14:00', '3 hours', 'Sibiu', 'Old Mill Studio', 'Art', 16, NULL, NULL),
    (16, 'Speculative Fiction Book Club',
      'A cozy café discussion of a short science fiction novel about an ocean colony. Newcomers are welcome, including anyone who has read just the first few chapters.',
      16, '19:00', '2 hours', 'Bucharest', 'Raftul Café', 'Books', 15, NULL, 'photo-1481627834876-b7833e8f5570'),
    (17, 'Sunset Paddle on the Someș',
      'A guided kayaking loop for first-timers. The group practices on calm water before paddling at sunset. Equipment, life jackets, and an instructor are included.',
      25, '17:30', '2 hours 30 minutes', 'Cluj-Napoca', 'Someș Boathouse', 'Sports', 24, NULL, NULL),
    (18, 'Dinner for Twenty-Four',
      'An intimate seven-course tasting menu with Romanian wine pairings. A quiet dining room and tables for two make it suited to a special evening out.',
      26, '19:30', '3 hours', 'Bucharest', 'Masa Lungă', 'Food & Drink', 24, NULL, 'photo-1414235077428-338989a2e8c0'),
    (19, 'Hidden Courtyards of Sibiu',
      'A local historian leads an easy walking tour through medieval gates, guild halls, and merchant courtyards. The walk finishes with a view over the old town.',
      27, '15:00', '2 hours', 'Sibiu', 'Piața Mică', 'History', 24, NULL, NULL),
    (20, 'Mix a Podcast from Home',
      'Bring a short recording to an online workshop after work. An audio producer teaches beginners to remove background noise, edit interviews, and mix their first episode.',
      29, '19:00', '90 minutes', NULL, NULL, 'Technology', 40, 'https://meet.nibiru.test/podcast-mixing', NULL),
    (21, 'Sketching the Black Sea',
      'An illustrator leads an outdoor sketching walk by the coast. Stop to draw fishing boats, dunes, and waves. Beginners can borrow pencils and a sketchbook.',
      31, '16:00', '3 hours', 'Constanța', 'Tomis Harbor', 'Art', 22, NULL, 'photo-1507525428034-b723cf961d3f'),
    (22, 'Gallery Late: Romanian Painters',
      'After-hours opening of a group show by emerging painters. Hear three short artist talks, then wander through quiet rooms at your own pace.',
      32, '19:00', '3 hours', 'Iași', 'Galeria Albă', 'Art', 100, NULL, 'photo-1518998053901-5348d3961a04'),
    (23, 'Neighborhood Garden Day',
      'Plant pollinator beds with neighbors and help build a raised vegetable patch. Tools and gloves are provided. Families can stay for a seed swap and a picnic.',
      34, '10:00', '4 hours', 'Timișoara', 'Fabric Community Garden', 'Community', 70, NULL, NULL),
    (24, 'A Night of Indie Guitars',
      'Four local rock bands play a standing-room show with distorted guitars, synths, and sing-along choruses. Browse records and band merch in the lobby.',
      36, '20:00', '4 hours', 'Cluj-Napoca', 'Fabrica de Sunet', 'Music', 350, NULL, 'photo-1501281668745-f7f57925c3b4')
), fixtures AS (
  SELECT ('a4da5032-3317-4013-8e61-' || lpad(slot::text, 12, '0'))::uuid AS id, catalog.*,
    ((now() AT TIME ZONE 'Europe/Bucharest')::date + days_ahead + starts_at::time)
      AT TIME ZONE 'Europe/Bucharest' AS event_start
  FROM catalog
), added_events AS (
  INSERT INTO events (id, merchant_id, name, description, starts_at, ends_at, time_zone, city,
    venue_name, category, country_code, online_url, capacity, status)
  SELECT id, $1, name, description, event_start, event_start + duration::interval, 'Europe/Bucharest',
    city, venue, category, CASE WHEN city IS NOT NULL THEN 'RO' END, online_url, capacity, 'published'
  FROM fixtures
  ON CONFLICT (id) DO NOTHING
  RETURNING id
), added_covers AS (
  INSERT INTO event_images (event_id, url, alt_text)
  SELECT added_events.id, 'https://images.unsplash.com/' || fixtures.photo || '?w=1600&q=80&auto=format&fit=crop',
    fixtures.name || ' cover'
  FROM added_events JOIN fixtures USING (id)
  WHERE fixtures.photo IS NOT NULL
)
SELECT count(*)::integer AS added FROM added_events;
