# KMB Timetable Viewer — Panduan

Jadual daripada aSc (sistem lama Unit Jadual) dipaparkan sebagai kalendar harian, mingguan dan bulanan untuk pensyarah. Paparan T1/T2 ditukar ikut tarikh secara automatik.

- **Pensyarah:** https://kmb-digital.github.io/kmb-timetable-viewer/
- **Import PDF (Yani sahaja):** https://kmb-digital.github.io/kmb-timetable-viewer/admin.html

Sebelum Apps Script disambungkan, kedua-dua halaman menggunakan **data contoh** (T1 24 Ogos 2026 dan T2 20 Julai 2026).

---

## A. Pasang sekali sahaja

1. **Buat Google Sheet baharu**, contohnya *KMB Timetable Viewer*. Sebaiknya guna akaun unit. Sheet ini tak perlu diisi kerana tab akan dibuat sendiri.
2. Dalam Sheet, pergi ke **Extensions ▸ Apps Script**. Padam kod yang ada, kemudian tampal semua isi `apps-script/Code.gs`. Tekan **Save**.
3. Pilih fungsi **tetapkanKunci** di bar atas, kemudian tekan **Run** dan benarkan akses.
   - Buka **Execution log** dan salin **kunci admin** yang dipaparkan.
   - Kunci ini hanya untuk halaman Import. Jangan kongsi.
4. Pergi ke **Deploy ▸ New deployment ▸ Web app**, dan tetapkan:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Tekan **Deploy**, kemudian salin **Web app URL**.
5. Buka fail `config.js` dalam repo GitHub dan tampal URL tadi:
   ```js
   window.KMBJ_CONFIG = {
     API: 'https://script.google.com/macros/s/....../exec'
   };
   ```
   Tekan **Commit**. Tunggu kira-kira 1 minit untuk GitHub Pages dikemas kini.

## B. Setiap kali Unit Jadual keluarkan jadual baharu

1. **Dapatkan PDF dari aSc.** Minta Unit Jadual buat langkah ini:
   - **Print ▸ Teachers** (satu halaman untuk setiap guru), kemudian simpan sebagai PDF.
   - Buat untuk **T1** dan **T2**.
   - PDF **Classes** pilihan sahaja, hanya untuk bilik yang tidak tertera di halaman guru.
2. Buka **admin.html ▸ PDF files**. Muat naik PDF Teachers ke kotak **T1**, kemudian ke kotak **T2**.
   - PDF dibaca dalam browser Yani sendiri. Tiada apa-apa dihantar sehingga Yani tekan Publish.
3. **T1 / T2 weeks:** isi **Isnin minggu T1 pertama** (contohnya 4/1/2027), dan tambah tarikh cuti pertengahan semester serta cuti semester. Senarai 16 minggu di bawah akan tunjuk minggu mana T1 dan mana T2.
4. **Bell times:** PDF aSc hanya mencetak satu set masa. Di sini Yani tetapkan masa sebenar untuk setiap kumpulan tahun.
   - Contoh lalai KMB: Y1 (S26, A26) mengajar 9:40–10:30 dan rehat 10:30–11:00. Y2 (S25, A25) rehat 9:40–10:10.
   - Bila kelas naik tahun (contohnya Mac 2027), tukar **Classes starting with**.
   - Untuk FET, tambah baris dengan **+ Add year group**.
5. **Teacher names:** tekan **Tidy all names** untuk seragamkan semua nama (cth. `DR.MELOR` → `Dr Melor`, `TS DR FAZILA` → `Ts Dr Fazila`). Ubah mana-mana nama jika perlu. Nama ini dipaparkan di semua tempat — kad, paparan kelas dan mesej tukar kelas.
6. **Preview:** semak beberapa guru, kelas dan bilik.
7. Tekan **Publish to teachers** dan masukkan kunci admin pada kali pertama. Pensyarah akan nampak jadual baharu pada pautan yang sama.

> Jika ada amaran "to check" di kad PDF, buka senarainya. Biasanya ia sel yang tidak dapat dibaca, contohnya teks bertindih. Semak sel tu dalam Preview.

## C. Tukar kelas (cuti / kursus)

Pensyarah buka jadual sendiri ▸ **tekan kelas** yang hendak ditukar. App senaraikan pensyarah lain yang mengajar kelas yang sama minggu ini dan minggu depan, dan hanya yang **kedua-duanya lapang** (dia lapang pada masa kita, kita lapang pada masa dia) ditandakan ✓. Tekan **WhatsApp** untuk hantar mesej permintaan yang sudah siap ditulis, atau **Copy**.

Pertukaran tidak direkod dan jadual yang diterbitkan tidak berubah — ia hanya untuk hari/minggu itu.

## D. Jadual baharu dan History

Bila tekan **Publish**, pilih:
- **An update to the current timetable** — pembetulan (nama, bell times, cuti). Menggantikan jadual semasa.
- **A new timetable** — contohnya jadual Jan 2027. Jadual semasa disimpan dalam **History** dahulu, kemudian jadual baharu diterbitkan.

Pensyarah buka menu **History** untuk melihat jadual lama (paparan sama — guru, kelas, bilik), dan **← Back to current** untuk kembali. Beri setiap jadual nama yang jelas semasa Publish (cth. *Semester 1 2027*).

## E. Nota

- Hanya **PDF asal dari aSc** boleh dibaca. PDF imbasan atau gambar skrin tidak boleh.
- Jika aSc menukar susun atur PDF, pembaca mungkin perlu dikemas kini. Hantar PDF tu kepada Claude.
- Draf disimpan dalam browser Yani. Pilih **⋯ ▸ Load published version** untuk ambil semula versi yang sudah diterbitkan dari komputer lain.
- Setiap kali Yani Publish, tab **JADUAL_T1** dan **JADUAL_T2** dalam Google Sheet dikemas kini. Setiap baris ialah satu kelas, untuk semakan atau tapisan.
- Selepas menukar `Code.gs`, pergi ke **Deploy ▸ Manage deployments ▸ Edit ▸ New version** supaya URL kekal sama.
- Pratonton WhatsApp disimpan dalam cache. Untuk lihat gambar kecil yang baharu, kongsi pautan dengan `?v=2` di hujungnya.
