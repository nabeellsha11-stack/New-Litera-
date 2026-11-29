// Sample works for the library shelves. Titles and excerpts of the first four come from the
// user's own mockup; the rest are placeholders.
// TODO(kanzul): replace all of these with real published works once the admin page exists.

export type Form = 'cyber' | 'hypertext' | 'interactive'
export type Kind = 'puisi' | 'cerpen' | 'hyperfiction' | 'hyperpoetry' | 'interaktif'

/** A cover picture stored at Cloudinary. */
export interface Cover {
  url: string
  width: number
  height: number
}

export interface Work {
  id: string
  title: string
  /** The English title and excerpt, when the writer added them (the lists only get these two). */
  en?: { title?: string; excerpt?: string }
  author: string
  form: Form
  kind: Kind
  excerpt: string
  /** Slugs of the genre list (backend/models/Genre.ts). The sample works have none. */
  genres?: string[]
  cover?: Cover
  /** How many times it was opened, and the readers' rating (the sample works have none). */
  reads?: number
  ratingAvg?: number
  ratingCount?: number
}

export const WORKS: Work[] = [
  {
    id: 'langit-nama',
    title: 'Langit yang Masih Menyimpan Namamu',
    author: 'A. Rahma',
    form: 'cyber',
    kind: 'puisi',
    excerpt: 'Di antara rindu yang tak pernah usai, langit selalu menyimpan namamu dalam setiap doaku.',
  },
  {
    id: 'ruang-tinggali',
    title: 'Ruang yang Kita Tinggali',
    author: 'F. Anindita',
    form: 'cyber',
    kind: 'puisi',
    excerpt: 'Ruang ini tak lagi sama, meski dindingnya masih berdiri. Ada jejak langkah, ada sisa tawa, dan ada kita yang pernah menjadi rumah.',
  },
  {
    id: 'sebelum-matahari',
    title: 'Sebelum Matahari Terbit',
    author: 'C. Laras',
    form: 'cyber',
    kind: 'puisi',
    excerpt: 'Ada malam yang terlalu panjang, dan pagi yang terlalu cepat datang.',
  },
  {
    id: 'sebelum-subuh',
    title: 'Sebelum Subuh',
    author: 'M. Pratama',
    form: 'cyber',
    kind: 'puisi',
    excerpt: 'Kota masih menyimpan gelapnya, satu lampu jalan menunggu giliran padam.',
  },
  {
    id: 'surat-lantai-tiga',
    title: 'Surat dari Lantai Tiga',
    author: 'R. Wijaya',
    form: 'cyber',
    kind: 'cerpen',
    excerpt: 'Surat itu tiba tanpa perangko, diselipkan di bawah pintu pada malam yang sama ketika lampu lorong padam.',
  },
  {
    id: 'hujan-kota-tua',
    title: 'Hujan di Kota Tua',
    author: 'S. Maharani',
    form: 'cyber',
    kind: 'cerpen',
    excerpt: 'Hujan turun seperti ingatan: pelan, tanpa izin, dan selalu membawa seseorang kembali.',
  },
  {
    id: 'penjaga-menara',
    title: 'Penjaga Menara Jam',
    author: 'B. Santoso',
    form: 'cyber',
    kind: 'cerpen',
    excerpt: 'Setiap pagi ia memutar jam yang sama, dan setiap pagi kota itu percaya waktu masih berjalan.',
  },
  {
    id: 'pintu-lantai-tiga',
    title: 'Pintu di Lantai Tiga',
    author: 'Penulis Contoh',
    form: 'hypertext',
    kind: 'hyperfiction',
    excerpt: 'Di lantai tiga ada pintu yang selalu terkunci. Malam itu pintunya terbuka.',
  },
  {
    id: 'tiga-jalan',
    title: 'Tiga Jalan Menuju Rumah',
    author: 'T. Pratama',
    form: 'hypertext',
    kind: 'hyperfiction',
    excerpt: 'Ada tiga jalan menuju rumah, dan hanya satu yang masih mengingat namamu.',
  },
  {
    id: 'rumah-berpindah',
    title: 'Rumah yang Berpindah',
    author: 'N. Kusuma',
    form: 'hypertext',
    kind: 'hyperfiction',
    excerpt: 'Rumah itu berpindah setiap kali seseorang berhenti mencarinya.',
  },
  {
    id: 'kata-berserakan',
    title: 'Kata-kata Berserakan',
    author: 'L. Hartono',
    form: 'hypertext',
    kind: 'hyperpoetry',
    excerpt: 'Setiap kata menunjuk kata lain, seperti jejak kaki di pasir yang belum kering.',
  },
  {
    id: 'jejak-laut',
    title: 'Jejak di Tepi Laut',
    author: 'D. Ayu',
    form: 'hypertext',
    kind: 'hyperpoetry',
    excerpt: 'Ombak menghapus satu larik, lalu menulis larik yang lain.',
  },
  {
    id: 'daun-tak-jatuh',
    title: 'Daun yang Tidak Jatuh',
    author: 'K. Lestari',
    form: 'hypertext',
    kind: 'hyperpoetry',
    excerpt: 'Satu daun menolak jatuh, dan musim memutuskan untuk menunggu.',
  },
  {
    id: 'peta-pulang',
    title: 'Peta ke Arah Pulang',
    author: 'D. Satria',
    form: 'interactive',
    kind: 'interaktif',
    excerpt: 'Kamu bisa memilih jalan mana saja. Setiap pilihan membawamu ke cerita yang berbeda, tetapi tujuannya tetap sama: rumah.',
  },
  {
    id: 'kunci-saku',
    title: 'Kunci di Saku',
    author: 'Penulis Contoh',
    form: 'interactive',
    kind: 'interaktif',
    excerpt: 'Kamu menemukan kunci kecil di saku mantel yang bukan milikmu. Apa yang kamu lakukan?',
  },
  {
    id: 'perpustakaan-malam',
    title: 'Perpustakaan Tengah Malam',
    author: 'H. Wibowo',
    form: 'interactive',
    kind: 'interaktif',
    excerpt: 'Lampu perpustakaan menyala sendiri. Satu rak memanggilmu, dua rak lain diam.',
  },
  {
    id: 'jalan-setapak',
    title: 'Jalan Setapak Terakhir',
    author: 'I. Nurhayati',
    form: 'interactive',
    kind: 'interaktif',
    excerpt: 'Di ujung jalan setapak ada dua pintu. Kamu hanya punya satu kunci.',
  },
]

export const KIND_LABEL: Record<Kind, string> = {
  puisi: 'Puisi',
  cerpen: 'Cerpen',
  hyperfiction: 'Hyperfiction',
  hyperpoetry: 'Hyperpoetry',
  interaktif: 'Cerpen interaktif',
}

export const FORM_LABEL: Record<Form, string> = {
  cyber: 'Cyber Literature',
  hypertext: 'Hypertext',
  interactive: 'Interactive Fiction',
}
