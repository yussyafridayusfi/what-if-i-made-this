// Aspect (topic) extraction by keyword dictionaries in English and Indonesian.
// A record can mention several aspects; labels are returned in the answer language.

import type { Category, Language } from '@insightly/shared';
import { normalizeForMatch } from '../connectors/text.js';

export interface Aspect {
  key: string;
  label: Record<Language, string>;
  /** Lowercase keywords or short phrases. Matched on word boundaries. */
  keywords: string[];
}

const a = (key: string, en: string, id: string, keywords: string[]): Aspect => ({ key, label: { en, id }, keywords });

const GENERIC: Aspect[] = [
  a('price', 'Price & value', 'Harga & nilai', ['price', 'prices', 'pricing', 'cost', 'expensive', 'cheap', 'overpriced', 'value', 'worth', 'money', 'subscription', 'harga', 'mahal', 'murah', 'biaya', 'langganan', 'ongkir', 'worth it', 'duit', 'uang']),
  a('quality', 'Quality', 'Kualitas', ['quality', 'kualitas', 'build', 'material', 'durable', 'durability', 'awet', 'bahan']),
  a('service', 'Service & support', 'Layanan & dukungan', ['customer service', 'customer support', 'cs', 'staff', 'refund', 'waiter', 'waitress', 'pelayanan', 'layanan', 'komplain', 'pegawai', 'pelayan']),
  a('experience', 'Overall experience', 'Pengalaman keseluruhan', ['experience', 'overall', 'pengalaman', 'secara keseluruhan']),
];

const BY_CATEGORY: Partial<Record<Category, Aspect[]>> = {
  movie_tv: [
    a('story', 'Story & writing', 'Cerita & naskah', ['story', 'plot', 'writing', 'script', 'storyline', 'narrative', 'twist', 'cerita', 'alur', 'naskah', 'jalan cerita']),
    a('acting', 'Acting & cast', 'Akting & pemeran', ['acting', 'actor', 'actress', 'cast', 'performance', 'chemistry', 'akting', 'aktor', 'aktris', 'pemeran', 'pemain']),
    a('pacing', 'Pacing & length', 'Tempo & durasi', ['pacing', 'slow', 'long', 'length', 'runtime', 'boring', 'dragged', 'tempo', 'durasi', 'lambat', 'bertele']),
    a('visuals', 'Visuals & effects', 'Visual & efek', ['visual', 'visuals', 'cinematography', 'cgi', 'effects', 'vfx', 'shot', 'sinematografi', 'efek', 'gambar']),
    a('music', 'Music & sound', 'Musik & suara', ['soundtrack', 'score', 'music', 'ost', 'sound', 'musik', 'lagu']),
    a('ending', 'Ending', 'Ending', ['ending', 'finale', 'conclusion', 'akhir', 'ending nya', 'endingnya']),
    a('characters', 'Characters', 'Karakter', ['character', 'characters', 'villain', 'protagonist', 'karakter', 'tokoh']),
    a('direction', 'Direction', 'Penyutradaraan', ['director', 'direction', 'directed', 'sutradara']),
  ],
  music: [
    a('vocals', 'Vocals', 'Vokal', ['vocal', 'vocals', 'voice', 'singing', 'vokal', 'suara']),
    a('production', 'Production & mixing', 'Produksi & mixing', ['production', 'produced', 'mix', 'mixing', 'mastering', 'beat', 'beats', 'produksi', 'aransemen']),
    a('lyrics', 'Lyrics', 'Lirik', ['lyrics', 'lyric', 'songwriting', 'words', 'lirik']),
    a('live', 'Live performance', 'Penampilan live', ['live', 'concert', 'tour', 'stage', 'konser', 'panggung']),
    a('originality', 'Originality', 'Orisinalitas', ['original', 'fresh', 'generic', 'same', 'repetitive', 'orisinal', 'monoton']),
  ],
  product: [
    a('performance', 'Performance & speed', 'Performa & kecepatan', ['performance', 'fast', 'slow', 'lag', 'laggy', 'speed', 'smooth', 'performa', 'kencang', 'lemot', 'lambat', 'cepat', 'ngelag', 'lancar']),
    a('battery', 'Battery life', 'Baterai', ['battery', 'charging', 'charge', 'baterai', 'batre', 'cas', 'ngecas', 'charger']),
    a('camera', 'Camera', 'Kamera', ['camera', 'photo', 'photos', 'video', 'kamera', 'foto']),
    a('design', 'Design & build', 'Desain & build', ['design', 'look', 'build', 'weight', 'heavy', 'light', 'screen', 'display', 'desain', 'layar', 'berat', 'ringan']),
    a('reliability', 'Reliability & bugs', 'Keandalan & bug', ['bug', 'bugs', 'crash', 'crashes', 'broken', 'issue', 'issues', 'problem', 'error', 'reliable', 'rusak', 'masalah', 'eror', 'hang']),
    a('features', 'Features', 'Fitur', ['feature', 'features', 'function', 'fitur', 'fungsi']),
    a('delivery', 'Delivery & packaging', 'Pengiriman & kemasan', ['delivery', 'shipping', 'package', 'packaging', 'pengiriman', 'kirim', 'kemasan', 'packing', 'kurir']),
  ],
  place: [
    a('food', 'Food & drinks', 'Makanan & minuman', ['food', 'taste', 'menu', 'dish', 'coffee', 'drink', 'portion', 'makanan', 'minuman', 'rasa', 'kopi', 'porsi', 'menu']),
    a('ambience', 'Ambience', 'Suasana', ['ambience', 'atmosphere', 'vibe', 'cozy', 'noisy', 'crowded', 'interior', 'suasana', 'tempat', 'nyaman', 'ramai', 'berisik']),
    a('cleanliness', 'Cleanliness', 'Kebersihan', ['clean', 'dirty', 'hygiene', 'toilet', 'bathroom', 'bersih', 'kotor', 'jorok', 'kebersihan']),
    a('location', 'Location & access', 'Lokasi & akses', ['location', 'parking', 'access', 'lokasi', 'parkir', 'akses', 'jalan']),
    a('rooms', 'Rooms', 'Kamar', ['room', 'rooms', 'bed', 'kamar', 'kasur']),
    a('waiting', 'Waiting time', 'Waktu tunggu', ['wait', 'waiting', 'queue', 'line', 'antri', 'antre', 'nunggu', 'lama']),
  ],
  youtube: [
    a('content', 'Content & information', 'Konten & informasi', ['content', 'information', 'informative', 'research', 'facts', 'konten', 'informasi', 'informatif']),
    a('editing', 'Editing', 'Editing', ['editing', 'edit', 'edited', 'cuts', 'editan']),
    a('presenter', 'Presenter', 'Pembawa acara', ['host', 'presenter', 'voice', 'personality', 'narrator', 'pembawa', 'narasi']),
    a('length', 'Length', 'Durasi', ['long', 'length', 'short', 'minutes', 'intro', 'durasi', 'panjang', 'pendek']),
    a('audio', 'Audio', 'Audio', ['audio', 'sound', 'mic', 'music', 'suara', 'musik']),
  ],
  podcast: [
    a('hosts', 'Hosts', 'Host', ['host', 'hosts', 'presenter', 'chemistry']),
    a('topics', 'Topics', 'Topik', ['topic', 'topics', 'subject', 'discussion', 'topik', 'bahasan', 'diskusi']),
    a('guests', 'Guests', 'Bintang tamu', ['guest', 'guests', 'interview', 'tamu', 'narasumber']),
    a('audio', 'Audio quality', 'Kualitas audio', ['audio', 'sound', 'mic', 'suara']),
    a('ads', 'Ads', 'Iklan', ['ads', 'ad', 'sponsor', 'sponsors', 'iklan']),
  ],
  general: [
    a('performance', 'Performance & speed', 'Performa & kecepatan', ['performance', 'fast', 'slow', 'speed', 'performa', 'cepat', 'lambat', 'lemot']),
    a('learning', 'Learning curve', 'Kemudahan dipelajari', ['learning curve', 'learn', 'beginner', 'documentation', 'docs', 'belajar', 'pemula', 'dokumentasi']),
    a('reliability', 'Reliability & bugs', 'Keandalan & bug', ['bug', 'bugs', 'crash', 'crashes', 'broken', 'reliable', 'stable', 'unstable', 'error', 'rusak', 'eror']),
    a('community', 'Community & ecosystem', 'Komunitas & ekosistem', ['community', 'ecosystem', 'library', 'libraries', 'komunitas', 'ekosistem']),
  ],
};

// App questions frequently fall under product or general; add app-specific aspects.
const APP: Aspect[] = [
  a('ui', 'Interface & usability', 'Tampilan & kemudahan', ['ui', 'interface', 'design', 'easy', 'confusing', 'navigation', 'tampilan', 'mudah', 'ribet', 'membingungkan']),
  a('updates', 'Updates', 'Pembaruan', ['update', 'updates', 'version', 'versi', 'pembaruan', 'diupdate']),
  a('login', 'Login & account', 'Login & akun', ['login', 'log in', 'account', 'otp', 'verification', 'akun', 'verifikasi', 'masuk']),
  a('payment', 'Payments', 'Pembayaran', ['payment', 'pay', 'wallet', 'top up', 'topup', 'bayar', 'pembayaran', 'saldo', 'dompet']),
  a('drivers', 'Drivers & couriers', 'Driver & kurir', ['driver', 'drivers', 'ojol', 'kurir', 'rider']),
  a('ads', 'Ads', 'Iklan', ['ads', 'ad', 'advertisement', 'iklan']),
];

export function aspectsFor(category: Category, includeApp: boolean): Aspect[] {
  const list = [...(BY_CATEGORY[category] ?? []), ...(includeApp ? APP : []), ...GENERIC];
  // De-duplicate by key, first wins.
  const seen = new Set<string>();
  return list.filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)));
}

const patternCache = new Map<string, RegExp>();

function patternFor(keyword: string): RegExp {
  let re = patternCache.get(keyword);
  if (!re) {
    const escaped = normalizeForMatch(keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    re = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`);
    patternCache.set(keyword, re);
  }
  return re;
}

/** Return aspect labels (answer language) mentioned in `text`. */
export function extractAspects(text: string, aspects: Aspect[], language: Language): string[] {
  const normalized = normalizeForMatch(text);
  const found: string[] = [];
  for (const aspect of aspects) {
    if (aspect.keywords.some((k) => patternFor(k).test(normalized))) found.push(aspect.label[language]);
  }
  return found.slice(0, 4);
}
