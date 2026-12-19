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
var showToast = (msg, icon, title) => {
  if (typeof Swal === 'undefined') return console.log(msg);

  var text = String(msg || '');
  var detectedIcon = icon || (
    /gagal|error|salah|wajib|mohon|belum|tidak|hapus/i.test(text) ? 'error' :
    /berhasil|sukses|disimpan|ditambahkan|diperbarui|update/i.test(text) ? 'success' :
    'info'
  );

  var colors = {
    error:   { bar: '#ef4444', bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(239, 68, 68, 0.35)', icon: 'fa-times',   title: 'Gagal' },
    success: { bar: '#10b981', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)', icon: 'fa-check',   title: 'Berhasil' },
    warning: { bar: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.35)', icon: 'fa-exclamation', title: 'Perhatian' },
    info:    { bar: '#3b82f6', bg: 'rgba(59, 130, 246, 0.14)', border: 'rgba(59, 130, 246, 0.35)', icon: 'fa-info',    title: 'Informasi' }
  };
  var c = colors[detectedIcon] || colors.info;

  Swal.fire({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    showCloseButton: true,
    timer: 3500,
    timerProgressBar: true,
    background: '#18181b',
    color: '#f4f4f5',
    html: `
      <div style="display:flex;align-items:center;gap:12px;text-align:left;padding:2px 0;">
        <div style="width:36px;height:36px;min-width:36px;border-radius:8px;background:${c.bg};border:1px solid ${c.border};display:flex;align-items:center;justify-content:center;color:${c.bar};font-size:15px;">
          <i class="fas ${c.icon}"></i>
        </div>
        <div style="line-height:1.35;">
          <div style="font-weight:700;font-size:14px;color:#fff;margin-bottom:2px;">${title || c.title}</div>
          <div style="font-size:12.5px;color:#a1a1aa;">${text}</div>
        </div>
      </div>
    `,
    didOpen: (toast) => {
      toast.style.marginTop = '58px'; // supaya tidak ketutup navbar
      toast.style.border = '1px solid #27272a';
      toast.style.borderRadius = '12px';
      toast.style.boxShadow = '0 10px 25px rgba(0,0,0,0.45)';
      toast.style.padding = '10px 14px';
      toast.style.minWidth = '300px';
      var bar = toast.querySelector('.swal2-timer-progress-bar');
      if (bar) bar.style.background = c.bar;
      var close = toast.querySelector('.swal2-close');
      if (close) { close.style.color = '#71717a'; close.style.fontSize = '18px'; }
      toast.addEventListener('mouseenter', Swal.stopTimer);
      toast.addEventListener('mouseleave', Swal.resumeTimer);
    }
  });
};

// Ganti semua alert() bawaan browser di seluruh halaman
window.alert = (msg) => showToast(msg);
// ================================================================
// HASH ROUTING + AUTO RESTORE KONTEKS PASIEN & EMR SAAT REFRESH
// ================================================================
var getHashRoute = () => window.location.hash.replace(/^#\/?/, '').trim();

// Saat pertama kali load, prioritaskan route dari URL hash
var initHashRoute = getHashRoute();
if (initHashRoute) {
  state.route = initHashRoute;
  localStorage.setItem('lastRoute', initHashRoute);
}

// Helper pindah halaman sekaligus update URL hash
var goTo = (routeName) => {
  state.route = routeName;
  localStorage.setItem('lastRoute', routeName);
  window.location.hash = '/' + routeName;
  m.redraw();
};

// Simpan konteks aktif ke sessionStorage (aman per tab, tidak bentrok)
var saveActiveContext = () => {
  try {
    if (state.onePatient && state.onePatient._id) {
      sessionStorage.setItem('simrs_last_patient_id', state.onePatient._id);
    }
    if (state.emrContext && state.emrContext.pasien && state.emrContext.pasien._id) {
      sessionStorage.setItem('simrs_last_emr', JSON.stringify({
        patientId: state.emrContext.pasien._id,
        unit: state.emrContext.unit,
        visitIdx: state.emrContext.visitIdx,
        backRoute: state.emrContext.backRoute
      }));
    }
  } catch (e) {
    console.warn('Gagal simpan konteks:', e);
  }
};

// Pulihkan onePatient & emrContext dari Dexie jika di-refresh
var restoreActiveContext = () => {
  var route = state.route;

  if (route === 'onePatient' && !state.onePatient) {
    var pid = sessionStorage.getItem('simrs_last_patient_id');
    if (pid) {
      db.patients.get(pid).then(p => {
        if (p) {
          state.onePatient = p;
          m.redraw();
        }
      });
    }
  }

  if (route === 'emr' && !state.emrContext) {
    var rawEmr = sessionStorage.getItem('simrs_last_emr');
    if (rawEmr) {
      try {
        var meta = JSON.parse(rawEmr);
        db.patients.get(meta.patientId).then(p => {
          if (p) {
            var visitObj = (p[meta.unit] || [])[meta.visitIdx] || {};
            state.onePatient = p;
            state.emrContext = {
              pasien: p,
              unit: meta.unit,
              visitIdx: meta.visitIdx,
              backRoute: meta.backRoute || 'onePatient'
            };
            state.emrFormPerawat = _.cloneDeep(visitObj.soapPerawat || {});
            state.emrFormDokter = _.cloneDeep(visitObj.soapDokter || {});
            state.emrTab = +_.get(state, 'login.peranan') === 3 ? 'dokter' : 'perawat';
            m.redraw();
          }
        });
      } catch (e) {
        console.warn('Gagal restore EMR:', e);
      }
    }
  }
};

// Jalankan restore saat halaman pertama kali dibuka
setTimeout(restoreActiveContext, 200);

// Sinkronkan saat user klik tombol Back / Forward browser
window.addEventListener('hashchange', () => {
  var nextRoute = getHashRoute() || 'dashboard';
  if (state.route !== nextRoute) {
    state.route = nextRoute;
    localStorage.setItem('lastRoute', nextRoute);
    restoreActiveContext();
    m.redraw();
  }
});
// Otomatis sinkronkan state.route -> URL hash untuk SEMUA halaman
setInterval(() => {
  if (!state.route) return;
  var currentHash = window.location.hash.replace(/^#\/?/, '').trim();
  if (currentHash !== state.route) {
    window.location.hash = '/' + state.route;
    localStorage.setItem('lastRoute', state.route);
    saveActiveContext();
  }
}, 200);