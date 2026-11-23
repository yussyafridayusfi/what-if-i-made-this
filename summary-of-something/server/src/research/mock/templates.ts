// Phrase pools for SYNTHETIC sample reviews. None of this text is a real review.
// `{s}` is replaced with the subject name; `{t}` with a topic label.

import type { Category, Language } from '@insightly/shared';

export interface TopicTemplate {
  key: string;
  label: Record<Language, string>;
  positive: Record<Language, string[]>;
  negative: Record<Language, string[]>;
}

export interface SourceTemplate {
  name: string;
  kind: string;
  hasRatings: boolean;
}

export interface CategoryTemplate {
  /** Word used in answers, e.g. "worth watching". */
  verb: Record<Language, string>;
  sources: SourceTemplate[];
  topics: TopicTemplate[];
}

const t = (
  key: string,
  en: string,
  id: string,
  posEn: string[],
  posId: string[],
  negEn: string[],
  negId: string[],
): TopicTemplate => ({
  key,
  label: { en, id },
  positive: { en: posEn, id: posId },
  negative: { en: negEn, id: negId },
});

export const CATEGORY_TEMPLATES: Record<Category, CategoryTemplate> = {
  movie_tv: {
    verb: { en: 'worth watching', id: 'layak ditonton' },
    sources: [
      { name: 'Sample Review Site A', kind: 'sample review site', hasRatings: true },
      { name: 'Sample Forum B', kind: 'sample discussion forum', hasRatings: false },
      { name: 'Sample Social Posts C', kind: 'sample social posts', hasRatings: false },
    ],
    topics: [
      t('story', 'Story', 'Cerita',
        ['The story kept me hooked every episode.', 'The plot is emotional and well written.'],
        ['Ceritanya bikin penasaran terus.', 'Alurnya emosional dan ditulis dengan rapi.'],
        ['The story drags and feels predictable.', 'Too many filler subplots.'],
        ['Ceritanya bertele-tele dan mudah ditebak.', 'Terlalu banyak subplot yang tidak penting.']),
      t('acting', 'Acting', 'Akting',
        ['The lead performances are outstanding.', 'The cast has great chemistry.'],
        ['Akting pemeran utamanya luar biasa.', 'Chemistry para pemainnya dapet banget.'],
        ['Some of the acting felt flat.', 'The supporting cast was unconvincing.'],
        ['Beberapa aktingnya terasa datar.', 'Pemeran pendukungnya kurang meyakinkan.']),
      t('pacing', 'Pacing', 'Tempo',
        ['The pacing is tight and never boring.', 'Every episode moves the story forward.'],
        ['Temponya pas, tidak membosankan.', 'Setiap episode bikin cerita maju.'],
        ['The middle part is really slow.', 'Pacing is uneven in the second half.'],
        ['Bagian tengahnya lambat sekali.', 'Temponya tidak konsisten di paruh kedua.']),
      t('production', 'Visuals & music', 'Visual & musik',
        ['Beautiful cinematography and soundtrack.', 'The production quality is top tier.'],
        ['Sinematografi dan OST-nya indah.', 'Kualitas produksinya kelas atas.'],
        ['The CGI looks cheap in places.', 'The soundtrack is repetitive.'],
        ['CGI-nya kelihatan murahan di beberapa bagian.', 'OST-nya diulang-ulang terus.']),
      t('ending', 'Ending', 'Ending',
        ['The ending was satisfying.', 'Loved how everything wrapped up.'],
        ['Ending-nya memuaskan.', 'Suka cara semuanya diselesaikan di akhir.'],
        ['The ending felt rushed.', 'Disappointed by the finale.'],
        ['Ending-nya terasa terburu-buru.', 'Kecewa dengan episode terakhirnya.']),
    ],
  },
  music: {
    verb: { en: 'well received', id: 'diterima dengan baik' },
    sources: [
      { name: 'Sample Music Review Site A', kind: 'sample review site', hasRatings: true },
      { name: 'Sample Fan Forum B', kind: 'sample discussion forum', hasRatings: false },
      { name: 'Sample Social Posts C', kind: 'sample social posts', hasRatings: false },
    ],
    topics: [
      t('vocals', 'Vocals', 'Vokal',
        ['The vocals are stunning.', 'Their voice sounds better than ever.'],
        ['Vokalnya memukau.', 'Suaranya makin bagus.'],
        ['The vocals are buried in the mix.', 'Too much autotune on the vocals.'],
        ['Vokalnya tenggelam di mixing.', 'Terlalu banyak autotune.']),
      t('production', 'Production', 'Produksi',
        ['The production is crisp and modern.', 'Every track sounds polished.'],
        ['Produksinya rapi dan modern.', 'Semua lagunya terdengar matang.'],
        ['The production feels overcooked.', 'The mixing is muddy.'],
        ['Produksinya berlebihan.', 'Mixing-nya kurang jernih.']),
      t('lyrics', 'Lyrics', 'Lirik',
        ['The lyrics are honest and relatable.', 'Great songwriting throughout.'],
        ['Liriknya jujur dan relate banget.', 'Penulisan lagunya bagus semua.'],
        ['The lyrics feel generic.', 'Lyrically it is pretty shallow.'],
        ['Liriknya terlalu umum.', 'Secara lirik cukup dangkal.']),
      t('live', 'Live performance', 'Penampilan live',
        ['The live show was incredible.', 'Amazing energy on stage.'],
        ['Konsernya luar biasa.', 'Energi di panggungnya keren.'],
        ['The live sound was disappointing.', 'The setlist was too short.'],
        ['Sound saat live mengecewakan.', 'Setlist-nya terlalu pendek.']),
      t('originality', 'Originality', 'Orisinalitas',
        ['It feels fresh and original.', 'A bold new direction.'],
        ['Terasa segar dan orisinal.', 'Arah musik baru yang berani.'],
        ['It sounds like their older work.', 'Nothing new here.'],
        ['Mirip karya lama mereka.', 'Tidak ada yang baru.']),
    ],
  },
  product: {
    verb: { en: 'worth buying', id: 'layak dibeli' },
    sources: [
      { name: 'Sample Store Reviews A', kind: 'sample store reviews', hasRatings: true },
      { name: 'Sample Tech Forum B', kind: 'sample discussion forum', hasRatings: false },
      { name: 'Sample Video Comments C', kind: 'sample video comments', hasRatings: false },
    ],
    topics: [
      t('performance', 'Performance', 'Performa',
        ['Performance is fast and smooth.', 'Handles everything I throw at it.'],
        ['Performanya kencang dan lancar.', 'Dipakai berat pun aman.'],
        ['It lags with heavier apps.', 'Gets hot under load.'],
        ['Suka lag kalau buka aplikasi berat.', 'Cepat panas kalau dipakai lama.']),
      t('battery', 'Battery life', 'Daya tahan baterai',
        ['Battery easily lasts a full day.', 'Battery life is excellent.'],
        ['Baterainya awet seharian.', 'Daya tahan baterainya mantap.'],
        ['Battery drains too quickly.', 'Needs charging twice a day.'],
        ['Baterainya cepat habis.', 'Harus dicas dua kali sehari.']),
      t('build', 'Design & build', 'Desain & build',
        ['Feels premium in the hand.', 'The design is sleek.'],
        ['Terasa premium di tangan.', 'Desainnya elegan.'],
        ['The build feels flimsy.', 'Scratches very easily.'],
        ['Build-nya terasa ringkih.', 'Gampang tergores.']),
      t('price', 'Price & value', 'Harga & nilai',
        ['Great value for the price.', 'Worth every penny.'],
        ['Sepadan dengan harganya.', 'Value for money banget.'],
        ['Way too expensive for what it offers.', 'Overpriced compared to competitors.'],
        ['Terlalu mahal untuk fiturnya.', 'Kemahalan dibanding kompetitor.']),
      t('support', 'After-sales support', 'Layanan purna jual',
        ['Customer support solved my issue fast.', 'Warranty claim was painless.'],
        ['CS-nya cepat bantu.', 'Klaim garansinya gampang.'],
        ['Support was slow to respond.', 'Warranty process was a hassle.'],
        ['CS-nya lambat merespons.', 'Proses garansinya ribet.']),
    ],
  },
  place: {
    verb: { en: 'worth visiting', id: 'layak dikunjungi' },
    sources: [
      { name: 'Sample Maps Reviews A', kind: 'sample map reviews', hasRatings: true },
      { name: 'Sample Travel Forum B', kind: 'sample discussion forum', hasRatings: true },
      { name: 'Sample Social Posts C', kind: 'sample social posts', hasRatings: false },
    ],
    topics: [
      t('service', 'Service', 'Pelayanan',
        ['Staff were friendly and attentive.', 'Service was quick.'],
        ['Pelayannya ramah dan sigap.', 'Pelayanannya cepat.'],
        ['Service was slow and disorganized.', 'Staff seemed uninterested.'],
        ['Pelayanannya lambat dan berantakan.', 'Staf-nya kurang peduli.']),
      t('quality', 'Food / room quality', 'Kualitas makanan / kamar',
        ['The food was delicious.', 'Rooms were comfortable and spotless.'],
        ['Makanannya enak.', 'Kamarnya nyaman dan bersih.'],
        ['The food was bland.', 'The room was smaller than expected.'],
        ['Makanannya hambar.', 'Kamarnya lebih kecil dari ekspektasi.']),
      t('price', 'Price', 'Harga',
        ['Prices are reasonable.', 'Good value overall.'],
        ['Harganya masuk akal.', 'Worth it secara keseluruhan.'],
        ['Too pricey for the portion.', 'Hidden charges on the bill.'],
        ['Kemahalan untuk porsinya.', 'Ada biaya tambahan yang tidak dijelaskan.']),
      t('ambience', 'Ambience', 'Suasana',
        ['Cozy atmosphere, great for hanging out.', 'Beautiful interior.'],
        ['Suasananya cozy, enak buat nongkrong.', 'Interiornya cantik.'],
        ['Too noisy and crowded.', 'The place feels cramped.'],
        ['Terlalu ramai dan berisik.', 'Tempatnya sempit.']),
      t('cleanliness', 'Cleanliness', 'Kebersihan',
        ['Very clean everywhere.', 'Restrooms were well maintained.'],
        ['Bersih di mana-mana.', 'Toiletnya terawat.'],
        ['Tables were not cleaned.', 'Restrooms were dirty.'],
        ['Mejanya tidak dibersihkan.', 'Toiletnya kotor.']),
    ],
  },
  youtube: {
    verb: { en: 'well received', id: 'disambut baik' },
    sources: [
      { name: 'Sample Video Comments A', kind: 'sample video comments', hasRatings: false },
      { name: 'Sample Forum B', kind: 'sample discussion forum', hasRatings: false },
      { name: 'Sample Social Posts C', kind: 'sample social posts', hasRatings: false },
    ],
    topics: [
      t('content', 'Content & information', 'Konten & informasi',
        ['Super informative, learned a lot.', 'Well researched content.'],
        ['Informatif banget, jadi banyak tahu.', 'Kontennya diriset dengan baik.'],
        ['Some facts here are wrong.', 'Clickbait title, little substance.'],
        ['Ada beberapa fakta yang salah.', 'Judulnya clickbait, isinya tipis.']),
      t('editing', 'Editing', 'Editing',
        ['The editing is clean and fun.', 'Great visuals and cuts.'],
        ['Editingnya rapi dan seru.', 'Visual dan transisinya keren.'],
        ['Too many jump cuts.', 'The editing is distracting.'],
        ['Terlalu banyak jump cut.', 'Editingnya mengganggu.']),
      t('presenter', 'Presenter', 'Pembawa acara',
        ['The host explains things clearly.', 'Very likeable presenter.'],
        ['Pembawa acaranya jelas menjelaskan.', 'Host-nya asik.'],
        ['The host talks too fast.', 'The presenter feels forced.'],
        ['Host-nya ngomong terlalu cepat.', 'Pembawaannya terasa dibuat-buat.']),
      t('length', 'Length & pacing', 'Durasi & tempo',
        ['Perfect length, no filler.', 'Gets straight to the point.'],
        ['Durasinya pas, tidak bertele-tele.', 'Langsung ke inti.'],
        ['Way too long for the topic.', 'The intro takes forever.'],
        ['Terlalu panjang untuk topiknya.', 'Intronya kelamaan.']),
      t('audio', 'Audio', 'Audio',
        ['Audio is crystal clear.', 'Nice background music.'],
        ['Audionya jernih.', 'Musik latarnya enak.'],
        ['Background music is too loud.', 'Audio levels are inconsistent.'],
        ['Musik latarnya terlalu keras.', 'Volume audionya naik turun.']),
    ],
  },
  podcast: {
    verb: { en: 'well received', id: 'diterima dengan baik' },
    sources: [
      { name: 'Sample Podcast App Reviews A', kind: 'sample app reviews', hasRatings: true },
      { name: 'Sample Forum B', kind: 'sample discussion forum', hasRatings: false },
      { name: 'Sample Social Posts C', kind: 'sample social posts', hasRatings: false },
    ],
    topics: [
      t('hosts', 'Hosts', 'Host',
        ['The hosts have great chemistry.', 'Funny and insightful hosts.'],
        ['Chemistry host-nya seru.', 'Host-nya lucu dan berwawasan.'],
        ['The hosts interrupt each other constantly.', 'Too much rambling.'],
        ['Host-nya sering saling potong.', 'Terlalu banyak ngalor-ngidul.']),
      t('topics', 'Topics', 'Topik',
        ['Interesting topics every week.', 'Deep discussions.'],
        ['Topiknya menarik tiap minggu.', 'Diskusinya mendalam.'],
        ['Topics feel repetitive lately.', 'Stays too shallow.'],
        ['Topiknya mulai berulang.', 'Pembahasannya dangkal.']),
      t('guests', 'Guests', 'Bintang tamu',
        ['Great guest lineup.', 'The guests bring real expertise.'],
        ['Bintang tamunya keren-keren.', 'Tamunya benar-benar ahli.'],
        ['Guests are hit or miss.', 'Some guests just self-promote.'],
        ['Kualitas tamunya tidak konsisten.', 'Ada tamu yang cuma promosi.']),
      t('audio', 'Audio quality', 'Kualitas audio',
        ['Clean, professional audio.', 'Easy to listen to.'],
        ['Audionya bersih dan profesional.', 'Enak didengar.'],
        ['Audio quality is poor.', 'One mic is much louder.'],
        ['Kualitas audionya jelek.', 'Satu mic jauh lebih keras.']),
      t('length', 'Episode length', 'Durasi episode',
        ['Episodes are a good length.', 'Perfect for my commute.'],
        ['Durasi episodenya pas.', 'Pas buat di perjalanan.'],
        ['Episodes are way too long.', 'Too many ad breaks.'],
        ['Episodenya kepanjangan.', 'Iklannya terlalu banyak.']),
    ],
  },
  general: {
    verb: { en: 'viewed favorably', id: 'dipandang positif' },
    sources: [
      { name: 'Sample Review Site A', kind: 'sample review site', hasRatings: true },
      { name: 'Sample Forum B', kind: 'sample discussion forum', hasRatings: false },
      { name: 'Sample Social Posts C', kind: 'sample social posts', hasRatings: false },
    ],
    topics: [
      t('quality', 'Quality', 'Kualitas',
        ['Quality is excellent.', 'Very well made.'],
        ['Kualitasnya bagus sekali.', 'Dibuat dengan baik.'],
        ['Quality has gone downhill.', 'Feels low effort.'],
        ['Kualitasnya menurun.', 'Terasa asal-asalan.']),
      t('value', 'Value', 'Nilai',
        ['Great value overall.', 'Worth the money.'],
        ['Nilainya sepadan.', 'Worth it.'],
        ['Not worth the cost.', 'Overpriced.'],
        ['Tidak sebanding dengan harganya.', 'Kemahalan.']),
      t('experience', 'Overall experience', 'Pengalaman keseluruhan',
        ['A really pleasant experience.', 'Would recommend to friends.'],
        ['Pengalamannya menyenangkan.', 'Bakal rekomendasiin ke teman.'],
        ['The experience was frustrating.', 'Would not recommend.'],
        ['Pengalamannya bikin kesal.', 'Tidak merekomendasikan.']),
      t('reliability', 'Reliability', 'Keandalan',
        ['Consistently reliable.', 'Never had a problem.'],
        ['Selalu bisa diandalkan.', 'Tidak pernah ada masalah.'],
        ['Very inconsistent.', 'Breaks down often.'],
        ['Sangat tidak konsisten.', 'Sering bermasalah.']),
      t('community', 'Community', 'Komunitas',
        ['The community is welcoming.', 'Lots of helpful people.'],
        ['Komunitasnya ramah.', 'Banyak yang mau bantu.'],
        ['The community can be toxic.', 'Hard to get help.'],
        ['Komunitasnya kadang toxic.', 'Susah dapat bantuan.']),
    ],
  },
};

export const OPENERS: Record<'positive' | 'neutral' | 'negative', Record<Language, string[]>> = {
  positive: {
    en: ['Really enjoyed {s}.', 'Honestly impressed by {s}.', 'Highly recommend {s}.', '', ''],
    id: ['Suka banget sama {s}.', 'Jujur terkesan dengan {s}.', 'Rekomen banget {s}.', '', ''],
  },
  neutral: {
    en: ['Mixed feelings about {s}.', '{s} is fine, I guess.', 'Not bad, not great.', ''],
    id: ['Perasaan campur aduk soal {s}.', '{s} lumayan sih.', 'Biasa saja.', ''],
  },
  negative: {
    en: ['Expected more from {s}.', 'Not convinced by {s}.', 'Disappointed with {s}.', '', ''],
    id: ['Ekspektasi saya lebih untuk {s}.', 'Kurang sreg dengan {s}.', 'Kecewa dengan {s}.', '', ''],
  },
};

export const NEUTRAL_TOPIC_PHRASES: Record<Language, string[]> = {
  en: ['{t} is okay, nothing special.', '{t} is decent but could be better.', '{t} is average.'],
  id: ['{t} oke, tidak istimewa.', '{t} lumayan, tapi bisa lebih baik.', '{t} standar saja.'],
};

export const CLOSERS: Record<'positive' | 'neutral' | 'negative', Record<Language, string[]>> = {
  positive: {
    en: ['10/10 would recommend.', 'Definitely worth it.', 'Can\'t wait for more.', '', '', ''],
    id: ['Wajib dicoba.', 'Pokoknya worth it.', 'Nggak sabar nunggu lanjutannya.', '', '', ''],
  },
  neutral: {
    en: ['Depends on your taste.', 'Try it if you are curious.', '', ''],
    id: ['Tergantung selera.', 'Coba saja kalau penasaran.', '', ''],
  },
  negative: {
    en: ['Would not recommend.', 'Skip it.', 'Hope it improves.', '', '', ''],
    id: ['Tidak rekomen.', 'Mending skip.', 'Semoga ke depannya lebih baik.', '', '', ''],
  },
};
