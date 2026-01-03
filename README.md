# Laravel Todos - Aplikacja do Zarządzania Zadaniami

Aplikacja webowa do zarządzania zadaniami zbudowana w architekturze full-stack, wykorzystująca Laravel jako backend i React jako frontend.

## Opis Projektu

Laravel Todos to kompleksowa aplikacja do organizacji zadań, która umożliwia użytkownikom tworzenie kategorii, checklistów i zarządzanie zadaniami. Aplikacja oferuje również funkcję szablonów checklistów, które można wielokrotnie wykorzystywać.

## Funkcjonalności

### Autentykacja i Autoryzacja
- Rejestracja użytkownika z weryfikacją e-maila
- Logowanie i wylogowywanie
- Reset hasła z tokenem weryfikacyjnym
- Zmiana adresu e-mail z potwierdzeniem
- Zarządzanie profilem użytkownika
- Autoryzacja oparta na Laravel Sanctum

### Zarządzanie Zadaniami
- **Kategorie** - organizacja checklistów w kategorie
- **Checklisty** - tworzenie i zarządzanie listami zadań
- **Zadania** - dodawanie, edycja, usuwanie i oznaczanie zadań jako wykonane
- **Drag & Drop** - zmiana kolejności zadań poprzez przeciąganie (dnd-kit)
- **Szablony checklistów** - tworzenie szablonów do wielokrotnego użycia
- **Klonowanie checklistów** - kopiowanie istniejących checklistów

### Dodatkowe Funkcje
- Responsywny interfejs użytkownika (Bootstrap 5)
- Zapisywanie e-maili jako pliki .eml (FileMailTransport)
- Walidacja danych po stronie backendu i frontendu
- Obsługa błędów i komunikatów dla użytkownika

## Technologie

### Backend
- **Framework**: Laravel 12
- **Język**: PHP 8.2+
- **Baza danych**: SQLite
- **Autentykacja**: Laravel Sanctum
- **Walidacja**: Laravel Polish Validation Rules
- **Testy**: PHPUnit 11.5
- **Narzędzia**: Laravel Pint, Laravel Pail

### Frontend
- **Framework**: React 18.3
- **Build tool**: Vite 7.1
- **Routing**: React Router DOM 7.8
- **Styling**: Bootstrap 5.3
- **HTTP Client**: Axios 1.12
- **Drag & Drop**: @dnd-kit/core, @dnd-kit/sortable
- **Testy**: Vitest 1.0, React Testing Library

## Struktura Projektu

```
laravel-todos/
├── backend/              # Backend Laravel
│   ├── app/
│   │   ├── Http/Controllers/  # Kontrolery API
│   │   ├── Models/            # Modele Eloquent
│   │   ├── Mail/              # Klasa transportu e-mail
│   │   └── Helpers/           # Pomocnicze klasy
│   ├── routes/
│   │   └── api.php            # Definicje tras API
│   ├── database/
│   │   ├── migrations/        # Migracje bazy danych
│   │   └── seeders/           # Seeder bazy danych
│   └── tests/                 # Testy jednostkowe
│       └── Feature/            # Testy funkcjonalne
├── frontend/             # Frontend React
│   ├── src/
│   │   ├── components/         # Komponenty React
│   │   │   ├── Auth/           # Komponenty autentykacji
│   │   │   ├── Category/       # Zarządzanie kategoriami
│   │   │   ├── Checklist/      # Zarządzanie checklistami
│   │   │   ├── Task/           # Zarządzanie zadaniami
│   │   │   └── ...
│   │   ├── context/            # React Context (AuthContext)
│   │   └── config.js           # Konfiguracja API
│   └── __tests__/              # Testy jednostkowe
└── README.md            # Ten plik
```

## Instalacja i Konfiguracja

### Wymagania
- PHP 8.2 lub nowszy
- Composer
- Node.js 18+ i npm
- SQLite (lub inna obsługiwana baza danych)

### Backend

1. Przejdź do katalogu backend:
```bash
cd backend
```

2. Zainstaluj zależności:
```bash
composer install
```

3. Skopiuj plik konfiguracyjny:
```bash
cp .env.example .env
```

4. Wygeneruj klucz aplikacji:
```bash
php artisan key:generate
```

5. Uruchom migracje:
```bash
php artisan migrate
```

6. (Opcjonalnie) Uruchom seedery:
```bash
php artisan db:seed
```

### Frontend

1. Przejdź do katalogu frontend:
```bash
cd frontend
```

2. Zainstaluj zależności:
```bash
npm install
```

3. Skonfiguruj URL API w pliku `src/config.js`:
```javascript
export const API_URL = 'http://localhost:8000/api';
```

## Uruchomienie

### Tryb deweloperski

#### Backend
```bash
cd backend
php artisan serve
```
Backend będzie dostępny pod adresem: `http://localhost:8000`

#### Frontend
```bash
cd frontend
npm run dev
```
Frontend będzie dostępny pod adresem: `http://localhost:5173`

#### Alternatywnie - jednoczesne uruchomienie (backend)
W katalogu `backend` możesz użyć:
```bash
composer run dev
```
To uruchomi serwer Laravel, kolejkę, logi i Vite jednocześnie.

### Produkcja

#### Backend
```bash
cd backend
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

#### Frontend
```bash
cd frontend
npm run build
```

## Testy jednostkowe

### Backend
```bash
cd backend
composer test
# lub
php artisan test
```

### Frontend
```bash
cd frontend
npm test
# lub z interfejsem UI
npm run test:ui
# lub z pokryciem kodu
npm run test:coverage
```

## API Endpoints

### Rejestracja i logowanie
- `POST /api/register` - Rejestracja użytkownika
- `POST /api/login` - Logowanie
- `POST /api/logout` - Wylogowanie (wymaga autoryzacji)
- `GET /api/me` - Pobranie danych użytkownika (wymaga autoryzacji)
- `GET /api/verify-email/{token}` - Weryfikacja e-maila
- `POST /api/forgot-password` - Reset hasła (wysyłka tokenu)
- `GET /api/reset-password/{token}` - Walidacja tokenu resetowania
- `POST /api/reset-password` - Reset hasła
- `GET /api/confirm-email-change/{token}` - Potwierdzenie zmiany e-maila

### Kategorie
- `GET /api/categories` - Lista kategorii
- `GET /api/categories/{id}` - Szczegóły kategorii
- `POST /api/categories` - Utworzenie kategorii
- `PATCH /api/categories/{id}` - Aktualizacja kategorii
- `DELETE /api/categories/{id}` - Usunięcie kategorii

### Checklisty
- `GET /api/checklists` - Lista checklistów
- `GET /api/checklists/{id}` - Szczegóły checklisty
- `POST /api/checklists` - Utworzenie checklisty
- `POST /api/checklists/{id}` - Klonowanie checklisty
- `PATCH /api/checklists/{id}` - Aktualizacja checklisty
- `DELETE /api/checklists/{id}` - Usunięcie checklisty
- `POST /api/checklists/create-from-template-checklist/{checklistTemplateId}/category/{categoryId}` - Utworzenie z szablonu

### Zadania
- `GET /api/tasks` - Lista zadań
- `GET /api/tasks/{id}` - Szczegóły zadania
- `POST /api/tasks` - Utworzenie zadania
- `PATCH /api/tasks/{id}` - Aktualizacja zadania
- `DELETE /api/tasks/{id}` - Usunięcie zadania

### Szablony checklistów
- `GET /api/checklist-templates` - Lista szablonów
- `GET /api/checklist-templates/{id}` - Szczegóły szablonu
- `POST /api/checklist-templates` - Utworzenie szablonu
- `POST /api/checklist-templates/clone-from-checklist/{checklistId}` - Klonowanie z checklisty
- `PATCH /api/checklist-templates/{id}` - Aktualizacja szablonu
- `DELETE /api/checklist-templates/{id}` - Usunięcie szablonu

### Zadania szablonów
- `GET /api/template-tasks` - Lista zadań szablonu
- `GET /api/template-tasks/{id}` - Szczegóły zadania szablonu
- `POST /api/template-tasks` - Utworzenie zadania szablonu
- `PATCH /api/template-tasks/{id}` - Aktualizacja zadania szablonu
- `DELETE /api/template-tasks/{id}` - Usunięcie zadania szablonu

### Profil użytkownika
- `PATCH /api/user/{id}` - Aktualizacja profilu
- `DELETE /api/user/{id}` - Usunięcie konta

## Bezpieczeństwo

- Autoryzacja oparta na tokenach (Laravel Sanctum)
- Weryfikacja e-maila przy rejestracji
- Tokeny resetowania hasła z wygaśnięciem
- Walidacja danych wejściowych po stronie backendu
- Zabezpieczenie przed atakami CSRF
- Hasła przechowywane w formie zahashowanej

## Licencja

Projekt jest dostępny na licencji MIT.

## Autor

Projekt stworzony przez pakopaw.
