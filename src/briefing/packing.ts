import type { GuideSet } from './guide';

/**
 * Feste Crew-Packliste von Tomek (Mittelmeer, 1 Woche, Mai bis Oktober), Stand 2026-12-13.
 * Deutsch ist das Original, Polnisch und Englisch übersetzt. Änderungen immer in allen drei Sprachen.
 */
export const PACKING: GuideSet = {
  de: {
    title: 'Crew-Packliste Mittelmeertörn (1 Woche)',
    intro:
      'Diese Liste gilt für eine Woche Segeln im Mittelmeer (z. B. Ionisches Meer, Sardinien, Kroatien) von Mai bis Oktober. ' +
      'Pack wenig, pack weich und halte Wichtiges griffbereit: An Bord ist jeder Zentimeter Stauraum knapp.',
    sections: [
      {
        heading: 'Grundregeln vorab',
        kind: 'info',
        items: [
          { t: 'Weiche Tasche statt Koffer', h: 'Seesack oder faltbare Reisetasche. Hartschalenkoffer passen in keine Kajüte und kein Staufach.' },
          { t: 'Eine Tasche pro Person reicht', h: 'Handgepäck plus eine weiche Tasche bis ca. 10 kg. Man trägt an Bord die meiste Zeit Badesachen und T-Shirt.' },
          { t: 'Wichtiges wasserdicht', h: 'Ausweis, Geld, Handy und Medikamente gehören an Bord in einen Drybag oder Zip-Beutel.' },
          { t: 'Strom ist knapp', h: '230 V gibt es meist nur im Hafen. Unterwegs lädt man über 12 V und USB.' },
        ],
      },
      {
        heading: 'Dokumente und Geld',
        intro: 'Alles hier gehört ins Handgepäck, nie in die aufgegebene Tasche.',
        kind: 'check',
        items: [
          { t: 'Personalausweis oder Reisepass', h: 'bis nach der Reise gültig' },
          { t: 'Flugtickets und Bordkarten', h: 'auch offline auf dem Handy' },
          { t: 'Krankenversicherungskarte mit EHIC (Rückseite)', h: 'und Nachweis der Auslandsreise-Krankenversicherung' },
          { t: 'Führerschein', h: 'falls ein Mietwagen oder Roller geplant ist' },
          { t: 'Segelschein oder Funkzeugnis', h: 'falls vorhanden, als Kopie oder Foto' },
          { t: 'Bargeld in Euro, auch kleine Scheine', h: 'Hafengebühren, Moorings in Buchten, Bäckerei und Taverne laufen oft nur bar' },
          { t: 'Kredit- und Girokarte' },
          { t: 'Bordkasse-App (Tricount oder Splitwise) installiert und der Crew-Gruppe beigetreten', h: 'Wir führen die Bordkasse digital in einer App statt mit Bargeld-Dose und Zetteln.' },
        ],
      },
      {
        heading: 'Kleidung',
        intro:
          'Die Mengen reichen für sieben Tage, weil an Bord wenig getragen und manches im Hafen gewaschen wird. ' +
          'Luftige Kleidung, die schnell trocknet, schlägt Baumwolle.',
        kind: 'check',
        items: [
          { t: '5–6 T-Shirts oder Tops', h: 'Funktionsstoff trocknet schneller' },
          { t: '2 Langarmshirts mit UV-Schutz', h: 'gegen Sonnenbrand an Schultern und Armen' },
          { t: '2–3 kurze Hosen', h: 'eine davon als Badeshorts nutzbar' },
          { t: '1 lange, leichte Hose', h: 'für Abende und Nachtfahrten' },
          { t: '1 Fleece oder Pullover', h: 'abends auf dem Wasser wird es kühl' },
          { t: '1 winddichte Jacke (Softshell)', h: 'auch im Hochsommer bei Starkwind' },
          { t: '2 Badesachen', h: 'eine Garnitur ist immer nass' },
          { t: '7× Unterwäsche und Socken', h: 'Socken für kühle Abende' },
          { t: '1 Schlafsachen', h: 'leicht, Kajüten sind warm' },
          { t: '1 Outfit für den Abend an Land', h: 'Hemd oder Kleid, ein Paar leichte Schuhe' },
          { t: '1 Kappe oder Sonnenhut', h: 'mit Band oder Kinnriemen, sonst geht er über Bord' },
          { t: '1 Buff oder Mütze', h: 'vor allem im Mai und Oktober' },
        ],
        after: [
          {
            label: 'Nach Saison',
            text:
              'Im Mai, Juni und Oktober liegen die Abende bei etwa 15 °C und das Wasser ist noch frisch, also Fleece und lange Hose fest einplanen. ' +
              'Im Juli und August braucht man kaum Warmes, aber Meltemi (Ägäis) oder Mistral (Sardinien, Korsika) machen die Windjacke trotzdem zum Pflichtteil.',
          },
        ],
      },
      {
        heading: 'Persönliche Segelausrüstung',
        intro: 'Das Boot bringt Rettungswesten, Leinen und Sicherheitsausrüstung mit. Diese Dinge braucht jeder selbst.',
        kind: 'check',
        items: [
          { t: 'Bootsschuhe mit heller, rutschfester Sohle (Pflicht)', h: 'schwarze Sohlen hinterlassen Streifen auf Deck' },
          { t: 'Badeschuhe oder Wasserschuhe', h: 'Seeigel an Felsen und Stegen' },
          { t: 'Segelhandschuhe (halbe Finger)', h: 'für Leinen und Ankerkette' },
          { t: 'Wasserdichte Segeljacke', h: 'im Mai und Oktober fest einplanen, im Hochsommer gegen Spritzwasser nützlich' },
          { t: 'Polarisierte Sonnenbrille mit Halteband' },
          { t: 'Stirnlampe', h: 'am besten mit Rotlicht für Nachtfahrten' },
          { t: 'Taschenmesser oder Multitool', h: 'nur im aufgegebenen Gepäck' },
        ],
      },
      {
        heading: 'Sonnenschutz und Gesundheit',
        intro:
          'Auf dem Wasser verbrennt man deutlich schneller als an Land, weil Wasser und Deck die Sonne zurückwerfen. ' +
          'An Bord gibt es eine Bordapotheke, aber persönliche Dinge bringt jeder selbst mit.',
        kind: 'check',
        items: [
          { t: 'Sonnencreme LSF 50, wasserfest, möglichst riffreundlich', h: 'rund eine große Flasche pro Person und Woche' },
          { t: 'Lippenpflege mit LSF' },
          { t: 'After-Sun oder Aloe-Vera-Gel' },
          { t: 'Mittel gegen Seekrankheit', h: 'in der Apotheke beraten lassen und vor dem Ablegen nehmen, nicht erst wenn es losgeht' },
          { t: 'Eigene Medikamente für die ganze Woche plus Reserve', h: 'im Handgepäck' },
          { t: 'Pflaster und Blasenpflaster' },
          { t: 'Desinfektionsspray', h: 'für kleine Schnitte an Muscheln und Felsen' },
          { t: 'Mückenschutz', h: 'in ruhigen Buchten und Häfen kommen abends Mücken' },
          { t: 'Gel gegen Stiche und Quallenkontakt' },
          { t: 'Ohrstöpsel', h: 'gegen klappernde Fallen, Generator und Nachbarn im Hafen' },
          { t: 'Elektrolyt-Pulver', h: 'für heiße Tage' },
        ],
      },
      {
        heading: 'Hygiene und Bad',
        intro: 'Die Wassertanks fassen nur ein paar hundert Liter für alle. Wer sparsam duscht, hat am Ende der Woche noch Wasser.',
        kind: 'check',
        items: [
          { t: 'Kleiner Kulturbeutel zum Aufhängen' },
          { t: 'Biologisch abbaubares Duschgel und Shampoo', h: 'das man auch nach dem Baden in der Bucht nutzen kann' },
          { t: 'Zahnbürste, Zahnpasta, Deo, Haargummis' },
          { t: 'Mikrofaser-Handtuch und ein Strandtuch', h: 'Mikrofaser trocknet schnell' },
          { t: 'Feuchttücher in kleiner Packung' },
          { t: 'Rasierer, Kontaktlinsen und Pflegemittel', h: 'falls nötig' },
        ],
        after: [
          {
            label: 'Bordtoilette',
            text: 'Nichts außer Körperausscheidungen hinein, Papier in den Eimer daneben. Der Skipper erklärt die Bedienung beim Einchecken.',
          },
        ],
      },
      {
        heading: 'Technik und Elektronik',
        intro: 'Unterwegs gibt es Strom fast nur über 12-V-Buchsen und USB, und alle wollen gleichzeitig laden.',
        kind: 'check',
        items: [
          { t: 'Handy mit Ladekabel' },
          { t: 'Powerbank mit mindestens 10.000 mAh', h: 'nur im Handgepäck' },
          { t: 'USB-Ladegerät mit mehreren Anschlüssen', h: 'für den Hafen' },
          { t: 'Wasserdichte Handyhülle mit Umhängeband' },
          { t: 'Kopfhörer, E-Reader oder Tablet', h: 'mit vorab geladenen Inhalten' },
        ],
      },
      {
        heading: 'Baden, Freizeit und Landgänge',
        kind: 'check',
        items: [
          { t: 'Taucherbrille und Schnorchel', h: 'eine eigene Maske passt besser als die vom Boot' },
          { t: 'Flossen', h: 'falls Platz ist' },
          { t: 'Faltbarer Rucksack oder Strandtasche', h: 'für Landgänge und Einkäufe' },
          { t: 'Wiederverwendbare Trinkflasche (0,75–1 l)', h: 'auch zum Schutz vor Plastikflut an Bord' },
          { t: '5–10 Klammern mit Namen', h: 'Handtücher und Badesachen fliegen sonst von der Reling' },
          { t: 'Buch, Kartenspiel oder Reisespiel', h: 'für ruhige Abende vor Anker' },
          { t: 'Kleine Taschenlampe oder Lichterkette', h: 'für das Cockpit am Abend' },
        ],
      },
      {
        heading: 'Was zu Hause bleibt',
        kind: 'avoid',
        items: [
          { t: 'Hartschalenkoffer und Rollkoffer' },
          { t: 'Schuhe mit schwarzer oder harter Sohle, High Heels' },
          { t: 'Föhn, Glätteisen und andere Geräte mit hoher Leistung', h: 'das Bordnetz schafft sie nicht' },
          { t: 'Teurer Schmuck und unnötige Wertsachen' },
          { t: '„Für alle Fälle“-Kleidung', h: 'was du zu Hause überlegst, brauchst du an Bord nicht' },
        ],
      },
      {
        heading: 'Abreise-Check',
        intro: 'Vor dem Losfahren zum Flughafen einmal durchgehen:',
        kind: 'check',
        items: [
          { t: 'Ausweis, Bordkarten, Bargeld und Karten im Handgepäck' },
          { t: 'Medikamente und Powerbank im Handgepäck' },
          { t: 'Bootsschuhe eingepackt' },
          { t: 'Offline-Karten und Apps geladen' },
          { t: 'Ankunftszeit und Treffpunkt in der Marina bekannt' },
        ],
      },
    ],
  },

  pl: {
    title: 'Lista rzeczy dla załogi – rejs po Morzu Śródziemnym (1 tydzień)',
    intro:
      'Ta lista dotyczy tygodnia żeglowania po Morzu Śródziemnym (np. Morze Jońskie, Sardynia, Chorwacja) od maja do października. ' +
      'Pakuj mało, pakuj w miękką torbę i trzymaj ważne rzeczy pod ręką: na pokładzie każdy centymetr schowka jest na wagę złota.',
    sections: [
      {
        heading: 'Najważniejsze zasady',
        kind: 'info',
        items: [
          { t: 'Miękka torba zamiast walizki', h: 'Worek żeglarski lub składana torba podróżna. Twarda walizka nie zmieści się w żadnej kabinie ani schowku.' },
          { t: 'Jedna torba na osobę wystarczy', h: 'Bagaż podręczny plus jedna miękka torba do ok. 10 kg. Na pokładzie przez większość czasu chodzi się w stroju kąpielowym i koszulce.' },
          { t: 'Ważne rzeczy w wodoszczelnym opakowaniu', h: 'Dokumenty, pieniądze, telefon i leki trzymamy na pokładzie w worku wodoszczelnym (drybag) lub woreczku strunowym.' },
          { t: 'Prądu jest mało', h: '230 V jest zwykle tylko w porcie. W drodze ładujemy przez 12 V i USB.' },
        ],
      },
      {
        heading: 'Dokumenty i pieniądze',
        intro: 'Wszystko z tej listy pakujemy do bagażu podręcznego, nigdy do bagażu rejestrowanego.',
        kind: 'check',
        items: [
          { t: 'Dowód osobisty lub paszport', h: 'ważny do końca podróży' },
          { t: 'Bilety lotnicze i karty pokładowe', h: 'także offline w telefonie' },
          { t: 'Karta ubezpieczenia zdrowotnego z EKUZ', h: 'oraz potwierdzenie ubezpieczenia podróżnego za granicą' },
          { t: 'Prawo jazdy', h: 'jeśli planujemy wynajem samochodu lub skutera' },
          { t: 'Patent żeglarski lub świadectwo radiooperatora', h: 'jeśli masz, jako kopia lub zdjęcie' },
          { t: 'Gotówka w euro, także drobne banknoty', h: 'opłaty portowe, boje w zatokach, piekarnia i tawerna często tylko za gotówkę' },
          { t: 'Karta kredytowa i debetowa' },
          { t: 'Aplikacja do kasy jachtowej (Tricount lub Splitwise) zainstalowana, dołączenie do grupy załogi', h: 'Kasę jachtową prowadzimy cyfrowo w aplikacji zamiast puszki z gotówką i karteczek.' },
        ],
      },
      {
        heading: 'Ubrania',
        intro:
          'Ilości wystarczą na siedem dni, bo na pokładzie nosi się niewiele, a część rzeczy można wyprać w porcie. ' +
          'Przewiewne, szybkoschnące ubrania są lepsze niż bawełna.',
        kind: 'check',
        items: [
          { t: '5–6 koszulek lub topów', h: 'materiał techniczny schnie szybciej' },
          { t: '2 koszulki z długim rękawem z filtrem UV', h: 'chronią ramiona i barki przed oparzeniem' },
          { t: '2–3 pary krótkich spodenek', h: 'jedne mogą służyć jako kąpielówki' },
          { t: '1 para długich, lekkich spodni', h: 'na wieczory i nocne przeloty' },
          { t: '1 polar lub sweter', h: 'wieczorem na wodzie robi się chłodno' },
          { t: '1 kurtka wiatroszczelna (softshell)', h: 'także w środku lata przy silnym wietrze' },
          { t: '2 stroje kąpielowe', h: 'jeden jest zawsze mokry' },
          { t: '7× bielizna i skarpetki', h: 'skarpetki na chłodne wieczory' },
          { t: '1 piżama', h: 'lekka, w kabinach jest ciepło' },
          { t: '1 strój na wieczór na lądzie', h: 'koszula lub sukienka, para lekkich butów' },
          { t: '1 czapka z daszkiem lub kapelusz', h: 'z paskiem lub sznurkiem pod brodę, inaczej wyląduje za burtą' },
          { t: '1 buff lub czapka', h: 'zwłaszcza w maju i październiku' },
        ],
        after: [
          {
            label: 'W zależności od sezonu',
            text:
              'W maju, czerwcu i październiku wieczory mają około 15 °C, a woda jest jeszcze chłodna, więc polar i długie spodnie są obowiązkowe. ' +
              'W lipcu i sierpniu ciepłe rzeczy prawie się nie przydają, ale meltemi (Morze Egejskie) lub mistral (Sardynia, Korsyka) i tak sprawiają, że kurtka wiatroszczelna jest obowiązkowa.',
          },
        ],
      },
      {
        heading: 'Osobisty sprzęt żeglarski',
        intro: 'Jacht ma kamizelki ratunkowe, liny i sprzęt bezpieczeństwa. Poniższe rzeczy każdy zabiera sam.',
        kind: 'check',
        items: [
          { t: 'Buty żeglarskie z jasną, antypoślizgową podeszwą (obowiązkowo)', h: 'czarne podeszwy zostawiają smugi na pokładzie' },
          { t: 'Buty do wody', h: 'jeżowce na skałach i przy pomostach' },
          { t: 'Rękawiczki żeglarskie (bez palców)', h: 'do lin i łańcucha kotwicznego' },
          { t: 'Wodoodporna kurtka żeglarska', h: 'w maju i październiku obowiązkowo, w środku lata przydatna przeciw bryzgom' },
          { t: 'Okulary przeciwsłoneczne z polaryzacją i paskiem' },
          { t: 'Latarka czołowa', h: 'najlepiej z czerwonym światłem na nocne przeloty' },
          { t: 'Scyzoryk lub multitool', h: 'tylko w bagażu rejestrowanym' },
        ],
      },
      {
        heading: 'Ochrona przed słońcem i zdrowie',
        intro:
          'Na wodzie opala się znacznie szybciej niż na lądzie, bo woda i pokład odbijają słońce. ' +
          'Na pokładzie jest apteczka, ale rzeczy osobiste każdy zabiera sam.',
        kind: 'check',
        items: [
          { t: 'Krem z filtrem SPF 50, wodoodporny, najlepiej przyjazny rafom', h: 'około jedna duża butelka na osobę na tydzień' },
          { t: 'Pomadka do ust z filtrem' },
          { t: 'Balsam po opalaniu lub żel aloesowy' },
          { t: 'Środek na chorobę morską', h: 'poradź się w aptece i weź przed wypłynięciem, nie dopiero gdy się zacznie' },
          { t: 'Własne leki na cały tydzień plus zapas', h: 'w bagażu podręcznym' },
          { t: 'Plastry i plastry na pęcherze' },
          { t: 'Spray dezynfekujący', h: 'na drobne skaleczenia o muszle i skały' },
          { t: 'Środek na komary', h: 'w spokojnych zatokach i portach wieczorem pojawiają się komary' },
          { t: 'Żel na ukąszenia i oparzenia meduz' },
          { t: 'Zatyczki do uszu', h: 'na stukające fały, agregat i sąsiadów w porcie' },
          { t: 'Elektrolity w proszku', h: 'na upalne dni' },
        ],
      },
      {
        heading: 'Higiena i łazienka',
        intro: 'Zbiorniki na wodę mieszczą tylko kilkaset litrów dla wszystkich. Kto oszczędnie się myje, ma wodę jeszcze pod koniec tygodnia.',
        kind: 'check',
        items: [
          { t: 'Mała kosmetyczka do powieszenia' },
          { t: 'Biodegradowalny żel pod prysznic i szampon', h: 'można ich używać także po kąpieli w zatoce' },
          { t: 'Szczoteczka, pasta do zębów, dezodorant, gumki do włosów' },
          { t: 'Ręcznik z mikrofibry i ręcznik plażowy', h: 'mikrofibra szybko schnie' },
          { t: 'Chusteczki nawilżane w małym opakowaniu' },
          { t: 'Maszynka do golenia, soczewki kontaktowe i płyn', h: 'jeśli potrzebne' },
        ],
        after: [
          {
            label: 'Toaleta jachtowa',
            text: 'Wrzucamy tylko to, co z organizmu, papier do kosza obok. Skipper wyjaśni obsługę przy zaokrętowaniu.',
          },
        ],
      },
      {
        heading: 'Elektronika',
        intro: 'W drodze prąd jest prawie tylko z gniazd 12 V i USB, a wszyscy chcą ładować jednocześnie.',
        kind: 'check',
        items: [
          { t: 'Telefon z kablem do ładowania' },
          { t: 'Powerbank co najmniej 10 000 mAh', h: 'tylko w bagażu podręcznym' },
          { t: 'Ładowarka USB z kilkoma gniazdami', h: 'do portu' },
          { t: 'Wodoszczelne etui na telefon ze smyczą' },
          { t: 'Słuchawki, czytnik e-booków lub tablet', h: 'z wcześniej pobranymi treściami' },
        ],
      },
      {
        heading: 'Kąpiele, czas wolny i wyjścia na ląd',
        kind: 'check',
        items: [
          { t: 'Maska i fajka', h: 'własna maska pasuje lepiej niż ta z jachtu' },
          { t: 'Płetwy', h: 'jeśli jest miejsce' },
          { t: 'Składany plecak lub torba plażowa', h: 'na wyjścia na ląd i zakupy' },
          { t: 'Butelka wielokrotnego użytku (0,75–1 l)', h: 'także przeciw zalewowi plastiku na pokładzie' },
          { t: '5–10 klamerek z imieniem', h: 'inaczej ręczniki i stroje kąpielowe odfruną z relingu' },
          { t: 'Książka, karty lub gra podróżna', h: 'na spokojne wieczory na kotwicy' },
          { t: 'Mała latarka lub girlanda świetlna', h: 'do kokpitu wieczorem' },
        ],
      },
      {
        heading: 'Co zostaje w domu',
        kind: 'avoid',
        items: [
          { t: 'Twarde walizki i walizki na kółkach' },
          { t: 'Buty z czarną lub twardą podeszwą, szpilki' },
          { t: 'Suszarka, prostownica i inne urządzenia dużej mocy', h: 'instalacja jachtowa ich nie uciągnie' },
          { t: 'Drogą biżuterię i niepotrzebne kosztowności' },
          { t: 'Ubrania „na wszelki wypadek”', h: 'nad czym zastanawiasz się w domu, tego na pokładzie nie potrzebujesz' },
        ],
      },
      {
        heading: 'Kontrola przed wyjazdem',
        intro: 'Sprawdź raz przed wyjazdem na lotnisko:',
        kind: 'check',
        items: [
          { t: 'Dokument, karty pokładowe, gotówka i karty w bagażu podręcznym' },
          { t: 'Leki i powerbank w bagażu podręcznym' },
          { t: 'Buty żeglarskie spakowane' },
          { t: 'Mapy offline i aplikacje pobrane' },
          { t: 'Znana godzina przyjazdu i miejsce spotkania w marinie' },
        ],
      },
    ],
  },

  en: {
    title: 'Crew packing list – Mediterranean sailing trip (1 week)',
    intro:
      'This list is for one week of sailing in the Mediterranean (e.g. Ionian Sea, Sardinia, Croatia) from May to October. ' +
      'Pack light, pack soft and keep the important things at hand: on board, every inch of storage counts.',
    sections: [
      {
        heading: 'Ground rules',
        kind: 'info',
        items: [
          { t: 'Soft bag instead of a suitcase', h: 'Duffel or foldable travel bag. Hard-shell suitcases fit in no cabin and no locker.' },
          { t: 'One bag per person is enough', h: 'Hand luggage plus one soft bag up to about 10 kg. On board you wear swimwear and a T-shirt most of the time.' },
          { t: 'Keep the important things waterproof', h: 'ID, money, phone and medication go into a dry bag or zip bag on board.' },
          { t: 'Power is scarce', h: '230 V is usually only available in port. Under way you charge via 12 V and USB.' },
        ],
      },
      {
        heading: 'Documents and money',
        intro: 'Everything here goes into your hand luggage, never into checked baggage.',
        kind: 'check',
        items: [
          { t: 'ID card or passport', h: 'valid until after the trip' },
          { t: 'Flight tickets and boarding passes', h: 'also offline on your phone' },
          { t: 'Health insurance card with EHIC', h: 'and proof of travel health insurance' },
          { t: 'Driving licence', h: 'if a rental car or scooter is planned' },
          { t: 'Sailing licence or radio certificate', h: 'if you have one, as a copy or photo' },
          { t: 'Cash in euros, including small notes', h: 'harbour fees, moorings in bays, bakery and taverna are often cash only' },
          { t: 'Credit and debit card' },
          { t: 'Kitty app (Tricount or Splitwise) installed and crew group joined', h: 'We keep the boat kitty digitally in an app instead of a cash tin and paper notes.' },
        ],
      },
      {
        heading: 'Clothing',
        intro:
          'The amounts are enough for seven days, because you wear little on board and some things can be washed in port. ' +
          'Light, quick-drying clothes beat cotton.',
        kind: 'check',
        items: [
          { t: '5–6 T-shirts or tops', h: 'technical fabric dries faster' },
          { t: '2 long-sleeve shirts with UV protection', h: 'against sunburn on shoulders and arms' },
          { t: '2–3 pairs of shorts', h: 'one can double as swim shorts' },
          { t: '1 pair of long, light trousers', h: 'for evenings and night passages' },
          { t: '1 fleece or jumper', h: 'evenings on the water get cool' },
          { t: '1 windproof jacket (softshell)', h: 'even in high summer when it blows' },
          { t: '2 sets of swimwear', h: 'one is always wet' },
          { t: '7× underwear and socks', h: 'socks for cool evenings' },
          { t: '1 set of nightwear', h: 'light, cabins are warm' },
          { t: '1 outfit for an evening ashore', h: 'shirt or dress, a pair of light shoes' },
          { t: '1 cap or sun hat', h: 'with a cord or chin strap, otherwise it goes overboard' },
          { t: '1 buff or beanie', h: 'especially in May and October' },
        ],
        after: [
          {
            label: 'By season',
            text:
              'In May, June and October evenings are around 15 °C and the water is still cool, so plan on a fleece and long trousers. ' +
              'In July and August you hardly need anything warm, but the Meltemi (Aegean) or Mistral (Sardinia, Corsica) still make the windproof jacket a must.',
          },
        ],
      },
      {
        heading: 'Personal sailing gear',
        intro: 'The boat provides life jackets, lines and safety equipment. Everyone brings these things themselves.',
        kind: 'check',
        items: [
          { t: 'Deck shoes with light, non-slip soles (required)', h: 'black soles leave marks on deck' },
          { t: 'Water shoes', h: 'sea urchins on rocks and jetties' },
          { t: 'Sailing gloves (half finger)', h: 'for lines and anchor chain' },
          { t: 'Waterproof sailing jacket', h: 'a must in May and October, useful against spray in high summer' },
          { t: 'Polarised sunglasses with a strap' },
          { t: 'Head torch', h: 'ideally with red light for night passages' },
          { t: 'Pocket knife or multitool', h: 'checked baggage only' },
        ],
      },
      {
        heading: 'Sun protection and health',
        intro:
          'On the water you burn much faster than on land, because water and deck reflect the sun. ' +
          'There is a first-aid kit on board, but everyone brings their personal items.',
        kind: 'check',
        items: [
          { t: 'Sunscreen SPF 50, water-resistant, reef-friendly if possible', h: 'about one large bottle per person per week' },
          { t: 'Lip balm with SPF' },
          { t: 'After-sun or aloe vera gel' },
          { t: 'Seasickness remedy', h: 'ask at the pharmacy and take it before casting off, not once it starts' },
          { t: 'Your own medication for the whole week plus a reserve', h: 'in hand luggage' },
          { t: 'Plasters and blister plasters' },
          { t: 'Disinfectant spray', h: 'for small cuts from shells and rocks' },
          { t: 'Mosquito repellent', h: 'in quiet bays and harbours mosquitoes come out in the evening' },
          { t: 'Gel for bites and jellyfish stings' },
          { t: 'Earplugs', h: 'against rattling halyards, generators and neighbours in port' },
          { t: 'Electrolyte powder', h: 'for hot days' },
        ],
      },
      {
        heading: 'Hygiene and bathroom',
        intro: 'The water tanks hold only a few hundred litres for everyone. Shower sparingly and there will still be water at the end of the week.',
        kind: 'check',
        items: [
          { t: 'Small hanging toiletry bag' },
          { t: 'Biodegradable shower gel and shampoo', h: 'can also be used after a swim in the bay' },
          { t: 'Toothbrush, toothpaste, deodorant, hair ties' },
          { t: 'Microfibre towel and a beach towel', h: 'microfibre dries quickly' },
          { t: 'Small pack of wet wipes' },
          { t: 'Razor, contact lenses and solution', h: 'if needed' },
        ],
        after: [
          {
            label: 'Marine toilet',
            text: 'Nothing goes in except what comes out of your body; paper goes into the bin next to it. The skipper explains how it works at check-in.',
          },
        ],
      },
      {
        heading: 'Electronics',
        intro: 'Under way, power comes almost only from 12 V sockets and USB, and everyone wants to charge at the same time.',
        kind: 'check',
        items: [
          { t: 'Phone and charging cable' },
          { t: 'Power bank, at least 10,000 mAh', h: 'hand luggage only' },
          { t: 'USB charger with several ports', h: 'for the harbour' },
          { t: 'Waterproof phone case with lanyard' },
          { t: 'Headphones, e-reader or tablet', h: 'with content downloaded in advance' },
        ],
      },
      {
        heading: 'Swimming, free time and trips ashore',
        kind: 'check',
        items: [
          { t: 'Mask and snorkel', h: 'your own mask fits better than the one on board' },
          { t: 'Fins', h: 'if there is room' },
          { t: 'Foldable backpack or beach bag', h: 'for trips ashore and shopping' },
          { t: 'Reusable water bottle (0.75–1 l)', h: 'also against a flood of plastic on board' },
          { t: '5–10 pegs with your name on', h: 'otherwise towels and swimwear blow off the guardrail' },
          { t: 'Book, cards or a travel game', h: 'for quiet evenings at anchor' },
          { t: 'Small torch or string lights', h: 'for the cockpit in the evening' },
        ],
      },
      {
        heading: 'What stays at home',
        kind: 'avoid',
        items: [
          { t: 'Hard-shell and wheeled suitcases' },
          { t: 'Shoes with black or hard soles, high heels' },
          { t: 'Hair dryer, straightener and other high-power devices', h: 'the boat’s electrics cannot handle them' },
          { t: 'Expensive jewellery and unnecessary valuables' },
          { t: '“Just in case” clothes', h: 'if you are wondering at home, you won’t need it on board' },
        ],
      },
      {
        heading: 'Departure check',
        intro: 'Go through this once before leaving for the airport:',
        kind: 'check',
        items: [
          { t: 'ID, boarding passes, cash and cards in hand luggage' },
          { t: 'Medication and power bank in hand luggage' },
          { t: 'Deck shoes packed' },
          { t: 'Offline maps and apps downloaded' },
          { t: 'Arrival time and meeting point at the marina known' },
        ],
      },
    ],
  },
};
