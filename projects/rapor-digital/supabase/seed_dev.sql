-- Data pengembangan (BUKAN data produksi). Dibuat dari sheet TP di RAPORT PM SD kelas 2.xlsm.
-- Menyiapkan: tahun pelajaran 2025-2026, semester 2 aktif, kelas 2A, mapel aktif, dan TP contoh.
-- Aman dijalankan sekali pada database kosong. Jalankan setelah 0001_init.sql.
do $seed$
declare v_year uuid; v_term uuid; v_class uuid; v_cs uuid;
begin
  insert into academic_years (label) values ('2025-2026') returning id into v_year;
  insert into terms (academic_year_id, semester, is_active) values (v_year, 2, true) returning id into v_term;
  insert into classes (academic_year_id, tingkat, rombel, nama_tampil, fase, naik_ke_label)
    values (v_year, 2, 'A', '2 (dua)', 'A', 'III') returning id into v_class;


  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'PA'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$Memahami akhlak terhadap Allah Swt. dengan menyucikan dan memuji-Nya dan akhlak terhadap diri sendiri.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$Memahami rukun Islam, syahadatain, tata cara bersuci, salat fardu, azan, ikamah, zikir, dan berdoa setelah salat.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$Memahami kisah beberapa nabi dan rasul$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'PKN'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$Mengenal karakteristik lingkungan tempat tinggal dan sekolah, sebagai bagian dari wilayah Negara Kesatuan Republik Indonesia;$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$menceritakan dan mempraktikkan bekerja sama menjaga lingkungan sekitar dalam keberagaman.$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'BI'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$Memahami informasi dari teks nonsastra berbentuk teks aural (teks yang dibacakan dan/atau didengarkan) berupa percakapan yang berkaitan dengan lingkungan sekitar;$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$memahami pesan teks sastra berbentuk teks aural.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$memahami isi bacaan dan/atau tayangan yang dipirsa tentang kesehatan, dan/atau lingkungan sekitar.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$menceritakan kembali isi berbagai tipe teks yang dibaca, dipirsa, atau didengar tentang kesehatan, dan/atau lingkungan sekitar.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 5, $tp$menulis berbagai tipe teks sederhana tentang lingkungan sekitar dengan beberapa kalimat sederhana.$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'MAT'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$mengukur dan mengestimasi panjang dan berat benda menggunakan satuan tidak baku.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$Mengenal berbagai bangun ruang (balok, kubus, kerucut, dan bola);$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$melakukan komposisi (penyusunan) dan dekomposisi (penguraian) suatu bangun datar (segitiga, segiempat, dan segi banyak);$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$Mengurutkan, menyortir, mengelompokkan, membandingkan, dan menyajikan data dari banyak benda dengan menggunakan turus dan piktogram paling banyak 4 kategori.$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'IPAS'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$menganalisis hubungan antara bentuk serta fungsi bagian tubuh pada manusia (pancaindra)$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$membuat simulasi menggunakan bagan/alat bantu sederhana tentang siklus hidup makhluk hidup.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$mengidentifikasi masalah yang berkaitan dengan pelestarian sumber daya alam di lingkungan sekitarnya dan kaitannya dengan upaya pelestarian makhluk hidup$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$mengidentifikasi proses perubahan wujud zat dan perubahan bentuk energi dalam kehidupan sehari-hari.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 5, $tp$mengidentifikasi sumber dan bentuk energi serta menjelaskan proses perubahan bentuk energi dalam kehidupan sehari-hari (contoh: energi kalor, listrik, bunyi, cahaya).$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 6, $tp$memanfaatkan gejala kemagnetan dalam kehidupan sehari-hari, mendemonstrasikan berbagai jenis gaya dan pengaruhnya terhadap arah, gerak dan bentuk benda.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 7, $tp$mendeskripsikan terjadinya siklus air dan kaitannya dengan upaya menjaga ketersediaan air.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 8, $tp$menjelaskan tugas, peran, dan tanggung jawab sebagai warga sekolah serta mendeskripsikan bagaimana interaksi sosial yang terjadi di sekitar tempat tinggal dan sekolah.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 9, $tp$mengidentifikasi ragam bentang alam dan keterkaitannya dengan profesi masyarakat.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 10, $tp$menunjukkan letak kota/kabupaten dan provinsi tempat tinggalnya pada peta konvensional/digital.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 11, $tp$mendeskripsikan keanekaragaman hayati, keragaman budaya, kearifan lokal dan upaya pelestariannya.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 12, $tp$mengenal keragaman budaya, kearifan lokal, sejarah (baik tokoh maupun periodisasinya) di provinsi tempat tinggalnya serta menghubungkan dengan konteks kehidupan saat ini.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 13, $tp$membedakan antara kebutuhan dan keinginan, mengenal nilai mata uang dan mendemonstrasikan bagaimana uang digunakan untuk mendapatkan nilai manfaat/ memenuhi kebutuhan hidup sehari-hari.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 14, $tp$mengamati fenomena dan peristiwa secara sederhana dengan menggunakan pancaindra dan dapat mencatat hasil pengamatannya.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 15, $tp$mengidentifikasi pertanyaan yang dapat diselidiki secara ilmiah dan membuat prediksi berdasarkan pengetahuan yang dimiliki sebelumnya$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 16, $tp$membuat rencana dan melakukan langkah-langkah operasional untuk menjawab pertanyaan yang diajukan$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 17, $tp$Menggunakan alat dan bahan yang sesuai dengan mengutamakan keselamatan.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 18, $tp$menggunakan alat bantu pengukuran untuk mendapatkan data yang akurat.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 19, $tp$Mengorganisasikan data dalam bentuk tabel dan grafik sederhana untuk menyajikan data dan mengidentifikasi pola.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 20, $tp$Mengevaluasi kesimpulan melalui perbandingan dengan teori yang ada$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'MUSIK'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$Mengenali unsur-unsur musik (nada dan irama) menggunakan anggota tubuh maupun alat musik.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$Melakukan umpan balik mengenai praktik bermain musik diri sendiri atau orang lain menggunakan bahasa sehari-hari.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$Menirukan pola irama dan nada menggunakan alat musik ritmis atau melodis;$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$mengenali ragam alat musik dan bunyi yang dihasilkan;$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'KRIYA'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$Mengenali dan menguji coba variasi teknik penggunaan alat dan/atau bahan$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$Membuat karya seni rupa berdasarkan pengalaman dan/atau hasil pengamatan terhadap lingkungan sekitar melalui pengembangan imajinasi.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$Menghasilkan karya seni rupa yang mewakili minatnya$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$menemukan alternatif untuk menghasilkan bunyi musik sederhana melalui eksplorasi material yang tersedia di lingkungan sekitar dan$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 5, $tp$Membuat dan mengembangkan pola irama menggunakan anggota tubuh atau alat musik ritmis yang tersedia berdasarkan nilai kearifan lokal daerahnya.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 6, $tp$Menunjukkan minat dan rasa ingin tahu dalam kegiatan bermusik.$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'PJOK'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$Berpartisipasi di dalam berbagai aktivitas jasmani dan mengidentifikasi manfaatnya.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$Mengenali gaya hidup aktif dan sehat;$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$mengenali manfaat komponen makanan bergizi seimbang;$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$mengenali situasi dan potensi yang berisiko terhadap kesehatan dan keselamatan serta strategi mencari bantuan kepada orang dewasa terpercaya.$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'utama', sort_order from subjects where kode = 'BING'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$menggunakan kalimat dengan pola yang sesuai dengan konteks yang dibicarakan.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$mengubah/mengganti sebagian elemen kalimat untuk dapat berpartisipasi dalam rutinitas kelas dan aktivitas belajar, seperti menyampaikan perasaan, menyampaikan kebutuhan, dan meminta pertolongan.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$memahami ide pokok dari informasi yang disampaikan secara lisan dengan bantuan visual, serta menggunakan kosakata sederhana.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$mengikuti rangkaian instruksi sederhana yang berkaitan dengan prosedur kelas dan aktivitas belajar dengan bantuan visual$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 5, $tp$memahami kata-kata yang sering digunakan sehari-hari dengan bantuan gambar/ilustrasi.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 6, $tp$membaca dan memberikan respon terhadap teks pendek sederhana dan familiar dalam bentuk tulisan atau digital, termasuk teks visual, multimodal atau interaktif.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 7, $tp$mengomunikasikan ide dan pengalamannya melalui gambar dan salinan tulisan.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 8, $tp$menghasilkan teks deskripsi dan prosedur sederhana menggunakan kata/frasa sederhana dan gambar.$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 9, $tp$menulis kosakata sederhana yang berkaitan dengan lingkungan kelas dan rumah dalam bahasa Inggris menggunakan ejaan yang diciptakan sendiri oleh anak$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'muatan_lokal', sort_order from subjects where kode = 'MULOK1'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$mengenal dan memahami Pencak Silat sebagai olahraga$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$mengenal dan memahami Pencak Silat sebagai budaya kearifan lokal$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$menunjukkan gerak dasar dalam Pencak Silat Keserangan$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$menunjukkan gerak lanjutan dalam Pencak Silat Keserangan$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 5, $tp$memiliki sikap tanggap dan kewaspadaan$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 6, $tp$adaptif dalam koordinasi dan keseimbangan dalam berbagai gerak$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 7, $tp$menunjukkan kecakapan, kekuatan, ketangkasan dalam gerak serangan dan pertahanan$tp$);

  insert into class_subjects (class_id, subject_id, nama_tampil, section, sort_order)
    select v_class, id, nama_default, 'muatan_lokal', sort_order from subjects where kode = 'MULOK2'
    returning id into v_cs;
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 1, $tp$melafadzkan huruf hijaiyah$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 2, $tp$membaca huruf hijaiyah dengan harokatnya$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 3, $tp$membaca surat-surat pendek$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 4, $tp$menghafal do'a do'a harian$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 5, $tp$menulis huruf hijaiyah$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 6, $tp$mewarnai ayat kaligrafi$tp$);
  insert into learning_goals (class_subject_id, term_id, urutan, teks) values (v_cs, v_term, 7, $tp$menulis ayat-ayat pendek.$tp$);
end $seed$;
