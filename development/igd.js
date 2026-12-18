/*global _ comp m db state hari look ands ors lookUser makeModal updateBoth autoForm schemas makePdf makeReport withAs tds moment reports makeIconLabel makeRincianSoapPerawat makeRincianSoapDokter layouts openEMR*/

_.assign(comp, {
  emergency: () => !_.includes([2, 3, 4], state.login.peranan) ?
    m('.notification.is-danger.m-6', [
      m('h1.title.has-text-white', 'Akses Ditolak!'),
      m('p', 'Maaf, laman IGD ini khusus untuk Tenaga Medis (Dokter & Perawat).'),
      m('p.is-size-7', 'Silahkan hubungi administrator jika Anda merasa terjadi kesalahan.'),
      m('button.button.is-light.mt-4', {
        onclick: () => state.route = 'dashboard'
      }, 'Kembali ke Dashboard')
    ])
  : m('.content',
    {onupdate: () => [
      state.loading = true,
      db.patients.toArray(array => [
        state.emergencyList = array.filter(i =>
          i.emergency && i.emergency.filter(j =>
            !j.soapDokter
          ).length > 0
        ),
        state.loading = false, m.redraw()
      ])
    ]},
    m('h3', 'Unit Gawat Darurat'),
    state.loading && m('progress.progress.is-small.is-primary'),
    m('.box', m('.table-container', m('table.table.is-striped.is-fullwidth',
      m('thead', m('tr',
        ['No. MR', 'Nama Pasien', 'Jam Masuk', 'Aksi']
        .map(i => m('th', i))
      )),
      m('tbody',
        state.emergencyList && state.emergencyList
        .sort((a, b) => withAs(
          obj => _.get(_.last(obj.emergency), 'tanggal'),
          lastDate => lastDate(a) - lastDate(b)
        ))
        .map(i => m('tr',
          {onclick: () => [
            _.assign(state, {
              route: 'onePatient', onePatient: i, onePatientTab: 'emergency'
            }),
            m.redraw()
          ]},
          tds([
            i.identitas.no_mr,
            i.identitas.nama_lengkap,
            hari(_.get(_.last(i.emergency), 'tanggal'), true),
            m('button.button.is-info.is-small', {
              onclick: e => {
                e.stopPropagation();
                openEMR(i, 'emergency', _.last(i.emergency), 'emergency');
              }
            }, makeIconLabel('notes-medical', 'EMR'))
          ])
        ))
      )
    )))
  ),

  emergencyHistory: () => m('.content',
    m('.box', m('.table-container', m('table.table',
      m('thead', m('tr',
        ['Tanggal berobat', 'Cara bayar', 'Perawat', 'Dokter']
        .map(i => m('th', i)),
        state.login.peranan === 4 && m('th', 'Hapus')
      )),
      m('tbody',
        (_.get(state, 'onePatient.emergency') || [])
        .map(i => m('tr',
          {onclick: () =>
            state.modalVisit = m('.box',
              m('h4', 'Rincian kunjungan IGD'),
              m('table.table',
                m('tr', m('th', 'Tanggal berobat'), m('td', hari(i.tanggal))),
                m('tr', m('th', 'Cara bayar'), m('td', look('cara_bayar', i.cara_bayar))),
                m('tr', m('th', 'Perawat'), m('td', lookUser(_.get(i, 'soapPerawat.perawat')))),
                m('tr', m('th', 'Dokter'), m('td', lookUser(_.get(i, 'soapDokter.dokter')))),
                makeRincianSoapPerawat(i.soapPerawat),
                makeRincianSoapDokter(i.soapDokter)
              ),
              m('p.buttons',
                ands([
                  state.login.peranan !== 1,
                  ors([
                    state.login.peranan === 2 && !i.soapPerawat,
                    state.login.peranan === 3 && !i.soapDokter,
                  ]),
                  m('.button.is-success',
                    {onclick: () => _.assign(state, {
                      route: 'formSoap', oneRawat: i, modalVisit: null
                    })},
                    makeIconLabel(
                      'user-md',
                      state.login.peranan === 3 ?
                      'Soap Dokter' : 'Soap Perawat'
                    )
                  )
                ]),
                m('.button.is-info',
                  {onclick: () => makePdf.soap(state.onePatient.identitas, i)},
                  makeIconLabel('print', 'Cetak SOAP')
                ),
                m('.button.is-warning',
                  {onclick: () => {
                    state.route = 'formSoap';
                    state.oneRawat = i;
                    state.modalVisit = null;
                    m.redraw();
                  }},
                  'Edit SOAP'
                ),
                // Tombol Buka EMR / CPPT IGD
                m('.button.is-primary', {
                  onclick: e => {
                    e.stopPropagation();
                    openEMR(state.onePatient, 'emergency', i, 'onePatient');
                  }
                }, makeIconLabel('notes-medical', 'Buka EMR')),
                // Tombol Mutasi Langsung ke Rawat Inap
[3, 4].includes(state.login.peranan) &&
                _.get(i, 'soapDokter.keluar') !== 3 &&
                m('.button.is-danger', {
                  onclick: e => {
                    e.stopPropagation();
                    if (!confirm('Mutasikan pasien ini ke Daftar Admisi Rawat Inap?')) return;

                    var updatedPasien = _.cloneDeep(state.onePatient);
                    var target = (updatedPasien.emergency || []).find(j => j.idrawat === i.idrawat);
                    if (target) {
                      if (!target.soapDokter) target.soapDokter = {};
                      target.soapDokter.keluar = 3; // 3 = Inap
                      if (!target.soapDokter.dokter) {
                        target.soapDokter.dokter = _.get(state, 'login._id') || _.get(state, 'login.username');
                      }
                    }

                    // Simpan langsung ke Dexie lokal agar instan terbaca di Rawat Inap
                    db.patients.put(updatedPasien);
                    // Kirim juga sinkronisasi ke server
                    updateBoth('patients', updatedPasien._id, updatedPasien, () => {
                      state.onePatient = updatedPasien;
                      state.admissionList = null;
                      state.modalVisit = null;
                      alert('Pasien berhasil dimutasikan ke Daftar Admisi Rawat Inap!');
                      m.redraw();
                    });
                  }
                }, makeIconLabel('bed', 'Mutasi ke Rawat Inap'))
              )
            )
          },
          tds([
            hari(i.tanggal, true),
            look('cara_bayar', i.cara_bayar),
            lookUser(_.get(i, 'soapPerawat.perawat')),
            lookUser(_.get(i, 'soapDokter.dokter'))
          ]),
          ands([
            state.login.peranan === 4,
            !i.bayar_konsultasi
          ]) && m('td', m('.button.is-danger', {
            onclick: e => [
              e.stopPropagation(),
              confirm('Yakin hapus riwayat IGD?') &&
              updateBoth('patients', state.onePatient._id, _.assign(
                state.onePatient, {emergency:
                  state.onePatient.emergency.filter(j =>
                    j.idrawat !== i.idrawat
                  )
                }
              ))
            ]
          }, makeIconLabel('trash-alt', 'Hapus')))
        ))
      )
    ))),
    state.login.bidang === 1 && m('.button.is-success',
      {onclick: () => state.route = 'igdVisit'},
      makeIconLabel('file-invoice', 'Kunjungi IGD')
    ),
    makeModal('modalVisit')
  ),

  igdVisit: () => m('.content',
    m('h3', 'Form pendaftaran IGD'),
    m('.box', m(autoForm({
      id: 'igdVisit', autoReset: true,
      schema: _.omit(schemas.rawatJalan, 'klinik'),
      layout: layouts.igdVisit,
      confirmMessage: 'Yakin untuk mendaftarkan pasien ke IGD?',
      action: doc => [
        updateBoth('patients', state.onePatient._id, _.assign(
          state.onePatient, {emergency: [
            ...(_.get(state, 'onePatient.emergency') || []), doc
          ]}
        )),
        state.route = 'onePatient',
        m.redraw()
      ]
    })))
  )
})