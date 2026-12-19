/*global _ comp m state menus look collNames db gapi dbCall withAs io autoForm schemas moment getDifferences betaMenus ors ands selects randomColor makeIconLabel defaultTheme*/

var topMenus = _.omit(menus, ['gizi', 'telemed'])
// ====================================================================
// 1. LOGIKA PENDAFTARAN HALAMAN IFRAME (ANAK MENU)
//    (Bagian ini membuat halaman: Cek Peserta, Koding, SEP, dll)
// ====================================================================

// --- Logic Anak Menu: Integrasi System ---
if (menus.integrasiSystem && menus.integrasiSystem.children) {
    _.assign(comp, _.mapValues(menus.integrasiSystem.children, (item) => 
        () => {
            var userRole = +_.get(state, 'login.peranan');
            if (![4, 1].includes(userRole)) { // Role: Admin & Manajemen
                return m('.notification.is-danger.m-6', [
                    m('h1.title', 'Akses Ditolak!'),
                    m('p', 'Role Anda (' + userRole + ') tidak memiliki izin.'),
                    m('button.button.is-light.mt-4', {onclick: () => state.route = 'dashboard'}, 'Kembali ke Dashboard')
                ]);
            }
            return m('.box', {style: 'min-height: 85vh; padding: 0; overflow: hidden;'}, [
                item.url ? m('iframe', {
                    src: item.url,
                    style: { width: '100%', height: '100%', border: 'none', display: 'block' }
                }) : m('.notification.is-warning.m-4', 'URL file belum disetting di functions.js')
            ]);
        }
    ));
}

// --- Logic Anak Menu: Berkas Pasien ---
if (menus.Berkaspasien && menus.Berkaspasien.children) {
    _.assign(comp, _.mapValues(menus.Berkaspasien.children, (item) => 
        () => {
            var userRole = +_.get(state, 'login.peranan');
            if (![4, 1].includes(userRole)) { // Role: Admin & Rekam Medis
                return m('.notification.is-danger.m-6', [
                    m('h1.title.has-text-white', 'Akses Ditolak!'),
                    m('p', 'Maaf, menu ini khusus untuk Petugas Rekam Medis & Admin.'),
                    m('button.button.is-light.mt-4', {onclick: () => state.route = 'dashboard'}, 'Kembali ke Dashboard')
                ]);
            }
            return m('.box', {style: 'min-height: 85vh; padding: 0; overflow: hidden;'}, [
                item.url ? m('iframe', {
                    src: item.url,
                    style: { width: '100%', height: '100%', border: 'none', display: 'block' }
                }) : m('.notification.is-info.m-6', [
                    m('h3.title', 'Halaman Sedang Disiapkan'),
                    m('p', 'File HTML belum dihubungkan di functions.js')
                ])
            ]);
        }
    ));
}

// ====================================================================
// 2. DEFINISI TAMPILAN UTAMA (MENU & DASHBOARD)
// ====================================================================

_.assign(comp, {

    // --- A. MENU INTEGRASI SYSTEM (Tampilan Kotak Biru) ---
    integrasiSystem: () => m('.content',
        m('.level', [
            m('.level-left', m('h2.level-item', [
                m('span.icon.mr-2.has-text-primary', m('i.fas.fa-cogs')), 
                'Menu Integrasi System'
            ])),
            m('.level-right', m('button.button.is-warning.is-light', {
                onclick: () => state.route = 'dashboard'
            }, [m('span.icon', m('i.fas.fa-arrow-left')), m('span', 'Kembali')]))
        ]),
        m('.box', {style: 'background-color: #f9f9f9; border-top: 3px solid #00d1b2;'},
            m('.columns.is-multiline', 
                _.map(menus.integrasiSystem.children, (val, key) => 
                    m('.column.is-4', m('.card', {
                        style: 'cursor: pointer; transition: transform 0.2s;',
                        onmouseover: function() { this.style.transform = 'scale(1.05)'; },
                        onmouseout: function() { this.style.transform = 'scale(1)'; },
                        onclick: () => { state.route = key; m.redraw(); }
                    }, m('.card-content.has-text-centered', [
                        m('span.icon.is-large.has-text-primary.mb-3', m('i.fas.fa-3x.fa-' + val.icon)),
                        m('h4.title.is-5', val.full),
                        m('p.subtitle.is-7', 'Klik untuk membuka')
                    ])))
                )
            )
        )
    ),

    // --- B. MENU BERKAS PASIEN (Tampilan Kotak Hijau - INI YANG ANDA CARI) ---
    Berkaspasien: () => m('.content',
        m('.level', [
            m('.level-left', m('h2.level-item', [
                m('span.icon.mr-2.has-text-success', m('i.fas.fa-folder-open')), 
                'Menu Berkas Pasien'
            ])),
            m('.level-right', m('button.button.is-warning.is-light', {
                onclick: () => state.route = 'dashboard'
            }, [m('span.icon', m('i.fas.fa-arrow-left')), m('span', 'Kembali')]))
        ]),
        m('.box', {style: 'background-color: #f9f9f9; border-top: 3px solid #23d160;'},
            m('.columns.is-multiline', 
                _.map(menus.Berkaspasien.children, (val, key) => 
                    m('.column.is-4', m('.card', {
                        style: 'cursor: pointer; transition: transform 0.2s;',
                        onmouseover: function() { this.style.transform = 'scale(1.05)'; },
                        onmouseout: function() { this.style.transform = 'scale(1)'; },
                        onclick: () => { state.route = key; m.redraw(); }
                    }, m('.card-content.has-text-centered', [
                        m('span.icon.is-large.has-text-success.mb-3', m('i.fas.fa-3x.fa-' + val.icon)),
                        m('h4.title.is-5', val.full),
                        m('p.subtitle.is-7', 'Kelola Data Rekam Medis')
                    ])))
                )
            )
        )
    ),
navbar: () => m('div', [
    // 1. TOP BAR TIPIS & BERSIH
    m('nav.navbar.is-primary.is-fixed-top', {
      style: { boxShadow: '0 2px 10px rgba(0,0,0,0.1)', padding: '0 12px' }
    }, [
      // KIRI: Tombol Garis Tiga (Hamburger) + Judul
      m('.navbar-brand', { style: { display: 'flex', alignItems: 'center', width: '100%' } }, [
        m('a.navbar-item', {
          onclick: () => { state.drawerOpen = !state.drawerOpen; m.redraw(); },
          title: 'Buka Menu',
          style: { borderRadius: '8px', marginRight: '6px' }
        }, m('span.icon', m('i.fas.fa-bars.fa-lg'))),

m('a.navbar-item', {
          onclick: () => { state.route = 'dashboard'; state.drawerOpen = false; m.redraw(); },
          style: { fontWeight: '700', letterSpacing: '0.5px', whiteSpace: 'nowrap' }
        }, [
          m('span.is-hidden-mobile', 'SIMRS.RCELLHEALTH + (DEV)'),
          m('span.is-hidden-tablet', 'SIMRS')
        ]),

        // KANAN: Nama User & Logout (Selalu Kelihatan, Gak Perlu Zoom Out)
// KANAN: Nama User & Logout (Aman untuk Desktop & HP)
        state.login && m('div', {
          style: {
            marginLeft: 'auto',
            position: 'relative',
            display: 'flex',
            alignItems: 'center'
          }
        }, [
          // Tombol Nama User
          m('a.navbar-item', {
            onclick: e => {
              e.stopPropagation();
              state.profileMenuOpen = !state.profileMenuOpen;
              m.redraw();
            },
            style: {
              color: '#fff',
              fontWeight: '600',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }
          }, [
            m('span', { style: { maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis' } },
              _.get(state.login, 'nama')
            ),
            m('i.fas.fa-chevron-down', { style: { fontSize: '0.75rem' } })
          ]),

          // Dropdown Melayang (Selalu Rapi di Bawah & Rata Kanan)
          state.profileMenuOpen && m('div', {
            style: {
              position: 'absolute',
              top: '100%',
              right: '0',
              minWidth: '220px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
              zIndex: 1002,
              padding: '6px 0',
              marginTop: '4px'
            }
          }, [
            m('a.navbar-item', { style: { color: '#cbd5e1' } },
              makeIconLabel('user-tag', 'Peranan: ' + look('peranan', _.get(state.login, 'peranan')))
            ),
            m('a.navbar-item', { style: { color: '#cbd5e1' } },
              makeIconLabel('shapes', 'Bidang: ' + look('bidang', _.get(state.login, 'bidang')))
            ),
            m('a.navbar-item', { style: { color: '#cbd5e1' } },
              makeIconLabel('clinic-medical', 'Poliklinik: ' + look('klinik', _.get(state.login, 'poliklinik')))
            ),
            m('hr.dropdown-divider', { style: { backgroundColor: '#334155' } }),
            m('a.navbar-item', {
              style: { color: '#cbd5e1' },
              href: 'mailto:052707296@ecampus.ut.ac.id?subject=Bantuan SIMRS RCELLHEALTH',
              target: '_blank'
            }, makeIconLabel('question-circle', 'Bantuan')),
            m('a.navbar-item.has-text-danger', {
              onclick: () => {
                _.assign(state, {
                  login: null, route: 'login', loading: false,
                  drawerOpen: false, profileMenuOpen: false,
                  success: 'Logout berhasil. Terimakasih telah menggunakan aplikasi kami!'
                });
                localStorage.removeItem('login');
                localStorage.removeItem('lastRoute');
                setTimeout(() => { state.success = null; m.redraw(); }, 3000);
                m.redraw();
              }
}, makeIconLabel('sign-out-alt', 'Logout'))
          ])
        ])
      ]) // <-- tutup .navbar-brand
    ]),  // <-- tutup nav.navbar

    // 2. OVERLAY GELAP (Muncul saat menu dibuka, klik di luar untuk menutup)
    state.drawerOpen && m('div', {
      onclick: () => { state.drawerOpen = false; m.redraw(); },
      style: {
        position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
        background: 'rgba(0, 0, 0, 0.35)',
        backdropFilter: 'blur(2px)',
        zIndex: 1000
      }
    }),

    // 3. SIDEBAR DRAWER ESTETIK (Slide dari Kiri)
// 3. SIDEBAR DRAWER ESTETIK (Slide dari Kiri - Versi Dark Mode)
// Di bagian <aside> (sidebar drawer):
    m('aside', {
      style: {
        position: 'fixed', top: 0, left: 0,
        width: 'min(280px, 82vw)', // <-- di HP tidak nutup 100% layar
        height: '100vh',
        background: '#1e293b',
        boxShadow: '4px 0 24px rgba(0,0,0,0.4)',
        zIndex: 1001,
        transform: state.drawerOpen ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
        display: 'flex', flexDirection: 'column',
        overflowY: 'auto'
      }
    }, [
      // Header Drawer
      m('div', {
        style: {
          padding: '16px 20px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: '1px solid #334155'
        }
      }, [
        m('strong', { style: { color: '#fff' } }, 'Menu Navigasi'),
        m('button.delete', {
          onclick: () => { state.drawerOpen = false; m.redraw(); }
        })
      ]),

      // Daftar Menu
// Daftar Menu (Dengan Fitur Buka-Tutup / Accordion)
// Daftar Menu (Dengan Fitur Buka-Tutup / Accordion)
      m('div.menu', { style: { padding: '12px' } }, [
        m('ul.menu-list', [
          m('li', m('a', {
            class: state.route === 'dashboard' && 'is-active',
            style: { color: state.route === 'dashboard' ? '#fff' : '#cbd5e1' },
            onclick: () => { state.route = 'dashboard'; state.drawerOpen = false; m.redraw(); }
          }, makeIconLabel('home', 'Dashboard'))),

          _.map(menus, (val, key) => {
            var isOpen = state.openMenu === key;
            var hasChildren = Boolean(val.children);

            return m('li', [
              m('a', {
                class: state.route === key && 'is-active',
                style: {
                  color: state.route === key ? '#fff' : '#cbd5e1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                },
                onclick: () => {
                  if (hasChildren) {
                    state.openMenu = isOpen ? null : key;
                  } else {
                    state.route = key;
                    state.drawerOpen = false;
                  }
                  m.redraw();
                }
              }, [
                m('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } },
                  makeIconLabel(val.icon, _.startCase(val.full))
                ),
                hasChildren && m('span.icon.is-small',
                  m('i.fas', {
                    class: isOpen ? 'fa-chevron-down' : 'fa-chevron-right',
                    style: { fontSize: '0.75rem', opacity: 0.7 }
                  })
                )
              ]),

              hasChildren && isOpen && m('ul', _.map(val.children, (i, j) =>
                m('li', m('a', {
                  class: state.route === j && 'is-active',
                  style: { color: state.route === j ? '#fff' : '#94a3b8' },
                  onclick: () => { state.route = j; state.drawerOpen = false; m.redraw(); }
                }, makeIconLabel(i.icon, i.full)))
              ))
            ]);
          })
        ]),

        // --- PILIH TEMA (BULMASWATCH) ---
        m('div', {
          style: {
            marginTop: '16px',
            paddingTop: '12px',
            borderTop: '1px solid #334155'
          }
        }, [
          m('p.is-size-7.mb-2', { style: { color: '#94a3b8', fontWeight: '600' } },
            makeIconLabel('palette', 'Ganti Tema')
          ),
          m('.select.is-small.is-fullwidth', m('select', {
            style: { backgroundColor: '#0f172a', color: '#fff', borderColor: '#334155' },
            value: localStorage.bulmaTheme || defaultTheme,
            onchange: e => {
              localStorage.bulmaTheme = e.target.value;
              m.redraw();
            }
          }, [
            'default', 'cerulean', 'cosmo', 'cyborg', 'darkly', 'flatly',
            'journal', 'litera', 'lumen', 'lux', 'materia', 'minty',
            'pulse', 'sandstone', 'simplex', 'slate', 'solar', 'spacelab',
            'superhero', 'united', 'yeti'
          ].map(t => m('option', { value: t }, _.startCase(t)))))
        ])
      ])
    ])]), // <-- tutup m('aside') dan m('div') milik navbar

  dashboard: () => m('.content',
    m('h1', {oncreate: () => [
      getDifferences(),
      db.users.toArray(array =>
        state.userList = array
      )
    ]}, 'Dashboard'),
    m('.buttons',
      m('.button.is-info', {
        class: state.loading ? 'is-loading' : '',
        "data-tooltip": 'otomatis setiap beberapa menit / manual',
        onclick: () => [state.loading = true, getDifferences()]
      }, 'Sync'),
      state.lastSync && m('span',
        'Tersinkronisasi ' + moment(state.lastSync).fromNow()
      ),
    ),
    _.chunk(_.map(menus, (v, k) => [v, k]), 3).map(i =>
      m('.columns', i.map(j => m('.column',
        m('a.box', m('article.media',
          {onclick: () => [state.route = j[1], m.redraw()]},
          m('.media-left', m('span.icon.has-text-primary',
            m('i.fas.fa-2x.fa-'+j[0].icon))
          ),
          m('.media-content', m('.content',m('h3', j[0].full)))
        ))
      )))
    ),
    m('h1', 'Statistik Sistem'),
    m('.tabs.is-boxed', m('ul',
      {style: 'margin-left: 0%'},
      _.map({
        pasien: ['Pasien', 'walking'],
        rawatJalan: ['Rawat Jalan', 'ambulance'],
        emergency: ['Emergency', 'heart'],
        rawatInap: ['Rawat Inap', 'bed'],
        radiology: ['Radiologi', 'radiation'],
        laboratory: ['Laboratorium', 'flask'],
        storage: ['Gudang', 'cubes'],
        management: ['Management', 'users']
      }, (val, key) => m('li',
        {class: key === state.dashboardTab && 'is-active'},
        m('a',
          {onclick: () => [state.dashboardTab = key, m.redraw()]},
          makeIconLabel(val[1], val[0])
        )
      ))
    )),
    m('.columns', {
      oncreate: () => [
        db.patients.toArray(array => _.merge(state, {stats: {
          pasien: {
            total: array.length,
            pria: array.filter(i => i.identitas.kelamin === 1).length,
            wanita: array.filter(i => i.identitas.kelamin === 2).length
          },
          rawatJalan: selects('klinik')().map(
            i => _.sum(array.map(
              j => (j.rawatJalan || []).filter(
                k => k.klinik === i.value
              ).length
            ).filter(Boolean))
          ),
          emergency: _.sum(array.map(i => (i.emergency || []).length)),
          rawatInap: _.sum(array.map(i => (i.rawatInap || []).length)),
          radiology: _.flattenDeep(array.map(i => [
            ...i.rawatJalan || [],
            ...i.emergency || [],
            ...(i.rawatInap || []).flatMap(i => i.observasi) || []
          ].map(j => _.get(j, 'soapDokter.radio')).filter(Boolean))).length,
          laboratory: _.flattenDeep(array.map(i => [
            ...i.rawatJalan || [],
            ...i.emergency || [],
            ...(i.rawatInap || []).flatMap(i => i.observasi) || []
          ].map(j => _.get(j, 'soapDokter.labor')).filter(Boolean))).length
        }})),
        db.goods.toArray(array => _.merge(state, {stats: {
          barang: {
            obat: array.filter(i => i.jenis === 1).length,
            bhp: array.filter(i => i.jenis === 2).length,
            batch: array.flatMap(i => i.batch).length
          }
        }})),
        db.users.toArray(array => _.merge(state, {stats: {
          management: {
            petugas: array.filter(i => i.peranan === 1).length,
            perawat: array.filter(i => i.peranan === 2).length,
            dokter: array.filter(i => i.peranan === 3).length,
            admin: array.filter(i => i.peranan === 4).length
          }
        }}))
      ]
    }, ({
      pasien: [
        'Total jumlah pasien: '+_.get(state, 'stats.pasien.total'),
        'Total pasien pria: '+_.get(state, 'stats.pasien.pria'),
        'Total pasien wanita: '+_.get(state, 'stats.pasien.wanita')
      ],
      rawatJalan: selects('klinik')().map(i => [
        'Total pasien klinik ', i.label, ': ',
        _.get(state, ['stats', 'rawatJalan', i.value-1])
      ].join('')),
      emergency: ['Total pasien emergency: '+_.get(state, 'stats.emergency')],
      rawatInap: ['Total pasien pernah inap: '+_.get(state, 'stats.rawatInap') ],
      radiology: ['Total riwayat layanan radiologi: '+_.get(state, 'stats.radiology')],
      laboratory: ['Total riwayat layanan laboratorium: '+_.get(state, 'stats.laboratory')],
      storage: [
        'Jumlah obat terdaftar: '+_.get(state, 'stats.barang.obat'),
        'Jumlah BHP terdaftar: '+_.get(state, 'stats.barang.bhp'),
        'Jumlah batch terdaftar: '+_.get(state, 'stats.barang.batch')
      ],
      management: [
        'Jumlah petugas: '+_.get(state, 'stats.management.petugas'),
        'Jumlah perawat: '+_.get(state, 'stats.management.perawat'),
        'Jumlah dokter: '+_.get(state, 'stats.management.dokter')
      ]
    })[state.dashboardTab || 'pasien']
    .map(i => m('.column', m('.notification',
      {class: 'is-primary'}, i
    ))))
  ),

login: () => m('div', {
    style: {
      minHeight: 'calc(100vh - 110px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem 0'
    }
  }, m('.box', {
    style: {
      width: '100%',
      maxWidth: '980px',
      padding: 0,
      borderRadius: '16px',
      overflow: 'hidden',
      boxShadow: '0 14px 38px rgba(0,0,0,0.2)',
      display: 'flex',
      flexWrap: 'wrap'
    }
  }, [
    // KIRI: Gambar Rumah Sakit (Otomatis menyatu dengan warna tema)
    m('div.column.is-12-mobile.is-7-tablet.is-7-desktop', {
      style: {
        padding: '2.5rem 2.25rem',
        minHeight: '220px',
        backgroundImage: 'linear-gradient(135deg, rgba(15, 23, 42, 0.72), rgba(0, 148, 126, 0.78)), url("https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        color: '#fff'
      }
    }, [
      m('div', { style: { fontSize: '2.2rem', marginBottom: '0.75rem', lineHeight: 1 } },
        m('i.fas.fa-hospital')
      ),
      m('div', { style: { fontSize: 'clamp(1.5rem, 3vw, 2.2rem)', fontWeight: '800', lineHeight: 1.2, marginBottom: '0.5rem' } },
        'SIMRS.RCELLHEALTH +'
      ),
      m('div', { style: { fontSize: 'clamp(0.95rem, 1.5vw, 1.15rem)', fontWeight: '500', opacity: 0.95, marginBottom: '1rem' } },
        'Sistem Informasi Manajemen Rumah Sakit Terpadu'
      ),
      m('p.is-hidden-mobile', { style: { maxWidth: '430px', fontSize: '0.95rem', opacity: 0.92, lineHeight: 1.6, margin: 0 } },
        'Kelola pendaftaran pasien, rekam medis elektronik (EMR), rawat jalan, rawat inap, farmasi, hingga kasir dalam satu platform yang cepat dan aman.'
      )
    ]),

    // KANAN: Form Login (Ikut warna background & teks tema Bulmaswatch!)
    m('div.column.is-12-mobile.is-5-tablet.is-5-desktop', {
      style: {
        padding: '2.5rem 2rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center'
      }
    }, [
      !ors([
        window.chrome, typeof(InstallTrigger) === 'object'
      ]) && m('.notification.is-warning.is-light.is-size-7',
        'Mohon gunakan Chrome/Firefox terbaru'
      ),
      state.error && m('.notification.is-danger.is-light.is-size-7', [
        m('button.delete', {onclick: () => state.error = false}),
        state.error
      ]),
      m('div.has-text-centered', { style: { marginBottom: '1.5rem' } }, [
        m('span.icon.is-large.has-text-primary', { style: { fontSize: '2.8rem', marginBottom: '0.5rem' } },
          m('i.fas.fa-stethoscope')
        ),
        m('h2.title.is-4.mb-1', 'Selamat Datang'),
        m('p.is-size-7', { style: { opacity: 0.75, marginTop: '0.2rem' } }, 'Silakan masuk dengan akun petugas Anda')
      ]),
      m(autoForm({
        id: 'login', schema: schemas.login,
        submit: {
          value: 'Login',
          class: state.loading ? 'is-primary is-fullwidth is-loading' : 'is-primary is-fullwidth'
        },
        action: doc => [
          state.loading = true, m.redraw(),
          io().emit('login', doc, (response) => {
if (response.res) {
              _.assign(state, {
                username: doc.username,
                route: 'dashboard',
                login: response.res,
                error: null,
                success: null
              });
              localStorage.setItem('login', JSON.stringify(response.res));
              if (typeof showToast === 'function') {
                showToast('Selamat datang kembali, ' + response.res.nama, 'success', 'Login Berhasil');
              }
              m.redraw();
            } else {
              _.assign(state, {
                login: false,
                error: null,
                loading: false
              });
              m.redraw();
              if (typeof showToast === 'function') {
                showToast(
                  response.error || 'Username atau password yang Anda masukkan salah.',
                  'error',
                  'Login Gagal'
                );
              } else {
                state.error = response.error || 'Username atau password salah!';
                m.redraw();
                setTimeout(() => { state.error = null; m.redraw(); }, 3000);
              }
            }
          })
        ]
      })),
      m('div', { style: { marginTop: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' } }, [
        m('input[type="checkbox"]', {
          id: 'rememberMe',
          checked: state.rememberMe,
          onchange: (e) => state.rememberMe = e.target.checked
        }),
        m('label.is-size-7', { for: 'rememberMe', style: { cursor: 'pointer' } }, 'Remember Me')
      ]),
      m('div.has-text-centered', { style: { marginTop: '1.25rem' } },
        m('a.has-text-link', {
          href: '#',
          style: { textDecoration: 'none', fontWeight: '600', fontSize: '0.88rem' },
          onclick: (e) => {
            e.preventDefault();
            if (typeof Swal === 'undefined') {
              alert("Library SweetAlert belum terpasang di index.html!");
              return;
            }
            Swal.fire({
              icon: 'info',
              title: 'Lupa Kata Sandi?',
              html: `
                <div style="font-size: 0.95rem; color:#555;">
                  Silahkan hubungi administrator aplikasi, jika anda lupa password.<br><br>
                  Atau Hubungi <b>IT Support</b> (Ext. 361) untuk reset password.
                </div>
              `,
              confirmButtonText: 'Baik, Mengerti',
              confirmButtonColor: '#3298dc',
              backdrop: `rgba(0,0,0,0.5)`
            });
          }
        }, 'Forgot your Password?')
      )
    ])
  ]))
});
io().on('connect', socket => [
  state.login = localStorage.login &&
    JSON.parse(localStorage.login || '{}'),
// TAMBAHKAN BARIS INI: agar lookUser() tidak error saat refresh di luar dashboard
  db.users.toArray(array => [
    state.userList = array,
    m.redraw()
  ]),
  m.mount(document.body, {view: () => m('div',
    {class: ors([
      _.includes([
        // semua latar terang diberi background grey
        'default', 'cerulean', 'cosmo',
        'journal', 'litera', 'lumen', 'lux',
        'materia', 'pulse', 'sandstone', 'simplex',
        'spacelab', 'united', 'yeti'
      ], localStorage.bulmaTheme || defaultTheme),
      !Boolean(localStorage.bulmaTheme)
    ]) && 'has-background-light'},
  // Notifikasi error untuk koneksi terputus
  state.error && m('.notification.is-danger.is-light', [
    m('button.delete', { onclick: () => state.error = false }),
    state.error
  ]),
  // +++++++++++++ TAMBAHKAN BLOK INI ++++++++++++++
  // Notifikasi sukses
  state.success && m('.notification.is-success.is-light', [
    m('button.delete', { onclick: () => state.success = null }),
    state.success
  ]),
// +++++++++++++++++++++++++++++++++++++++++++++++
comp.navbar(), m('section.section', m('.container',
      {style: 'min-height:100vh'},
      state.username || _.get(state, 'login.username') ? (
        // Simpan route terakhir (kecuali halaman detail pasien/emr yang butuh data objek)
        !['onePatient', 'emr', 'formSoap', 'login'].includes(state.route) &&
          localStorage.setItem('lastRoute', state.route),
        typeof comp[state.route] === 'function' ? comp[state.route]() : comp.dashboard()
      ) : comp.login()
    )),
    m('footer.footer',
      {style: 'padding:0px'},
      m('.content', m('a.help.has-text-grey', {
        href: 'https://github.com/ragaes-ui/simrs.git',
        target: '_blank',
        style: 'text-align:center'
      }, 'Copyright: RCELLHEALTH + BY RAGA IT KIS (2023); Versi 4.8.0'))
    ),
    m('.content', {
      style: 'text-align:center; font-size: 18px; color: #aaa;'
    }, 'SUPPORTED BY: RCELLCREATIVE UNIVERSE'),
// +++++++++++++ AWAL TOMBOL BANTUAN MENGAMBANG (DENGAN EFEK) +++++++++++++
    // Tombol ini hanya akan muncul jika pengguna sudah login
    m('div.fab-wrapper', {
        // Style untuk wrapper (pembungkus)
        style: {
          position: 'fixed',
          bottom: '30px',
          right: '30px',
          'z-index': 999,
          display: 'flex',
          'align-items': 'center'
        },
        // Event handler untuk seluruh area (tombol + label)
        onmouseover: () => state.fabHover = true,
        onmouseout: () => state.fabHover = false
      },
        [ // Array yang berisi label dan tombol
          // 1. Label Bantuan (muncul saat state.fabHover true)
          state.fabHover && m('span.tag.is-dark.is-medium', {
            style: {
              marginRight: '10px',
              // Efek transisi untuk muncul
              transition: 'opacity 0.2s ease-in-out',
              opacity: state.fabHover ? 1 : 0 // Muncul perlahan
            }
          }, 'Butuh Bantuan?'),

          // 2. Tombol FAB (Tombol Tanda Tanya)
          m('a.button.is-primary.is-rounded.is-large', {
            style: {
              // Efek transisi untuk membesar
              transition: 'transform 0.2s ease-in-out',
              // Efek membesar saat state.fabHover true
              transform: state.fabHover ? 'scale(1.15)' : 'scale(1)',
              'box-shadow': '0 3px 8px rgba(0,0,0,0.2)' // Beri sedikit bayangan
            },
            href: 'mailto:052707296@ecampus.ut.ac.id?subject=Bantuan SIMRS RCELLHEALTH',
            target: '_blank',
            title: 'Butuh Bantuan?' // Tetap ada title untuk aksesibilitas
          },
            m('span.icon',
              m('i.fas.fa-question-circle.fa-lg')
            )
          )
        ]
    ),
// +++++++++++++ AKHIR TOMBOL BANTUAN MENGAMBANG (DENGAN EFEK) +++++++++++++
    m('link', {rel: 'stylesheet', href:'https://unpkg.com/bulmaswatch/'+
      (localStorage.bulmaTheme || defaultTheme)
    +'/bulmaswatch.min.css'})
  )}),
  // setiap kali data berubah, beritahu server untuk update seluruh klien yg sedang terkoneksi
  io().on('datachange', (name, doc) => [
    db[name].put(doc), state.lastSync = _.now(), m.redraw()
  ]),
  // Tambahkan event handler disconnect di bawah sini 
io().on('disconnect', () => {
  state.error = "Koneksi ke server database terputus. Mohon periksa konfigurasi database anda.";
  m.redraw(); // Perbarui tampilan
})
]);
