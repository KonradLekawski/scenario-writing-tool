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
