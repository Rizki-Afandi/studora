/**
 * Kamus Teks Antarmuka & Teks Baku Asisten (Bahasa Indonesia)
 * Sumber kebenaran string UI AI Study Partner (frontend-spec.md §7.6 & assistant-spec.md Lampiran B)
 * Aturan: Sapaan selalu "Anda", tanpa kalimat hura-hura, tanpa kata maaf berlebihan.
 */

export const COPY = {
  app: {
    name: 'AI Study Partner',
    tagline: 'LMS Cerdas Mahasiswa',
  },
  navigation: {
    dashboard: 'Dasbor',
    materials: 'Pustaka Materi',
    workflows: 'Ruang Kerja AI',
    artifacts: 'Catatan & Ringkasan',
    studyPlans: 'Perencana Belajar',
    tasks: 'Tugas & Tenggat',
    quizzes: 'Kuis & Latihan',
    agents: 'Agen AI',
    history: 'Riwayat Belajar',
    notifications: 'Notifikasi',
    profile: 'Profil Mahasiswa',
    settings: 'Pengaturan',
    more: 'Lainnya',
  },
  actions: {
    startWorkflow: 'Mulai Ruang Kerja AI',
    approveAndRun: 'Setujui & Jalankan',
    saveAllResults: 'Simpan semua hasil',
    addTask: 'Tambah Tugas',
    addSession: 'Tambah Sesi',
    addMaterial: 'Tambahkan Materi',
    uploadFile: 'Pilih Berkas',
    saveDraft: 'Simpan Draf',
    cancel: 'Batal',
    confirm: 'Konfirmasi',
    delete: 'Hapus',
    retry: 'Coba lagi',
    openInAssistant: 'Buka di Asisten AI',
    backToDashboard: 'Kembali ke Dasbor',
    viewDetails: 'Lihat Detail',
  },
  status: {
    draft: 'Draf',
    proposed: 'Usulan',
    scheduled: 'Terjadwal',
    completed: 'Selesai',
    overdue: 'Terlambat',
    urgent: 'Segera',
    ready: 'Siap',
    processing: 'Memproses',
    failed: 'Gagal',
    paused: 'Dijeda',
    running: 'Berjalan',
  },
  priority: {
    low: 'Rendah',
    medium: 'Sedang',
    high: 'Tinggi',
  },
  emptyStates: {
    dashboard: {
      title: 'Ruang belajar Anda siap',
      description: 'Unggah materi kuliah pertama Anda untuk mulai menyusun ringkasan, kuis latihan, dan jadwal belajar.',
      action: 'Mulai Ruang Kerja AI',
    },
    materials: {
      title: 'Belum ada materi kuliah',
      description: 'Unggah modul PDF, DOCX, atau PPTX kuliah Anda. Asisten siap menyusun ringkasan dan latihan soal.',
      action: 'Unggah Materi Pertama',
    },
    tasks: {
      title: 'Tidak ada tugas yang tertunda',
      description: 'Semua tugas telah diselesaikan atau belum ada tugas baru yang ditambahkan.',
      action: 'Tambah Tugas Baru',
    },
    studyPlans: {
      title: 'Belum ada sesi belajar terencana',
      description: 'Susun sesi belajar mandiri atau biarkan Agen Perencana mengusulkan jadwal yang realistis.',
      action: 'Buat Rencana Belajar',
    },
    quizzes: {
      title: 'Belum ada kuis latihan',
      description: 'Jalankan Ruang Kerja AI dari materi kuliah untuk menghasilkan kuis evaluasi pemahaman mandiri.',
      action: 'Buka Ruang Kerja AI',
    },
    artifacts: {
      title: 'Belum ada catatan atau ringkasan',
      description: 'Catatan pribadi atau ringkasan hasil alur kerja AI akan tersimpan rapi di sini.',
      action: 'Tulis Catatan',
    },
    history: {
      title: 'Belum ada riwayat percakapan atau alur kerja',
      description: 'Aktivitas belajar dan sesi bersama Asisten AI akan otomatis tercatat di sini.',
      action: 'Mulai Sesi Belajar',
    },
    notifications: {
      title: 'Tidak ada notifikasi baru',
      description: 'Pengingat tenggat tugas dan jadwal sesi belajar hari ini akan muncul di sini.',
    },
    searchResults: {
      title: 'Hasil pencarian tidak ditemukan',
      description: 'Coba gunakan kata kunci materi, judul tugas, atau konsep lain.',
    },
  },
  errors: {
    generic: 'Terjadi kendala saat memproses data Anda. Silakan coba beberapa saat lagi.',
    withRef: (ref: string) => `Tidak dapat memuat data. Kode referensi: ${ref}.`,
    offline: 'Anda sedang offline. Periksa koneksi internet Anda.',
    unauthorized: 'Sesi Anda telah berakhir. Silakan masuk kembali ke akun Anda.',
    forbidden: 'Anda tidak memiliki hak akses untuk membuka halaman atau data ini.',
    notFound: 'Halaman atau data yang Anda cari tidak ditemukan.',
    uploadFailed: 'Unggahan berkas gagal. Pastikan ukuran berkas tidak melebihi batas dan coba unggah lagi.',
  },
  assistant: {
    // Teks Baku Asisten (Lampiran B1 s.d. B17)
    b1_scopeRefusal:
      'Maaf, saya adalah asisten belajar AI khusus untuk membantu Anda dalam kegiatan perkuliahan, pemahaman materi, persiapan kuis, dan jadwal belajar di AI Study Partner. Saya tidak dapat membantu pertanyaan atau permintaan di luar ruang lingkup perkuliahan Anda.',
    b2_clarification:
      'Pertanyaan atau permintaan Anda belum cukup jelas terkait kegiatan belajar atau materi kuliah. Bisakah Anda menjelaskan topik atau dokumen kuliah mana yang ingin dibahas?',
    b3_actionSuccess: 'Aksi berhasil dijalankan.',
    b4_actionFailure: 'Aksi tidak dapat diselesaikan.',
    b5_confirmDeleteSingle: (title: string) => `Hapus "${title}"? Tindakan ini dapat dibatalkan dalam waktu tertentu.`,
    b6_confirmDeleteMass: (count: number) => `Hapus ${count} item terpilih? Tindakan ini dapat dipulihkan dalam 30 hari.`,
    b7_confirmCancelRun: 'Hentikan alur kerja yang sedang berjalan? Progres langkah yang belum selesai akan dibatalkan.',
    b8_turnInProgress: 'Asisten sedang menyelesaikan giliran sebelumnya. Mohon tunggu sejenak.',
    b9_rateLimitExceeded: 'Batas interaksi asisten tercapai untuk saat ini. Silakan coba kembali beberapa saat lagi.',
    b10_inputTooLong: 'Pesan Anda melebihi batas panjang maksimum. Harap perpendek teks Anda.',
    b11_attachmentRejectedFormat: 'Format berkas tidak didukung. Harap pilih berkas PDF, DOCX, atau MD.',
    b12_attachmentNoText: 'Berkas PDF ini berisi gambar tanpa teks yang dapat dibaca sistem.',
    b13_protectedControl: 'Pengaturan ini terlindung dan hanya dapat diubah langsung oleh Anda di menu Pengaturan.',
    b14_offlineBar: 'Anda sedang offline. Fitur tulis dan percakapan dinonaktifkan sementara.',
    b15_errorReference: (code: string) => `Permintaan gagal diproses. Kode referensi: ${code}.`,
    b16_trialModeBanner: 'Mode uji: aplikasi ini memakai model AI gratis untuk keperluan evaluasi perkuliahan.',
    b17_trialUploadNotice: 'Unggahan berkas di mode uji dibatasi hingga 10 MB per berkas.',
  },
} as const;
