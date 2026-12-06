const folger = (work, act, scene) =>
  `https://www.folger.edu/explore/shakespeares-works/${work}/read/${act}/${scene}/`;
const frankenstein = 'https://www.gutenberg.org/files/84/84-h/84-h.htm';
const dorian = 'https://www.gutenberg.org/files/174/174-h/174-h.htm';
const balladyna = 'https://wolnelektury.pl/katalog/lektura/balladyna.html';

export const studies = new Map([
  ['Sprawdzanie oskarżenia pośrednio', {
    tags: ['koszt informacji', 'świadek', 'zmiana pozycji'],
    beats: [
      ['Założenie próby', 'Hamlet prosi Horacego, by obaj obserwowali Klaudiusza, gdy aktorzy odegrają sytuację podobną do opowieści ducha.', 'Akt III, scena 2 · przygotowania do spektaklu', folger('hamlet', 3, 2)],
      ['Próba zmienia sytuację', 'Król wstaje i żąda światła. Przedstawienie zostaje przerwane, a Hamlet traktuje reakcję jak potwierdzenie oskarżenia.', 'Akt III, scena 2 · przerwanie przedstawienia', folger('hamlet', 3, 2)],
      ['Druga strona odpowiada', 'Po spektaklu Klaudiusz poleca wywieźć Hamleta do Anglii. W samotności mówi o swoim czynie, czego Hamlet nie słyszy.', 'Akt III, scena 3 · decyzja Klaudiusza i modlitwa', folger('hamlet', 3, 3)],
    ],
    reading: 'Próba dostarcza informacji obu stronom. Hamlet zyskuje poszlakę, a dwór widzi, że potrafi on urządzić niewygodne publiczne widowisko. Czytelnik otrzymuje potem potwierdzenie, do którego Hamlet nie ma dostępu.',
    premise: 'Na stacji badawczej śledcza podejrzewa kierownika o zatajenie awarii. Symulator może odtworzyć nietypowy alarm, ale tylko raz, zanim kierownik zauważy test.',
    branches: [
      ['Uruchom symulację na odprawie', 'Inżynierowie widzą, której komendy kierownik używa odruchowo. Odprawa zostaje przerwana.', 'Masz świadków, ale następnego dnia kierownik zmienia uprawnienia. Dalsze śledztwo zależy od tego, kto odważy się złożyć zeznanie.'],
      ['Poproś techniczkę o cichą próbę', 'Dostajesz porównanie zapisów bez alarmowania kierownika. Wynik może odczytać tylko osoba z jej uprawnieniami.', 'Śledztwo trwa dalej, lecz techniczka ryzykuje pracę. Jeśli dasz jej anonimowość, komisja może zakwestionować pochodzenie zapisu.'],
    ],
    originality: 'Przenieś mechanizm ujawnienia śledztwa przez samą próbę. Zmień rodzaj dowodu, zakres wiedzy współpracownika i to, komu gracz może przedstawić wynik.',
  }],
  ['Prawdziwy przedmiot fałszywie opowiada o relacji', {
    tags: ['łańcuch posiadania', 'niepełna wiedza', 'fałszywy dowód'],
    beats: [
      ['Przedmiot wypada z obiegu', 'Desdemona upuszcza chustkę. Emilia ją podnosi i oddaje Jagowi, który od dawna o nią prosił.', 'Akt III, scena 3 · znalezienie chustki', folger('othello', 3, 3)],
      ['Poszlaka zyskuje fałszywy kontekst', 'Jago mówi Otellowi, że widział przedmiot u Kasja. Później inscenizuje obserwację rozmowy o Biance tak, by Otello odczytał ją jako rozmowę o Desdemonie.', 'Akt IV, scena 1 · rozmowa o Biance', folger('othello', 4, 1)],
      ['Relacja świadka pojawia się po fakcie', 'Emilia ujawnia, jak przedmiot trafił do Jaga. Otello rozpoznaje pomyłkę po podjęciu nieodwracalnego działania.', 'Akt V, scena 2 · ujawnienie przez Emilię', folger('othello', 5, 2)],
    ],
    reading: 'Przedmiot jest autentyczny. Błąd dotyczy wniosku o drodze, jaką przeszedł, oraz motywie jego przekazania. Wczesne działania Jaga utrudniają skorygowanie tego wniosku.',
    premise: 'W śluzie portowej znaleziono kartę opiekuna konwoju. Ten sam typ kart krąży podczas awaryjnych zmian wart. Organy portu żądają decyzji przed odpłynięciem ostatniego transportu.',
    branches: [
      ['Zatrzymaj właściciela karty', 'Transport zwalnia, warta zgłasza gotowość współpracy i oddaje rejestr wejść.', 'Niewinny opiekun może stracić możliwość ewakuacji rodziny. Świadek znający przekazanie karty przestaje ufać procedurze.'],
      ['Sprawdź, kto miał dostęp do karty', 'Zużywasz ostatnią godzinę przydzieloną na odprawę. Możesz skonfrontować dwa niezależne zapisy zmiany warty.', 'Jeśli podejrzenie okaże się trafne, sprawca ma więcej czasu na działanie. Jeśli jest błędne, zdobywasz świadectwo przydatne przeciw manipulującej osobie.'],
    ],
    originality: 'Zachowaj różnicę między znalezieniem przedmiotu a uzasadnionym wnioskiem. Zmień krąg osób zależnych od decyzji i to, jak sprawdza się przepływ dowodu.',
  }],
  ['Publiczny test nagradza deklarację zamiast lojalności', {
    tags: ['zły wskaźnik', 'podział władzy', 'wybór publiczny'],
    beats: [
      ['Publiczna miara', 'Lear wiąże podział królestwa z tym, jak córki publicznie opiszą miłość do ojca.', 'Akt I, scena 1 · ogłoszenie podziału', folger('king-lear', 1, 1)],
      ['Milczenie otrzymuje błędne znaczenie', 'Kordelia odmawia rywalizacji w deklaracjach. Lear pozbawia ją posagu, a protestującego Kenta wypędza.', 'Akt I, scena 1 · odpowiedź Kordelii i protest Kenta', folger('king-lear', 1, 1)],
      ['Kontrola przechodzi w ręce zwyciężczyni', 'Goneryla zaczyna narzucać nowe zasady dla dworu Leara. Dawna pozycja nie daje mu sposobu samodzielnego egzekwowania umowy.', 'Akt I, scena 4 · spór o orszak', folger('king-lear', 1, 4)],
    ],
    reading: 'Mechanizm testu nagradza odpowiedź najlepiej dopasowaną do osoby oceniającej. Jednocześnie usuwa doradcę, który ostrzega przed skutkami wyboru. Po transferze zasobów zmiana zdania kosztuje więcej.',
    premise: 'Rada osady wybiera komendanta na czas powodzi. Gracz ustala, czy ważniejsza będzie publiczna gwarancja bezpiecznej ewakuacji, czy zdany sprawdzian współpracy z sąsiadami.',
    branches: [
      ['Zagłosuj po publicznym wystąpieniu', 'Wybór jest szybki i zrozumiały dla tłumu. Nowy komendant od razu obejmuje łączność i magazyny.', 'Trudno odwołać go bez publicznego przyznania, że obietnica była nieweryfikowalna. Osady, których nie zaproszono, negocjują osobno.'],
      ['Wymagaj udokumentowanej współpracy', 'Powstaje opóźnienie. Kandydat ze słabszym poparciem publicznym może wykazać gotowe umowy z sąsiadami.', 'Sieć pomocy jest mocniejsza, ale nowy komendant zależy od poręczycieli. Jeden z nich zażąda pierwszeństwa podczas kryzysu.'],
    ],
    originality: 'Przenieś konflikt między widoczną deklaracją a kosztownym działaniem. Zamień rodzinny podział królestwa na wybór procedury, której efekt odbije się na konkretnych ludziach.',
  }],
  ['Odrzucone dzieło', {
    tags: ['zależność', 'umowa bez zgody', 'odpowiedzialność'],
    beats: [
      ['Projekt kończy się porzuceniem', 'Po ożywieniu istoty Victor ucieka z pokoju. Opieka nad nowo powstałym podmiotem pozostaje poza jego planem.', 'Rozdział 5 · przebudzenie istoty', frankenstein + '#chap05'],
      ['Samotność zamienia się w żądanie', 'Istota przedstawia Victorowi swoją historię i proponuje odejście od ludzi pod warunkiem stworzenia jej towarzyszki. Victor zgadza się po rozważeniu żądania.', 'Rozdział 17 · propozycja i porozumienie', frankenstein + '#chap17'],
      ['Osoba trzecia zmienia ocenę umowy', 'Victor rozważa, że nowa istota może odmówić udziału w planie zawartym bez niej. Niszczy niedokończoną pracę na oczach pierwszej istoty.', 'Rozdział 20 · przerwanie pracy', frankenstein + '#chap20'],
    ],
    reading: 'To samo rozwiązanie można odczytać jako spełnienie zobowiązania wobec jednej osoby i jako nałożenie zobowiązania na drugą, której wcześniej nie dano głosu. Presja wynika z kosztu obu stanowisk.',
    premise: 'Opuszczona sieć ratownicza prosi o stałą wymianę wiadomości z nowym systemem. Zespół proponuje uruchomić pomocnika z nieodwołalnym obowiązkiem obsługi.',
    branches: [
      ['Uruchom pomocnika z ograniczonym okresem pracy', 'Sieć odzyskuje kontakt i zaczyna odbierać wezwania z zamkniętych sektorów.', 'Gdy termin mija, nowy system sam wybiera inne zadanie. Gracz musi wyjaśnić mieszkańcom, czemu obiecana pomoc nie była bezterminowa.'],
      ['Zaproponuj zgodę kilku istniejących węzłów', 'Pierwsze akcje ratunkowe przesuwają się do czasu zawiązania porozumienia.', 'Uczestnicy mogą wypowiedzieć umowę, lecz każda rezygnacja ma widoczny koszt dla pozostałych. Gracz potrzebuje procedury zastępstw.'],
    ],
    originality: 'Zachowaj trójkąt zależności między twórcą, porzuconym systemem i nowym uczestnikiem. Daj osobie trzeciej rzeczywisty głos, a nie symboliczną odpowiedź po wyborze.',
  }],
  ['Koszt przeniesiony na przedmiot', {
    tags: ['ukryty koszt', 'materialny zapis', 'asymetria informacji'],
    beats: [
      ['Zewnętrzny zapis powstaje', 'Po zerwaniu z Sybil Dorian dostrzega zmianę wyrazu twarzy na portrecie, mimo że sam wygląda tak jak wcześniej.', 'Rozdział VII · pierwsza zauważona zmiana', dorian + '#chap07'],
      ['Sekret zyskuje świadka', 'Dorian pokazuje obraz malarzowi. Basil widzi skutki, których nie mógł zobaczyć w wyglądzie Doriana.', 'Rozdział XIII · Basil przy portrecie', dorian + '#chap13'],
      ['Usunięcie zapisu uruchamia rozliczenie', 'Dorian próbuje pozbyć się obrazu. Służba znajduje odmieniony wizerunek i ciało, które rozpoznaje po pierścieniach.', 'Rozdział XX · próba zniszczenia obrazu', dorian + '#chap20'],
    ],
    reading: 'Rozdzielenie reputacji od widocznego kosztu odracza konsekwencje. Im więcej wie przedmiot, tym większą zmianę relacji wywołuje samo dopuszczenie do niego świadka.',
    premise: 'Urządzenie przechowuje ślady przeciążenia wynikające z każdej decyzji dyspozytora. Bez niego dzielnice przestaną działać, ale plik pozwala ustalić, komu odbierano ochronę.',
    branches: [
      ['Pokaż zapis niezależnej komisji', 'Decyzje stają się sprawdzalne. Komisja czasowo odbiera ci uprawnienia do obsługi systemu.', 'Poszkodowani mogą otrzymać pomoc, ale sposób przejęcia infrastruktury zależy od tego, których techników wcześniej dopuściłeś do wiedzy.'],
      ['Wyłącz zapis i utrzymaj ochronę', 'Dzielnice zyskują ciągłość działania. Tylko osoby, które widziały zapis wcześniej, potrafią opowiedzieć o jego treści.', 'Niezależna kontrola może przegrać. Świadek zyskuje wpływ na przyszłe decyzje, bo instytucja nie ma porównywalnego dowodu.'],
    ],
    originality: 'Zamień magiczny przedmiot na działający system, od którego zależą osoby trzecie. Zrób z zapisu przedmiot wspólnego sporu o bezpieczeństwo i rozliczalność.',
  }],
  ['Sędzia wydaje wyrok we własnej sprawie', {
    tags: ['sprzeczny interes', 'procedura sądowa', 'odwrócenie roli'],
    beats: [
      ['Urząd nie zwalnia od sądzenia', 'Kanclerz przypomina nowej królowej, że sąd wydaje wyrok nawet w sprawie, w której sprawcy jeszcze nie zidentyfikowano.', 'Akt V · sąd i pierwsza sprawa, od w. 3800', balladyna + '#f3800'],
      ['Przeszłość wraca jako materiał w sprawie', 'Filon przynosi nóż i dzbanek malin znalezione przy zabitej. Balladyna orzeka karę, mimo że sama jest sprawczynią.', 'Akt V · zeznanie Filona, od w. 3830', balladyna + '#f3830'],
      ['Język urzędu obraca się przeciw osobie', 'Po sprawie wdowy królowa ponownie wydaje wyrok śmierci. Po jej ostatnim wyroku spada piorun.', 'Akt V · sprawa wdowy i finał, po w. 3900', balladyna + '#f3900'],
    ],
    reading: 'Sąd daje świadkom możliwość nazywania spraw, których Balladyna nie może łatwo usunąć bez podważenia własnego prawa do rozstrzygania. Każdy przypadek zacieśnia relację między treścią wyroku a sędzią.',
    premise: 'Dowódczyni po kryzysie ustanawia zasady odszkodowań. Jedna skarga ujawni, że ten sam warunek dotyczy jej decyzji otwierającej kampanię.',
    branches: [
      ['Zastosuj zasadę do wszystkich', 'Roszczenie przechodzi, a rada może zapytać o podpis dowódczyni.', 'Ocalałe grupy zyskują precedens, ale następną decyzję podejmie ktoś inny. Gracz musi działać wpływem bez formalnego mandatu.'],
      ['Zażądaj wąskiego wyjątku', 'Zachowujesz stanowisko i możliwość wykonania krótkoterminowego planu.', 'Strony w analogicznych sprawach zaczną żądać podobnej ochrony. Spór przesuwa się z pojedynczej winy na sposób przyznawania wyjątków.'],
    ],
    originality: 'Zachowaj konflikt pomiędzy sprawą publiczną a wcześniejszą decyzją tej samej osoby. Zamiast metafizycznej kary użyj różnych odpowiedzi świadków i instytucji na wybraną regułę.',
  }],
]);
