const CONFIG = {
  // URL Web App dari Apps Script (berakhiran /exec). Lihat Langkah A5 & B4.
  API_URL: 'https://script.google.com/macros/s/https://script.google.com/macros/s/AKfycby6Q3BLn6mF55_w7nL0Az2AndXT4LD8jks-l9ZDD4AARqGPpvDrA_jlzGCPhi9HYKsb1Q/exec/exec',

  NAMA_APLIKASI: 'Catatan Keuangan',

  DOMPET: ['BCA', 'Mandiri', 'GoPay', 'Cash'],

  KATEGORI: {
    pengeluaran: [
      { nama: 'Makan & Minum', ikon: '🍜' },
      { nama: 'Transportasi',  ikon: '🚗' },
      { nama: 'Belanja',       ikon: '🛍️' },
      { nama: 'Tagihan',       ikon: '🧾' },
      { nama: 'Hiburan',       ikon: '🎬' },
      { nama: 'Kesehatan',     ikon: '💊' },
      { nama: 'Pendidikan',    ikon: '📚' },
      { nama: 'Lainnya',       ikon: '📦' }
    ],
    pemasukan: [
      { nama: 'Gaji',      ikon: '💼' },
      { nama: 'Bonus',     ikon: '🎁' },
      { nama: 'Freelance', ikon: '💻' },
      { nama: 'Hadiah',    ikon: '🎀' },
      { nama: 'Lainnya',   ikon: '✨' }
    ]
  }
};
📄 File 3 — index.html
html
<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#f4a7bf">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="apple-mobile-web-app-title" content="Keuangan">
  <title>Catatan Keuangan</title>
  <link rel="manifest" href="manifest.json">
  <link rel="apple-touch-icon" href="icon-180.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="progress" aria-hidden="true"></div>

  <!-- ===== LAYAR KUNCI AKSES ===== -->
  <section id="layar-kunci" class="layar hidden">
    <div class="kartu-kunci">
      <div class="logo">🌸</div>
      <h1>Selamat datang</h1>
      <p>Masukkan kunci akses pribadimu. Kunci ini hanya disimpan di HP ini.</p>
      <input id="input-kunci" type="password" placeholder="Kunci akses" autocomplete="current-password">
      <button id="btn-masuk" class="btn-utama besar">Masuk</button>
    </div>
  </section>

  <!-- ===== APLIKASI ===== -->
  <div id="layar-app" class="hidden">
    <header class="topbar">
      <div>
        <p class="tanggal" id="tanggal-hari-ini"></p>
        <h1>Catatan Keuangan</h1>
      </div>
      <button class="btn-ikon" id="btn-refresh" aria-label="Muat ulang data">↻</button>
    </header>

    <!-- Filter periode (dipakai di Beranda & Grafik) -->
    <div class="filter-bar" id="filter-bar">
      <div class="chip-periode">
        <button data-periode="hari">Hari ini</button>
        <button data-periode="minggu">Minggu ini</button>
        <button data-periode="bulan" class="aktif">Bulan ini</button>
        <button data-periode="custom">Custom</button>
      </div>
      <div class="rentang-custom hidden" id="rentang-custom">
        <input type="date" id="custom-mulai" aria-label="Dari tanggal">
        <span>s/d</span>
        <input type="date" id="custom-selesai" aria-label="Sampai tanggal">
      </div>
      <p class="label-periode" id="label-periode"></p>
    </div>

    <!-- BERANDA -->
    <section class="view aktif" id="view-beranda">
      <div class="kartu kartu-saldo">
        <p>Saldo bersih</p>
        <h2 class="saldo" id="saldo-bersih">Rp 0</h2>
        <div class="ringkas">
          <div><span class="titik masuk"></span>Pemasukan<strong id="total-masuk">Rp 0</strong></div>
          <div><span class="titik keluar"></span>Pengeluaran<strong id="total-keluar">Rp 0</strong></div>
        </div>
      </div>

      <div class="insight" id="insight"></div>

      <div class="judul-bagian"><h3>Transaksi terbaru</h3></div>
      <div class="daftar" id="daftar-terbaru"></div>
    </section>

    <!-- GRAFIK -->
    <section class="view" id="view-grafik">
      <div id="grafik-kosong" class="kosong hidden">
        <div class="emoji">📊</div>
        <p>Belum ada data untuk ditampilkan di periode ini</p>
        <button class="btn-sekunder" data-aksi="tambah">＋ Tambah transaksi</button>
      </div>

      <div id="grafik-isi">
        <div class="kartu">
          <h3>Pengeluaran per kategori</h3>
          <div class="wadah-chart" id="wadah-kategori"><canvas id="chart-kategori"></canvas></div>
          <p class="catatan-kecil hidden" id="teks-kategori-kosong">Belum ada pengeluaran di periode ini.</p>
        </div>
        <div class="kartu">
          <h3>Tren</h3>
          <div class="wadah-chart"><canvas id="chart-tren"></canvas></div>
        </div>
        <div class="kartu">
          <h3>Pemasukan vs pengeluaran</h3>
          <div class="wadah-chart kecil"><canvas id="chart-banding"></canvas></div>
        </div>
      </div>
    </section>

    <!-- RIWAYAT -->
    <section class="view" id="view-riwayat">
      <div class="pencarian">
        <input type="search" id="cari" placeholder="Cari kategori, catatan, atau nominal">
        <select id="filter-kategori" aria-label="Filter kategori"></select>
        <div class="baris-2">
          <input type="date" id="filter-mulai" aria-label="Dari tanggal">
          <input type="date" id="filter-sampai" aria-label="Sampai tanggal">
        </div>
      </div>
      <div id="daftar-riwayat"></div>
    </section>

    <!-- AKUN -->
    <section class="view" id="view-akun">
      <div class="kartu">
        <h3>Kunci akses</h3>
        <p class="catatan-kecil">Ganti kunci jika perlu. Kunci harus sama dengan API_TOKEN di Apps Script.</p>
        <input id="kunci-baru" type="password" placeholder="Kunci akses baru">
        <button class="btn-utama" id="btn-ganti-kunci">Simpan kunci</button>
      </div>
      <button class="btn-bahaya-ghost" id="btn-keluar">Keluar dari HP ini</button>
    </section>

    <!-- NAVIGASI BAWAH -->
    <nav class="nav" aria-label="Navigasi utama">
      <button class="nav-item aktif" data-view="beranda"><span>🏠</span>Beranda</button>
      <button class="nav-item" data-view="grafik"><span>📊</span>Grafik</button>
      <span class="nav-ruang"></span>
      <button class="nav-item" data-view="riwayat"><span>🧾</span>Riwayat</button>
      <button class="nav-item" data-view="akun"><span>👤</span>Akun</button>
    </nav>

    <button class="fab" id="fab">＋ Tambah Transaksi</button>
  </div>

  <!-- ===== FORM TAMBAH / EDIT ===== -->
  <div class="modal" id="modal-form">
    <div class="sheet">
      <div class="pegangan"></div>
      <div class="sheet-head">
        <h2 id="judul-form">Tambah transaksi</h2>
        <button class="btn-ikon" data-tutup aria-label="Tutup">✕</button>
      </div>

      <form id="form-tx" novalidate>
        <div class="toggle-jenis">
          <button type="button" data-jenis="pengeluaran" class="aktif">Pengeluaran</button>
          <button type="button" data-jenis="pemasukan">Pemasukan</button>
        </div>

        <label class="field">
          <span>Nominal</span>
          <div class="input-rp">
            <b>Rp</b>
            <input id="f-nominal" inputmode="numeric" placeholder="0" autocomplete="off">
          </div>
          <small class="error" id="err-nominal"></small>
        </label>

        <div class="field">
          <span>Kategori</span>
          <div class="chips" id="f-kategori"></div>
        </div>

        <div class="baris-2">
          <label class="field"><span>Dompet</span><select id="f-dompet"></select></label>
          <label class="field"><span>Tanggal</span><input type="date" id="f-tanggal"></label>
        </div>

        <label class="field">
          <span>Catatan (opsional)</span>
          <input id="f-catatan" maxlength="120" placeholder="cth: makan siang kantor">
        </label>

        <button class="btn-utama besar" id="btn-simpan" type="submit">Simpan</button>
        <button class="btn-hapus hidden" id="btn-hapus" type="button">Hapus transaksi</button>
      </form>
    </div>
  </div>

  <!-- ===== KONFIRMASI HAPUS ===== -->
  <div class="modal" id="modal-konfirmasi">
    <div class="sheet kecil">
      <h2>Hapus transaksi ini?</h2>
      <p class="catatan-kecil">Data akan dihapus dari spreadsheet dan tidak bisa dikembalikan.</p>
      <div class="baris-2">
        <button class="btn-sekunder" data-tutup>Batal</button>
        <button class="btn-bahaya" id="btn-hapus-ya">Ya, hapus</button>
      </div>
    </div>
  </div>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <script src="config.js"></script>
  <script src="app.js"></script>
</body>
</html>
