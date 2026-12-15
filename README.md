# CareerSphere

CareerSphere is a Next.js App Router application for building a candidate career profile, reviewing AI-extracted profile suggestions, creating resumes, and preparing an online portfolio.

## Requirements

- Node.js 20.9 or newer
- npm
- A Google Gemini API key for AI career-text analysis and CV extraction

## Setup

1. Open this project folder in VS Code or a terminal.
2. Install the dependencies:

   ```bash
   npm ci
   ```

3. Create a local environment file by copying `.env.example` to `.env.local`.
4. Add your Gemini API key to `.env.local`:

   ```env
   GEMINI_API_KEY=your_google_gemini_api_key
   GEMINI_MODEL=gemini-3.8-flash
   ```

   Keep `.env.local` private. Do not commit or share your real API key.

   Live jobs use server-side public feeds and need no API key: JobsForce India, Workers Town, and Youth4work for India; Jobicy for remote worldwide listings. South Gujarat shortcuts search Navsari, Valsad, Surat, and Vapi. Listings link to the source's job page or application form. The feeds have different coverage and quotas; they do not provide a million guaranteed active jobs or a single combined total.

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000.

## AI profile extraction

- The AI text assistant sends the candidate's supplied career text to the server-side `/api/profile/extract` route.
- CV upload supports PDF and DOCX files up to 10 MB.
- Legacy `.doc` files must be saved as PDF or DOCX before upload.
- Gemini-generated results are suggestions. They remain pending until the candidate reviews and approves them.
- Do not put the Gemini API key in browser-side code or expose it through a `NEXT_PUBLIC_` variable.

## Current data storage and backend scope

Candidate sign-in/session information, approved profile data, profile drafts, and profile suggestions currently use browser `localStorage`. This means that data is browser/device-specific and is not yet synchronized to a database.

Mongoose is listed as a dependency, but this project snapshot does not yet contain a database connection, MongoDB models, or database-backed authentication/profile APIs. Those pieces must be implemented before treating the application as a production multi-device service.

Admin-managed listings are curated/sample and locally posted records. Live provider listings are searched on demand and are not editable from the Admin panel; the provider does not expose a global job count.

## Available scripts

```bash
npm run dev       # Start local development
npm run build     # Create a production build
npm run start     # Start the production server
npm run lint      # Run ESLint
npm run test:smoke # Check routes, demo registration, and live job APIs
npm run export:ai # Export source files for AI-assisted review
```

Run `npm run test:smoke` in a second terminal while the app is running. The smoke suite calls the public job feeds, so it needs an internet connection.

## Important security note

This is a development-stage project. Before production deployment, add server-side authentication and authorization, database persistence, secure session handling, request rate limiting, file scanning/validation, and appropriate privacy/data-retention controls.
