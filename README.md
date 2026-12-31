# Spill Up Tea

## Local Development

Requirements: Node.js, npm, Docker Desktop, and the Supabase CLI.

On macOS, install the local tools with Homebrew:

```sh
brew install supabase
brew install --cask docker
open -a Docker
```

After Docker Desktop reports that its engine is running, install dependencies and start the local Supabase stack:

```sh
npm install
npm run supabase:start
npm run supabase:reset
npm run supabase:env
npm run dev
```

The app runs at `http://127.0.0.1:8080`. Supabase Studio is at `http://127.0.0.1:54323`; local confirmation emails can be viewed at `http://127.0.0.1:54324`.

`npm run supabase:reset` applies the existing migrations to the local database. `npm run supabase:env` writes the local API URL and anon key to the ignored `.env.local` file without printing key values. The checked-in `.env` is not modified.

To stop local Supabase, run `npm run supabase:stop`.
