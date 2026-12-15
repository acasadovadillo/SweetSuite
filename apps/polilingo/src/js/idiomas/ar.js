/*
 * Polilingo — Árabe (estándar moderno), vocalizado y con su transcripción.
 */
(function () {
  "use strict";
  const PL = window.PL;
  // Las formas de cada letra según su sitio: las hace la propia fuente, con un
  // enlace invisible (ZWJ) a cada lado. Seis letras no se unen a la siguiente.
  const J = "‍", SUELTAS = "اأدذرزو";
  const letra = (l, son, n) => ({ signo: l, son, nota: n, formas: SUELTAS.includes(l) ? [l, J + l] : [l + J, J + l + J, J + l] });
  PL.idioma("ar", {
    nombre: "Árabe", propio: "العربية", sello: "ع", voz: "ar", dir: "rtl", alfabeto: "El alifato",
    intro: "Es el árabe estándar: el de las noticias, los libros y los carteles, y el que se entiende en todos los países. En la calle, cada país habla además su dialecto.",
    quitar: (t) => t.replace(/[ً-ْٰ]/g, ""),     // sin las vocales breves
    textos: {
      saludos: [`مَرْحَبًا | marḥaban
مَعَ السَّلامَة | maʿa s-salāma
صَباحُ الخَيْر | ṣabāḥu l-khayr
مَساءُ الخَيْر | masāʾu l-khayr
شُكْرًا | shukran
مِنْ فَضْلِك | min faḍlik
نَعَم | naʿam
لا | lā
آسِف | āsif
إِلى اللِّقاء | ilā l-liqāʾ`, `كَيْفَ حالُك؟ | kayfa ḥāluk?
أَنا بِخَيْر، شُكْرًا. | anā bi-khayr, shukran
تَشَرَّفْنا. | tasharrafnā
هَلْ تَتَكَلَّمُ الإِسْبانِيَّة؟ | hal tatakallamu l-isbāniyya?
لا أَفْهَم. | lā afham`],
      personas: [`أَنا | anā
أَنْتَ | anta
رَجُل | rajul
اِمْرَأَة | imraʾa
وَلَد | walad
بِنْت | bint
صَديق | ṣadīq
اِسْم | ism
مُعَلِّم | muʿallim
طالِب | ṭālib`, `اِسْمي آنا. | ismī ānā
ما اسْمُك؟ | mā smuk?
أَنا مِنْ إِسْبانِيا. | anā min isbāniyā
أَسْكُنُ في مَدْريد. | askunu fī madrīd
أَنا طالِب. | anā ṭālib | =أنا طالبة.`],
      numeros: [`واحِد | wāḥid
اِثْنان | ithnān
ثَلاثَة | thalātha
أَرْبَعَة | arbaʿa
خَمْسَة | khamsa
سِتَّة | sitta
سَبْعَة | sabʿa
ثَمانِيَة | thamāniya
تِسْعَة | tisʿa
عَشَرَة | ʿashara`, `كَمْ عُمْرُك؟ | kam ʿumruk?
عُمْري عِشْرونَ سَنَة. | ʿumrī ʿishrūna sana
كَمِ السّاعَة؟ | kami s-sāʿa?
السّاعَةُ الثّالِثَة. | as-sāʿatu th-thālitha
قَهْوَتانِ مِنْ فَضْلِك. | qahwatāni min faḍlik`],
      familia: [`عائِلَة | ʿāʾila
أُمّ | umm
أَب | ab
أَخ | akh
أُخْت | ukht
اِبْن | ibn
اِبْنَة | ibna
جَدّ | jadd
جَدَّة | jadda
رَضيع | raḍīʿ`, `هٰذِهِ أُمّي. | hādhihi ummī
عِنْدي أَخ. | ʿindī akh
هَلْ عِنْدَكَ أَوْلاد؟ | hal ʿindaka awlād?
عائِلَتي كَبيرَة. | ʿāʾilatī kabīra
أَبي طَبيب. | abī ṭabīb`],
      comida: [`ماء | māʾ
خُبْز | khubz
قَهْوَة | qahwa
شاي | shāy
حَليب | ḥalīb
فاكِهَة | fākiha
لَحْم | laḥm
سَمَك | samak
أَرُزّ | aruzz
بَيْضَة | bayḍa`, `أَنا جائِع. | anā jāʾiʿ | =أنا جائعة.
أُريدُ ماءً. | urīdu māʾan
أُحِبُّ القَهْوَة. | uḥibbu l-qahwa
لا آكُلُ اللَّحْم. | lā ākulu l-laḥm
الخُبْزُ لَذيذ. | al-khubzu ladhīdh`],
      restaurante: [`مَطْعَم | maṭʿam
طاوِلَة | ṭāwila
قائِمَةُ الطَّعام | qāʾimatu ṭ-ṭaʿām
الحِساب | al-ḥisāb
كَأْس | kaʾs
طَبَق | ṭabaq
بيرَة | bīra
فَطور | faṭūr
عَشاء | ʿashāʾ
نادِل | nādil`, `طاوِلَةٌ لِشَخْصَيْنِ مِنْ فَضْلِك. | ṭāwilatun li-shakhṣayni min faḍlik
الحِسابَ مِنْ فَضْلِك. | al-ḥisāba min faḍlik
بِماذا تَنْصَحُني؟ | bi-mādhā tanṣaḥunī?
أَنا نَباتِيّ. | anā nabātī | =أنا نباتية.
لَذيذٌ جِدًّا! | ladhīdhun jiddan!`],
      ciudad: [`شارِع | shāriʿ
مَدينَة | madīna
فُنْدُق | funduq
مَحَطَّة | maḥaṭṭa
مَطار | maṭār
بَنْك | bank
مَتْجَر | matjar
مَتْحَف | matḥaf
مُسْتَشْفى | mustashfā
حَمّام | ḥammām`, `أَيْنَ الحَمّام؟ | ayna l-ḥammām?
الفُنْدُقُ قَريب. | al-funduqu qarīb
أَبْحَثُ عَنِ المَحَطَّة. | abḥathu ʿani l-maḥaṭṭa
هَلْ يوجَدُ بَنْكٌ هُنا؟ | hal yūjadu bankun hunā?
أَنا ضائِع. | anā ḍāʾiʿ | =أنا ضائعة.`],
      transporte: [`قِطار | qiṭār
حافِلَة | ḥāfila
سَيّارَة | sayyāra
طائِرَة | ṭāʾira
دَرّاجَة | darrāja
تَذْكِرَة | tadhkira
يَمينًا | yamīnan
يَسارًا | yasāran
إِلى الأَمام | ilā l-amām
بَعيد | baʿīd`, `تَذْكِرَة مِنْ فَضْلِك. | tadhkira min faḍlik
مَتى يُغادِرُ القِطار؟ | matā yughādiru l-qiṭār?
اِنْعَطِفْ يَمينًا. | inʿaṭif yamīnan
هَلْ هُوَ بَعيد؟ | hal huwa baʿīd?
أَنا ذاهِبٌ إِلى المَطار. | anā dhāhibun ilā l-maṭār | =أنا ذاهبة إلى المطار.`],
      tiempo: [`اليَوْم | al-yawm
غَدًا | ghadan
أَمْس | ams
الآن | al-ān
يَوْم | yawm
أُسْبوع | usbūʿ
شَهْر | shahr
سَنَة | sana
صَباح | ṣabāḥ
لَيْل | layl`, `اليَوْمُ هُوَ الاِثْنَيْن. | al-yawmu huwa l-ithnayn
أَراكَ غَدًا. | arāka ghadan
غَدًا أَعْمَل. | ghadan aʿmal
أَيُّ يَوْمٍ اليَوْم؟ | ayyu yawmin al-yawm?
لَيْسَ عِنْدي وَقْت. | laysa ʿindī waqt`],
      casa: [`بَيْت | bayt
غُرْفَة | ghurfa
مَطْبَخ | maṭbakh
باب | bāb
نافِذَة | nāfidha
سَرير | sarīr
كُرْسِيّ | kursī
مِفْتاح | miftāḥ
هاتِف | hātif
كِتاب | kitāb`, `بَيْتي صَغير. | baytī ṣaghīr
المِفْتاحُ عَلى الطّاوِلَة. | al-miftāḥu ʿalā ṭ-ṭāwila
أَيْنَ هاتِفي؟ | ayna hātifī?
اِفْتَحِ النّافِذَةَ مِنْ فَضْلِك. | iftaḥi n-nāfidhata min faḍlik
الكِتابُ مُمْتِع. | al-kitābu mumtiʿ`],
      describir: [`كَبير | kabīr
صَغير | ṣaghīr
جَيِّد | jayyid
سَيِّئ | sayyiʾ
جَديد | jadīd
قَديم | qadīm
غالٍ | ghālin
رَخيص | rakhīṣ
ساخِن | sākhin
بارِد | bārid`, `هٰذا غالٍ جِدًّا. | hādhā ghālin jiddan
القَهْوَةُ بارِدَة. | al-qahwatu bārida
فِكْرَةٌ جَيِّدَة. | fikratun jayyida
السَّيّارَةُ جَديدَة. | as-sayyāratu jadīda
المَدينَةُ جَميلَة. | al-madīnatu jamīla`],
      compras: [`أَحْمَر | aḥmar
أَزْرَق | azraq
أَخْضَر | akhḍar
أَصْفَر | aṣfar
أَسْوَد | aswad
أَبْيَض | abyaḍ
مَلابِس | malābis
قَميص | qamīṣ
حِذاء | ḥidhāʾ
مِعْطَف | miʿṭaf`, `بِكَمْ هٰذا؟ | bi-kam hādhā?
أُحِبُّ الأَزْرَق. | uḥibbu l-azraq
القَميصُ أَبْيَض. | al-qamīṣu abyaḍ
أَبْحَثُ عَنْ حِذاءٍ أَسْوَد. | abḥathu ʿan ḥidhāʾin aswad
هَلْ يُمْكِنُني الدَّفْعُ بِالبِطاقَة؟ | hal yumkinunī d-dafʿu bi-l-biṭāqa?`],
      verbos: [`آكُل | ākul | es:yo como
أَشْرَب | ashrab | es:yo bebo
أَتَكَلَّم | atakallam | es:yo hablo
أَذْهَب | adhhab | es:yo voy
أَرى | arā | es:yo veo
أَقْرَأ | aqraʾ | es:yo leo
أَكْتُب | aktub | es:yo escribo
أَنام | anām | es:yo duermo
أَعْمَل | aʿmal | es:yo trabajo
أَشْتَري | ashtarī | es:yo compro`, `أَقْرَأُ كِتابًا. | aqraʾu kitāban
أَتَكَلَّمُ العَرَبِيَّةَ قَليلًا. | atakallamu l-ʿarabiyyata qalīlan
أَعْمَلُ في مَكْتَب. | aʿmalu fī maktab
ماذا تَفْعَل؟ | mādhā tafʿal?
أُريدُ الذَّهابَ إِلى الشّاطِئ. | urīdu dh-dhahāba ilā sh-shāṭiʾ`],
      salud: [`طَبيب | ṭabīb
صَيْدَلِيَّة | ṣaydaliyya
دَواء | dawāʾ
رَأْس | raʾs
يَد | yad
مَعِدَة | maʿida
أَلَم | alam
مَريض | marīḍ
مُساعَدَة | musāʿada
شُرْطَة | shurṭa`, `أَحْتاجُ إِلى طَبيب. | aḥtāju ilā ṭabīb
رَأْسي يُؤْلِمُني. | raʾsī yuʾlimunī
أَنا مَريض. | anā marīḍ | =أنا مريضة.
اِتَّصِلْ بِالشُّرْطَة. | ittaṣil bi-sh-shurṭa
أَيْنَ توجَدُ صَيْدَلِيَّة؟ | ayna tūjadu ṣaydaliyya?`],
    },
    notas: {
      saludos: "Se escribe de derecha a izquierda. <b>Min faḍlik</b> y <b>kayfa ḥāluk</b> valen para hombre y mujer tal como se oyen al hablar. Si eres mujer, di <b>āsifa</b> en vez de <b>āsif</b>.",
      personas: "No hay verbo «ser» en presente: <b>anā ṭālib</b> es, palabra por palabra, «yo estudiante». El femenino suele acabar en <b>-a</b> (ة), como en español: <b>ṭālib</b>, <b>ṭāliba</b>.",
      numeros: "Para dos cosas no hace falta el número: se añade <b>-ān</b> a la palabra. <b>Qahwa</b> es un café; <b>qahwatān</b>, dos.",
      familia: "«Mi» es una <b>-ī</b> al final: <b>umm</b>, <b>ummī</b>. Tampoco hay verbo «tener»: se dice <b>ʿindī</b>, «conmigo hay».",
      comida: "El artículo es siempre <b>al-</b>, pegado a la palabra, y vale para masculino, femenino y plural. Lo conoces de «<b>al</b>mohada» y «<b>al</b>bahaca».",
      restaurante: "La <b>l</b> de <b>al-</b> desaparece ante algunas letras (t, d, r, s, sh, n…) y esa letra se dobla: <b>aṭ-ṭāwila</b>. Son las «letras solares».",
      ciudad: "<b>Hal</b> al principio convierte la frase en una pregunta de sí o no. «Hay» se dice <b>yūjad</b> con masculinos y <b>tūjad</b> con femeninos.",
      transporte: "<b>Anā dhāhib</b> significa «voy» en el sentido de «estoy yendo». Una mujer dice <b>anā dhāhiba</b>.",
      tiempo: "La semana empieza en domingo y los días son números: <b>al-ithnayn</b> (lunes) es «el segundo». «No tengo» es <b>laysa ʿindī</b>.",
      casa: "Casi todo sale de raíces de tres letras. De <b>k-t-b</b>, la idea de escribir: <b>kitāb</b> (libro), <b>maktab</b> (oficina), <b>aktub</b> (escribo).",
      describir: "El adjetivo va detrás y concuerda, como en español. Si el nombre lleva <b>al-</b> y el adjetivo no, ya es una frase completa: <b>al-bayt kabīr</b>, «la casa es grande».",
      compras: "Los colores básicos empiezan por <b>a-</b> en masculino y cambian en femenino: <b>aḥmar</b>, <b>ḥamrāʾ</b>. Aprende primero el masculino.",
      verbos: "Aquí los verbos van en «yo», que es como más los usarás: empiezan por <b>a-</b>. Con «tú» cambia a <b>ta-</b>: <b>afʿal</b> (hago), <b>tafʿal</b> (haces).",
      salud: "Para pedir auxilio se grita <b>an-najda!</b> o <b>sāʿidūnī!</b> («¡ayudadme!»). <b>Musāʿada</b> es la ayuda en general.",
    },
    letras: [
      { nombre: "Primeras letras", items: [letra("ا", "ā", "Alif: una a larga"), letra("ب", "b", "Como la b de «barco»"), letra("ت", "t", "Como nuestra t"), letra("ث", "th", "La z de «zapato» (en España)"), letra("ن", "n", "Como nuestra n")] },
      { nombre: "Las del gancho", items: [letra("ج", "j", "Como la j inglesa de «jazz»"), letra("ح", "ḥ", "Una h fuerte, como al echar vaho a un cristal"), letra("خ", "kh", "La j de «jamón», bien raspada"), letra("ي", "y / ī", "Y de «yo», o una i larga"), letra("ه", "h", "Una h suave, aspirada")] },
      { nombre: "Las que no se unen", items: [letra("د", "d", "Como la d de «dedo» al empezar"), letra("ذ", "dh", "La d de «cada», con la lengua entre los dientes"), letra("ر", "r", "Como la r de «pero»"), letra("ز", "z", "Una s que zumba, como la z inglesa"), letra("و", "w / ū", "W de «web», o una u larga")] },
      { nombre: "Eses y enfáticas", items: [letra("س", "s", "Como nuestra s"), letra("ش", "sh", "El sonido de mandar callar: «shhh»"), letra("ص", "ṣ", "Una s con la boca hueca: oscurece la vocal"), letra("ض", "ḍ", "Una d con la boca hueca"), letra("ط", "ṭ", "Una t con la boca hueca"), letra("ظ", "ẓ", "Una dh con la boca hueca")] },
      { nombre: "De la garganta", items: [letra("ع", "ʿayn", "Se escribe ʿ: se aprieta la garganta. No existe en español"), letra("غ", "gh", "Como hacer gárgaras: una g muy atrás"), letra("ق", "q", "Una k muy atrás, casi en la campanilla"), letra("ك", "k", "Como la c de «casa»"), letra("ء", "hamza", "Se escribe ʾ: un corte de voz, como en «¡oh-oh!»")] },
      { nombre: "Las últimas", items: [letra("ف", "f", "Como nuestra f"), letra("ل", "l", "Como nuestra l"), letra("م", "m", "Como nuestra m"), { signo: "ة", son: "-a", nota: "Tāʾ marbūṭa: va solo al final y suele marcar el femenino", formas: ["ة", J + "ة"] }] },
      { nombre: "Las vocales breves", items: [{ signo: "بَ", son: "ba", nota: "Fatḥa: una rayita encima es una a" }, { signo: "بِ", son: "bi", nota: "Kasra: una rayita debajo es una i" }, { signo: "بُ", son: "bu", nota: "Ḍamma: un rizo encima es una u" }, { signo: "بْ", son: "b sin vocal", nota: "Sukūn: un circulito dice que no hay vocal" }, { signo: "بّ", son: "bb", nota: "Shadda: la letra se dobla", }] },
    ],
    pistas: { titulo: "Ya lo sabes", desc: "Ocho siglos dan para mucho: unas cuatro mil palabras del español vienen del árabe.", items: [
      ["سُكَّر", "sukkar", "azúcar"], ["زَيْت", "zayt", "aceite (az-zayt)"], ["زَيْتون", "zaytūn", "aceitunas (az-zaytūn)"], ["قُطْن", "quṭn", "algodón (al-quṭn)"], ["مِخَدَّة", "mikhadda", "almohada (al-mikhadda)"], ["قَصْر", "qaṣr", "palacio; de ahí, «alcázar»"], ["ليمون", "laymūn", "limón"], ["إِنْ شاءَ الله", "in shāʾa llāh", "si Dios quiere; emparentado con «ojalá»"], ["حَتّى", "ḥattā", "hasta"], ["القاضي", "al-qāḍī", "el juez; de ahí, «alcalde»"], ["بَلَد", "balad", "país; «baladí» viene de aquí"], ["مَخْزَن", "makhzan", "almacén (al-makhzan)"],
    ] },
  });
})();
