import type { GuideSet } from './guide';

/**
 * Feste Bordregeln von Tomek, Stand 2026-12-13.
 * Deutsch ist das Original, Polnisch und Englisch übersetzt. Änderungen immer in allen drei Sprachen.
 */
export const RULES: GuideSet = {
  de: {
    title: 'Bordregeln',
    intro:
      'Ein Boot ist eng, bewegt sich und verzeiht wenig. Mit diesen Regeln kommen alle sicher und entspannt durch die Woche. ' +
      'Im Zweifel entscheidet der Skipper.',
    sections: [
      {
        heading: 'Sicherheit',
        kind: 'numbered',
        items: [
          { t: 'Der Skipper hat das letzte Wort.', h: 'Bei Sicherheitsfragen gilt seine Ansage sofort, diskutiert wird danach.' },
          { t: 'Rettungsweste tragen', h: 'nachts, bei Starkwind oder Seegang nach Ansage, im Dinghy und immer als Nichtschwimmer.' },
          { t: 'Eine Hand fürs Boot, eine für dich.', h: 'Bei Seegang immer festhalten, auch unter Deck.' },
          { t: 'Nachts und bei schwerem Wetter einpicken.', h: 'Niemand geht allein an Deck, ohne Bescheid zu sagen.' },
          { t: 'Niemals über die Reling pinkeln.', h: 'Das ist eine der häufigsten Ursachen für Mann-über-Bord.' },
          { t: 'Mann über Bord:', h: 'laut rufen, mit dem Arm zeigen, die Person nie aus den Augen lassen, Rettungsring werfen.' },
          { t: 'Hände und Füße nie zwischen Boot und Steg oder Nachbarboot.', h: 'Abgehalten wird mit Fendern, nicht mit dem Körper.' },
          {
            t: 'Über die Gangway nur einzeln, mit einer Hand an Geländer oder Leine.',
            h: 'Vorher prüfen, ob sie fest auf der Pier aufliegt und gesichert ist. Taschen lässt man sich anreichen. Nachts, bei Nässe und nach Alkohol besonders vorsichtig. Liegt sie schief oder bewegt sich das Boot stark, den Skipper rufen.',
          },
          { t: 'Finger weg von Winschen und belasteten Leinen.', h: 'Leinen nie um die Hand wickeln.' },
          { t: 'Baden nur mit Ansage:', h: 'Motor aus, Badeleiter unten, eine Person bleibt an Bord, eine Leine mit Fender hängt achtern im Wasser.' },
          { t: 'Alkohol erst, wenn das Boot fest ist.', h: 'Wer steuert, Wache hat oder das Dinghy fährt, bleibt nüchtern.' },
        ],
      },
      {
        heading: 'Ordnung an Bord',
        kind: 'info',
        items: [
          { t: 'Alles hat seinen festen Platz und kommt nach Gebrauch dorthin zurück.' },
          { t: 'Vor dem Ablegen wird seefest gestaut:', h: 'Luken und Schränke zu, nichts liegt lose herum.' },
          { t: 'Das Cockpit bleibt frei von Taschen, Handtüchern und Geschirr.' },
          { t: 'An Deck nur Bootsschuhe oder barfuß,', h: 'Straßenschuhe bleiben im Staufach.' },
          { t: 'Nasse Badesachen kommen an die Reling (mit Klammern),', h: 'nicht in die Kajüte.' },
          { t: 'Leinen werden nach Gebrauch aufgeschossen und ordentlich abgelegt.' },
        ],
      },
      {
        heading: 'Wasser, Strom, Gas und Toilette',
        kind: 'info',
        items: [
          { t: 'Wasser sparen:', h: 'kurz duschen, Wasserhahn nicht laufen lassen, Geschirr mit Salzwasser vorspülen.' },
          { t: 'Strom sparen:', h: 'Licht aus, wenn niemand im Raum ist; Kühlschrank nur kurz öffnen; Geräte bevorzugt im Hafen laden.' },
          { t: 'Gas:', h: 'Nach dem Kochen sofort das Gasventil schließen.' },
          {
            important: true,
            t: 'Toilette:',
            h: 'Nur Körperausscheidungen, kein Papier, keine Hygieneartikel. Lieber ein paar Mal mehr pumpen. Wie der Fäkalientank bedient wird, zeigt der Skipper.',
          },
        ],
      },
      {
        heading: 'Zusammenleben',
        kind: 'info',
        items: [
          { t: 'Kochen, Abwasch und Aufräumen gehen reihum nach einem Dienstplan.' },
          { t: 'Im Hafen gilt ab 23 Uhr Ruhe.', h: 'In Buchten läuft Musik nur leise.' },
          { t: 'Klappernde Fallen werden abgebunden,', h: 'damit Nachbarn und Crew schlafen können.' },
          { t: 'Rauchen nur achtern in Lee, nie unter Deck.' },
          { t: 'Nichts geht über Bord: kein Müll, keine Kippen.', h: 'Müll wird getrennt und an Land entsorgt.' },
          { t: 'Gemeinsame Ausgaben kommen sofort in die Bordkassen-App.' },
          { t: 'Ärger wird angesprochen, solange er klein ist.' },
        ],
      },
      {
        heading: 'Sicherheitseinweisung am ersten Tag',
        intro: 'Der Skipper zeigt allen vor dem ersten Ablegen:',
        kind: 'check',
        items: [
          { t: 'Rettungswesten anlegen und einstellen, Lifebelts einpicken' },
          { t: 'Rettungsring, Rettungsinsel und Mann-über-Bord-Manöver' },
          { t: 'Feuerlöscher und Löschdecke' },
          { t: 'Erste-Hilfe-Kasten und Seenotsignale' },
          { t: 'UKW-Funk und Notruf' },
          { t: 'Gasanlage und Gasventil' },
          { t: 'Seeventile, Lenzpumpe und Notpinne' },
          { t: 'Toilette und Fäkalientank' },
          { t: 'Motor starten und stoppen' },
        ],
      },
    ],
  },

  pl: {
    title: 'Zasady na pokładzie',
    intro:
      'Na jachcie jest ciasno, wszystko się rusza, a morze nie wybacza błędów. Dzięki tym zasadom wszyscy przejdą przez ten tydzień bezpiecznie i na luzie. ' +
      'W razie wątpliwości decyduje skipper.',
    sections: [
      {
        heading: 'Bezpieczeństwo',
        kind: 'numbered',
        items: [
          { t: 'Ostatnie słowo należy do skippera.', h: 'W sprawach bezpieczeństwa jego polecenie obowiązuje od razu, dyskutujemy później.' },
          { t: 'Kamizelka ratunkowa obowiązkowo', h: 'w nocy, przy silnym wietrze lub fali na polecenie skippera, w pontonie, a osoby nieumiejące pływać zawsze.' },
          { t: 'Jedna ręka dla jachtu, druga dla siebie.', h: 'Na fali zawsze się trzymaj, także pod pokładem.' },
          { t: 'W nocy i przy złej pogodzie przypinamy się lifelinem.', h: 'Nikt nie wychodzi sam na pokład bez uprzedzenia.' },
          { t: 'Nigdy nie sikamy za burtę.', h: 'To jedna z najczęstszych przyczyn wypadnięcia za burtę.' },
          { t: 'Człowiek za burtą:', h: 'zaalarmować załogę okrzykiem „Człowiek za burtą!”, wskazywać rozbitka ręką, nie tracić go z oczu, rzucić koło ratunkowe.' },
          { t: 'Nigdy nie wkładamy rąk ani nóg między jacht a keję lub sąsiedni jacht.', h: 'Odbijamy odbijaczami, nie ciałem.' },
          {
            t: 'Po trapie przechodzimy pojedynczo, trzymając się poręczy lub liny.',
            h: 'Najpierw sprawdź, czy trap stabilnie leży na nabrzeżu i jest zamocowany. Bagaże podajemy z rąk do rąk. W nocy, na mokro i po alkoholu szczególnie ostrożnie. Jeśli trap leży krzywo albo jacht mocno pracuje, zawołaj skippera.',
          },
          { t: 'Ręce precz od kabestanów i obciążonych lin.', h: 'Nigdy nie owijamy liny wokół dłoni.' },
          { t: 'Kąpiel tylko po uzgodnieniu:', h: 'silnik wyłączony, drabinka opuszczona, jedna osoba zostaje na pokładzie, za rufą w wodzie wisi lina z odbijaczem.' },
          { t: 'Alkohol dopiero, gdy jacht stoi bezpiecznie zacumowany.', h: 'Kto steruje, ma wachtę lub prowadzi ponton, pozostaje trzeźwy.' },
        ],
      },
      {
        heading: 'Porządek na pokładzie',
        kind: 'info',
        items: [
          { t: 'Wszystko ma swoje stałe miejsce i po użyciu tam wraca.' },
          { t: 'Przed wyjściem z portu wszystko klarujemy:', h: 'luki i szafki zamknięte, nic nie leży luzem.' },
          { t: 'W kokpicie nie zostawiamy toreb, ręczników ani naczyń.' },
          { t: 'Na pokładzie tylko buty żeglarskie albo boso,', h: 'buty uliczne zostają w schowku.' },
          { t: 'Mokre rzeczy kąpielowe wieszamy na relingu (na klamerkach),', h: 'nie w kabinie.' },
          { t: 'Liny po użyciu klarujemy w zwoje i porządnie odkładamy.' },
        ],
      },
      {
        heading: 'Woda, prąd, gaz i toaleta',
        kind: 'info',
        items: [
          { t: 'Oszczędzamy wodę:', h: 'krótki prysznic, nie zostawiamy odkręconego kranu, naczynia płuczemy najpierw w wodzie morskiej.' },
          { t: 'Oszczędzamy prąd:', h: 'gasimy światło, gdy nikogo nie ma w pomieszczeniu; lodówkę otwieramy tylko na chwilę; urządzenia ładujemy najlepiej w porcie.' },
          { t: 'Gaz:', h: 'Po gotowaniu od razu zakręcamy zawór gazu.' },
          {
            important: true,
            t: 'Toaleta:',
            h: 'Do muszli trafia wyłącznie to, co wcześniej zjedliśmy lub wypiliśmy. Papier toaletowy, chusteczki i środki higieniczne wyrzucamy do kosza, nigdy do muszli. Lepiej pompować kilka razy więcej. Jak obsługiwać zbiornik na fekalia, pokaże skipper.',
          },
        ],
      },
      {
        heading: 'Wspólne życie',
        kind: 'info',
        items: [
          { t: 'Gotowanie, zmywanie i sprzątanie idą po kolei według grafiku.' },
          { t: 'W porcie od 23:00 obowiązuje cisza nocna.', h: 'Na kotwicowisku muzyka tylko cicho.' },
          { t: 'Stukające fały odciągamy i mocujemy,', h: 'żeby sąsiedzi i załoga mogli spać.' },
          { t: 'Palenie tylko na rufie po stronie zawietrznej, nigdy pod pokładem.' },
          { t: 'Nic nie ląduje za burtą: żadnych śmieci ani niedopałków.', h: 'Śmieci segregujemy i wyrzucamy na lądzie.' },
          { t: 'Wspólne wydatki od razu wpisujemy do aplikacji kasy jachtowej.' },
          { t: 'O problemach mówimy od razu, póki są małe.' },
        ],
      },
      {
        heading: 'Odprawa bezpieczeństwa pierwszego dnia',
        intro: 'Przed pierwszym wyjściem z portu skipper pokazuje wszystkim:',
        kind: 'check',
        items: [
          { t: 'Zakładanie i regulacja kamizelek, przypinanie lifelinów' },
          { t: 'Koło ratunkowe, tratwa ratunkowa i manewr „człowiek za burtą”' },
          { t: 'Gaśnica i koc gaśniczy' },
          { t: 'Apteczka i środki sygnalizacji alarmowej' },
          { t: 'Radio UKF i wezwanie pomocy' },
          { t: 'Instalacja gazowa i zawór gazu' },
          { t: 'Zawory denne, pompa zęzowa i rumpel awaryjny' },
          { t: 'Toaleta i zbiornik na fekalia' },
          { t: 'Uruchamianie i wyłączanie silnika' },
        ],
      },
    ],
  },

  en: {
    title: 'Rules on board',
    intro:
      'A boat is cramped, always moving and not very forgiving. These rules get everyone through the week safely and relaxed. ' +
      'When in doubt, the skipper decides.',
    sections: [
      {
        heading: 'Safety',
        kind: 'numbered',
        items: [
          { t: 'The skipper has the final word.', h: 'On safety matters his call applies immediately; we discuss it afterwards.' },
          { t: 'Wear a life jacket', h: 'at night, in strong wind or rough sea when told, in the dinghy, and always if you cannot swim.' },
          { t: 'One hand for the boat, one for yourself.', h: 'Always hold on in a seaway, below deck too.' },
          { t: 'Clip on at night and in heavy weather.', h: 'Nobody goes on deck alone without telling someone.' },
          { t: 'Never pee over the rail.', h: 'It is one of the most common causes of man overboard.' },
          { t: 'Man overboard:', h: 'shout loudly, point with your arm, never lose sight of the person, throw the lifebuoy.' },
          { t: 'Never put hands or feet between the boat and the pontoon or the next boat.', h: 'Fend off with fenders, not with your body.' },
          {
            t: 'Cross the gangway one at a time, one hand on the rail or line.',
            h: 'First check that it rests firmly on the quay and is secured. Have bags handed across. Take extra care at night, when wet and after drinking. If it sits crooked or the boat is moving a lot, call the skipper.',
          },
          { t: 'Keep your fingers away from winches and loaded lines.', h: 'Never wrap a line around your hand.' },
          { t: 'Swimming only when announced:', h: 'engine off, swim ladder down, one person stays on board, a line with a fender trails astern in the water.' },
          { t: 'No alcohol until the boat is secured.', h: 'Whoever steers, is on watch or drives the dinghy stays sober.' },
        ],
      },
      {
        heading: 'Keeping the boat tidy',
        kind: 'info',
        items: [
          { t: 'Everything has its fixed place and goes back there after use.' },
          { t: 'Before casting off, everything is stowed for sea:', h: 'hatches and lockers closed, nothing lying around loose.' },
          { t: 'The cockpit stays clear of bags, towels and dishes.' },
          { t: 'On deck only deck shoes or bare feet;', h: 'street shoes stay in the locker.' },
          { t: 'Wet swimwear goes on the guardrail (with pegs),', h: 'not in the cabin.' },
          { t: 'Lines are coiled after use and stowed neatly.' },
        ],
      },
      {
        heading: 'Water, power, gas and toilet',
        kind: 'info',
        items: [
          { t: 'Save water:', h: 'short showers, don’t leave the tap running, pre-rinse dishes in seawater.' },
          { t: 'Save power:', h: 'lights off when nobody is in the room; open the fridge only briefly; charge devices in port when possible.' },
          { t: 'Gas:', h: 'Close the gas valve right after cooking.' },
          {
            important: true,
            t: 'Toilet:',
            h: 'Nothing goes in the toilet unless you have eaten or drunk it first: no paper, no hygiene products. Better to pump a few extra times. The skipper will show how the holding tank works.',
          },
        ],
      },
      {
        heading: 'Living together',
        kind: 'info',
        items: [
          { t: 'Cooking, washing up and tidying rotate according to a duty roster.' },
          { t: 'In port, quiet hours start at 11 pm.', h: 'At anchor, music only quietly.' },
          { t: 'Rattling halyards get tied off', h: 'so neighbours and crew can sleep.' },
          { t: 'Smoking only aft on the leeward side, never below deck.' },
          { t: 'Nothing goes overboard: no rubbish, no cigarette butts.', h: 'Rubbish is sorted and disposed of ashore.' },
          { t: 'Shared expenses go straight into the boat kitty app.' },
          { t: 'Raise any annoyance while it is still small.' },
        ],
      },
      {
        heading: 'Safety briefing on day one',
        intro: 'Before the first departure, the skipper shows everyone:',
        kind: 'check',
        items: [
          { t: 'Putting on and adjusting life jackets, clipping on harnesses' },
          { t: 'Lifebuoy, life raft and man-overboard manoeuvre' },
          { t: 'Fire extinguisher and fire blanket' },
          { t: 'First-aid kit and distress signals' },
          { t: 'VHF radio and emergency call' },
          { t: 'Gas system and gas valve' },
          { t: 'Seacocks, bilge pump and emergency tiller' },
          { t: 'Toilet and holding tank' },
          { t: 'Starting and stopping the engine' },
        ],
      },
    ],
  },
};
