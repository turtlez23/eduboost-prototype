# EduBoost Prototype

## Konfiguracja środowiska
1. Skopiuj plik `.example_env` do `.env`
2. Uzupełnij wartości:
   - `VITE_SUPABASE_URL` (np. `http://127.0.0.1:54321`)
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_OPENROUTER_API_KEY`

## Supabase lokalnie (opcjonalnie)
Jeśli korzystasz z lokalnego Supabase:
1. `supabase start`
2. `supabase db reset`

## Uruchomienie
1. `npm install`
2. `npm run dev`
