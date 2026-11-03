// Sample stories for the home page drawers. Original text, written as placeholders.
// TODO(kanzul): replace with real published works once the library exists.

export type Part = string | { to: string; label: string }

export interface HyperNode {
  parts: Part[]
}

export interface ChoiceNode {
  text: string
  choices?: { label: string; to: string }[]
}

export const cyberPoem = {
  title: 'Sebelum Subuh',
  lines: [
    'Kota masih menyimpan gelapnya,',
    'satu lampu jalan menunggu giliran padam.',
    'Aku membaca namamu di kaca bus,',
    'huruf demi huruf, pelan, seperti hujan.',
  ],
}

export const hyperTitle = 'Pintu di Lantai Tiga'

export const hyperNodes: Record<string, HyperNode> = {
  start: {
    parts: [
      'Di lantai tiga ada ',
      { to: 'pintu', label: 'pintu' },
      ' yang selalu terkunci. Malam itu pintunya terbuka, dan dari baliknya terdengar ',
      { to: 'suara', label: 'suara hujan' },
      '.',
    ],
  },
  pintu: {
    parts: [
      'Pintu itu tipis dan bercat hijau. Di baliknya hanya ada tangga yang turun, ke lantai yang tidak ada di denah mana pun. Dari bawah sana kamu mendengar ',
      { to: 'suara', label: 'suara hujan' },
      '.',
    ],
  },
  suara: {
    parts: [
      'Suara hujan itu ternyata ketikan. Seseorang di lantai bawah sedang menulis cerita ini, dan baru sampai pada kalimat tentang ',
      { to: 'pintu', label: 'sebuah pintu' },
      '.',
    ],
  },
}

export const choiceTitle = 'Kunci di Saku'

export const choiceNodes: Record<string, ChoiceNode> = {
  start: {
    text: 'Kamu menemukan kunci kecil di saku mantel yang bukan milikmu. Di gantungannya tertulis angka tujuh.',
    choices: [
      { label: 'Cari pintu nomor tujuh', to: 'cari' },
      { label: 'Kembalikan mantel ke pemiliknya', to: 'kembali' },
    ],
  },
  cari: {
    text: 'Pintu nomor tujuh ada di ujung lorong, dan kuncinya pas. Di dalam ada satu meja, satu kursi, dan sepucuk surat yang ditulis untukmu. Akhir: Yang Menunggu.',
  },
  kembali: {
    text: 'Pemilik mantel tersenyum, seolah sudah lama menunggu. "Simpan saja," katanya, "kunci itu memang untukmu." Akhir: Kunci yang Pulang.',
  },
}
