# PahamAI

Aplikasi edukasi web responsif untuk mengubah kisi-kisi ujian menjadi materi belajar, latihan, evaluasi, dan sesi tanya jawab tutor.

## Fitur yang tersedia
- Dashboard dan navigasi responsif.
- Input kisi-kisi melalui teks, TXT, PDF, dan DOCX (PDF/DOCX melalui backend).
- Preview teks, metadata mata pelajaran/kelas/ujian, analisis topik dan checklist oleh AI.
- Modul belajar terstruktur, penjelasan ulang, dan AI tutor berbasis konteks kisi-kisi.
- Generator latihan AI 10–100 soal dengan tipe dan tingkat kesulitan yang dapat dipilih.
- Kuis satu soal per layar, jawaban, penanda soal, navigasi, konfirmasi kumpulkan, penilaian objektif.
- Evaluasi, performa per topik, pembahasan, dan riwayat tersimpan.
- LocalStorage, reduce motion, validasi, error state, dan label Mode Demo.
- Backend Express dengan API key hanya di server.

## Jalankan lokal
1. Pastikan Node.js 18 atau lebih baru terpasang.
2. Buka folder `pahamai` di terminal.
3. Jalankan:
   ```bash
   npm install
   cp .env.example .env
   npm start
   ```
   Di PowerShell Windows, gunakan `Copy-Item .env.example .env` sebagai pengganti `cp`.
4. Buka `http://localhost:3000`.

## Mengaktifkan AI sungguhan
Isi `.env` di server:
```env
OPENAI_API_KEY=isi_api_key_di_sini
OPENAI_MODEL=gpt-4o-mini
PORT=3000
```
Restart server. Status di header akan berubah menjadi **AI aktif** jika server mendeteksi API key. Jangan pernah menaruh API key di `public/app.js`, HTML, atau repository publik.

AI memerlukan koneksi internet dan akun/API provider yang memiliki akses model. Tanpa API key, website berjalan dalam **Mode Demo**. Mode Demo hanya menyediakan contoh kisi-kisi Matematika dan bank 10 soal unik yang sudah disiapkan; ia tidak mengaku menganalisis kisi-kisi bebas dengan AI. Di Mode Demo, fitur membuat 20–100 soal dan tipe soal selain pilihan ganda meminta AI diaktifkan agar tidak menghasilkan duplikasi atau jawaban palsu.

## Upload file
- TXT dibaca langsung di browser.
- PDF dan DOCX diekstrak di backend.
- Gambar dapat dipilih/diunggah, tetapi OCR belum diimplementasikan. Tempelkan teks hasil pembacaan foto secara manual agar isi tidak ditebak.
- PDF hasil scan tanpa lapisan teks akan meminta teks manual.

## Penyimpanan dan batasan
Data kisi-kisi, progress modul, dan riwayat kuis disimpan di LocalStorage browser/perangkat yang digunakan. Ini bukan sinkronisasi cloud dan tidak menyediakan autentikasi. Supabase dapat ditambahkan pada tahap berikutnya. Jangan gunakan browser bersama untuk menyimpan data pribadi.

Penilaian otomatis saat ini menghitung jawaban objektif dan jawaban teks yang cocok setelah normalisasi sederhana. Jawaban esai/isian yang membutuhkan penilaian semantik memerlukan evaluasi AI tambahan sebelum dianggap final.

## Struktur
```text
pahamai/
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── server/
│   └── index.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```
