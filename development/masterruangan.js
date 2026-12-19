// Taruh di PALING ATAS masterruangan.js (di luar _.assign(comp, ...))
(function initMasterRuanganGlobal() {
  try {
    var savedRanap = JSON.parse(localStorage.getItem('simrs_ranap_rooms') || 'null');
    if (savedRanap && savedRanap.length && typeof beds !== 'undefined') {
      Object.keys(beds).forEach(k => delete beds[k]);
      savedRanap.forEach(r => {
        if (!beds[r.kelas]) beds[r.kelas] = { kamar: {} };
        beds[r.kelas].kamar[r.kamar] = +r.jumlah_bed || 1;
      });
    }

    var savedPoli = JSON.parse(localStorage.getItem('simrs_poli_rooms') || 'null');
    if (savedPoli && savedPoli.length && typeof selects !== 'undefined') {
      selects.klinik = savedPoli.map((p, idx) => ({
        value: isNaN(+p.kode) ? (idx + 1) : +p.kode,
        label: p.nama
      }));
    }
  } catch (e) {
    console.error('Gagal load master ruangan:', e);
  }
})();
_.assign(comp, {
  masterRuangan: () => {
    var isHisIt = _.get(state, 'login.username') === 'his.it' || +_.get(state, 'login.peranan') === 4;
    if (!isHisIt) {
      return m('.notification.is-danger.is-light', 'Hanya akun his.it yang dapat mengatur ruangan.');
    }

    // 1. Inisialisasi data ruangan Ranap dari beds bawaan jika localStorage masih kosong
    var ranapRooms = JSON.parse(localStorage.getItem('simrs_ranap_rooms') || 'null');
    if (!ranapRooms) {
      ranapRooms = [];
      if (typeof beds !== 'undefined') {
        _.forEach(beds, (val, kelas) => {
          _.forEach(val.kamar || {}, (jml, kamar) => {
            ranapRooms.push({
              kelas: kelas,
              kamar: kamar,
              jumlah_bed: Array.isArray(jml) ? jml.length : (+jml || 1)
            });
          });
        });
      }
      localStorage.setItem('simrs_ranap_rooms', JSON.stringify(ranapRooms));
    }

    // 2. Inisialisasi data ruangan Poli dari selects.klinik bawaan jika localStorage masih kosong
    var poliRooms = JSON.parse(localStorage.getItem('simrs_poli_rooms') || 'null');
    if (!poliRooms) {
      poliRooms = [];
      if (typeof selects !== 'undefined' && Array.isArray(selects.klinik)) {
        selects.klinik.forEach(k => {
          poliRooms.push({
            nama: k.label || k.nama || k,
            kode: String(k.value || k.label || k)
          });
        });
      }
      localStorage.setItem('simrs_poli_rooms', JSON.stringify(poliRooms));
    }

    // Helper: sinkronkan perubahan ke objek beds global
    var syncBeds = (list) => {
      if (typeof beds === 'undefined') return;
      Object.keys(beds).forEach(k => delete beds[k]);
      list.forEach(r => {
        if (!beds[r.kelas]) beds[r.kelas] = { kamar: {} };
        beds[r.kelas].kamar[r.kamar] = +r.jumlah_bed || 1;
      });
    };

    // Helper: sinkronkan perubahan ke selects.klinik global
    var syncPoli = (list) => {
      if (typeof selects === 'undefined') return;
      selects.klinik = list.map((p, idx) => ({
        value: isNaN(+p.kode) ? (idx + 1) : +p.kode,
        label: p.nama
      }));
    };

    return m('.content', [
      m('h3', 'Master Ruangan (Rawat Inap & Poli)'),

      // ================================================================
      // 1. RUANGAN RAWAT INAP
      // ================================================================
      m('.box', [
        m('h4.title.is-5', state.editRanapIdx != null ? 'Edit Ruangan Rawat Inap' : 'Tambah Ruangan Rawat Inap'),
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
                class: state.editRanapIdx != null ? 'is-warning' : 'is-primary',
                onclick: () => {
                  var r = state.newRanapRoom || {};
                  if (!r.kelas || !r.kamar) return alert('Kelas dan Nama Kamar wajib diisi!');
                  var item = {
                    kelas: r.kelas.trim(),
                    kamar: r.kamar.trim(),
                    jumlah_bed: +r.jumlah_bed || 1
                  };
                  if (state.editRanapIdx != null) {
                    ranapRooms[state.editRanapIdx] = item;
                    state.editRanapIdx = null;
                  } else {
                    ranapRooms.push(item);
                  }
                  localStorage.setItem('simrs_ranap_rooms', JSON.stringify(ranapRooms));
                  syncBeds(ranapRooms);
                  state.newRanapRoom = {};
                  alert('Ruangan Rawat Inap berhasil disimpan!');
                  m.redraw();
                }
              }, makeIconLabel(state.editRanapIdx != null ? 'save' : 'plus', state.editRanapIdx != null ? 'Simpan' : 'Tambah Ruangan')),
              state.editRanapIdx != null && m('button.button.is-small.is-light', {
                onclick: () => {
                  state.editRanapIdx = null;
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
            : ranapRooms.map((r, idx) =>
                m('tr', [
                  m('td', r.kelas),
                  m('td', r.kamar),
                  m('td', r.jumlah_bed),
                  m('td', m('.buttons', [
                    m('button.button.is-small.is-warning', {
                      onclick: () => {
                        state.editRanapIdx = idx;
                        state.newRanapRoom = _.cloneDeep(r);
                        m.redraw();
                      }
                    }, 'Edit'),
                    m('button.button.is-small.is-danger', {
                      onclick: () => {
                        if (!confirm('Hapus ruangan ' + r.kamar + '?')) return;
                        ranapRooms.splice(idx, 1);
                        localStorage.setItem('simrs_ranap_rooms', JSON.stringify(ranapRooms));
                        syncBeds(ranapRooms);
                        m.redraw();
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
        m('h4.title.is-5', state.editPoliIdx != null ? 'Edit Ruangan Poli (Poliklinik)' : 'Tambah Ruangan Poli (Poliklinik)'),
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
                class: state.editPoliIdx != null ? 'is-warning' : 'is-info',
                onclick: () => {
                  var p = state.newPoliRoom || {};
                  if (!p.nama) return alert('Nama Poli wajib diisi!');
                  var item = {
                    nama: p.nama.trim(),
                    kode: (p.kode || p.nama).trim()
                  };
                  if (state.editPoliIdx != null) {
                    poliRooms[state.editPoliIdx] = item;
                    state.editPoliIdx = null;
                  } else {
                    poliRooms.push(item);
                  }
                  localStorage.setItem('simrs_poli_rooms', JSON.stringify(poliRooms));
                  syncPoli(poliRooms);
                  state.newPoliRoom = {};
                  alert('Ruangan Poli berhasil disimpan!');
                  m.redraw();
                }
              }, makeIconLabel(state.editPoliIdx != null ? 'save' : 'plus', state.editPoliIdx != null ? 'Simpan' : 'Tambah Poli')),
              state.editPoliIdx != null && m('button.button.is-small.is-light', {
                onclick: () => {
                  state.editPoliIdx = null;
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
            : poliRooms.map((p, idx) =>
                m('tr', [
                  m('td', p.nama),
                  m('td', p.kode),
                  m('td', m('.buttons', [
                    m('button.button.is-small.is-warning', {
                      onclick: () => {
                        state.editPoliIdx = idx;
                        state.newPoliRoom = _.cloneDeep(p);
                        m.redraw();
                      }
                    }, 'Edit'),
                    m('button.button.is-small.is-danger', {
                      onclick: () => {
                        if (!confirm('Hapus poli ' + p.nama + '?')) return;
                        poliRooms.splice(idx, 1);
                        localStorage.setItem('simrs_poli_rooms', JSON.stringify(poliRooms));
                        syncPoli(poliRooms);
                        m.redraw();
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