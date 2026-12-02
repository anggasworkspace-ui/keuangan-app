const PALET = ['#e86b92', '#f4a7bf', '#d7a979', '#b58fa6', '#7fb69a', '#f2c4d4', '#8d6a80', '#ffd6e0', '#c9a0b8'];

const state = {
  kunci: localStorage.getItem('kunci') || '',
  data: [],
  siap: false,
  view: 'beranda',
  periode: 'bulan',
  mulai: '',
  selesai: '',
  jenis: 'pengeluaran',
  kategoriPilih: '',
  editId: null,
  cari: '',
  filterKategori: '',
  filterMulai: '',
  filterSampai: '',
  charts: {}
};

/* ---------- Utilitas ---------- */
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
const rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const shortRp = n => n >= 1e6
  ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'
  : n >= 1e3 ? Math.round(n / 1e3) + ' rb' : String(n);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sum = arr => arr.reduce((s, t) => s + t.nominal, 0);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ikonKat = (nama, tipe = 'pengeluaran') => (CONFIG.KATEGORI[tipe].find(k => k.nama === nama) || { ikon: '🏷️' }).ikon;
const fmtTgl = (s, opsi) => parseIso(s).toLocaleDateString('id-ID', opsi);
const fmtDate = d => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

/* ---------- Periode ---------- */
function getRentang() {
  const hari = new Date(); hari.setHours(0, 0, 0, 0);
  const y = hari.getFullYear(), m = hari.getMonth();
  let a, b;

  if (state.periode === 'hari') { a = b = hari; }
  else if (state.periode === 'minggu') { a = addDays(hari, -((hari.getDay() + 6) % 7)); b = addDays(a, 6); }
  else if (state.periode === 'bulan') { a = new Date(y, m, 1); b = new Date(y, m + 1, 0); }
  else { a = parseIso(state.mulai); b = parseIso(state.selesai); }

  const lama = Math.round((b - a) / 864e5) + 1;
  // Hari yang sudah berjalan (untuk rata-rata harian, supaya hari mendatang tidak ikut dihitung)
  const berjalan = Math.max(1, Math.min(lama, Math.round((hari - a) / 864e5) + 1));

  let pa, pb;
  if (state.periode === 'bulan') { pa = new Date(y, m - 1, 1); pb = new Date(y, m, 0); }
  else { pb = addDays(a, -1); pa = addDays(a, -lama); }

  return { a, b, lama, berjalan, pa, pb };
}

function labelRentang(r) {
  return state.periode === 'hari' ? fmtDate(r.a) : `${fmtDate(r.a)} – ${fmtDate(r.b)}`;
}

const dalamRentang = (list, a, b) => list.filter(t => t.tanggal >= iso(a) && t.tanggal <= iso(b));

function kelompokKategori(list) {
  const m = {};
  list.forEach(t => { m[t.kategori] = (m[t.kategori] || 0) + t.nominal; });
  return Object.entries(m).map(([nama, total]) => ({ nama, total })).sort((a, b) => b.total - a.total);
}

/* ---------- Komunikasi dengan backend ---------- */
let jumlahMuat = 0;
function mulaiMuat() { jumlahMuat++; document.body.classList.add('memuat'); }
function selesaiMuat() {
  jumlahMuat = Math.max(0, jumlahMuat - 1);
  if (!jumlahMuat) document.body.classList.remove('memuat');
}

async function api(action, data) {
  if (CONFIG.API_URL.includes('GANTI')) throw new Error('Atur API_URL di config.js terlebih dahulu');
  mulaiMuat();
  try {
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // menghindari preflight CORS
      body: JSON.stringify({ token: state.kunci, action, data })
    });
    const hasil = await res.json();
    if (!hasil.ok) {
      const err = new Error(hasil.pesan || 'Terjadi kesalahan');
      err.kunciSalah = /kunci/i.test(err.message);
      throw err;
    }
    return hasil.data;
  } catch (err) {
    if (err instanceof TypeError) throw new Error('Tidak bisa terhubung. Cek koneksi internetmu.');
    throw err;
  } finally {
    selesaiMuat();
  }
}

async function muatData() {
  try {
    state.data = await api('list');
    renderSemua();
  } catch (err) {
    if (err.kunciSalah) {
      keluar();
      toast('Kunci akses tidak cocok. Silakan masuk ulang.', 'gagal');
    } else {
      toast(err.message, 'gagal');
    }
  }
}

/* ---------- Layar kunci ---------- */
function tampilLayar(nama) {
  $('#layar-kunci').classList.toggle('hidden', nama !== 'kunci');
  $('#layar-app').classList.toggle('hidden', nama !== 'app');
}

async function masuk() {
  const kunci = $('#input-kunci').value.trim();
  if (!kunci) return toast('Kunci akses belum diisi', 'gagal');

  const lama = state.kunci;
  state.kunci = kunci;
  try {
    state.data = await api('list');
    localStorage.setItem('kunci', kunci);
    tampilLayar('app');
    tampilView('beranda');
    renderSemua();
  } catch (err) {
    state.kunci = lama;
    toast(err.message, 'gagal');
  }
}

function keluar() {
  localStorage.removeItem('kunci');
  state.kunci = '';
  state.data = [];
  state.siap = false;
  Object.keys(state.charts).forEach(hapusChart);
  $('#input-kunci').value = '';
  tampilLayar('kunci');
}

async function gantiKunci() {
  const baru = $('#kunci-baru').value.trim();
  if (!baru) return toast('Kunci baru belum diisi', 'gagal');

  const lama = state.kunci;
  state.kunci = baru;
  try {
    state.data = await api('list');
    localStorage.setItem('kunci', baru);
    $('#kunci-baru').value = '';
    renderSemua();
    toast('Kunci akses diperbarui ✓', 'ok');
  } catch (err) {
    state.kunci = lama;
    toast(err.message, 'gagal');
  }
}

/* ---------- Navigasi view ---------- */
function tampilView(nama) {
  state.view = nama;
  $$('.view').forEach(v => v.classList.toggle('aktif', v.id === 'view-' + nama));
  $$('.nav-item').forEach(n => n.classList.toggle('aktif', n.dataset.view === nama));
  $('#filter-bar').classList.toggle('hidden', nama !== 'beranda' && nama !== 'grafik');
  renderAktif();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderSemua() {
  state.siap = true;
  renderFilterKategori();
  renderAktif();
}

function renderAktif() {
  if (state.view === 'beranda') renderBeranda();
  if (state.view === 'grafik') renderGrafik();
  if (state.view === 'riwayat') renderRiwayat();
}

/* ---------- Komponen tampilan ---------- */
function kosongHTML(pesan) {
  return `<div class="kosong"><div class="emoji">🌷</div><p>${pesan}</p>
    <button class="btn-sekunder" data-aksi="tambah">＋ Tambah transaksi</button></div>`;
}

function skeletonHTML() {
  return '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
}

function itemHTML(t) {
  const masuk = t.tipe === 'pemasukan';
  const detail = [t.dompet, t.catatan].filter(Boolean).map(esc).join(' · ');
  return `<button class="item" data-id="${esc(t.id)}">
    <span class="ikon-kat">${ikonKat(t.kategori, t.tipe)}</span>
    <span class="item-info"><strong>${esc(t.kategori)}</strong><small>${detail}</small></span>
    <span class="nominal ${masuk ? 'masuk' : 'keluar'}">${masuk ? '+' : '−'} ${rp(t.nominal)}</span>
  </button>`;
}

/* ---------- Beranda ---------- */
function renderBeranda() {
  const r = getRentang();
  $('#label-periode').textContent = labelRentang(r);

  if (!state.siap) {
    $('#daftar-terbaru').innerHTML = skeletonHTML();
    return;
  }

  const ini = dalamRentang(state.data, r.a, r.b);
  const lalu = dalamRentang(state.data, r.pa, r.pb);
  const masuk = sum(ini.filter(t => t.tipe === 'pemasukan'));
  const keluar = sum(ini.filter(t => t.tipe === 'pengeluaran'));
  const keluarLalu = sum(lalu.filter(t => t.tipe === 'pengeluaran'));

  $('#saldo-bersih').textContent = rp(masuk - keluar);
  $('#total-masuk').textContent = rp(masuk);
  $('#total-keluar').textContent = rp(keluar);

  const top = kelompokKategori(ini.filter(t => t.tipe === 'pengeluaran'))[0];
  const rata = keluar / r.berjalan;

  let banding = { nilai: '—', sub: 'Belum ada data pembanding', kelas: '' };
  if (keluarLalu > 0) {
    const pct = Math.round((keluar - keluarLalu) / keluarLalu * 100);
    banding = {
      nilai: `${pct > 0 ? '▲' : pct < 0 ? '▼' : '•'} ${Math.abs(pct)}%`,
      sub: pct > 0 ? 'Pengeluaran lebih tinggi' : pct < 0 ? 'Pengeluaran lebih hemat' : 'Sama seperti sebelumnya',
      kelas: pct > 0 ? 'naik' : 'turun'
    };
  }

  $('#insight').innerHTML = [
    {
      judul: 'Kategori terbesar',
      nilai: top ? `${ikonKat(top.nama)} ${esc(top.nama)}` : '—',
      sub: top ? `${rp(top.total)} · ${Math.round(top.total / keluar * 100)}%` : 'Belum ada pengeluaran'
    },
    { judul: 'Rata-rata harian', nilai: rp(rata), sub: 'Pengeluaran per hari' },
    { judul: 'vs periode lalu', nilai: banding.nilai, sub: banding.sub, kelas: banding.kelas }
  ].map(i => `<div class="kartu-insight ${i.kelas || ''}">
      <small>${i.judul}</small><strong>${i.nilai}</strong><span>${i.sub}</span>
    </div>`).join('');

  const terbaru = [...ini].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 5);
  $('#daftar-terbaru').innerHTML = terbaru.length
    ? terbaru.map(itemHTML).join('')
    : kosongHTML('Belum ada catatan di periode ini');
}

/* ---------- Grafik ---------- */
function hapusChart(kunci) {
  if (state.charts[kunci]) {
    state.charts[kunci].destroy();
    delete state.charts[kunci];
  }
}

function buatChart(kunci, idCanvas, cfg) {
  hapusChart(kunci);
  state.charts[kunci] = new Chart($('#' + idCanvas), cfg);
}

function opsiSumbu() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, padding: 14 } },
      tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${rp(c.raw)}` } }
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: v => shortRp(v) }, grid: { color: '#f6e4eb' } },
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }
    }
  };
}

// Harian jika rentang ≤ 62 hari, bulanan jika lebih panjang
function tren(list, r) {
  const harian = r.lama <= 62;
  const kunci = s => (harian ? s : s.slice(0, 7));
  const wadah = {};
  for (let d = new Date(r.a); d <= r.b; d = addDays(d, 1)) wadah[kunci(iso(d))] = { masuk: 0, keluar: 0 };
  list.forEach(t => {
    const k = kunci(t.tanggal);
    if (wadah[k]) wadah[k][t.tipe === 'pemasukan' ? 'masuk' : 'keluar'] += t.nominal;
  });
  const keys = Object.keys(wadah);
  return {
    labels: keys.map(k => harian
      ? fmtTgl(k, { day: 'numeric', month: 'short' })
      : fmtTgl(k + '-01', { month: 'short', year: '2-digit' })),
    masuk: keys.map(k => wadah[k].masuk),
    keluar: keys.map(k => wadah[k].keluar)
  };
}

function renderGrafik() {
  const r = getRentang();
  const ini = dalamRentang(state.data, r.a, r.b);
  const kosong = ini.length === 0;
  $('#grafik-kosong').classList.toggle('hidden', !kosong);
  $('#grafik-isi').classList.toggle('hidden', kosong);
  if (kosong || !window.Chart) return;

  const keluarList = ini.filter(t => t.tipe === 'pengeluaran');
  const masuk = sum(ini.filter(t => t.tipe === 'pemasukan'));
  const keluar = sum(keluarList);
  const kat = kelompokKategori(keluarList);

  $('#wadah-kategori').classList.toggle('hidden', !kat.length);
  $('#teks-kategori-kosong').classList.toggle('hidden', kat.length > 0);
  if (kat.length) {
    buatChart('kategori', 'chart-kategori', {
      type: 'doughnut',
      data: {
        labels: kat.map(k => k.nama),
        datasets: [{ data: kat.map(k => k.total), backgroundColor: PALET, borderWidth: 0 }]
      },
      options: {
        cutout: '64%',
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, padding: 14 } },
          tooltip: { callbacks: { label: c => ` ${c.label}: ${rp(c.raw)}` } }
        }
      }
    });
  } else {
    hapusChart('kategori');
  }

  const deret = tren(ini, r);
  buatChart('tren', 'chart-tren', {
    type: 'line',
    data: {
      labels: deret.labels,
      datasets: [
        { label: 'Pemasukan', data: deret.masuk, borderColor: '#7fb69a', backgroundColor: 'rgba(127,182,154,.15)', fill: true, tension: .35, pointRadius: 0 },
        { label: 'Pengeluaran', data: deret.keluar, borderColor: '#e86b92', backgroundColor: 'rgba(232,107,146,.12)', fill: true, tension: .35, pointRadius: 0 }
      ]
    },
    options: opsiSumbu()
  });

  buatChart('banding', 'chart-banding', {
    type: 'bar',
    data: {
      labels: ['Pemasukan', 'Pengeluaran'],
      datasets: [{ label: 'Total', data: [masuk, keluar], backgroundColor: ['#7fb69a', '#e86b92'], borderRadius: 10, maxBarThickness: 64 }]
    },
    options: {
      ...opsiSumbu(),
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${rp(c.raw)}` } } }
    }
  });
}

/* ---------- Riwayat ---------- */
function renderFilterKategori() {
  const semua = [...new Set(state.data.map(t => t.kategori))].sort();
  const sel = $('#filter-kategori');
  sel.innerHTML = '<option value="">Semua kategori</option>' +
    semua.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('');
  sel.value = state.filterKategori;
  state.filterKategori = sel.value;
}

function renderRiwayat() {
  const q = state.cari.trim().toLowerCase();
  const list = state.data
    .filter(t => !state.filterKategori || t.kategori === state.filterKategori)
    .filter(t => !state.filterMulai || t.tanggal >= state.filterMulai)
    .filter(t => !state.filterSampai || t.tanggal <= state.filterSampai)
    .filter(t => !q || `${t.kategori} ${t.catatan} ${t.dompet} ${t.nominal}`.toLowerCase().includes(q))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  if (!list.length) {
    $('#daftar-riwayat').innerHTML = !state.siap
      ? skeletonHTML()
      : kosongHTML(state.data.length ? 'Tidak ada transaksi yang cocok dengan filter' : 'Belum ada catatan. Yuk mulai catat!');
    return;
  }

  const grup = {};
  list.forEach(t => { (grup[t.tanggal] ||= []).push(t); });

  $('#daftar-riwayat').innerHTML = Object.entries(grup).map(([tgl, items]) => {
    const net = sum(items.filter(t => t.tipe === 'pemasukan')) - sum(items.filter(t => t.tipe === 'pengeluaran'));
    return `<div class="grup-tgl">
      <div class="grup-head">
        <span>${fmtTgl(tgl, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
        <span class="${net < 0 ? 'keluar' : 'masuk'}">${net < 0 ? '−' : '+'}${rp(Math.abs(net))}</span>
      </div>
      ${items.map(itemHTML).join('')}
    </div>`;
  }).join('');
}

/* ---------- Form tambah / edit ---------- */
function bukaModal(sel) { $(sel).classList.add('buka'); }
function tutupModal(sel) {
  $(sel).classList.remove('buka');
  if (sel === '#modal-form') state.editId = null;
}

function setKategori(nama) {
  state.kategoriPilih = nama;
  $$('#f-kategori .chip').forEach(c => c.classList.toggle('aktif', c.dataset.nama === nama));
}

function setJenis(j) {
  state.jenis = j;
  $$('[data-jenis]').forEach(b => b.classList.toggle('aktif', b.dataset.jenis === j));
  $('#f-kategori').innerHTML = CONFIG.KATEGORI[j]
    .map(k => `<button type="button" class="chip" data-nama="${esc(k.nama)}">${k.ikon} ${esc(k.nama)}</button>`)
    .join('');
  setKategori(CONFIG.KATEGORI[j].some(k => k.nama === state.kategoriPilih) ? state.kategoriPilih : '');
}

function bukaForm(tx = null) {
  state.editId = tx ? tx.id : null;
  $('#judul-form').textContent = tx ? 'Edit transaksi' : 'Tambah transaksi';
  $('#btn-hapus').classList.toggle('hidden', !tx);
  $('#err-nominal').textContent = '';

  const jenis = tx ? tx.tipe : 'pengeluaran';
  // Kategori terakhir yang dipakai diingat, supaya input makin cepat
  state.kategoriPilih = tx ? tx.kategori : (localStorage.getItem('kat-' + jenis) || '');
  setJenis(jenis);

  $('#f-nominal').value = tx ? Math.round(tx.nominal).toLocaleString('id-ID') : '';
  $('#f-tanggal').value = tx ? tx.tanggal : iso(new Date());
  $('#f-catatan').value = tx ? tx.catatan : '';
  $('#f-dompet').value = tx ? tx.dompet : (localStorage.getItem('dompet-terakhir') || CONFIG.DOMPET[0]);

  bukaModal('#modal-form');
  if (!tx) setTimeout(() => $('#f-nominal').focus(), 300);
}

async function simpanForm(e) {
  e.preventDefault();
  const nominal = Number($('#f-nominal').value.replace(/\D/g, '')) || 0;
  if (nominal <= 0) {
    $('#err-nominal').textContent = 'Nominal wajib diisi dan harus lebih dari 0';
    $('#f-nominal').focus();
    return;
  }
  if (!state.kategoriPilih) return toast('Pilih kategori dulu ya', 'gagal');
  const tanggal = $('#f-tanggal').value;
  if (!tanggal) return toast('Tanggal belum diisi', 'gagal');

  const payload = {
    tipe: state.jenis,
    nominal,
    kategori: state.kategoriPilih,
    dompet: $('#f-dompet').value,
    tanggal,
    catatan: $('#f-catatan').value.trim()
  };

  const tombol = $('#btn-simpan');
  tombol.disabled = true;
  tombol.textContent = 'Menyimpan…';
  try {
    const sukses = state.editId ? 'Perubahan tersimpan ✓' : 'Tersimpan ✓';
    if (state.editId) await api('update', { ...payload, id: state.editId });
    else await api('add', payload);

    localStorage.setItem('kat-' + state.jenis, state.kategoriPilih);
    localStorage.setItem('dompet-terakhir', payload.dompet);
    tutupModal('#modal-form');
    toast(sukses, 'ok');
    await muatData();
  } catch (err) {
    toast('Gagal menyimpan: ' + err.message, 'gagal');
  } finally {
    tombol.disabled = false;
    tombol.textContent = 'Simpan';
  }
}

async function hapusTx() {
  const id = state.editId;
  if (!id) return;
  try {
    await api('delete', { id });
    tutupModal('#modal-konfirmasi');
    tutupModal('#modal-form');
    toast('Transaksi dihapus', 'ok');
    await muatData();
  } catch (err) {
    toast('Gagal menghapus: ' + err.message, 'gagal');
  }
}

/* ---------- Notifikasi ---------- */
let timerToast;
function toast(pesan, jenis = 'ok') {
  const el = $('#toast');
  el.textContent = pesan;
  el.className = `toast tampil ${jenis}`;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => el.classList.remove('tampil'), 2600);
}

/* ---------- Event ---------- */
function bindEvents() {
  $('#btn-masuk').addEventListener('click', masuk);
  $('#input-kunci').addEventListener('keydown', e => { if (e.key === 'Enter') masuk(); });
  $('#btn-refresh').addEventListener('click', muatData);
  $('#fab').addEventListener('click', () => bukaForm());
  $('#btn-ganti-kunci').addEventListener('click', gantiKunci);
  $('#btn-keluar').addEventListener('click', keluar);

  $$('.nav-item').forEach(b => b.addEventListener('click', () => tampilView(b.dataset.view)));

  // Filter periode
  $('#filter-bar').addEventListener('click', e => {
    const b = e.target.closest('[data-periode]');
    if (!b) return;
    state.periode = b.dataset.periode;
    $$('[data-periode]').forEach(x => x.classList.toggle('aktif', x === b));
    $('#rentang-custom').classList.toggle('hidden', state.periode !== 'custom');
    renderAktif();
  });

  const updateCustom = () => {
    let a = $('#custom-mulai').value, b = $('#custom-selesai').value;
    if (!a || !b) return;
    if (a > b) [a, b] = [b, a];
    state.mulai = a;
    state.selesai = b;
    renderAktif();
  };
  $('#custom-mulai').addEventListener('change', updateCustom);
  $('#custom-selesai').addEventListener('change', updateCustom);

  // Riwayat: pencarian & filter
  $('#cari').addEventListener('input', e => { state.cari = e.target.value; renderRiwayat(); });
  $('#filter-kategori').addEventListener('change', e => { state.filterKategori = e.target.value; renderRiwayat(); });
  $('#filter-mulai').addEventListener('change', e => { state.filterMulai = e.target.value; renderRiwayat(); });
  $('#filter-sampai').addEventListener('change', e => { state.filterSampai = e.target.value; renderRiwayat(); });

  // Form
  $$('[data-jenis]').forEach(b => b.addEventListener('click', () => {
    state.kategoriPilih = localStorage.getItem('kat-' + b.dataset.jenis) || '';
    setJenis(b.dataset.jenis);
  }));
  $('#f-kategori').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (c) setKategori(c.dataset.nama);
  });
  $('#f-nominal').addEventListener('input', e => {
    const digit = e.target.value.replace(/\D/g, '').slice(0, 12);
    e.target.value = digit ? Number(digit).toLocaleString('id-ID') : '';
    $('#err-nominal').textContent = '';
  });
  $('#form-tx').addEventListener('submit', simpanForm);
  $('#btn-hapus').addEventListener('click', () => bukaModal('#modal-konfirmasi'));
  $('#btn-hapus-ya').addEventListener('click', hapusTx);

  // Tutup modal lewat tombol atau klik latar belakang
  document.addEventListener('click', e => {
    const tutup = e.target.closest('[data-tutup]');
    if (tutup) return tutupModal('#' + tutup.closest('.modal').id);
    if (e.target.classList.contains('modal')) tutupModal('#' + e.target.id);
  });

  // Buka edit dari daftar, atau tombol tambah dari layar kosong
  document.addEventListener('click', e => {
    const item = e.target.closest('.item[data-id]');
    if (item) return bukaForm(state.data.find(t => t.id === item.dataset.id));
    if (e.target.closest('[data-aksi="tambah"]')) bukaForm();
  });
}

/* ---------- Mulai ---------- */
function init() {
  const hari = new Date();
  $('#tanggal-hari-ini').textContent = hari.toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  state.mulai = iso(new Date(hari.getFullYear(), hari.getMonth(), 1));
  state.selesai = iso(hari);
  $('#custom-mulai').value = state.mulai;
  $('#custom-selesai').value = state.selesai;

  $('#f-dompet').innerHTML = CONFIG.DOMPET.map(d => `<option>${esc(d)}</option>`).join('');

  bindEvents();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

  if (state.kunci) {
    tampilLayar('app');
    tampilView('beranda');
    muatData();
  } else {
    tampilLayar('kunci');
  }
}

init();