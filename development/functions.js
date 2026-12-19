/*global moment numeral _ m Dexie selects io*/

var withAs = (obj, cb) => cb(obj),
ors = array => array.find(Boolean),
ands = array => array.reduce((a, b) => a && b, true),

randomId = () => [1, 1].map(() =>
  Math.random().toString(36).slice(2)
).join(''),

between = (start, middle, end) => ands([
  start < middle, middle < end
]),

hari = (timestamp, hour) =>
  timestamp && moment(timestamp)
  .format('Do MMMM YYYY'+(hour ? ', hh:mm' : '')),

daysDifference = (start, end) =>
  Math.round((end - start) / (1000 * 60 * 60 * 24)),
  // miliseconds, seconds, minutes, hours

startOfTheDay = timestamp => +moment(
  moment(timestamp).format('YYYY-MM-DD')
),

tomorrow = timestamp => timestamp + 864e5,

rupiah = num => 'Rp '+numeral(num || 0).format('0,0'),

dbCall = (body, action) => io().emit('dbCall', body, action),

insertBoth = (collName, doc, cb) => withAs(
  _.merge(doc, {_id: randomId(), updated: _.now()}),
  obj => dbCall(
    {method: 'insertOne', collection: collName, document: obj},
    res => res && [
      cb && cb(res), db[collName].put(obj),
      io().emit('datachange', collName, doc)
    ]
  )
),

updateBoth = (collName, _id, doc, cb) => withAs(
  _.merge(doc, {_id, updated: _.now()}),
  // pastikan di server terupdate dulu, baru client
  obj => dbCall(
    {method: 'updateOne', collection: collName, document: obj, _id},
    res => res && [
      cb && cb(!!res), db[collName].put(obj),
      io().emit('datachange', collName, doc)
    ]
  )
),

deleteBoth = (collName, _id, cb) => dbCall(
  {method: 'deleteOne', collection: collName, _id},
  res => res && [cb && cb(res), db[collName].delete(_id)]
),

tarifInap = (masuk, keluar, tarif) =>
  (daysDifference(masuk, keluar) || 1) * 1000 * +tarif,

sanitize = string => string.replace(/\;/g, ''),

collNames = ['patients', 'goods', 'references', 'users', 'queue'],

state = {route: localStorage.getItem('lastRoute') || 'dashboard'}, comp = {},

menus = {
  registration: {
    full: 'Pendaftaran', icon: 'address-book',
    children: {
      registration: {full: 'Daftar Pasien', icon: 'users'}, // <-- tambahkan baris ini
      icd: {full: 'Kodifikasi', icon: 'code'},
      queue: {full: 'Antrian', icon: 'stream'},
      queueClinic: {full: 'Antrian Klinik', icon: 'stream'}
    }
  },
  emergency: {full: 'IGD', icon: 'heartbeat'},
  outpatient: {full: 'Rawat Jalan', icon: 'walking'},
  inpatient: {
    full: 'Rawat Inap', icon: 'bed',
    icon: 'procedures', // atau icon yang kamu pakai
    children: {
      inpatient: { full: 'Daftar Pasien Rawat Inap', icon: 'bed' }, // <-- tambahkan baris ini
      beds: {full: 'Daftar Kamar', icon: 'bed'},
      surgery: {full: 'Antrian Bedah', icon: 'procedures'},
      gizi: {full: 'Gizi', icon: 'utensils'}
    }
  },
  cashier: {full: 'Kasir', icon: 'cash-register'},
  storage: {
    full: 'Storage', icon: 'cubes',
    children: {
      transfer: {full: 'Amprah', icon: 'exchange-alt'}
    }
  },
  pharmacy: {full: 'Apotik', icon: 'pills'},
  laboratory: {full: 'Laboratorium', icon: 'flask'},
  radiology: {full: 'Radiologi', icon: 'radiation'},
  management: {
    full: 'Manajemen', icon: 'users',
    children: {
      users: {full: 'Pengguna', icon: 'users'},
      references: {full: 'Referensi', icon: 'file-contract'},
      database: {full: 'Database', icon: 'database'},
      masterRuangan: {full: 'Master Ruangan', icon: 'door-open'} // <-- tambahkan ini
    }
  },
integrasiSystem: {
    full: 'Integrasi System',
    icon: 'cogs',
    children: {
        cekPeserta: {
            full: 'Cek Peserta',
            icon: 'user-check',
            url: 'cek_peserta.html'
        },
        sep: {
            full: 'SEP',
            icon: 'file-medical',
            url: 'sep.html'
        },
        rujukan: {
             full: 'Rujukan',
             icon: 'file-export',
             url: 'rujukan.html'
        },
        rencanakontrol: {
             full: 'Rencana Kontrol',
             icon: 'calendar-check',
             url: 'rencana_kontrol.html'
        },
        antreanpasienbpjs: {
             full: 'Antrean Pasien BPJS',
             icon: 'list-ol',
             url: 'antrean.html'
        },
        ketersediaankamar: {
            full: 'Ketersediaan Kamar',
            icon: 'bed',
            url: 'ketersediaan_kamar.html'
        }
    } // 1. Tutup Children
  }, // 2. Tutup Integrasi System (JANGAN ADA KURUNG LAGI SETELAH INI)

Berkaspasien: { 
    full: 'Berkas Pasien', icon: 'folder-open',
    children: { 
      koding: {
          full: 'Koding', 
          icon: 'user-check',
          url: 'koding.html' // <--- Tambahkan URL file HTML-nya
      },
      rekammedis: {
          full: 'Rekam Medis', 
          icon: 'file-medical',
          url: 'rekammedis.html' // <--- Tambahkan URL file HTML-nya
      },
      daftarpasienpulang: {
          full: 'Daftar Pasien Pulang', 
          icon: 'sign-out-alt',
          url: 'pasien_pulang.html' // <--- Tambahkan URL file HTML-nya
      }
    }
},
eis: {
    full: 'Dashboard EIS',
    icon: 'chart-line', // Gunakan icon grafik
    url: 'eis.js'
    // Tidak perlu children, karena ini satu halaman utuh
},
  gizi: {full: 'Gizi', icon: 'utensils'},
  telemed: {full: 'Telemedic', icon: 'headset'}
},

db = new Dexie('simrs'),

getDifference = name => db[name].toArray(array => dbCall(
  {
    method: 'getDifference', collection: name,
    clientColl: array.map(i =>
      _.pick(i, ['_id', 'updated'])
    )
  },
  res => res && [
    db[name].bulkPut(res),
    _.assign(state, {lastSync: _.now(), loading: false}),
    m.redraw()
  ]
)),

getDifferences = () => collNames.map(getDifference)

db.version(1).stores(collNames.reduce((res, inc) =>
  _.merge(res, {[inc]: '_id'})
, {}))
// ================================================================
// OVERRIDE GLOBAL ALERT() -> SWEETALERT2 TOAST KEREN
// ================================================================
var showToast = (msg, icon) => {
  if (typeof Swal === 'undefined') return console.log(msg);

  // Deteksi otomatis icon berdasarkan kata-kata di pesan
  var text = String(msg || '');
  var detectedIcon = icon || (
    /gagal|error|salah|wajib|mohon|belum|tidak|hapus/i.test(text) ? 'warning' :
    /berhasil|sukses|disimpan|ditambahkan|diperbarui|update/i.test(text) ? 'success' :
    'info'
  );

  Swal.fire({
    toast: true,
    position: 'top-end',
    icon: detectedIcon,
    title: text,
    showConfirmButton: false,
    timer: 2800,
    timerProgressBar: true,
    showClass: {
      popup: 'animate__animated animate__fadeInRight animate__faster'
    },
    hideClass: {
      popup: 'animate__animated animate__fadeOutRight animate__faster'
    },
    didOpen: (toast) => {
      toast.addEventListener('mouseenter', Swal.stopTimer);
      toast.addEventListener('mouseleave', Swal.resumeTimer);
    }
  });
};

// Ganti semua alert() bawaan browser di seluruh halaman
window.alert = (msg) => showToast(msg);