import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

/** Tentang: what NewLitera is. */
// TODO(kanzul): add who is behind NewLitera (team, story, brand text) when you have it. Nothing is invented here.
export function TentangPage() {
  return (
    <SitePage title="Tentang">
      <PageHead eyebrow="Tentang" title="Tentang NewLitera" lead="Ruang untuk kata, cerita, dan imajinasi." />

      <section aria-labelledby="apa">
        <h2 id="apa">Apa itu NewLitera</h2>
        <p>
          NewLitera adalah situs untuk membaca dan menerbitkan sastra digital berbahasa Indonesia: cerpen dan puisi. Tujuannya
          sederhana: membuat sastra mudah dijangkau, memperlihatkan bentuk-bentuk baru sastra di layar, dan memberi penulis
          tempat untuk menerbitkan karyanya.
        </p>
        <p>
          NewLitera adalah jembatan antara penulis dan pembaca: ruang yang aman, profesional, dan penuh cahaya bagi setiap karya.
        </p>
      </section>

      <section aria-labelledby="bentuk">
        <h2 id="bentuk">Tiga cara membaca</h2>
        <div className="cards">
          <div className="card">
            <h3>Cyber Literature</h3>
            <p>Teks biasa. Karya terbuka langsung di halamannya.</p>
          </div>
          <div className="card">
            <h3>Hypertext</h3>
            <p>Kamu berpindah dari bagian ke bagian lewat tautan di dalam kata.</p>
          </div>
          <div className="card">
            <h3>Interactive Fiction</h3>
            <p>Kamu memilih arah cerita, dan menemukan akhir yang berbeda.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="pembaca">
        <h2 id="pembaca">Untuk pembaca</h2>
        <p>
          Membaca gratis dan tidak perlu akun. Teksnya bisa diperbesar, dibaca per halaman, dan dibaca dalam mode malam.
        </p>
      </section>

      <section aria-labelledby="penulis">
        <h2 id="penulis">Untuk penulis</h2>
        <p>
          Tulis di ruang penulis, kirim ke penerbit, dan lihat karyamu tampil di rak perpustakaan. Cara kerjanya ada di halaman{' '}
          <Link to="/publikasi">Publikasi</Link>.
        </p>
      </section>

      <div className="textpage__actions">
        <Link to="/perpustakaan" className="btn">
          Masuk ke perpustakaan
        </Link>
        <Link to="/kontak" className="link-arrow">
          Hubungi kami <span aria-hidden="true">→</span>
        </Link>
      </div>
    </SitePage>
  )
}
