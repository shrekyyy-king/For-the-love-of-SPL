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
