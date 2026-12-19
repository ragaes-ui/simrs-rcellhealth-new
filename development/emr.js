/*global _ comp m state db hari look lookUser makeIconLabel updateBoth randomId*/

var openEMR = (pasien, unit, visitObj, backRoute) => {
  var list = pasien[unit] || [];
  var idx = list.findIndex(v =>
    (visitObj.idinap && v.idinap === visitObj.idinap) ||
    (visitObj.idrawat && v.idrawat === visitObj.idrawat)
  );

  _.assign(state, {
    emrContext: {
      pasien: pasien,
      unit: unit, // 'rawatJalan', 'emergency', atau 'rawatInap'
      visitIdx: idx >= 0 ? idx : 0,
      backRoute: backRoute || 'onePatient'
    },
    emrFormPerawat: _.cloneDeep(visitObj.soapPerawat || {}),
    emrFormDokter: _.cloneDeep(visitObj.soapDokter || {}),
    emrCpptForm: {},
    emrEditId: null,
    emrTab: +_.get(state, 'login.peranan') === 3 ? 'dokter' : 'perawat',
    modalVisit: null,
    modalObservasi: null,
    route: 'emr'
  });
  // <-- TARUH DI SINI:
  saveActiveContext();
  window.location.hash = '/emr';
  m.redraw();
};

_.assign(comp, {
  emr: () => {
    var ctx = state.emrContext;
    if (!ctx || !ctx.pasien) {
      return m('.notification.is-warning', [
        'Belum ada pasien yang dipilih. ',
        m('button.button.is-small.ml-2', {
          onclick: () => { state.route = 'dashboard'; m.redraw(); }
        }, 'Kembali')
      ]);
    }

    var pasien = ctx.pasien;
    var isRanap = ctx.unit === 'rawatInap';
    var isIgd = ctx.unit === 'emergency';
    var unitLabel = isRanap ? 'Rawat Inap' : isIgd ? 'IGD' : 'Rawat Jalan';
    var cpptTitle = 'CPPT ' + unitLabel;

    var userRole = +_.get(state, 'login.peranan'); // 2: Perawat, 3: Dokter, 4: Admin
    var userId = _.get(state, 'login._id') || _.get(state, 'login.username');
    var userNama = _.get(state, 'login.nama') || lookUser(userId) || '-';
    var userProfesi = userRole === 3 ? 'Dokter' : userRole === 2 ? 'Perawat' : 'Admin';
    var kunj = (pasien[ctx.unit] || [])[ctx.visitIdx] || {};

    var getNamaPenginput = (obj) =>
      (obj && (obj.nama_penginput || lookUser(obj.dokter || obj.perawat))) || '-';

    // 1. Simpan / Edit CPPT Utama Rawat Jalan & IGD (Tanggal, Jam & Penginput TERKUNCI)
// 1. Simpan / Edit CPPT Rawat Jalan & IGD (Update PERSIS baris yang diklik, jam & penginput TERKUNCI)
    var simpanCpptRajal = (bagian) => {
      var updatedPasien = _.cloneDeep(pasien);
      var target = updatedPasien[ctx.unit][ctx.visitIdx];
      var now = _.now();
      var form = bagian === 'perawat' ? (state.emrFormPerawat || {}) : (state.emrFormDokter || {});

      if (state.emrEditId && state.emrEditId !== 'MAIN') {
        // Update baris tambahan di cpptList sesuai idcppt yang diklik
        target.cpptList = (target.cpptList || []).map(c =>
          c.idcppt === state.emrEditId
            ? _.assign({}, c, _.omit(form, ['idcppt', 'waktu', 'profesi', 'nama_penginput', 'dokter', 'perawat']))
            : c
        );
      } else if (bagian === 'perawat') {
        // Update CPPT Utama Perawat
        var oldP = target.soapPerawat || {};
        target.soapPerawat = _.merge({}, oldP, form, {
          perawat: oldP.perawat || userId,
          nama_penginput: oldP.nama_penginput || userNama,
          profesi: 'Perawat',
          waktu: oldP.waktu || now
        });
      } else {
        // Update CPPT Utama Dokter
        var oldD = target.soapDokter || {};
        target.soapDokter = _.merge({}, oldD, form, {
          dokter: oldD.dokter || userId,
          nama_penginput: oldD.nama_penginput || userNama,
          profesi: 'Dokter',
          waktu: oldD.waktu || now
        });
      }

      db.patients.put(updatedPasien).then(() => {
        updateBoth('patients', updatedPasien._id, updatedPasien);
        ctx.pasien = updatedPasien;
        state.onePatient = updatedPasien;
        state.emrEditId = null;
        alert('Perubahan CPPT berhasil disimpan!');
        m.redraw();
      });
    };

    // 2. Tambah Catatan CPPT Baru di Rawat Jalan / IGD (tidak menimpa yang lama)
    var tambahCpptRajal = (bagian) => {
      var isPerawat = bagian === 'perawat';
      var form = isPerawat ? (state.emrFormPerawat || {}) : (state.emrFormDokter || {});
      var entry = _.cloneDeep(form);
      entry.idcppt = randomId();
      entry.waktu = _.now();
      entry.profesi = isPerawat ? 'Perawat' : 'Dokter';
      entry.nama_penginput = userNama;
      if (isPerawat) {
        entry.perawat = userId;
      } else {
        entry.dokter = userId;
      }

      var updatedPasien = _.cloneDeep(pasien);
      var target = updatedPasien[ctx.unit][ctx.visitIdx];
      if (!target.cpptList) target.cpptList = [];
      target.cpptList.push(entry);

      db.patients.put(updatedPasien).then(() => {
        updateBoth('patients', updatedPasien._id, updatedPasien);
        ctx.pasien = updatedPasien;
        state.onePatient = updatedPasien;
        if (isPerawat) state.emrFormPerawat = {};
        else state.emrFormDokter = {};
        alert('Catatan CPPT baru berhasil ditambahkan!');
        m.redraw();
      });
    };

    // 3. Tambah catatan CPPT baru di Rawat Inap (masuk ke array observasi[])
    var tambahCpptRanap = () => {
      var f = state.emrCpptForm || {};
      if (!f.anamnesa && !f.pemeriksaan && !f.diagnosa && !f.tindakan) {
        alert('Mohon isi minimal salah satu kolom SOAP terlebih dahulu.');
        return;
      }

      var isDokter = userRole === 3;
      var entry = {
        idcppt: randomId(),
        tanggal: _.now(),
        tekanan_darah: f.tekanan_darah || '',
        nadi: f.nadi || '',
        suhu: f.suhu || '',
        pernapasan: f.pernapasan || '',
        anamnesa: f.anamnesa || '',
        pemeriksaan: f.pemeriksaan || '',
        diagnosa: f.diagnosa || '',
        tindakan: f.tindakan || '',
        instruksi: f.instruksi || '',
        profesi: userProfesi,
        nama_penginput: userNama
      };
      if (isDokter) {
        entry.dokter = userId;
      } else {
        entry.perawat = userId;
      }

      var updatedPasien = _.cloneDeep(pasien);
      var target = updatedPasien[ctx.unit][ctx.visitIdx];
      if (!target.observasi) target.observasi = [];
      target.observasi.push(entry);

      db.patients.put(updatedPasien).then(() => {
        updateBoth('patients', updatedPasien._id, updatedPasien);
        ctx.pasien = updatedPasien;
        state.onePatient = updatedPasien;
        state.emrCpptForm = {};
        alert('CPPT Rawat Inap berhasil ditambahkan!');
        m.redraw();
      });
    };

    // 4. Simpan hasil Edit baris CPPT Rawat Inap (Tanggal, Jam & Penginput TERKUNCI)
    var simpanEditCpptRanap = () => {
      var updatedPasien = _.cloneDeep(pasien);
      var target = updatedPasien[ctx.unit][ctx.visitIdx];
      var f = state.emrCpptForm || {};

      target.observasi = (target.observasi || []).map(o =>
        o.idcppt === state.emrEditId
          ? _.assign({}, o, {
              tekanan_darah: f.tekanan_darah || '',
              nadi: f.nadi || '',
              suhu: f.suhu || '',
              pernapasan: f.pernapasan || '',
              anamnesa: f.anamnesa || '',
              pemeriksaan: f.pemeriksaan || '',
              diagnosa: f.diagnosa || '',
              tindakan: f.tindakan || '',
              instruksi: f.instruksi || ''
            })
          : o
      );

      db.patients.put(updatedPasien).then(() => {
        updateBoth('patients', updatedPasien._id, updatedPasien);
        ctx.pasien = updatedPasien;
        state.onePatient = updatedPasien;
        state.emrCpptForm = {};
        state.emrEditId = null;
        alert('Perubahan CPPT berhasil disimpan!');
        m.redraw();
      });
    };

    // Kumpulkan riwayat CPPT Rawat Jalan / IGD urut ke bawah
var riwayatRajal = [];
    if (!isRanap) {
      if (kunj.soapPerawat) {
        riwayatRajal.push({
          idcppt: 'MAIN',
          profesi: 'Perawat',
          nama: getNamaPenginput(kunj.soapPerawat),
          waktu: kunj.soapPerawat.waktu || kunj.tanggal,
          data: kunj.soapPerawat
        });
      }
      if (kunj.soapDokter) {
        riwayatRajal.push({
          idcppt: 'MAIN',
          profesi: 'Dokter',
          nama: getNamaPenginput(kunj.soapDokter),
          waktu: kunj.soapDokter.waktu || kunj.tanggal,
          data: kunj.soapDokter
        });
      }
      (kunj.cpptList || []).forEach(c => {
        riwayatRajal.push({
          idcppt: c.idcppt,
          profesi: c.profesi || (c.dokter ? 'Dokter' : 'Perawat'),
          nama: getNamaPenginput(c),
          waktu: c.waktu || c.tanggal,
          data: c
        });
      });
      riwayatRajal.sort((a, b) => (a.waktu || 0) - (b.waktu || 0));
    }

    return m('.content', [
      // Header
      m('.level', [
        m('.level-left', m('h2.level-item', [
          m('span.icon.mr-2.has-text-primary', m('i.fas.fa-notes-medical')),
          cpptTitle
        ])),
        m('.level-right', m('button.button.is-warning.is-light', {
          onclick: () => { state.route = ctx.backRoute; m.redraw(); }
        }, [
          m('span.icon', m('i.fas.fa-arrow-left')),
          m('span', 'Kembali ke ' + unitLabel)
        ]))
      ]),

      // Info Pasien + Info User Login
// Info Pasien + Info User Login
      m('.box.has-background-primary-light', [
        m('div', { style: { fontSize: '1.35rem', fontWeight: '700', marginBottom: '0.35rem', lineHeight: '1.2' } },
          _.get(pasien, 'identitas.nama_lengkap', '-')
        ),
        m('p.is-size-6.mb-2', { style: { marginTop: 0 } }, [
          'No. MR: ', m('strong', _.get(pasien, 'identitas.no_mr', '-')),
          ' | Tgl Lahir: ', hari(_.get(pasien, 'identitas.tanggal_lahir')),
          !isRanap && kunj.tanggal && [' | Tgl Berobat: ', hari(kunj.tanggal, true)],
          !isRanap && kunj.klinik && [' | Poli: ', m('strong', look('klinik', kunj.klinik))],
          isRanap && kunj.tanggal_masuk && [' | Tgl Masuk: ', hari(kunj.tanggal_masuk, true)],
          isRanap && kunj.bed && [
            ' | Kamar: ',
            m('strong', [_.upperCase(kunj.bed.kelas), _.startCase(kunj.bed.kamar), kunj.bed.nomor].join(' / '))
          ]
        ]),
        m('p.is-size-7.has-text-dark.mb-0', [
          'Input sebagai: ',
          m('strong', userNama),
          ' ',
          m('span.tag.is-small.ml-1', {
            class: userRole === 3 ? 'is-info' : userRole === 2 ? 'is-success' : 'is-dark'
          }, userProfesi)
        ])
      ]),

      // ================================================================
      // A. CPPT RAWAT JALAN / IGD
      // ================================================================
      !isRanap && m('div', [
        m('.tabs.is-boxed', m('ul', { style: 'margin-left: 0;' }, [
          m('li', { class: state.emrTab === 'perawat' && 'is-active' },
            m('a', { onclick: () => { state.emrTab = 'perawat'; m.redraw(); } },
              makeIconLabel('user-nurse', 'CPPT Perawat')
            )
          ),
          m('li', { class: state.emrTab === 'dokter' && 'is-active' },
            m('a', { onclick: () => { state.emrTab = 'dokter'; m.redraw(); } },
              makeIconLabel('user-md', 'CPPT Dokter (SOAP)')
            )
          )
        ])),

        // Form Perawat
        state.emrTab === 'perawat' && m('.box', [
          m('h4.title.is-5', 'Input CPPT Perawat (' + unitLabel + ')'),
          m('.columns.is-multiline', [
            ['tekanan_darah', 'Tekanan Darah (mmHg)', '120/80'],
            ['nadi', 'Nadi (x/menit)', '80'],
            ['suhu', 'Suhu (°C)', '36.5'],
            ['pernapasan', 'RR (x/menit)', '20']
          ].map(f => m('.column.is-3', m('.field', [
            m('label.label', f[1]),
            m('.control', m('input.input', {
              type: 'text',
              placeholder: f[2],
              value: state.emrFormPerawat[f[0]] || '',
              disabled: ![2, 4].includes(userRole),
              oninput: e => { state.emrFormPerawat[f[0]] = e.target.value; }
            }))
          ])))),
          m('.field', [
            m('label.label', 'Keluhan / Catatan Keperawatan'),
            m('.control', m('textarea.textarea', {
              rows: 3,
              value: state.emrFormPerawat.keluhan || '',
              disabled: ![2, 4].includes(userRole),
              oninput: e => { state.emrFormPerawat.keluhan = e.target.value; }
            }))
          ]),
          [2, 4].includes(userRole)
            ? m('.buttons', [
                m('button.button.is-info', { onclick: () => simpanCpptRajal('perawat') },
                  makeIconLabel('save', 'Simpan / Update CPPT Utama')),
                m('button.button.is-primary', { onclick: () => tambahCpptRajal('perawat') },
                  makeIconLabel('plus', 'Tambah CPPT Baru'))
              ])
            : m('.notification.is-light.is-size-7', 'Hanya Perawat atau Admin yang dapat mengubah bagian ini.')
        ]),

        // Form Dokter
        state.emrTab === 'dokter' && m('.box', [
          m('h4.title.is-5', 'Input CPPT Dokter / SOAP (' + unitLabel + ')'),
          [
            ['anamnesa', 'S - Subjective (Anamnesa)'],
            ['pemeriksaan', 'O - Objective (Pemeriksaan Fisik)'],
            ['diagnosa', 'A - Assessment (Diagnosa)'],
            ['tindakan', 'P - Plan (Terapi / Tindak Lanjut)']
          ].map(f => m('.field', [
            m('label.label', f[1]),
            m('.control', m('textarea.textarea', {
              rows: 2,
              value: state.emrFormDokter[f[0]] || '',
              disabled: ![3, 4].includes(userRole),
              oninput: e => { state.emrFormDokter[f[0]] = e.target.value; }
            }))
          ])),
          m('.field', [
            m('label.label', 'Tindak Lanjut / Status Keluar'),
            m('.control', m('.select.is-fullwidth', m('select', {
              disabled: ![3, 4].includes(userRole),
              value: state.emrFormDokter.keluar || 1,
              onchange: e => { state.emrFormDokter.keluar = +e.target.value; }
            }, [
              m('option', { value: 1 }, 'Pulang'),
              m('option', { value: 2 }, 'Konsultasikan ke Poli Lain'),
              m('option', { value: 3 }, 'Mutasi ke Rawat Inap')
            ])))
          ]),
          [3, 4].includes(userRole)
            ? m('.buttons', [
                m('button.button.is-info', { onclick: () => simpanCpptRajal('dokter') },
                  makeIconLabel('save', 'Simpan / Update CPPT Utama')),
                m('button.button.is-primary', { onclick: () => tambahCpptRajal('dokter') },
                  makeIconLabel('plus', 'Tambah CPPT Baru'))
              ])
            : m('.notification.is-light.is-size-7', 'Hanya Dokter atau Admin yang dapat mengubah bagian ini.')
        ]),

        // Riwayat CPPT Rawat Jalan / IGD ke bawah
        m('.box', [
          m('h4.title.is-5', 'Riwayat CPPT ' + unitLabel),
          m('.table-container', m('table.table.is-fullwidth.is-striped.is-bordered', [
            m('thead', m('tr', [
              m('th', 'Tanggal & Jam'),
              m('th', 'Diinput Oleh'),
              m('th', 'Hasil Asesmen (TTV / SOAP)'),
              m('th', 'Aksi')
            ])),
            m('tbody', riwayatRajal.length === 0
              ? m('tr', m('td.has-text-centered', { colspan: 4 }, 'Belum ada catatan CPPT.'))
              : riwayatRajal.map(r => m('tr', [
                  m('td', { style: 'white-space: nowrap;' }, r.waktu ? hari(r.waktu, true) : '-'),
                  m('td', [
                    m('strong', r.nama),
                    m('br'),
                    m('span.tag.is-small', {
                      class: r.profesi === 'Dokter' ? 'is-info' : 'is-success'
                    }, r.profesi)
                  ]),
                  m('td', r.profesi === 'Perawat' ? [
                    m('p.is-size-7.mb-1', [
                      m('strong', 'TTV: '),
                      'TD: ' + (r.data.tekanan_darah || '-') +
                      ' | N: ' + (r.data.nadi || '-') +
                      ' | S: ' + (r.data.suhu || '-') +
                      ' | RR: ' + (r.data.pernapasan || '-')
                    ]),
                    m('p.mb-0', [m('strong', 'Keluhan: '), r.data.keluhan || '-'])
                  ] : [
                    m('p.mb-1', [m('strong', 'S: '), r.data.anamnesa || '-']),
                    m('p.mb-1', [m('strong', 'O: '), r.data.pemeriksaan || '-']),
                    m('p.mb-1', [m('strong', 'A: '), r.data.diagnosa || '-']),
                    m('p.mb-0', [m('strong', 'P: '), r.data.tindakan || '-'])
                  ]),
m('td', m('button.button.is-small.is-warning', {
                    onclick: () => {
                      state.emrEditId = r.idcppt; // <-- kunci baris mana yang sedang diedit
                      if (r.profesi === 'Perawat') {
                        state.emrTab = 'perawat';
                        state.emrFormPerawat = _.cloneDeep(r.data);
                      } else {
                        state.emrTab = 'dokter';
                        state.emrFormDokter = _.cloneDeep(r.data);
                      }
                      window.scrollTo(0, 0);
                      m.redraw();
                    }
                  }, makeIconLabel('edit', 'Edit')))
                ]))
            )
          ]))
        ])
      ]),

      // ================================================================
      // B. CPPT RAWAT INAP
      // ================================================================
      isRanap && m('div', [
        [2, 3, 4].includes(userRole) && !kunj.keluar && m('.box', [
          m('h4.title.is-5', [
            state.emrEditId ? 'Edit Catatan CPPT Rawat Inap ' : 'Tambah Catatan CPPT Rawat Inap ',
            m('span.tag.is-small.ml-2', {
              class: userRole === 3 ? 'is-info' : userRole === 2 ? 'is-success' : 'is-dark'
            }, userProfesi)
          ]),
          m('.columns.is-multiline', [
            ['tekanan_darah', 'TD (mmHg)', '120/80'],
            ['nadi', 'Nadi (x/mnt)', '80'],
            ['suhu', 'Suhu (°C)', '36.5'],
            ['pernapasan', 'RR (x/mnt)', '20']
          ].map(f => m('.column.is-3', m('.field', [
            m('label.label.is-small', f[1]),
            m('.control', m('input.input.is-small', {
              type: 'text',
              placeholder: f[2],
              value: (state.emrCpptForm && state.emrCpptForm[f[0]]) || '',
              oninput: e => { state.emrCpptForm[f[0]] = e.target.value; }
            }))
          ])))),
          m('.columns.is-multiline', [
            ['anamnesa', 'S - Subjective (Keluhan / Anamnesa)'],
            ['pemeriksaan', 'O - Objective (Pemeriksaan Fisik / TTV)'],
            ['diagnosa', 'A - Assessment (Diagnosa / Masalah)'],
            ['tindakan', 'P - Plan (Terapi / Tindakan)']
          ].map(f => m('.column.is-6', m('.field', [
            m('label.label.is-small', f[1]),
            m('.control', m('textarea.textarea.is-small', {
              rows: 2,
              value: (state.emrCpptForm && state.emrCpptForm[f[0]]) || '',
              oninput: e => { state.emrCpptForm[f[0]] = e.target.value; }
            }))
          ])))),
          m('.field', [
            m('label.label.is-small', 'Instruksi Tenaga Kesehatan / PPA'),
            m('.control', m('input.input.is-small', {
              type: 'text',
              placeholder: 'Instruksi lanjutan (opsional)',
              value: (state.emrCpptForm && state.emrCpptForm.instruksi) || '',
              oninput: e => { state.emrCpptForm.instruksi = e.target.value; }
            }))
          ]),
          state.emrEditId
            ? m('.buttons', [
                m('button.button.is-warning', { onclick: simpanEditCpptRanap },
                  makeIconLabel('save', 'Simpan Perubahan')),
                m('button.button.is-light', {
                  onclick: () => { state.emrEditId = null; state.emrCpptForm = {}; m.redraw(); }
                }, 'Batal')
              ])
            : m('button.button.is-primary', { onclick: tambahCpptRanap },
                makeIconLabel('plus', 'Simpan CPPT Baru')
              )
        ]),

        // Tabel Riwayat CPPT Rawat Inap berurutan ke bawah
        m('.box', [
          m('h4.title.is-5', 'Riwayat CPPT Rawat Inap'),
          m('.table-container', m('table.table.is-fullwidth.is-striped.is-bordered', [
            m('thead', m('tr', [
              m('th', 'Tanggal & Jam'),
              m('th', 'Diinput Oleh'),
              m('th', 'Hasil Asesmen (SOAP & TTV)'),
              m('th', 'Instruksi'),
              m('th', 'Aksi')
            ])),
            m('tbody', (() => {
              var obs = (kunj.observasi || []).slice().reverse();
              if (obs.length === 0) {
                return m('tr', m('td.has-text-centered', { colspan: 5 }, 'Belum ada catatan CPPT Rawat Inap.'));
              }
              return obs.map(o => m('tr', [
                m('td', { style: 'white-space: nowrap;' }, o.tanggal ? hari(o.tanggal, true) : '-'),
                m('td', [
                  m('strong', getNamaPenginput(o)),
                  m('br'),
                  m('span.tag.is-small', {
                    class: o.dokter ? 'is-info' : 'is-success'
                  }, o.profesi || (o.dokter ? 'Dokter' : 'Perawat'))
                ]),
                m('td', [
                  (o.tekanan_darah || o.nadi || o.suhu || o.pernapasan) && m('p.is-size-7.mb-1', [
                    m('strong', 'TTV: '),
                    'TD: ' + (o.tekanan_darah || '-') +
                    ' | N: ' + (o.nadi || '-') +
                    ' | S: ' + (o.suhu || '-') +
                    ' | RR: ' + (o.pernapasan || '-')
                  ]),
                  m('p.mb-1', [m('strong', 'S: '), o.anamnesa || '-']),
                  m('p.mb-1', [m('strong', 'O: '), o.pemeriksaan || '-']),
                  m('p.mb-1', [m('strong', 'A: '), o.diagnosa || '-']),
                  m('p.mb-0', [m('strong', 'P: '), o.tindakan || '-'])
                ]),
                m('td', o.instruksi || '-'),
                m('td', m('button.button.is-small.is-warning', {
                  onclick: () => {
                    state.emrEditId = o.idcppt;
                    state.emrCpptForm = _.cloneDeep(o);
                    window.scrollTo(0, 0);
                    m.redraw();
                  }
                }, makeIconLabel('edit', 'Edit')))
              ]));
            })())
          ]))
        ])
      ])
    ]);
  }
});