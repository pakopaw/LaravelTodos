# Testy komponentów Auth - Część 5

## Instalacja zależności

Przed uruchomieniem testów, zainstaluj wymagane zależności:

```bash
cd frontend
npm install
```

## Uruchomienie testów

```bash
# Uruchom wszystkie testy
npm test

# Uruchom testy w trybie watch
npm test -- --watch

# Uruchom testy z interfejsem UI
npm run test:ui

# Uruchom testy z pokryciem kodu
npm run test:coverage
```

## Testy dla poszczególnych komponentów

### Register.test.jsx
- Renderowanie formularza rejestracji
- Interakcja z polami formularza
- Walidacja formularza
- Sukces rejestracji
- Integracja z API

### Login.test.jsx
- Renderowanie formularza logowania
- Interakcja z polami formularza
- Obsługa flash messages
- Walidacja formularza
- Sukces logowania
- Nawigacja

### VerifyEmail.test.jsx
- Renderowanie komponentu
- Przepływ weryfikacji e-maila
- Obsługa błędów
- Zapobieganie podwójnemu wykonaniu

## Uwagi

- Testy używają Vitest zamiast Jest (projekt używa Vite)
- Mockowanie axios do testowania wywołań API
- Mockowanie react-router-dom dla testów nawigacji
- Używanie React Testing Library do testowania komponentów

