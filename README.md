# 📚 AINS Auto Rekod NILAM (AINS-Autofill)

[![Versi Terkini](https://img.shields.io/badge/Versi-v35.0-indigo?style=for-the-badge)](https://github.com/wanammar00/AINS-Autofill/releases)
[![Manifest](https://img.shields.io/badge/Manifest-V3-green?style=for-the-badge)](#)
[![Platform](https://img.shields.io/badge/Platform-Chrome%20%7C%20Edge%20%7C%20Android%20%7C%20iPad-blue?style=for-the-badge)](#)

Sambungan pelayar (*Chrome Extension*) dan skrip automasi untuk memudahkan pengisian serta penghantaran rekod bacaan NILAM di portal rasmi **Advanced Integrated NILAM System (`ains.moe.gov.my`)** secara automatik.

---

## 📥 Muat Turun Terus (GitHub Releases)

Anda boleh memuat turun pakej siap guna terus daripada halaman **[Releases](https://github.com/wanammar00/AINS-Autofill/releases/latest)**:

* 💻 **Komputer & Android (`AINS_Auto_Rekod_Extension_v35_SpotifyMusic.zip`)** — Pakej penuh *Chrome Extension* dengan 1,000 rekod, Mod Gelap, dan Pemain Muzik gaya Spotify.
* 📱 **iPad & iPhone (`AINS_Auto_iPad_1000Rekod.js` & `Pasang_Bookmarklet_iPad.html`)** — Versi *Bookmarklet* khas untuk Safari dan Chrome iOS/iPadOS.

---

## 🖼️ Paparan Antara Muka (*Screenshots*)

> *(Nota: Muat naik gambar ke dalam folder `screenshots/` di repositori anda dan pastikan nama fail sepadan di bawah)*

| Tab Utama (Automasi & CSV) | Tab Muzik (Gaya Spotify) | Tab Tetapan & Mod Gelap |
| :---: | :---: | :---: |
| ![Tab Utama](screenshots/utama.png) | ![Tab Muzik](screenshots/muzik.png) | ![Tab Tetapan](screenshots/tetapan.png) |

---

## ✨ Ciri-Ciri Utama

* **⚡ Automasi Penuh 4 Langkah:** Mengisi kategori, jenis bahan, bahasa, maklumat bacaan, penarafan bintang, rumusan, dan pengajaran secara automatik hingga ke skrin pengesahan.
* **📂 Pangkalan Data 1,000 Rekod & Sokongan CSV:** Didatangkan dengan 1,000 rekod bacaan sedia ada (`default_data.js`) serta menyokong muat naik fail `.csv` tersuai yang boleh disunting menggunakan Microsoft Excel atau Google Sheets.
* **🛡️ Sistem Anti-Duplikasi:** Menyemak rekod sedia ada dalam sejarah tempatan dan senarai rekod akaun AINS supaya tajuk yang sudah dihantar dilangkau secara automatik.
* **⏱️ Kawalan Had Harian & Selang Masa:** Dilengkapi pemasa menunggu (*cooldown*) yang boleh dilaras dan akan berhenti secara automatik apabila had harian (50 rekod/hari) dicapai.
* **🌙 Mod Gelap (*Dark Mode*):** Menyokong mod gelap pada tetingkap sambungan (*popup*) serta mod gelap pada paparan laman web portal AINS.
* **🎵 Pemain Muzik Latar Gaya Spotify:** Dilengkapi lebih 26 pilihan irama latar (*Lo-Fi*, *Melayu/Gamelan*, *Piano*, *Jazz*, *Alam*, *Klasik*, *Synth*), kotak carian lagu, penapis genre, dan sokongan muat naik fail audio `.mp3` peribadi.
* **📱 Sokongan Merentas Peranti:** Boleh digunakan di komputer (Chrome / Edge / Brave), telefon Android (Kiwi Browser / Edge Canary), serta iPad & iPhone melalui *Bookmarklet*.

---

## 💻 Cara Pemasangan (Komputer: Chrome / Edge / Brave)

1. Muat turun fail `.zip` terkini daripada halaman **[Releases](https://github.com/wanammar00/AINS-Autofill/releases/latest)** (atau tekan **Code → Download ZIP**), kemudian ekstrak fail tersebut ke dalam satu folder tetap.
2. Buka pelayar dan pergi ke halaman pengurusan sambungan:
   * Chrome: `chrome://extensions/`
   * Edge: `edge://extensions/`
3. Aktifkan suis **Developer mode** di penjuru atas kanan.
4. Tekan butang **Load unpacked** dan pilih folder sambungan yang telah diekstrak.
5. Buka portal [ains.moe.gov.my](https://ains.moe.gov.my/web/student-record-list) dan log masuk menggunakan akaun DELIMa anda.
6. Klik ikon **AINS Auto Rekod NILAM** pada bar atas pelayar, tetapkan baris permulaan dan tempoh menunggu, kemudian tekan **▶ Mula Hantar Rekod**.

---

## 📱 Penggunaan di Peranti Mudah Alih

* **Android:** Pasang **Kiwi Browser** atau **Microsoft Edge Canary**, aktifkan *Developer mode* di menu **Extensions**, dan muat naik fail `.zip` sambungan.
* **iPad / iPhone (Safari & Chrome):** Gunakan fail pemasangan *Bookmarklet* (`Pasang_Bookmarklet_iPad.html` dan `AINS_Auto_iPad_1000Rekod.js`) untuk membuka panel kawalan terapung terus di atas portal AINS.

---

## 🗂️ Struktur Fail Projek

| Fail | Penerangan |
| :--- | :--- |
| `manifest.json` | Konfigurasi utama sambungan pelayar (Manifest V3). |
| `content.js` | Enjin automasi utama yang berinteraksi dengan komponen borang Vue pada portal AINS. |
| `default_data.js` | Senarai lalai 1,000 rekod bahan bacaan berstruktur. |
| `popup.html` | Antara muka pengguna bagi tab **Utama**, **Muzik**, dan **Tetapan**. |
| `popup.js` | Logik pengurusan fail CSV, pemain audio Web Audio API, dan penyimpanan tetapan. |
| `icon.png` | Ikon rasmi sambungan. |

---

## 📋 Format Lajur CSV Tersuai

Jika anda ingin memuat naik senarai bacaan sendiri melalui fail `.csv`, pastikan baris pengepala (*header*) mengandungi lajur berikut:

```csv
sumber,kategori,jenis,bahasa,tajuk,tahun,penulis,pautan,platform,mukasurat,kulit,bintang,rumusan,pengajaran
