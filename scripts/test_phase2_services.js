// Verify Latest Releases, Providers and Discover API
import http from 'node:http'

function testEndpoint(path, params = {}) {
  return new Promise((resolve, reject) => {
    const q = new URLSearchParams({ path, ...params })
    http.get(`http://localhost:5173/api/tmdb?${q.toString()}`, (res) => {
      let data = ''
      res.on('data', (c) => { data += c })
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data)
          resolve({ status: res.statusCode, data: parsed })
        } catch {
          resolve({ status: res.statusCode, raw: data })
        }
      })
    }).on('error', reject)
  })
}

async function run() {
  console.log('Testing Phase 2 Endpoints through Dev Proxy...')

  // 1. Test watch/providers for Interstellar (157336)
  const provRes = await testEndpoint('/movie/157336/watch/providers')
  console.log('1. /movie/157336/watch/providers -> Status:', provRes.status)
  if (provRes.status === 200 && provRes.data?.results) {
    const inProviders = provRes.data.results.IN
    console.log('   IN Watch Providers:', inProviders ? Object.keys(inProviders) : 'None for IN')
    if (inProviders?.flatrate) {
      console.log('   Streaming on IN:', inProviders.flatrate.map(p => p.provider_name).join(', '))
    }
  } else {
    console.error('   Watch providers failed:', provRes)
    process.exit(1)
  }

  // 2. Test discover with release date filter
  const today = new Date().toISOString().split('T')[0]
  const discRes = await testEndpoint('/discover/movie', {
    sort_by: 'primary_release_date.desc',
    'primary_release_date.lte': today,
    'vote_count.gte': '20',
  })
  console.log('2. Discover latest releases -> Status:', discRes.status)
  if (discRes.status === 200 && discRes.data?.results) {
    const movies = discRes.data.results
    console.log(`   Returned ${movies.length} movies. First 3:`)
    movies.slice(0, 3).forEach(m => console.log(`   - ${m.title} (${m.release_date})`))
    const futureMovies = movies.filter(m => m.release_date > today)
    if (futureMovies.length > 0) {
      console.error('   Error: Found future movies in latest releases!', futureMovies)
      process.exit(1)
    } else {
      console.log('   ✓ Zero future movies in latest releases!')
    }
  } else {
    console.error('   Discover latest failed:', discRes)
    process.exit(1)
  }

  console.log('✓ All Phase 2 TMDB Proxy endpoints passed!')
}

run().catch(err => {
  console.error('Fatal error:', err)
  process.exit(1)
})
