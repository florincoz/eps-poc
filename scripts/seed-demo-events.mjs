// Seeds demo events through the public HTTP APIs so the frontends have something to show.
// Requires the customer (3000), merchant (3001) and office (3002) APIs to be running, and an
// office administrator created with `npm run office:create-admin`.
//
// Usage: node --env-file=.env scripts/seed-demo-events.mjs

const customerApi = process.env.SEED_CUSTOMER_API ?? 'http://localhost:3000';
const merchantApi = process.env.SEED_MERCHANT_API ?? 'http://localhost:3001';
const officeApi = process.env.SEED_OFFICE_API ?? 'http://localhost:3002';

const demoMerchant = {
  email: 'organizer@nibiru.test',
  displayName: 'Demo Organizer',
  password: 'nibiru-demo-organizer',
};
const demoCustomer = {
  email: 'guest@nibiru.test',
  displayName: 'Demo Guest',
  password: 'nibiru-demo-guest',
};
const demoCrowdPassword = 'nibiru-demo-crowd';

const photo = (id) => `https://images.unsplash.com/${id}?w=1600&q=80&auto=format&fit=crop`;
// Europe/Bucharest is UTC+3 from the last Sunday of March to the last Sunday of October.
const at = (date, time, offset = '+02:00') => `${date}T${time}:00${offset}`;
const atSummer = (date, time) => at(date, time, '+03:00');

// The Nibiru and Beach, Please! listings are placeholders for the demo: dates, venues and copy
// are illustrative only. Replace them with the festivals' real details before showing them.
const demoEvents = [
  {
    key: 'nibiru',
    name: 'Nibiru Festival 2027',
    description:
      'A weekend festival of live music and late-night sets across several stages, with art installations, food courts and a crowd that comes back every year.',
    startsAt: atSummer('2027-08-20', '16:00'),
    endsAt: atSummer('2027-08-23', '04:00'),
    venueName: 'Nibiru festival grounds',
    countryCode: 'RO',
    render3dUrl: '/3d/nibiru',
    images: [
      ['photo-1540039155733-5bb30b53aa14', 'Festival crowd raising hands under purple stage lights'],
      ['photo-1429514513361-8fa32282fd5f', 'Blue lasers sweeping over a dancing crowd'],
      ['photo-1563841930606-67e2bce48b78', 'Main stage rig glowing blue through the haze'],
    ],
  },
  {
    key: 'beach-please',
    name: 'Beach, Please! Festival 2027',
    description:
      'Days of hip-hop on the Black Sea coast, with stages by the water, sunset sets and nights that end at sunrise.',
    startsAt: atSummer('2027-07-08', '16:00'),
    endsAt: atSummer('2027-07-11', '05:00'),
    venueName: 'Beach, Please! festival grounds',
    city: 'Costinești',
    countryCode: 'RO',
    images: [
      ['photo-1507525428034-b723cf961d3e', 'Sunset over gentle waves on a sandy beach'],
      ['photo-1459749411175-04bf5292ceea', 'Crowd cheering in front of a golden-lit stage'],
      ['photo-1524368535928-5b5e00ddc76b', 'Hands in the air under warm festival lights'],
    ],
  },
  {
    key: 'jazz',
    name: 'Jazz in the Attic',
    description:
      'A candlelit late-night set from a jazz trio in a tiny attic club. Forty seats, soft lights, and standards reimagined between stories from the band. Arrive early for the good sofas.',
    startsAt: at('2026-12-05', '21:00'),
    endsAt: at('2026-12-05', '23:30'),
    venueName: 'Mansarda Club',
    address: 'Strada Covaci 14',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 40,
    images: [
      ['photo-1415201364774-f6f0bb35f28f', 'Saxophone player under warm stage lights'],
      ['photo-1511192336575-5a79af67a629', 'Trumpet player in a dim jazz club'],
      ['photo-1475721027785-f74eccf877e2', 'Microphone on stage in a crowded bar'],
    ],
  },
  {
    key: 'family-concert',
    name: 'Little Ears Family Concert',
    description:
      'A daytime live music concert made for families. Kids can sit on cushions up front, try instruments after the show, and sing along with a children’s choir. Stroller friendly with a quiet room nearby.',
    startsAt: at('2026-12-13', '11:00'),
    endsAt: at('2026-12-13', '13:00'),
    venueName: 'Sala Luminii',
    address: 'Bulevardul Unirii 22',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 300,
    images: [
      ['photo-1530103862676-de8c9debad1d', 'Colorful balloons floating above a stage'],
      ['photo-1517457373958-b7bdd4587205', 'Families gathered under string lights'],
    ],
  },
  {
    key: 'ai-meetup',
    name: 'Builders & Models: AI Meetup',
    description:
      'Three short talks from founders shipping products with large language models, followed by open networking and pizza. Bring a laptop for the hands-on retrieval and embeddings demo.',
    startsAt: at('2026-12-09', '18:30'),
    endsAt: at('2026-12-09', '21:30'),
    venueName: 'Hub 32',
    address: 'Calea Victoriei 32',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 120,
    images: [
      ['photo-1540575467063-178a50c2df87', 'Audience listening to a conference talk'],
      ['photo-1522071820081-009f0129c71c', 'People coding together on laptops'],
      ['photo-1505373877841-8d25f7d46678', 'Presenter in front of a large screen'],
    ],
  },
  {
    key: 'rooftop',
    name: 'Rooftop Sunset Sessions',
    description:
      'House and disco DJs on a rooftop terrace with a view over the old town. Heated lounges, cocktails, and a sunset warm-up set before the dance floor opens.',
    startsAt: at('2026-12-19', '17:00'),
    endsAt: at('2026-12-20', '01:00'),
    venueName: 'Skyline Terrace',
    address: 'Strada Lipscani 50',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 220,
    images: [
      ['photo-1492684223066-81342ee5ff30', 'Confetti over a dancing crowd'],
      ['photo-1493225457124-a3eb161ffa5f', 'DJ raising a hand through stage smoke'],
      ['photo-1533174072545-7a4b6ad7a6c3', 'Crowd celebrating under confetti and lights'],
    ],
  },
  {
    key: 'watercolor',
    name: 'Watercolor Basics, Live Online',
    description:
      'A relaxed evening workshop you can join from home after work. Learn washes, layering, and color mixing with a working illustrator. All levels welcome, materials list sent after you RSVP.',
    startsAt: at('2026-12-10', '19:00'),
    endsAt: at('2026-12-10', '20:30'),
    onlineUrl: 'https://meet.nibiru.test/watercolor-basics',
    capacity: 30,
    images: [['photo-1460661419201-fd4cecdf8a8b', 'Paint brushes covered in bright colors']],
  },
  {
    key: 'indie',
    name: 'Cluj Indie Night',
    description:
      'Four local indie rock bands, one loud night. Guitars, synths, and a crowd that sings every chorus. Standing room with a merch market in the lobby.',
    startsAt: at('2026-12-12', '20:00'),
    endsAt: at('2026-12-13', '00:30'),
    venueName: 'Fabrica de Sunet',
    address: 'Strada Fabricii 4',
    city: 'Cluj-Napoca',
    countryCode: 'RO',
    capacity: 350,
    images: [
      ['photo-1501281668745-f7f57925c3b4', 'Concert crowd holding up phones'],
      ['photo-1516450360452-9312f5e86fc7', 'Singer performing under pink stage lights'],
      ['photo-1429962714451-bb934ecdc4ec', 'Fans making heart shapes with their hands'],
    ],
  },
  {
    key: 'market',
    name: 'Slow Food Market & Wine Tasting',
    description:
      'Meet small farmers and winemakers from the Carpathian foothills. Taste cheeses, cured meats, and natural wines, then stay for a long-table lunch cooked from the market stalls.',
    startsAt: at('2026-12-06', '10:00'),
    endsAt: at('2026-12-06', '16:00'),
    venueName: 'Piața Sfatului Hall',
    address: 'Piața Sfatului 1',
    city: 'Brașov',
    countryCode: 'RO',
    images: [
      ['photo-1488459716781-31db52582fe9', 'Fresh vegetables piled at a market stall'],
      ['photo-1510812431401-41d2bd2722f3', 'Friends raising glasses of red wine'],
      ['photo-1504674900247-0877df9cc836', 'Plates of colorful local food'],
    ],
  },
  {
    key: 'stargazing',
    name: 'Stargazing in the Carpathians',
    description:
      'A guided night under some of the darkest skies in Romania. Telescopes, hot tea, and an astronomer pointing out planets and nebulae. Tiny group, so spots go quickly.',
    startsAt: at('2026-12-18', '20:30'),
    endsAt: at('2026-12-18', '23:30'),
    venueName: 'Bran Ridge Observatory',
    address: 'Drumul Crestei 7',
    city: 'Bran',
    countryCode: 'RO',
    capacity: 2,
    images: [
      ['photo-1519681393784-d120267933ba', 'Snowy mountains under the Milky Way'],
      ['photo-1419242902214-272b3f66ee7a', 'Purple night sky full of stars'],
      ['photo-1534447677768-be436bb09401', 'Stars reflected in a still lake'],
    ],
  },
  {
    key: 'yoga',
    name: 'Sunrise Yoga by the Bega',
    description:
      'A calm, beginner-friendly flow at sunrise on the riverbank, followed by herbal tea. Mats provided. A gentle way to start the weekend without a crowd.',
    startsAt: at('2026-12-20', '08:00'),
    endsAt: at('2026-12-20', '09:15'),
    venueName: 'Bega Riverside Deck',
    address: 'Splaiul Tudor Vladimirescu',
    city: 'Timișoara',
    countryCode: 'RO',
    capacity: 25,
    images: [['photo-1544367567-0f2fcb009e0b', 'Person in a yoga pose at sunset']],
  },
  {
    key: 'dance',
    name: 'Shadows: Contemporary Dance Premiere',
    description:
      'An hour-long contemporary dance piece about memory and light, performed by a five-person ensemble with a live cello score. Post-show talk with the choreographer.',
    startsAt: at('2027-01-15', '19:30'),
    endsAt: at('2027-01-15', '21:00'),
    venueName: 'Studio Arcadia',
    address: 'Strada Batiștei 8',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 160,
    images: [
      ['photo-1503095396549-807759245b35', 'Dancers silhouetted against a red curtain'],
      ['photo-1478147427282-58a87a120781', 'Hands reaching into a beam of light'],
    ],
  },
  {
    key: 'book-club',
    name: 'Speculative Fiction Book Club',
    description:
      'A quiet, cozy evening discussing this month’s science fiction pick in a bookshop café. Newcomers welcome, even if you only read half of it.',
    startsAt: at('2026-12-16', '19:00'),
    endsAt: at('2026-12-16', '21:00'),
    venueName: 'Raftul Café',
    address: 'Strada Pitar Moș 12',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 15,
    images: [['photo-1481627834876-b7833e8f5570', 'Tall wooden library shelves full of books']],
  },
  {
    key: 'hiking',
    name: 'Apuseni Hiking Weekend',
    description:
      'Two days of guided hiking through limestone gorges and forest trails, with a night in a mountain cabin and a soak in natural hot springs. Moderate fitness required.',
    startsAt: at('2027-01-23', '08:00'),
    endsAt: at('2027-01-24', '18:00'),
    venueName: 'Padiș Mountain Cabin',
    city: 'Apuseni',
    countryCode: 'RO',
    capacity: 18,
    images: [['photo-1551632811-561732d1e306', 'Hikers walking toward snowy peaks']],
  },
  {
    key: 'film',
    name: 'Indie Film Night & Director Q&A',
    description:
      'A screening of an award-winning Romanian indie drama followed by a conversation with the director. Popcorn included, subtitles in English.',
    startsAt: at('2027-01-08', '20:00'),
    endsAt: at('2027-01-08', '22:30'),
    venueName: 'Cinema Pro Studio',
    address: 'Strada Ion Ghica 3',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 90,
    images: [],
  },
  {
    key: 'pitch',
    name: 'Startup Pitch Night',
    description:
      'Ten early-stage startups pitch to investors in five minutes each. Join in person or stream it live, then vote for the audience award.',
    startsAt: at('2027-01-20', '18:00'),
    endsAt: at('2027-01-20', '21:00'),
    venueName: 'Hub 32',
    address: 'Calea Victoriei 32',
    city: 'Bucharest',
    countryCode: 'RO',
    onlineUrl: 'https://live.nibiru.test/pitch-night',
    capacity: 150,
    images: [
      ['photo-1559223607-a43c990c692c', 'Audience seated for a startup presentation'],
      ['photo-1505373877841-8d25f7d46678', 'Founder presenting slides on a big screen'],
    ],
  },
  {
    key: 'chefs-table',
    name: 'Chef’s Table: Seven Courses',
    description:
      'An intimate tasting menu for twenty-four guests, built around winter produce and paired with Romanian wines. Perfect for a special night out for two.',
    startsAt: at('2026-12-11', '19:30'),
    endsAt: at('2026-12-11', '23:00'),
    venueName: 'Masa Lungă',
    address: 'Strada Arthur Verona 9',
    city: 'Bucharest',
    countryCode: 'RO',
    capacity: 24,
    images: [
      ['photo-1414235077428-338989a2e8c0', 'Elegant dinner plates on a set table'],
      ['photo-1555396273-367ea4eb4db5', 'Warm restaurant interior with hanging lamps'],
      ['photo-1504674900247-0877df9cc836', 'Shared plates of colorful food'],
    ],
  },
  {
    key: 'techno',
    name: 'Warehouse Techno Night',
    description:
      'An all-night techno lineup in a converted warehouse with a full light show. Heavy bass, big crowd, late finish.',
    startsAt: at('2027-01-30', '23:00'),
    endsAt: at('2027-01-31', '06:00'),
    venueName: 'Depozitul',
    address: 'Strada Industriilor 11',
    city: 'Timișoara',
    countryCode: 'RO',
    capacity: 800,
    images: [
      ['photo-1514525253161-7a46d19cd819', 'Rainbow lasers over a festival crowd'],
      ['photo-1470229722913-7c0e2dbbafd3', 'Bright stage lights over a packed crowd'],
    ],
  },
  {
    key: 'gallery',
    name: 'Gallery Late: New Romanian Painters',
    description:
      'After-hours opening of a group show by emerging painters. Short artist talks, drinks, and quiet rooms to wander.',
    startsAt: at('2026-11-21', '19:00'),
    endsAt: at('2026-11-21', '22:00'),
    venueName: 'Galeria Albă',
    address: 'Strada Știrbei Vodă 40',
    city: 'Bucharest',
    countryCode: 'RO',
    images: [['photo-1518998053901-5348d3961a04', 'Bright white art gallery with paintings']],
  },
];

const crowdPlan = [
  { name: 'Ioana P.', attend: ['jazz', 'family-concert', 'market', 'stargazing', 'nibiru'], like: ['jazz', 'market', 'nibiru'] },
  { name: 'Andrei M.', attend: ['ai-meetup', 'pitch', 'indie', 'stargazing', 'beach-please'], like: ['ai-meetup', 'indie', 'beach-please'] },
  { name: 'Elena R.', attend: ['jazz', 'chefs-table', 'book-club', 'dance', 'nibiru'], like: ['jazz', 'chefs-table', 'nibiru'] },
  { name: 'Mihai T.', attend: ['rooftop', 'techno', 'indie', 'nibiru', 'beach-please'], like: ['rooftop', 'techno', 'nibiru'] },
  { name: 'Sofia D.', attend: ['family-concert', 'yoga', 'watercolor', 'beach-please'], like: ['family-concert', 'yoga'] },
  { name: 'Radu C.', attend: ['ai-meetup', 'hiking', 'film', 'nibiru'], like: ['hiking', 'nibiru'] },
];

async function call(baseUrl, path, { method = 'GET', body, token } = {}) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!response.ok) {
    const error = new Error(`${method} ${baseUrl}${path} → ${response.status}: ${text}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function signInOrRegister(baseUrl, account, registration) {
  try {
    return (await call(baseUrl, '/auth/register', { method: 'POST', body: registration })).accessToken;
  } catch (error) {
    if (error.status !== 409) throw error;
    const session = await call(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: account.email, password: account.password },
    });
    return session.accessToken;
  }
}

async function seedMerchantEvents() {
  const token = await signInOrRegister(merchantApi, demoMerchant, demoMerchant);
  await call(merchantApi, '/auth/profile', {
    method: 'PATCH',
    token,
    body: { displayName: demoMerchant.displayName },
  });
  const existing = await call(merchantApi, '/events?limit=100', { token });
  const byName = new Map(existing.map((event) => [event.name, event]));
  const ids = {};
  for (const { key, images, ...details } of demoEvents) {
    let event = byName.get(details.name);
    if (!event) {
      event = await call(merchantApi, '/events', {
        method: 'POST',
        token,
        body: { timeZone: 'Europe/Bucharest', ...details },
      });
      for (const [index, [photoId, altText]] of images.entries()) {
        await call(merchantApi, `/events/${event.id}/images`, {
          method: 'POST',
          token,
          body: { url: photo(photoId), altText, sortOrder: index },
        });
      }
      console.log(`Created ${details.name}`);
    } else if (details.render3dUrl && !event.render3dUrl && !event.render3dQuoteRequested) {
      await call(merchantApi, `/events/${event.id}`, {
        method: 'PATCH',
        token,
        body: { render3dUrl: details.render3dUrl },
      });
      console.log(`Linked the 3D tour to ${details.name}`);
    }
    ids[key] = event.id;
  }
  return ids;
}

async function approvePendingEvents() {
  const email = process.env.OFFICE_ADMIN_EMAIL;
  const password = process.env.OFFICE_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Set OFFICE_ADMIN_EMAIL and OFFICE_ADMIN_PASSWORD to approve the demo events.');
  }
  const { accessToken } = await call(officeApi, '/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  const pending = await call(officeApi, '/events?status=pending&limit=100', { token: accessToken });
  for (const event of pending) {
    await call(officeApi, `/events/${event.id}/approve`, { method: 'POST', token: accessToken });
  }
  console.log(`Approved ${pending.length} pending events`);
}

async function seedCrowd(ids) {
  for (const [index, person] of crowdPlan.entries()) {
    const email = `crowd${index + 1}@nibiru.test`;
    const token = await signInOrRegister(
      customerApi,
      { email, password: demoCrowdPassword },
      { email, password: demoCrowdPassword, displayName: person.name, eventId: ids[person.attend[0]] },
    );
    for (const key of person.attend) {
      await call(customerApi, `/events/${ids[key]}/attendance`, {
        method: 'PUT',
        token,
        body: { status: 'attending' },
      }).catch((error) => {
        if (error.status !== 409) throw error;
      });
    }
    for (const key of person.like) {
      await call(customerApi, `/events/${ids[key]}/like`, { method: 'PUT', token });
    }
  }
  await signInOrRegister(customerApi, demoCustomer, { ...demoCustomer, eventId: ids.jazz });
  console.log(`Seeded ${crowdPlan.length} guests and the demo guest account ${demoCustomer.email}`);
}

const ids = await seedMerchantEvents();
await approvePendingEvents();
await seedCrowd(ids);
console.log('Demo data is ready.');
