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
      unit: unit, // 'rawatJalan' atau 'rawatInap'
      visitIdx: idx >= 0 ? idx : 0,
      backRoute: backRoute || 'onePatient'
    },
    emrFormPerawat: _.cloneDeep(visitObj.soapPerawat || {}),
    emrFormDokter: _.cloneDeep(visitObj.soapDokter || {}),
    emrCpptForm: {}, // form kosong untuk tambah CPPT baru di Rawat Inap
    emrTab: +_.get(state, 'login.peranan') === 3 ? 'dokter' : 'perawat',
    modalVisit: null,
    modalObservasi: null,
    route: 'emr'
  });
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
    var unitLabel = isRanap ? 'Rawat Inap' : 'Rawat Jalan';
    var cpptTitle = isRanap ? 'CPPT Rawat Inap' : 'CPPT Rawat Jalan';
    var userRole = +_.get(state, 'login.peranan'); // 2: Perawat, 3: Dokter, 4: Admin
    var userId = _.get(state, 'login._id') || _.get(state, 'login.username');
    var kunj = (pasien[ctx.unit] || [])[ctx.visitIdx] || {};

    // Simpan CPPT Rawat Jalan
    var simpanCpptRajal = (bagian) => {
      var updatedPasien = _.cloneDeep(pasien);
      var target = updatedPasien[ctx.unit][ctx.visitIdx];

      if (bagian === 'perawat') {
        target.soapPerawat = _.merge({}, target.soapPerawat, state.emrFormPerawat, {
          perawat: userId,
          waktu: _.now()
        });
      } else {
        target.soapDokter = _.merge({}, target.soapDokter, state.emrFormDokter, {
          dokter: userId,
          waktu: _.now()
        });
      }

      updateBoth('patients', updatedPasien._id, updatedPasien, ok => {
        if (ok) {
          ctx.pasien = updatedPasien;
          state.onePatient = updatedPasien;
          alert('CPPT Rawat Jalan (' + bagian + ') berhasil disimpan!');
          m.redraw();
        }
      });
    };

    // Tambah catatan CPPT baru di Rawat Inap (masuk ke array observasi[])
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
        profesi: isDokter ? 'Dokter' : 'Perawat'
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

      updateBoth('patients', updatedPasien._id, updatedPasien, ok => {
        if (ok) {
          ctx.pasien = updatedPasien;
          state.onePatient = updatedPasien;
          state.emrCpptForm = {};
          alert('CPPT Rawat Inap berhasil ditambahkan!');
          m.redraw();
        }
      });
    };

    return m('.content', [
      // Header
      m('.level', [
        m('.level-left', m('h2.level-item', [
          m('span.icon.mr-2.has-text-primary', m('i.fas.fa-notes-medical')),
          cpptTitle
        ])),
        m('.level-right', m('button.button.is-warning.is-light', {
          onclick: () => {
            state.route = ctx.backRoute;
            m.redraw();
          }
        }, [
          m('span.icon', m('i.fas.fa-arrow-left')),
          m('span', 'Kembali ke ' + unitLabel)
        ]))
      ]),

      // Ringkasan Pasien
      m('.box.has-background-primary-light', [
        m('h3.title.is-4.mb-1', _.get(pasien, 'identitas.nama_lengkap', '-')),
        m('p.subtitle.is-6.mb-0', [
          'No. MR: ', m('strong', _.get(pasien, 'identitas.no_mr', '-')),
          ' | Tgl Lahir: ', hari(_.get(pasien, 'identitas.tanggal_lahir')),
          !isRanap && kunj.tanggal && [' | Tgl Berobat: ', hari(kunj.tanggal, true)],
          !isRanap && kunj.klinik && [' | Poli: ', m('strong', look('klinik', kunj.klinik))],
          isRanap && kunj.tanggal_masuk && [' | Tgl Masuk: ', hari(kunj.tanggal_masuk, true)],
          isRanap && kunj.bed && [
            ' | Kamar: ',
            m('strong', [_.upperCase(kunj.bed.kelas), _.startCase(kunj.bed.kamar), kunj.bed.nomor].join(' / '))
          ]
        ])
      ]),

      // ================================================================
      // A. TAMPILAN CPPT RAWAT JALAN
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

        // Form Perawat Rawat Jalan
        state.emrTab === 'perawat' && m('.box', [
          m('h4.title.is-5', 'Asesmen & CPPT Perawat (Rawat Jalan)'),
          kunj.soapPerawat && m('p.is-size-7.has-text-grey.mb-3',
            'Diisi oleh: ' + (lookUser(_.get(kunj, 'soapPerawat.perawat')) || '-')
          ),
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
            ? m('button.button.is-primary', { onclick: () => simpanCpptRajal('perawat') },
                makeIconLabel('save', 'Simpan CPPT Perawat'))
            : m('.notification.is-light.is-size-7', 'Hanya Perawat atau Admin yang dapat mengubah bagian ini.')
        ]),

        // Form Dokter Rawat Jalan
        state.emrTab === 'dokter' && m('.box', [
          m('h4.title.is-5', 'CPPT Dokter / SOAP (Rawat Jalan)'),
          kunj.soapDokter && m('p.is-size-7.has-text-grey.mb-3',
            'Diisi oleh: ' + (lookUser(_.get(kunj, 'soapDokter.dokter')) || '-')
          ),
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
          [3, 4].includes(userRole)
            ? m('button.button.is-info', { onclick: () => simpanCpptRajal('dokter') },
                makeIconLabel('save', 'Simpan CPPT Dokter'))
            : m('.notification.is-light.is-size-7', 'Hanya Dokter atau Admin yang dapat mengubah bagian ini.')
        ])
      ]),

      // ================================================================
      // B. TAMPILAN CPPT RAWAT INAP
      // ================================================================
      isRanap && m('div', [
        // Form Tambah Catatan CPPT Baru
        [2, 3, 4].includes(userRole) && !kunj.keluar && m('.box', [
          m('h4.title.is-5', [
            'Tambah Catatan CPPT Rawat Inap ',
            m('span.tag.is-info.ml-2', userRole === 3 ? 'Dokter' : userRole === 2 ? 'Perawat' : 'Admin')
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
          m('button.button.is-primary', { onclick: tambahCpptRanap },
            makeIconLabel('plus', 'Simpan CPPT Baru')
          )
        ]),

        // Tabel Riwayat CPPT Rawat Inap
        m('.box', [
          m('h4.title.is-5', 'Riwayat CPPT Rawat Inap'),
          m('.table-container', m('table.table.is-fullwidth.is-striped.is-bordered', [
            m('thead', m('tr', [
              m('th', 'Tanggal & Jam'),
              m('th', 'PPA / Petugas'),
              m('th', 'Hasil Asesmen (SOAP & TTV)'),
              m('th', 'Instruksi')
            ])),
            m('tbody', (() => {
              var obs = (kunj.observasi || []).slice().reverse();
              if (obs.length === 0) {
                return m('tr', m('td.has-text-centered', { colspan: 4 }, 'Belum ada catatan CPPT Rawat Inap.'));
              }
              return obs.map(o => m('tr', [
                m('td', { style: 'white-space: nowrap;' }, hari(o.tanggal, true)),
                m('td', [
                  m('strong', lookUser(o.dokter || o.perawat) || '-'),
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
                m('td', o.instruksi || '-')
              ]));
            })())
          ]))
        ])
      ])
    ]);
  }
});