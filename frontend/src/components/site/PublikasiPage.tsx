import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

// The rules come from the first description of the project (see docs/PROJECT.md, section 3).
const RULES = [
  'Karya harus asli buatanmu.',
  'Karya sesuai kategorinya (cerpen atau puisi).',
  'Tidak ada ujaran kebencian atau isi yang melanggar hukum.',
  'Ejaan dan tata bahasa dasar sudah rapi.',
  'Hak cipta tetap milik penulis.',
  'Penerbit boleh memperbaiki bahasa, tetapi menghormati maksud penulis.',
  'Naskah yang ditinjau belum tentu terbit.',
]

/** Publikasi: how a writer gets a work published. */
export function PublikasiPage() {
  return (
    <SitePage title="Publikasi">
      <PageHead
        eyebrow="Publikasi"
        title="Terbitkan karyamu"
        lead="Cerpen dan puisimu layak punya pembaca. Kirim naskahnya, penerbit meninjaunya, lalu karyamu tampil di perpustakaan NewLitera."
      />

      <section aria-labelledby="langkah">
        <h2 id="langkah">Bagaimana caranya</h2>
        <ol className="steps">
          <li>
            <strong>Buat akun penulis.</strong> Akun penulis terpisah dari akun pembaca.
          </li>
          <li>
            <strong>Tulis naskahmu</strong> di ruang penulis. Simpan sebagai draf selama yang kamu mau.
          </li>
          <li>
            <strong>Kirim ke penerbit.</strong> Setelah dikirim, naskah dikunci sampai penerbit menjawab.
          </li>
          <li>
            <strong>Penerbit meninjau.</strong> Naskah diterima, atau ditolak disertai catatan alasan. Naskah yang ditolak boleh kamu
            perbaiki dan kirim lagi.
          </li>
          <li>
            <strong>Terbit.</strong> Karyamu masuk ke rak perpustakaan dan bisa dibaca siapa saja, gratis.
          </li>
        </ol>
      </section>

      <section aria-labelledby="bentuk">
        <h2 id="bentuk">Tiga bentuk karya</h2>
        <div className="cards">
          <div className="card">
            <h3>Cyber Literature</h3>
            <p>Cerpen atau puisi berupa teks biasa, terbuka langsung di bawah judulnya.</p>
          </div>
          <div className="card">
            <h3>Hypertext</h3>
            <p>Hyperfiction dan hyperpoetry: bagian-bagian karya yang dihubungkan dengan tautan di dalam kata.</p>
          </div>
          <div className="card">
            <h3>Interactive Fiction</h3>
            <p>Cerita dengan pilihan, sehingga pembaca menemukan akhir yang berbeda-beda.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="biaya">
        <h2 id="biaya">Biaya</h2>
        <p>
          Naskah yang ditolak tidak dikenai biaya. Karya teks biasa terbit gratis. Karya dengan fitur premium (misalnya pilihan
          cerita, gambar, dan tautan) membayar satu kali per karya, setelah naskahnya diterima.
        </p>
        {/* TODO(kanzul): the premium feature list and the fixed price are not decided. */}
        <p className="textpage__note">Daftar fitur premium dan harganya akan diumumkan. Pembayaran online belum aktif.</p>
      </section>

      <section aria-labelledby="aturan">
        <h2 id="aturan">Aturan</h2>
        <ul className="rules">
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>

      <div className="textpage__actions">
        <Link to="/masuk-penulis" className="btn">
          Mulai menulis
        </Link>
        <Link to="/penulis" className="link-arrow">
          Sudah punya akun? Ke ruang penulis <span aria-hidden="true">→</span>
        </Link>
      </div>
    </SitePage>
  )
}
