import { tmdbService } from '../src/services/tmdb.js'
import { pickBestTrailer } from '../src/utils/trailer.js'

async function testTrailerPlayback() {
  console.log('Testing Trailer API & Video Selection on real TMDB movie...')
  
  // Interstellar (TMDB ID: 157336)
  const res = await fetch('http://localhost:5173/api/tmdb?path=%2Fmovie%2F157336%2Fvideos')
  const data = await res.json()
  
  console.log('TMDB /movie/157336/videos returned', data.results?.length, 'videos')
  const trailer = pickBestTrailer(data.results)
  
  console.log('Selected Trailer:', {
    name: trailer?.name,
    site: trailer?.site,
    type: trailer?.type,
    official: trailer?.official,
    key: trailer?.key,
    embedUrl: trailer ? `https://www.youtube-nocookie.com/embed/${trailer.key}` : null
  })

  if (!trailer || trailer.site !== 'YouTube' || !trailer.key) {
    throw new Error('Trailer selection failed!')
  }

  // Also verify that an obscure movie with no videos returns null and does NOT substitute fake video
  const nullTestRes = pickBestTrailer([])
  console.log('Empty video list test result:', nullTestRes)
  if (nullTestRes !== null) {
    throw new Error('Empty video list should return null!')
  }

  console.log('✓ Trailer selection and verification passed!')
}

testTrailerPlayback().catch(console.error)
