_.assign(comp, {
registration: () => {
    // Memeriksa apakah bidang adalah 1 atau peranan adalah 4 (admin)
    if (state.login.bidang === 1 || state.login.peranan === 4) {
      // Load semua pasien sekali saat halaman dibuka
      if (!state.allPatients && !state.loading) {
        state.loading = true;
        db.patients.toArray(array => {
          state.allPatients = array;
          state.loading = false;
          m.redraw();
        });
      }

      var keyword = _.lowerCase(state.searchPatientKeyword || '');
      var filteredPatients = (state.allPatients || []).filter(i => {
        if (!keyword) return true;
        var nama = _.lowerCase(_.get(i, 'identitas.nama_lengkap') || '');
        var mr = String(_.get(i, 'identitas.no_mr') || '');
        return _.includes(nama + ' ' + mr, keyword);
      }).sort((a, b) => (a.identitas.tanggal_lahir || 0) - (b.identitas.tanggal_lahir || 0));

      return m('.content', [
        state.login.peranan === 4 && [
          reports.outpatient(),
          reports.igd(),
          reports.inpatient(),
        ],
        m('h1', 'Daftar & Pencarian Pasien'),
        m('.control.is-expanded', m('input.input.is-fullwidth', {
          type: 'text',
          placeholder: 'Cari nama atau No. MR pasien terdaftar...',
          value: state.searchPatientKeyword || '',
          oninput: e => {
            state.searchPatientKeyword = e.target.value;
            m.redraw();
          }
        })),
        m('br'),
        state.loading && m('progress.progress.is-small.is-primary'),
        m('p.help', `* Menampilkan ${filteredPatients.length} pasien (berurut berdasarkan tanggal lahir)`),
        m('.box', m('.table-container', m('table.table.is-striped.is-hoverable',
          m('thead', m('tr',
            ['Kunjungan Terakhir', 'No. MR', 'Nama lengkap', 'Tanggal lahir', 'Tempat lahir', 'Alamat']
            .map(i => m('th', i))
          )),
          m('tbody',
            filteredPatients.length === 0
              ? m('tr', m('td.has-text-centered', { colspan: 6 }, 'Belum ada data pasien yang cocok.'))
              : filteredPatients.map(i => m('tr',
                  {
                    style: { cursor: 'pointer' },
onclick: () => {
                      _.assign(state, {
                        route: 'onePatient',
                        onePatient: i,
                        searchPatients: null,
                        lastRoute: 'registration'
                      });
                      saveActiveContext();
                      window.location.hash = '/onePatient';
                    }
                  },
                  tds([
                    hari(_.get(_.last([...(i.rawatJalan || []), ...(i.emergency || [])]), 'tanggal')),
                    i.identitas.no_mr,
                    i.identitas.nama_lengkap,
                    hari(i.identitas.tanggal_lahir),
                    i.identitas.tempat_lahir,
                    i.identitas.tempat_tinggal
                  ])
                ))
          )
        ))),
m('.button.is-primary',
          {
            onclick: () => {
              _.assign(state, { route: 'newPatient', searchPatients: null });
              window.location.hash = '/newPatient';
            }
          },
          makeIconLabel('user-plus', 'Pasien baru')
        )
      ]);
    } else {
      // --- TAMPILAN WARNING KEREN (JIKA AKSES DITOLAK) ---
      return m('.notification.is-danger.m-6', [
        m('h1.title.has-text-white', 'Akses Ditolak!'),
        m('p', 'Maaf, halaman ini khusus untuk Petugas Pendaftaran & Admin.'),
        m('p.is-size-7', 'Silahkan hubungi administrator jika Anda merasa terjadi kesalahan.'),
m('button.button.is-light.mt-4', {
          onclick: () => goTo('dashboard')
        }, 'Kembali ke Dashboard')
      ]);
    }
  },
  // Fungsi lainnya tetap sama, seperti `newPatient`, `updatePatient`, `poliVisit`, dll.
  newPatient: () => m('.content',
    m('h3', 'Pendaftaran Pasien Baru'),
    m('.buttons',
      m('.button.is-primary',
        {
          'data-tooltip': 'Ambil No. MR terakhir + 1',
          onclick: () => db.patients.toArray(array => [
            state.new_no_mr = array.reduce(
              (acc, inc) => withAs(
                _.get(inc, 'identitas.no_mr'),
                no_mr => no_mr > acc ? no_mr : acc
              ), 0
            ) + 1,
            m.redraw()
          ])
        },
        makeIconLabel('plus', 'Auto No.MR')
      ),
    ),
    m(autoForm({
      id: 'newPatient', schema: schemas.identitas,
      layout: layouts.patientForm,
      confirmMessage: 'Yakin ingin menambahkan pasien BARU?',
      action: doc => withAs(
        {identitas: doc, _id: randomId()}, obj => [
          insertBoth('patients', obj),
          doc.no_antrian && db.queue.toArray(arr => withAs(
            arr.find(i => i.no_antrian === doc.no_antrian),
            obj => updateBoth('queue', obj._id, _.merge(obj, {done: true}))
          )),
          _.assign(state, {route: 'onePatient', onePatient: obj, new_no_mr: null})
        ]
      )
    }))
  ),
  
  updatePatient: () => m('.content',
    m('h3', 'Update identitas pasien'),
    m(autoForm({
      id: 'updatePatient', schema: schemas.identitas,
      layout: layouts.patientForm,
      doc: state.onePatient.identitas,
      action: doc => [
        updateBoth(
          'patients', state.onePatient._id,
          _.assign(state.onePatient, {identitas: doc})
        ), state.route = 'onePatient', m.redraw()
      ]
    }))
  ),

  poliVisit: () => m('.content',
    m('h3', 'Form Pendaftaran Poli'),
    m('.box', m(autoForm({
      id: 'poliVisit', autoReset: true,
      schema: schemas.rawatJalan,
      layout: layouts.poliVisit,
      confirmMessage: 'Yakin untuk mendaftarkan pasien ke klinik?',
      action: doc => db.patients.filter(i =>
        i.rawatJalan && i.rawatJalan.filter(j => ands([
          j.klinik === 1,
          j.tanggal > startOfTheDay(+moment())
        ])).length
      ).toArray(array => [
        updateBoth('patients', state.onePatient._id, _.assign(
          state.onePatient, {rawatJalan: [
            ...(state.onePatient.rawatJalan || []),
            _.merge(doc, {antrian: array.length + 1})
          ]}
        )),
        doc.no_antrian && db.queue.toArray(arr => withAs(
          arr.find(i => i.no_antrian === doc.no_antrian),
          obj => updateBoth('queue', obj._id, _.merge(obj, {done: true}))
        )),
        state.route = 'onePatient',
        m.redraw()
      ])
    })))
  )
});
