# Scenariusz

Lokalna pracownia dla autora scenariuszy gier. Każdy projekt ma zarys fabuły, uporządkowane rozdziały, kartotekę postaci, kierunkowe relacje oraz notatki.

## Uruchomienie

Wymagany jest Node.js 22 lub nowszy. Aplikacja nie wymaga instalacji paczek.

```sh
npm start
```

Otwórz [Scenariusz](http://127.0.0.1:4173). Serwer nasłuchuje na interfejsie lokalnym. Zmiany zapisują się automatycznie w `data/workspace.json`. Przycisk **Pobierz kopię** eksportuje wszystkie projekty, także bieżące zmiany oczekujące na zapis. Aby przywrócić projekty, otwórz **Kopia zdalna → Przywróć projekty z kopii** i wybierz pobrany plik JSON.

## Asystent fabuły

Skopiuj `.env.example` do `.env`, ustaw `OPENAI_API_KEY` i uruchom serwer ponownie. Model można zmienić przez `OPENAI_MODEL`. Klucz pozostaje na serwerze. Aplikacja korzysta z [OpenAI Responses API](https://developers.openai.com/api/docs/quickstart).

Wybierz poprawki, pomysły, kontrolę spójności, wybory gracza lub własne pytanie. Po kliknięciu **Wyślij do OpenAI** serwer przesyła tytuł projektu, zarys, plan rozdziałów, postacie, relacje i treść otwartego rozdziału. Możesz zachować odpowiedź jako osobną notatkę. Edytor i zapis działają również bez klucza API.

`npm run check` sprawdza składnię serwera i klienta. `npm test` uruchamia testy importu, limitów i kopii.

## Praca z klawiaturą

- **Cmd/Ctrl+K** otwiera paletę poleceń. Wpisz nazwę rozdziału lub działania, użyj strzałek i zatwierdź Enterem.
- **Cmd/Ctrl+Shift+Enter** dodaje rozdział do bieżącego projektu.
- **Cmd/Ctrl+Shift+Y** ustawia kursor w treści rozdziału albo w zarysie fabuły.
- **Cmd/Ctrl+S** zapisuje zmiany od razu.

W spisie rozdziałów możesz wyszukiwać po tytule, numerze, statusie i kategorii. Aplikacja zapamiętuje ostatni widok i otwarty rozdział osobno dla każdego projektu w tej przeglądarce. W palecie poleceń możesz wybrać **Wróć do ostatniego rozdziału**. W widoku **Relacje** strzałki pokazują kierunek powiązań, a wybór połączenia przenosi do jego edycji.

## Zespół Codex

Repozytorium zawiera trzy role projektowe w `.codex/agents/`. W kolejnych sesjach Codex otwórz katalog tego repozytorium i wskaż odpowiednią rolę.

| Agent | Zakres |
| --- | --- |
| `relacje` | Mapa postaci, połączenia i ich edycja |
| `skroty` | Paleta poleceń i praca z klawiaturą |
| `nawigacja` | Spis rozdziałów, filtry i ergonomia pracy |

## Podstawy badawcze UX

| Decyzja | Podstawa i zastosowanie |
| --- | --- |
| Mapa i tekstowa lista relacji | Porównanie grafów i macierzy pokazało, że czytelność zależy od zadania, rozmiaru i gęstości sieci. Mapa służy do śledzenia połączeń, filtr postaci ogranicza liczbę widocznych strzałek, a lista pokazuje pełne nazwy i kierunek. Badanie porównywało grafy z macierzami. Lista w tej aplikacji jest osobną decyzją projektową. [Ghoniem, Fekete i Castagliola, 2005](https://doi.org/10.1057/palgrave.ivs.9500092) |
| Skróty widoczne przy akcjach | Nauka kombinacji zależy od tego, jak interfejs pokazuje ich związek z działaniem. Paleta zestawia nazwę polecenia z kombinacją odpowiednią dla systemu. [Grossman, Dragicevic i Balakrishnan, 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf) |
| Kategoria, tytuł i status w spisie | Teoria information foraging opisuje, jak widoczne wskazówki pomagają ocenić, gdzie szukać potrzebnej informacji. Wyniki wyszukiwania pokazują atrybuty rozdziału przy jego tytule. [Pirolli i Card, 1999](https://doi.org/10.1037/0033-295X.106.4.643) |

Testy techniczne sprawdzają wyszukiwanie, skróty, edycję i zapis. Skuteczność UX można zweryfikować osobno. Na tym samym testowym scenariuszu porównaj poprzednią i bieżącą wersję w trzech zadaniach: ustal kierunek wskazanej relacji, otwórz rozdział według kategorii, dodaj rozdział podczas pisania. Zapisz czas, poprawność i błędne akcje. Zmieniaj kolejność wersji między uczestnikami, aby ograniczyć efekt uczenia się.

## Sesja pisania

Włącz **Skupienie** na czas pracy nad jedną sceną. Zapisz konkretny cel, np. „dopisać rozmowę, w której gracz wybiera, komu zaufać”. Poboczną myśl możesz odłożyć do notatek. Przed przerwą zapisz jedno działanie, od którego zaczniesz po powrocie. Cel i następny krok zapisują się w projekcie. Ukrycie nawigacji ogranicza przełączanie kontekstu. Podstawą tej decyzji są badania nad utrzymywaniem uwagi na poprzednim zadaniu po zmianie kontekstu. [Leroy, 2009](https://doi.org/10.1016/j.obhdp.2009.04.002)

Możesz zastosować własną regułę „jeśli utknę, otworzę jeden wątek, zapiszę decyzję i wrócę do sceny”. Badania nad planami „jeśli–to” wspierają formę tej reguły. Skuteczność konkretnego przepływu pracy w aplikacji wymaga osobnego pomiaru. [Gollwitzer i Sheeran, 2006](https://doi.org/10.1016/S0065-2601(06)38002-1)

Biblioteka zawiera 86 kart opartych na 53 dziełach i wydaniach źródłowych. Każda karta omawia sytuację, eskalację i punkt zwrotny oraz proponuje do wykorzystania decyzję gracza z konsekwencją. Wyszukiwanie obejmuje całą kartę i premiuje trafienia w tytule wątku lub dzieła. Zawęź bieżący widok po archiwum albo dziele i wybierz trafność lub kolejność alfabetyczną. Szybka podpowiedź otwiera od razu analizę. Rozwiń **Zaplanuj własną scenę**, aby zapisać w notatkach jej cel, przeszkodę, wybór i konsekwencję razem ze źródłem. Nowe karty dodawaj do `public/inspiration-expanded.js`. Biblioteka działa bez klucza OpenAI.

## Dialogi i audyt fabuły

**Napisz szkic dialogu** korzysta ze stylu wybranego w asystencie, otwartego rozdziału i opisu postaci. Wskazówki mogą określać rozmówców, stawkę i to, co każda strona ukrywa.

**Wykryj poważne problemy w fabule** prosi model o wskazanie wagi, miejsca, przesłanek i możliwej poprawki. Dla długich projektów serwer zachowuje kolejność i przekazuje dostępne fragmenty z początku oraz końca rozdziałów. Interfejs oznacza skróconą analizę. Raport jest materiałem do redakcji. Model może przeoczyć problem lub zinterpretować celową niejasność jako sprzeczność.

## Kopia zdalna przez folder synchronizacji

W aplikacji otwórz **Kopia zdalna**. Utwórz prywatny folder w swoim kliencie synchronizacji i dodaj pełną ścieżkę w `.env`:

```dotenv
SCENARIO_BACKUP_DIR="/pełna/ścieżka/do/folderu/Scenariusz"
```

Po ponownym uruchomieniu serwer zapisuje `scenariusz-backup.json` w tym folderze przy każdym udanym zapisie projektu. Przycisk **Zapisz kopię teraz** wykonuje kopię także bez nowych zmian. Plik obejmuje projekty i notatki. Zapis lokalny działa osobno i pozostaje źródłem danych. Klient synchronizacji odpowiada za przesłanie kopii do chmury. Aby odtworzyć projekty, wybierz plik w tym samym oknie i kliknij **Importuj projekty**. Identyczne projekty są pomijane. Projekt o tym samym identyfikatorze i innej treści jest dodawany jako osobna kopia. Błąd zapisu w folderze synchronizacji można ponowić bez utraty zapisu lokalnego. [Google Drive na komputerze](https://support.google.com/drive/answer/10838124)

## Raport pracy

**Raport pracy** pokazuje sugestie wynikające z obecnego stanu scenariusza, np. rozdziały bez treści, znaczniki zadań, identyczne dłuższe akapity między rozdziałami oraz brakujące relacje. Możesz osobno włączyć pomiar własnej aktywności. Po włączeniu aplikacja przechowuje dzienne sumy per projekt w pamięci tej przeglądarki i pokazuje ostatnie 30 dni oraz porównanie dwóch tygodni.

- Czas edycji to suma odstępów między kolejnymi edycjami tekstu do 45 sekund. Czytanie, rozmyślanie bez edycji i czas poza kartą nie wchodzą do tej sumy.
- Nowa sesja zaczyna się po 15 minutach bez rejestrowanej aktywności. Wklejony tekst wpływa na przyrost słów tak samo jak tekst wpisany ręcznie.
- Raport mierzy przejścia po edycji, użycie inspiracji, odkładanie pomysłów, wygenerowane szkice dialogów i wykonane audyty. Sugestie łączą te sygnały ze stanem projektu. Progi i okna czasowe są umownymi parametrami produktu.
- Telemetria nie jest częścią eksportu ani kopii zdalnej. Aplikacja nie zachowuje treści w historii pomiaru. Wyłączenie zatrzymuje zbieranie, a przycisk usuwania czyści historię bieżącego projektu.
