/*
 * Polilingo — Japonés. Cada texto va separado por espacios en trozos, igual en
 * kanji y en kana: así se ordenan las frases y se pone la lectura encima.
 * El rōmaji sale solo del kana.
 */
(function () {
  "use strict";
  const PL = window.PL;
  const FILAS = { "": "あいうえお", k: "かきくけこ", s: "さしすせそ", t: "たちつてと", n: "なにぬねの", h: "はひふへほ", m: "まみむめも", r: "らりるれろ", g: "がぎぐげご", z: "ざじずぜぞ", d: "だぢづでど", b: "ばびぶべぼ", p: "ぱぴぷぺぽ" };
  const R = { や: "ya", ゆ: "yu", よ: "yo", わ: "wa", を: "o", ん: "n" };
  Object.keys(FILAS).forEach((c) => [...FILAS[c]].forEach((k, i) => { R[k] = c + "aiueo"[i]; }));
  Object.assign(R, { し: "shi", ち: "chi", つ: "tsu", ふ: "fu", じ: "ji", ぢ: "ji", づ: "zu" });
  const aHira = (t) => t.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  function romaji(kana) {
    return kana.split(" ").map((trozo) => {
      const t = aHira(trozo);
      if (t === "は") return "wa";
      if (t === "へ") return "e";
      let o = "", doble = false;
      for (let i = 0; i < t.length; i++) {
        const c = t[i], s = t[i + 1];
        if (c === "っ") { doble = true; continue; }
        if (c === "ー") { o += o.slice(-1); continue; }
        let r = R[c];
        if (r === undefined) { o += c.replace("、", ",").replace("。", "").replace("？", "?").replace("！", "!"); continue; }
        if ("ゃゅょ".includes(s)) { r = r.slice(0, -1); r = (/(sh|ch|j)$/.test(r) ? r : r + "y") + { ゃ: "a", ゅ: "u", ょ: "o" }[s]; i++; }
        else if ("ぁぃぇぉ".includes(s)) { r = r.replace(/[aiueo]$/, "") + { ぁ: "a", ぃ: "i", ぇ: "e", ぉ: "o" }[s]; i++; }
        if (c === "ん" && /[あいうえおやゆよ]/.test(s || "")) r = "n'";
        if (doble) { o += r.startsWith("ch") ? "t" : r[0]; doble = false; }
        o += r;
      }
      return o;
    }).join(" ").replace(/ ([,?!])/g, "$1");
  }
  // Dos saludos que llevan dentro la partícula は, que suena «wa»
  const APARTE = { こんにちは: "konnichiwa", こんばんは: "konbanwa" };
  const romajiDe = (k) => (aHira(k) === "は" ? "ha" : aHira(k) === "へ" ? "he" : romaji(k));
  const kanas = (base) => {
    const c = (t) => [...t].map((k) => ({ signo: k, son: romajiDe(k) }));
    return base.map(([nombre, t, nota]) => ({ nombre, nota, items: c(t) }));
  };
  const H = [["Vocales", "あいうえお", "Suenan casi como en español. La u se dice sin redondear los labios."], ["Con K", "かきくけこ"], ["Con S", "さしすせそ", "Ojo: し es «shi»."], ["Con T", "たちつてと", "Ojo: ち es «chi» y つ es «tsu»."], ["Con N", "なにぬねの"], ["Con H", "はひふへほ", "La h es aspirada, y ふ se sopla como «fu»."], ["Con M", "まみむめも"], ["Con Y y con W", "やゆよわをん", "を solo se usa como partícula y suena «o»."], ["Con R", "らりるれろ", "Siempre como la r de «pero», nunca como la de «perro»."], ["Con G y con Z", "がぎぐげござじずぜぞ", "Dos rayitas hacen sonora la letra: か, ka → が, ga."], ["Con D, con B y con P", "だでどばびぶべぼぱぴぷぺぽ", "Un circulito convierte la h en p: は → ぱ."],
    ["Combinadas", ["きゃ", "しゅ", "ちょ", "にゃ", "りょ", "じゃ"], "Una や, ゆ o よ pequeña se funde con la anterior. Y una っ pequeña dobla la consonante que sigue: きっぷ, kippu."]];
  const aKata = (t) => t.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

  PL.idioma("ja", {
    nombre: "Japonés", propio: "日本語", sello: "あ", voz: "ja", alfabeto: "Hiragana y katakana",
    intro: "Se escribe con tres sistemas a la vez: hiragana para la gramática, katakana para las palabras extranjeras y kanji para las ideas. Aquí verás siempre la lectura encima.",
    sinEspacios: true, romaji, aHira,
    prepara(x) { x.trozos = x.texto.split(" "); x.kana = (x.lectura || x.texto).split(" "); x.lectura = APARTE[x.kana[0]] || romaji(x.kana.join(" ")); x.texto = x.trozos.join(""); x.voz = x.texto; },
    textos: {
      saludos: [`こんにちは
さようなら
おはよう ございます
こんばんは
ありがとう
お願いします | おねがいします
はい
いいえ
すみません
またね`, `お元気 です か？ | おげんき です か？
元気 です。 ありがとう。 | げんき です。 ありがとう。
はじめまして。
スペイン語 を 話します か？ | スペインご を はなします か？
わかりません。`],
      personas: [`私 | わたし
あなた
男の人 | おとこのひと
女の人 | おんなのひと
男の子 | おとこのこ
女の子 | おんなのこ
友達 | ともだち
名前 | なまえ
先生 | せんせい
学生 | がくせい`, `私 は アナ です。 | わたし は アナ です。
お名前 は 何 です か？ | おなまえ は なん です か？
スペイン から 来ました。 | スペイン から きました。
マドリード に 住んで います。 | マドリード に すんで います。
学生 です。 | がくせい です。`],
      numeros: [`一 | いち
二 | に
三 | さん
四 | よん | =し
五 | ご
六 | ろく
七 | なな | =しち
八 | はち
九 | きゅう | =く
十 | じゅう`, `何歳 です か？ | なんさい です か？
二十歳 です。 | はたち です。
今 何時 です か？ | いま なんじ です か？
三時 です。 | さんじ です。
コーヒー を 二つ ください。 | コーヒー を ふたつ ください。`],
      familia: [`家族 | かぞく
母 | はは | es:mi madre
父 | ちち | es:mi padre
兄 | あに | es:mi hermano mayor
姉 | あね | es:mi hermana mayor
息子 | むすこ
娘 | むすめ
おじいさん
おばあさん
赤ちゃん | あかちゃん`, `これ は 母 です。 | これ は はは です。
兄 が います。 | あに が います。 | es:Tengo un hermano mayor.
子供 が います か？ | こども が います か？
私 の 家族 は 大きい です。 | わたし の かぞく は おおきい です。
父 は 医者 です。 | ちち は いしゃ です。`],
      comida: [`水 | みず
パン
コーヒー
お茶 | おちゃ
牛乳 | ぎゅうにゅう
果物 | くだもの
肉 | にく
魚 | さかな
ご飯 | ごはん
卵 | たまご`, `お腹 が すきました。 | おなか が すきました。
水 が 欲しい です。 | みず が ほしい です。
コーヒー が 好き です。 | コーヒー が すき です。
肉 を 食べません。 | にく を たべません。
パン は おいしい です。`],
      restaurante: [`レストラン
テーブル
メニュー
お会計 | おかいけい
コップ
皿 | さら
ビール
朝ご飯 | あさごはん
晩ご飯 | ばんごはん
店員 | てんいん`, `二人 です。 テーブル を お願いします。 | ふたり です。 テーブル を おねがいします。
お会計 を お願いします。 | おかいけい を おねがいします。
おすすめ は 何 です か？ | おすすめ は なん です か？
私 は ベジタリアン です。 | わたし は ベジタリアン です。
とても おいしい です！`],
      ciudad: [`通り | とおり
町 | まち
ホテル
駅 | えき
空港 | くうこう
銀行 | ぎんこう
店 | みせ
博物館 | はくぶつかん
病院 | びょういん
トイレ`, `トイレ は どこ です か？
ホテル は 近い です。 | ホテル は ちかい です。
駅 を 探して います。 | えき を さがして います。
この 近く に 銀行 が あります か？ | この ちかく に ぎんこう が あります か？
道 に 迷いました。 | みち に まよいました。`],
      transporte: [`電車 | でんしゃ
バス
車 | くるま
飛行機 | ひこうき
自転車 | じてんしゃ
切符 | きっぷ
右 に | みぎ に
左 に | ひだり に
まっすぐ
遠い | とおい`, `切符 を 一枚 ください。 | きっぷ を いちまい ください。
電車 は 何時 に 出ます か？ | でんしゃ は なんじ に でます か？
右 に 曲がって ください。 | みぎ に まがって ください。
遠い です か？ | とおい です か？
空港 へ 行きます。 | くうこう へ いきます。`],
      tiempo: [`今日 | きょう
明日 | あした
昨日 | きのう
今 | いま
日 | ひ
週 | しゅう
月 | つき
年 | とし
朝 | あさ
夜 | よる`, `今日 は 月曜日 です。 | きょう は げつようび です。
また 明日。 | また あした。
明日 働きます。 | あした はたらきます。
今日 は 何曜日 です か？ | きょう は なんようび です か？
時間 が ありません。 | じかん が ありません。`],
      casa: [`家 | いえ | =うち
部屋 | へや
台所 | だいどころ
ドア
窓 | まど
ベッド
椅子 | いす
鍵 | かぎ
電話 | でんわ
本 | ほん`, `私 の 家 は 小さい です。 | わたし の いえ は ちいさい です。
鍵 は テーブル の 上 です。 | かぎ は テーブル の うえ です。
私 の 電話 は どこ です か？ | わたし の でんわ は どこ です か？
窓 を 開けて ください。 | まど を あけて ください。
本 は 面白い です。 | ほん は おもしろい です。`],
      describir: [`大きい | おおきい
小さい | ちいさい
いい | =よい | =良い
悪い | わるい
新しい | あたらしい
古い | ふるい
高い | たかい
安い | やすい
熱い | あつい
冷たい | つめたい`, `とても 高い です。 | とても たかい です。
コーヒー は 冷たい です。 | コーヒー は つめたい です。
いい 考え です。 | いい かんがえ です。
車 は 新しい です。 | くるま は あたらしい です。
町 は きれい です。 | まち は きれい です。`],
      compras: [`赤 | あか
青 | あお
緑 | みどり
黄色 | きいろ
黒 | くろ
白 | しろ
服 | ふく
シャツ
靴 | くつ
コート`, `いくら です か？
青 が 好き です。 | あお が すき です。
シャツ は 白い です。 | シャツ は しろい です。
黒い 靴 を 探して います。 | くろい くつ を さがして います。
カード で 払えます か？ | カード で はらえます か？`],
      verbos: [`食べる | たべる
飲む | のむ
話す | はなす
行く | いく
見る | みる
読む | よむ
書く | かく
寝る | ねる
働く | はたらく
買う | かう`, `本 を 読みます。 | ほん を よみます。
日本語 を 少し 話します。 | にほんご を すこし はなします。
会社 で 働いて います。 | かいしゃ で はたらいて います。 | es:Trabajo en una empresa.
何 を して います か？ | なに を して います か？
海 へ 行きたい です。 | うみ へ いきたい です。 | es:Quiero ir al mar.`],
      salud: [`医者 | いしゃ
薬局 | やっきょく
薬 | くすり
頭 | あたま
手 | て
お腹 | おなか
痛み | いたみ
病気 | びょうき
助け | たすけ
警察 | けいさつ`, `医者 が 必要 です。 | いしゃ が ひつよう です。
頭 が 痛い です。 | あたま が いたい です。
病気 です。 | びょうき です。
警察 を 呼んで ください。 | けいさつ を よんで ください。
薬局 は どこ です か？ | やっきょく は どこ です か？`],
    },
    notas: {
      saludos: "<b>Konnichiwa</b> y <b>konbanwa</b> se escriben con は al final, pero suena «wa». <b>Sumimasen</b> sirve para pedir perdón, llamar la atención y hasta dar las gracias.",
      personas: "El verbo va al final: <b>watashi wa Ana desu</b>, «yo, Ana soy». La partícula <b>wa</b> (は) marca de qué se habla. «Yo» y «tú» se omiten casi siempre, y «tú» (<b>anata</b>) puede sonar brusco: mejor el nombre con <b>-san</b>.",
      numeros: "Cuatro, siete y nueve tienen dos lecturas; aquí van las más seguras: <b>yon</b>, <b>nana</b>, <b>kyuu</b>. Las cosas se cuentan con otros números: <b>hitotsu, futatsu, mittsu</b>.",
      familia: "Hay dos palabras para cada familiar. De los tuyos: <b>haha</b>, <b>chichi</b>. De los de otro, con respeto: <b>okaasan</b>, <b>otousan</b>. Y no hay «hermano» a secas: es mayor (<b>ani</b>) o menor (<b>otouto</b>).",
      comida: "<b>Pan</b> es pan: la palabra llegó con los portugueses en el siglo XVI. Con «me gusta» la cosa lleva <b>ga</b>: <b>koohii ga suki desu</b>.",
      restaurante: "<b>Kudasai</b> pide cosas («deme»); <b>onegaishimasu</b> es más suave y vale para casi todo. Antes de comer se dice <b>itadakimasu</b>.",
      ciudad: "La pregunta se hace con <b>ka</b> al final, sin cambiar el orden. «Hay» es <b>arimasu</b> para cosas e <b>imasu</b> para personas y animales.",
      transporte: "<b>Ni</b> y <b>e</b> (へ) marcan hacia dónde vas. Los trenes salen a su hora de verdad: apréndete <b>nanji ni</b>, «a qué hora».",
      tiempo: "No hay futuro: <b>hatarakimasu</b> es «trabajo» y «trabajaré», y lo aclara <b>ashita</b>. Los días llevan nombre de astros y elementos: <b>getsuyoubi</b>, lunes, es «el día de la luna».",
      casa: "«De» es <b>no</b>, pero al revés que en español: <b>watashi no ie</b>, «yo-de casa». Así con todo lo que posees.",
      describir: "Los adjetivos en <b>-i</b> funcionan como verbos: <b>takai</b> es «es caro» y <b>takakunai</b>, «no es caro». No cambian de género ni de número. <b>Takai</b> también es «alto».",
      compras: "Los colores de aquí son nombres; delante de otra palabra muchos toman <b>-i</b>: <b>kuro</b>, <b>kuroi kutsu</b>. <b>Ao</b> incluye algunos verdes: el del semáforo, por ejemplo.",
      verbos: "Es la forma del diccionario, la que usas con amigos. La educada acaba en <b>-masu</b>: <b>taberu</b>, <b>tabemasu</b>. El verbo no cambia con la persona: yo, tú o ellos, siempre igual.",
      salud: "Para pedir auxilio se grita <b>tasukete!</b> «Me duele…» es la parte del cuerpo y <b>ga itai desu</b>.",
    },
    letras: kanas(H).map((g) => Object.assign(g, { grupo: "Hiragana" })).concat(kanas(H.map(([n, t, x]) => [n, typeof t === "string" ? aKata(t) : t.map(aKata), n === "Vocales" ? "Los mismos sonidos con otro dibujo. Se usa para palabras extranjeras y nombres como el tuyo. Una raya, ー, alarga la vocal: コーヒー, koohii." : undefined])).map((g) => Object.assign(g, { grupo: "Katakana" }))),
    pistas: { titulo: "Te van a sonar", desc: "Palabras que llegaron a Japón de otras lenguas. Dilas despacio y las reconocerás.", items: [
      ["パン", "pan", "pan (del portugués)"], ["タバコ", "tabako", "tabaco"], ["カステラ", "kasutera", "bizcocho «de Castilla»"], ["ボタン", "botan", "botón"], ["テレビ", "terebi", "televisión"], ["レストラン", "resutoran", "restaurante"], ["チョコレート", "chokoreeto", "chocolate"], ["アルバイト", "arubaito", "trabajo por horas (del alemán Arbeit)"], ["パエリア", "paeria", "paella"], ["マンション", "manshon", "ojo: un piso, no una mansión"], ["バイキング", "baikingu", "ojo: un bufé libre, no un vikingo"], ["ピーマン", "piiman", "pimiento verde (del francés piment)"],
    ] },
  });
})();
