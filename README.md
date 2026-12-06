# Scenariusz

Lokalna pracownia dla autora scenariuszy gier. Każdy projekt ma zarys fabuły, uporządkowane rozdziały, kartotekę postaci, kierunkowe relacje oraz notatki.

## Uruchomienie

Wymagany jest Node.js 22 lub nowszy. Aplikacja nie wymaga instalacji paczek.

```sh
npm start
```

Otwórz [Scenariusz](http://127.0.0.1:4173). Serwer nasłuchuje na interfejsie lokalnym. Zmiany zapisują się automatycznie w `data/workspace.json`. Przycisk **Pobierz kopię** eksportuje wszystkie projekty, także bieżące zmiany oczekujące na zapis. Aby przywrócić kopię, zatrzymaj serwer, zastąp `data/workspace.json` pobranym plikiem i uruchom aplikację ponownie.

## Asystent fabuły

Skopiuj `.env.example` do `.env`, ustaw `OPENAI_API_KEY` i uruchom serwer ponownie. Model można zmienić przez `OPENAI_MODEL`. Klucz pozostaje na serwerze. Aplikacja korzysta z [OpenAI Responses API](https://developers.openai.com/api/docs/quickstart).

Wybierz poprawki, pomysły, kontrolę spójności, wybory gracza lub własne pytanie. Po kliknięciu **Wyślij do OpenAI** serwer przesyła tytuł projektu, zarys, plan rozdziałów, postacie, relacje i treść otwartego rozdziału. Możesz zachować odpowiedź jako osobną notatkę. Edytor i zapis działają również bez klucza API.

`npm run check` sprawdza składnię serwera i klienta.

## Praca z klawiaturą

- **Cmd/Ctrl+K** otwiera paletę poleceń. Wpisz nazwę rozdziału lub działania, użyj strzałek i zatwierdź Enterem.
- **Cmd/Ctrl+Shift+Enter** dodaje rozdział do bieżącego projektu.
- **Cmd/Ctrl+Shift+Y** ustawia kursor w treści rozdziału albo w zarysie fabuły.
- **Cmd/Ctrl+S** zapisuje zmiany od razu.

W spisie rozdziałów możesz wyszukiwać po tytule, numerze, statusie i kategorii. W widoku **Relacje** strzałki pokazują kierunek powiązań, a wybór połączenia przenosi do jego edycji.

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
