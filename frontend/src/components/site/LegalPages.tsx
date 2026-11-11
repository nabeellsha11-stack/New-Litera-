import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

// TODO(kanzul): these two texts are first drafts written from the rules of the project. They have not been
// checked by a lawyer. Have them checked (and fill in the real name of the operator) before the site opens.
const DRAFT = 'Ini draf awal, ditulis sebelum situs dibuka. Belum ditinjau ahli hukum, dan akan diperbarui.'

export function SyaratPage() {
  return (
    <SitePage title="Syarat dan ketentuan">
      <PageHead eyebrow="Aturan" title="Syarat dan ketentuan" />
      <p className="textpage__note">{DRAFT}</p>

      <section aria-labelledby="pakai">
        <h2 id="pakai">Memakai NewLitera</h2>
        <p>Membaca karya di NewLitera gratis dan tidak memerlukan akun. Dengan memakai situs ini, kamu setuju pada syarat di halaman ini.</p>
      </section>

      <section aria-labelledby="akun">
        <h2 id="akun">Akun</h2>
        <p>
          Akun pembaca dan akun penulis terpisah. Jaga kata sandimu. Kamu bertanggung jawab atas apa yang dilakukan lewat akunmu.
        </p>
      </section>

      <section aria-labelledby="karya">
        <h2 id="karya">Karya penulis</h2>
        <ul className="rules">
          <li>Karya yang kamu kirim harus asli buatanmu.</li>
          <li>Hak cipta tetap milik penulis.</li>
          <li>Selama sebuah karya diterbitkan, penulis mengizinkan NewLitera menampilkannya di situs ini.</li>
          <li>Penerbit boleh memperbaiki bahasa, tetapi menghormati maksud penulis.</li>
          <li>Karya yang ditinjau belum tentu diterbitkan. Naskah yang ditolak tidak dikenai biaya.</li>
          <li>Tidak boleh ada ujaran kebencian atau isi yang melanggar hukum.</li>
        </ul>
      </section>

      <section aria-labelledby="bayar">
        <h2 id="bayar">Pembayaran</h2>
        <p>
          Karya dengan fitur premium dan paket Comfy Read akan berbayar. Pembayaran online belum aktif; aturan lengkapnya (harga,
          pengembalian dana) akan ditulis di sini sebelum pembayaran dibuka.
        </p>
      </section>

      <section aria-labelledby="ubah">
        <h2 id="ubah">Perubahan</h2>
        <p>
          Syarat ini bisa berubah. Pertanyaan? <Link to="/kontak">Hubungi kami</Link>.
        </p>
      </section>
    </SitePage>
  )
}

export function PrivasiPage() {
  return (
    <SitePage title="Kebijakan privasi">
      <PageHead eyebrow="Aturan" title="Kebijakan privasi" />
      <p className="textpage__note">{DRAFT}</p>

      <section aria-labelledby="simpan">
        <h2 id="simpan">Data yang kami simpan</h2>
        <ul className="rules">
          <li>
            <strong>Akun:</strong> nama, email, dan jenis akun. Kata sandimu tidak disimpan apa adanya, hanya dalam bentuk acak
            yang tidak bisa dibaca kembali.
          </li>
          <li>
            <strong>Masuk:</strong> sebuah cookie masuk di browsermu, berlaku 30 hari atau sampai kamu keluar.
          </li>
          <li>
            <strong>Naskah:</strong> naskah dan draf yang kamu kirim sebagai penulis.
          </li>
          <li>
            <strong>Favorit, nilai, dan komentar:</strong> karya yang kamu favoritkan (hanya kamu yang melihatnya), bintang yang kamu beri, dan komentar yang kamu tulis. Nilai rata-rata dan komentar
            tampil untuk semua pembaca, dengan nama yang kamu pakai di akunmu. Kamu bisa menghapus nilai dan komentarmu sendiri.
          </li>
          <li>
            <strong>Riwayat baca:</strong> untuk akun pembaca, 100 karya terakhir yang kamu baca disimpan supaya kamu bisa kembali ke sana. Hanya kamu yang melihatnya. Kamu bisa mematikan dan menghapusnya di
            halaman Riwayat baca. Riwayat dan favoritmu dipakai untuk menyarankan karya hanya kalau kamu setuju di halaman Rekomendasi.
          </li>
          <li>
            <strong>Sampul:</strong> gambar sampul yang diunggah penulis disimpan di Cloudinary, layanan penyimpanan gambar.
          </li>
          <li>
            <strong>Pesan:</strong> isi pesan yang kamu kirim lewat halaman Kontak, dengan nama dan emailmu.
          </li>
        </ul>
      </section>

      <section aria-labelledby="perangkat">
        <h2 id="perangkat">Yang tersimpan di perangkatmu</h2>
        <p>
          Ukuran huruf, mode baca (gulir atau halaman), pilihan terang atau malam, dan akhir cerita yang sudah kamu temukan
          disimpan di browsermu sendiri. Data ini tidak dikirim ke server.
        </p>
      </section>

      <section aria-labelledby="belum">
        <h2 id="belum">Yang belum ada</h2>
        <p>
          NewLitera belum menampilkan iklan dan belum melacak apa yang kamu baca. Jika fitur rekomendasi atau iklan ditambahkan,
          pelacakan hanya berjalan setelah kamu menyetujuinya, dan halaman ini akan diperbarui lebih dulu.
        </p>
      </section>

      <section aria-labelledby="hak">
        <h2 id="hak">Pertanyaan dan permintaan data</h2>
        <p>
          Ingin melihat atau menghapus datamu? <Link to="/kontak">Hubungi kami</Link>.
        </p>
      </section>
    </SitePage>
  )
}
