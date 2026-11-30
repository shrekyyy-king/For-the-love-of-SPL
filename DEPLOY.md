# Panduan deploy (GitHub Pages)

1. **Buat repo** di GitHub (mis. `pesan-perpisahan`), publik. Unggah semua file proyek: `index.html`, `css/`, `js/`, `content.json`, `admin.html`, `fonts/`. Tambahkan folder kosong `img/` dan `media/` (isi file `.gitkeep`).
2. **Aktifkan Pages**: Settings → Pages → Source: *Deploy from a branch* → Branch `main`, folder `/ (root)` → Save. Alamat: `https://<user>.github.io/<repo>/` (siap dalam ±1 menit).
3. **Font**: taruh `CubaoNarrow.woff2` di `/fonts/`. Tanpa file ini, situs memakai Oswald. Pastikan lisensi font mengizinkan web embedding.
4. **Token admin**: GitHub → Settings → Developer settings → Fine-grained tokens → Generate. Repository access: *Only select repositories* (repo ini saja). Permissions: **Contents → Read and write**. Atur masa berlaku, salin token.
5. **Pakai admin**: buka `/admin.html`, isi `pemilik/nama-repo`, branch (`main`), dan token → Sambungkan. Pilih halaman, edit judul/pesan/foto/video/audio/musik, cek pratinjau, lalu **Simpan ke GitHub**. Situs ikut berubah ±1 menit.

## Catatan penting
- Token hanya disimpan di browser Budi (localStorage). Jangan pernah menaruhnya di file repo. Gunakan "Keluar & hapus token" di perangkat bersama.
- `admin.html` bisa dibuka siapa saja, tetapi tidak bisa menyimpan tanpa token. Ia memakai `noindex`.
- Foto otomatis dikecilkan (maks. 1600 px, JPEG) sebelum diunggah. Foto yang dihapus dari halaman hanya hilang dari `content.json`; filenya tetap di `img/`.
- Video/audio: file di atas 25 MB diberi peringatan, di atas 95 MB ditolak (batas GitHub 100 MB per file). Gunakan YouTube (tipe `youtube`) atau Spotify.
- Format link tersimpan apa adanya di `content.json` (mis. `https://www.youtube.com/watch?v=…`, `https://open.spotify.com/track/…`). `media.js` perlu mengubahnya ke URL embed.
- Paragraf pada `body` dipisahkan baris kosong (`\n\n`).
- Jika muncul "Konflik", konten di GitHub berubah di tempat lain: muat ulang admin lalu ulangi.

---
# Tahap 2: halaman terkunci & feedback

## ⚠️ Baca dulu
- **Pasang password sebelum mengisi konten asli.** Riwayat git bersifat publik dan permanen: teks atau foto yang pernah di-commit tanpa password tetap bisa dibaca dari riwayat, walau kemudian dikunci atau dihapus. Jika terlanjur, buat repo baru.
- Ciphertext ada di repo publik, jadi password bisa ditebak offline (PBKDF2 310.000 iterasi hanya memperlambat). Pakai tombol **Buat otomatis** dengan 4–5 kata untuk konten sensitif; 3 kata hanya ±28 bit (lemah).
- Password tidak disimpan di mana pun. Jika hilang, halaman tidak bisa dibuka lagi. Simpan di pengelola password.
- Yang tetap publik: `name`, `role`, slug, jumlah dan ukuran file, dan seluruh halaman **home**. Judul, isi, foto, video, audio, musik, dan link di halaman terkunci terenkripsi.
- Tambahkan `<meta name="robots" content="noindex">` di `<head>` `index.html`.

## Memakai admin
- Tiap halaman unit/anggota punya kartu **Password** (status PUBLIK / TERKUNCI). Isi manual (min. 8 karakter) atau **Buat otomatis**, salin, lalu **Kunci halaman**. Berlaku setelah **Simpan**.
- Membuka halaman terkunci di admin meminta password dulu. **Ganti password** hanya membungkus ulang kunci; file tidak dienkripsi ulang.
- Saat Simpan, semua file halaman terkunci dienkripsi di browser lalu diunggah sebagai `*.enc`. File plaintext lama dari halaman yang baru dikunci tetap ada di `img/`/`media/` dan di riwayat git; hapus manual di GitHub.
- Tab **Situs**: judul, pemilik, teks masuk, avatar, endpoint feedback.
- Setiap `media` di payload terenkripsi punya field `mime`; `media.js`/`Vault.unlockPage` memakainya untuk blob.

## Feedback via Google Sheet
1. Buat Google Sheet baru → **Extensions → Apps Script**.
2. Tempel isi `apps-script/Code.gs` → Save.
3. **Deploy → New deployment → Web app**. *Execute as*: **Me**. *Who has access*: **Anyone**. Deploy, izinkan akses Sheet.
4. Salin URL web app (berakhiran `/exec`) → admin → tab **Situs** → *Endpoint feedback* → Simpan.
5. Setelah mengubah kode: **Deploy → Manage deployments → Edit → New version** (URL tetap).
- Script menolak pesan kosong atau > 1000 karakter dan permintaan dengan `hp` terisi, lalu menulis baris (waktu, slug, nama, pesan, reaksi). Awalan `= + - @` diberi `'` agar tidak jadi formula.
- Klien memakai `fetch(url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify({...})})`, jadi balasan tidak terbaca. Endpoint bersifat publik; tidak ada autentikasi.

## Tes
`node --test tests/vault.test.js` (Node ≥ 18): enkripsi bolak-balik, password salah, data rusak, rewrap, dan file `.enc`.
