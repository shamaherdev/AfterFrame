# AfterFrame 🎬

**Discover stories. Explore cinema. Find your next obsession.**

AfterFrame is a cinematic movie discovery platform designed to help users explore movies, discover new films, and find their next watch through an immersive interface.

🌐 **Live Website:** https://after-frame-alpha.vercel.app/

## ✨ Features

- **Movie Discovery** – Explore movies and discover what's worth watching.
- **Genre Exploration** – Browse films across different genres.
- **Advanced Search & Filters** – Find movies using relevant filters.
- **Surprise Me** – Discover movies based on your mood.
- **Movie Face Off** – Compare movies.
- **Double Feature Generator** – Find movie combinations for a movie night.
- **Cinema Passport** – Explore cinema through curated discoveries.
- **Release Radar** – Keep track of movie releases.
- **People Discovery** – Explore actors, directors, and other film personalities.
- **Movie Details** – View information about movies, including their cast and other details.
- **Streaming Availability** – Explore streaming platform information where available.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend library |
| Vite | Development and build tool |
| JavaScript | Application logic |
| CSS | Styling and UI |
| TMDB API | Movie and entertainment data |
| Vercel | Deployment and serverless API proxy |
| Git & GitHub | Version control |

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- A TMDB API account and API credentials

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/shamaherdev/AfterFrame.git
   ```

2. Navigate to the project directory:

   ```bash
   cd AfterFrame
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Create a `.env.local` file in the project root and add your TMDB credentials:

   ```env
   TMDB_READ_ACCESS_TOKEN=your_tmdb_read_access_token
   TMDB_API_KEY=your_tmdb_api_key
   ```

   Replace the placeholders with your own credentials. Never commit your environment file or expose your API credentials publicly.

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open the local URL shown in your terminal.

## 📦 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` | Creates a production build |
| `npm run preview` | Previews the production build locally |

## 🌐 Deployment

AfterFrame is deployed using **Vercel**.

The project uses a serverless API proxy to communicate with TMDB, keeping API credentials on the server rather than exposing them in frontend code.

Configure the following environment variables in your Vercel project settings:

- `TMDB_READ_ACCESS_TOKEN`
- `TMDB_API_KEY`

## 🎞️ Data & Attribution

Movie-related data is provided by [The Movie Database (TMDB)](https://www.themoviedb.org/).

This product uses the TMDB API but is not endorsed or certified by TMDB.

## 👨‍💻 Author

**Sham Aher**

- GitHub: [@shamaherdev](https://github.com/shamaherdev)
- Project: [AfterFrame](https://github.com/shamaherdev/AfterFrame)

---

*Made with curiosity and a love for cinema.*