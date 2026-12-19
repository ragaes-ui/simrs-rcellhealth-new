/*global _ m state beds selects db insertBoth updateBoth deleteBoth makeIconLabel*/

var loadMasterRuanganDB = () => {
  if (typeof db === 'undefined' || !db.references) return;
  db.references.toArray(arr => {
    var ranap = arr.filter(i => i.grup === 'master_ranap');
    var poli = arr.filter(i => i.grup === 'master_poli');

    state.masterRanap = ranap;
    state.masterPoli = poli;

    // Sinkronkan ke beds global
    if (ranap.length && typeof beds !== 'undefined') {
      Object.keys(beds).forEach(k => delete beds[k]);
      ranap.forEach(r => {
        if (!beds[r.kelas]) beds[r.kelas] = { kamar: {} };
        beds[r.kelas].kamar[r.kamar] = +r.jumlah_bed || 1;
      });
    }

    // Sinkronkan ke selects.klinik global
    if (poli.length && typeof selects !== 'undefined') {
      selects.klinik = poli.map((p, idx) => ({
        value: isNaN(+p.kode) ? (idx + 1) : +p.kode,
        label: p.nama
      }));
    }

    m.redraw();
  });
};

// Muat pertama kali saat file diload
loadMasterRuanganDB();

_.assign(comp, {
  masterRuangan: () => {
    var isHisIt = _.get(state, 'login.username') === 'his.it' || +_.get(state, 'login.peranan') === 4;
    if (!isHisIt) {
      return m('.notification.is-danger.is-light', 'Hanya akun his.it yang dapat mengatur ruangan.');
    }

    var ranapRooms = state.masterRanap || [];
    var poliRooms = state.masterPoli || [];

    return m('.content', { oncreate: loadMasterRuanganDB }, [
      m('h3', 'Master Ruangan (Rawat Inap & Poli)'),

      // ================================================================
      // 1. RUANGAN RAWAT INAP
      // ================================================================
      m('.box', [
        m('h4.title.is-5', state.editRanapId ? 'Edit Ruangan Rawat Inap' : 'Tambah Ruangan Rawat Inap'),
        m('.columns.is-multiline', [
          m('.column.is-3', m('.field', [
            m('label.label.is-small', 'Kelas'),
            m('.control', m('input.input.is-small', {
              type: 'text',
              placeholder: 'Contoh: KL 1 / VIP',
              value: _.get(state, 'newRanapRoom.kelas', ''),
              oninput: e => _.set(state, 'newRanapRoom.kelas', e.target.value)
            }))
          ])),
          m('.column.is-4', m('.field', [
            m('label.label.is-small', 'Nama Kamar / Ruangan'),
            m('.control', m('input.input.is-small', {
              type: 'text',
              placeholder: 'Contoh: Melati / Lili',
              value: _.get(state, 'newRanapRoom.kamar', ''),
              oninput: e => _.set(state, 'newRanapRoom.kamar', e.target.value)
            }))
          ])),
          m('.column.is-2', m('.field', [
            m('label.label.is-small', 'Jumlah Bed'),
            m('.control', m('input.input.is-small', {
              type: 'number',
              min: 1,
              value: _.get(state, 'newRanapRoom.jumlah_bed', 1),
              oninput: e => _.set(state, 'newRanapRoom.jumlah_bed', +e.target.value)
            }))
          ])),
          m('.column.is-3', m('.field', [
            m('label.label.is-small', '\u00A0'),
            m('.buttons', [
              m('button.button.is-small', {
                class: state.editRanapId ? 'is-warning' : 'is-primary',
                onclick: () => {
                  var r = state.newRanapRoom || {};
                  if (!r.kelas || !r.kamar) return alert('Kelas dan Nama Kamar wajib diisi!');
                  var item = {
                    grup: 'master_ranap',
                    kelas: r.kelas.trim(),
                    kamar: r.kamar.trim(),
                    jumlah_bed: +r.jumlah_bed || 1
                  };
                  if (state.editRanapId) {
                    updateBoth('references', state.editRanapId, item, () => {
                      state.editRanapId = null;
                      state.newRanapRoom = {};
                      alert('Ruangan Rawat Inap berhasil diperbarui!');
                      loadMasterRuanganDB();
                    });
                  } else {
                    insertBoth('references', item, () => {
                      state.newRanapRoom = {};
                      alert('Ruangan Rawat Inap berhasil disimpan!');
                      loadMasterRuanganDB();
                    });
                  }
                }
              }, makeIconLabel(state.editRanapId ? 'save' : 'plus', state.editRanapId ? 'Simpan' : 'Tambah Ruangan')),
              state.editRanapId && m('button.button.is-small.is-light', {
                onclick: () => {
                  state.editRanapId = null;
                  state.newRanapRoom = {};
                  m.redraw();
                }
              }, 'Batal')
            ])
          ]))
        ]),
        m('table.table.is-narrow.is-fullwidth.is-striped', [
          m('thead', m('tr', [
            m('th', 'Kelas'),
            m('th', 'Nama Kamar'),
            m('th', 'Jumlah Bed'),
            m('th', 'Aksi')
          ])),
          m('tbody', ranapRooms.length === 0
            ? m('tr', m('td.has-text-centered', { colspan: 4 }, 'Belum ada data ruangan rawat inap.'))
            : ranapRooms.map(r =>
                m('tr', [
                  m('td', r.kelas),
                  m('td', r.kamar),
                  m('td', r.jumlah_bed),
                  m('td', m('.buttons', [
                    m('button.button.is-small.is-warning', {
                      onclick: () => {
                        state.editRanapId = r._id;
                        state.newRanapRoom = _.cloneDeep(r);
                        m.redraw();
                      }
                    }, 'Edit'),
                    m('button.button.is-small.is-danger', {
                      onclick: () => {
                        if (!confirm('Hapus ruangan ' + r.kamar + '?')) return;
                        deleteBoth('references', r._id, () => {
                          alert('Ruangan berhasil dihapus!');
                          loadMasterRuanganDB();
                        });
                      }
                    }, 'Hapus')
                  ]))
                ])
              )
          )
        ])
      ]),

      // ================================================================
      // 2. RUANGAN POLI (POLIKLINIK)
      // ================================================================
      m('.box', [
        m('h4.title.is-5', state.editPoliId ? 'Edit Ruangan Poli (Poliklinik)' : 'Tambah Ruangan Poli (Poliklinik)'),
        m('.columns.is-multiline', [
          m('.column.is-5', m('.field', [
            m('label.label.is-small', 'Nama Poli / Ruangan'),
            m('.control', m('input.input.is-small', {
              type: 'text',
              placeholder: 'Contoh: Poli Gigi / Poli Anak',
              value: _.get(state, 'newPoliRoom.nama', ''),
              oninput: e => _.set(state, 'newPoliRoom.nama', e.target.value)
            }))
          ])),
          m('.column.is-4', m('.field', [
            m('label.label.is-small', 'Kode / Keterangan'),
            m('.control', m('input.input.is-small', {
              type: 'text',
              placeholder: 'Contoh: POLI-GIGI',
              value: _.get(state, 'newPoliRoom.kode', ''),
              oninput: e => _.set(state, 'newPoliRoom.kode', e.target.value)
            }))
          ])),
          m('.column.is-3', m('.field', [
            m('label.label.is-small', '\u00A0'),
            m('.buttons', [
              m('button.button.is-small', {
                class: state.editPoliId ? 'is-warning' : 'is-info',
                onclick: () => {
                  var p = state.newPoliRoom || {};
                  if (!p.nama) return alert('Nama Poli wajib diisi!');
                  var item = {
                    grup: 'master_poli',
                    nama: p.nama.trim(),
                    kode: (p.kode || p.nama).trim()
                  };
                  if (state.editPoliId) {
                    updateBoth('references', state.editPoliId, item, () => {
                      state.editPoliId = null;
                      state.newPoliRoom = {};
                      alert('Ruangan Poli berhasil diperbarui!');
                      loadMasterRuanganDB();
                    });
                  } else {
                    insertBoth('references', item, () => {
                      state.newPoliRoom = {};
                      alert('Ruangan Poli berhasil disimpan!');
                      loadMasterRuanganDB();
                    });
                  }
                }
              }, makeIconLabel(state.editPoliId ? 'save' : 'plus', state.editPoliId ? 'Simpan' : 'Tambah Poli')),
              state.editPoliId && m('button.button.is-small.is-light', {
                onclick: () => {
                  state.editPoliId = null;
                  state.newPoliRoom = {};
                  m.redraw();
                }
              }, 'Batal')
            ])
          ]))
        ]),
        m('table.table.is-narrow.is-fullwidth.is-striped', [
          m('thead', m('tr', [
            m('th', 'Nama Poli'),
            m('th', 'Kode'),
            m('th', 'Aksi')
          ])),
          m('tbody', poliRooms.length === 0
            ? m('tr', m('td.has-text-centered', { colspan: 3 }, 'Belum ada data ruangan poli.'))
            : poliRooms.map(p =>
                m('tr', [
                  m('td', p.nama),
                  m('td', p.kode),
                  m('td', m('.buttons', [
                    m('button.button.is-small.is-warning', {
                      onclick: () => {
                        state.editPoliId = p._id;
                        state.newPoliRoom = _.cloneDeep(p);
                        m.redraw();
                      }
                    }, 'Edit'),
                    m('button.button.is-small.is-danger', {
                      onclick: () => {
                        if (!confirm('Hapus poli ' + p.nama + '?')) return;
                        deleteBoth('references', p._id, () => {
                          alert('Poli berhasil dihapus!');
                          loadMasterRuanganDB();
                        });
                      }
                    }, 'Hapus')
                  ]))
                ])
              )
          )
        ])
      ])
    ]);
  }
});