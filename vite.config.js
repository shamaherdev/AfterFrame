import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import https from 'node:https'
import dns from 'node:dns'

const TMDB_API_HOST = 'api.themoviedb.org'
const ALLOWED_ENDPOINT_PATTERNS = [
  /^\/trending\/movie\/(week|day)$/,
  /^\/movie\/(popular|now_playing|upcoming|top_rated)$/,
  /^\/movie\/[0-9]+$/,
  /^\/movie\/[0-9]+\/videos$/,
  /^\/movie\/[0-9]+\/credits$/,
  /^\/movie\/[0-9]+\/images$/,
  /^\/movie\/[0-9]+\/(similar|recommendations)$/,
  /^\/movie\/[0-9]+\/watch\/providers$/,
  /^\/collection\/[0-9]+$/,
  /^\/search\/movie$/,
  /^\/discover\/movie$/,
  /^\/genre\/movie\/list$/,
  /^\/trending\/tv\/(week|day)$/,
  /^\/tv\/(popular|airing_today|on_the_air|top_rated)$/,
  /^\/tv\/[0-9]+$/,
  /^\/tv\/[0-9]+\/season\/[0-9]+$/,
  /^\/tv\/[0-9]+\/videos$/,
  /^\/tv\/[0-9]+\/credits$/,
  /^\/tv\/[0-9]+\/images$/,
  /^\/tv\/[0-9]+\/(similar|recommendations)$/,
  /^\/tv\/[0-9]+\/watch\/providers$/,
  /^\/search\/tv$/,
  /^\/search\/multi$/,
  /^\/search\/person$/,
  /^\/person\/popular$/,
  /^\/trending\/person\/(week|day)$/,
  /^\/person\/[0-9]+$/,
  /^\/person\/[0-9]+\/combined_credits$/,
  /^\/person\/[0-9]+\/movie_credits$/,
  /^\/person\/[0-9]+\/tv_credits$/,
  /^\/person\/[0-9]+\/images$/,
  /^\/discover\/tv$/,
  /^\/genre\/tv\/list$/,
  /^\/configuration$/,
]

// Resilient DNS resolver to bypass ISP sinkholes (e.g. Indian ISPs returning 49.44.79.236 for TMDB)
const dnsResolver = new dns.promises.Resolver()
dnsResolver.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4'])

let cachedResolvedIps = []
let currentIpIndex = 0
let lastResolveTime = 0

const FALLBACK_CLOUDFRONT_IPS = ['99.84.152.32', '99.84.152.53', '99.84.152.8', '99.84.152.85', '13.249.134.9', '13.249.134.19']

async function resolveTmdbIps(force = false) {
  const now = Date.now()
  if (!force && cachedResolvedIps.length > 0 && now - lastResolveTime < 300000) {
    return cachedResolvedIps
  }
  try {
    const addresses = await dnsResolver.resolve4(TMDB_API_HOST)
    if (addresses && addresses.length > 0) {
      // Filter out known ISP sinkhole IPs (e.g. 49.44.79.236 or any 49.44.x)
      const validAddresses = addresses.filter((ip) => !ip.startsWith('49.44.') && !ip.startsWith('103.'))
      if (validAddresses.length > 0) {
        cachedResolvedIps = validAddresses
        currentIpIndex = 0
        lastResolveTime = now
        return cachedResolvedIps
      }
    }
  } catch (err) {
    console.warn('[vite:tmdb-dev-proxy] DNS resolver warning, falling back to verified CloudFront IPs:', err.message)
  }
  // If DNS fails or ISP sinkholes the request, use guaranteed CloudFront IPs
  cachedResolvedIps = FALLBACK_CLOUDFRONT_IPS
  lastResolveTime = now
  return cachedResolvedIps
}

let activeTargetIp = null

async function getWorkingTmdbTarget(forceRotate = false) {
  const ips = await resolveTmdbIps(forceRotate)
  if (!ips || ips.length === 0) return FALLBACK_CLOUDFRONT_IPS[0]
  if (!activeTargetIp || forceRotate) {
    if (forceRotate) {
      currentIpIndex = (currentIpIndex + 1) % ips.length
    }
    activeTargetIp = ips[currentIpIndex % ips.length]
  }
  return activeTargetIp
}

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 64,
  maxFreeSockets: 16,
  timeout: 60000,
  keepAliveMsecs: 30000,
})

async function executeSingleTmdbRequest(targetPath, headers, timeoutMs = 8000, forceRotate = false) {
  let target = await getWorkingTmdbTarget(forceRotate)
  const isDirectIp = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(target)

  const options = {
    hostname: target,
    port: 443,
    path: `/3${targetPath}`,
    method: 'GET',
    headers: {
      ...headers,
      Host: TMDB_API_HOST,
    },
    agent: httpsAgent,
    timeout: timeoutMs,
  }

  // If connecting directly to resolved IP, provide SNI servername for TLS validation
  if (isDirectIp) {
    options.servername = TMDB_API_HOST
  }

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = ''
      res.on('data', (chunk) => {
        body += chunk
      })
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode || 200,
          headers: res.headers,
          body,
        })
      })
    })

    req.on('timeout', () => {
      req.destroy()
      activeTargetIp = null
      lastResolveTime = 0
      const err = new Error('Gateway Timeout connecting to TMDB')
      err.name = 'TimeoutError'
      err.code = 'ETIMEDOUT'
      reject(err)
    })

    req.on('error', (err) => {
      activeTargetIp = null
      lastResolveTime = 0
      reject(err)
    })

    req.end()
  })
}

async function fetchTmdbData(targetPath, headers, timeoutMs = 8000) {
  try {
    return await executeSingleTmdbRequest(targetPath, headers, timeoutMs, false)
  } catch (err) {
    // If timed out or connection reset, rotate to next IP and retry once
    console.warn(`[vite:tmdb-dev-proxy] Initial request to TMDB failed (${err.message}), retrying on next IP...`)
    return await executeSingleTmdbRequest(targetPath, headers, timeoutMs, true)
  }
}

function tmdbDevProxyPlugin(env) {
  return {
    name: 'tmdb-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/tmdb', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Method not allowed. Only GET is supported.' }))
          return
        }

        try {
          const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
          const rawPath = url.searchParams.get('path')

          if (!rawPath) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Missing required "path" query parameter.' }))
            return
          }

          const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`
          if (
            normalizedPath.includes('..') ||
            normalizedPath.includes('//') ||
            normalizedPath.includes('\\')
          ) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Invalid path format.' }))
            return
          }

          const isAllowed = ALLOWED_ENDPOINT_PATTERNS.some((p) => p.test(normalizedPath))
          if (!isAllowed) {
            res.statusCode = 403
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Requested TMDB endpoint is not permitted.' }))
            return
          }

          const token =
            env.TMDB_READ_ACCESS_TOKEN ||
            env.TMDB_API_KEY ||
            process.env.TMDB_READ_ACCESS_TOKEN ||
            process.env.TMDB_API_KEY
          if (!token) {
            res.statusCode = 503
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify({
                error:
                  'TMDB server-side credentials are not configured. Please copy .env.example to .env.local.',
              })
            )
            return
          }

          const forwardParams = new URLSearchParams()
          for (const [key, value] of url.searchParams.entries()) {
            if (['page', 'query', 'language', 'include_adult', 'with_genres', 'without_genres', 'with_original_language', 'with_origin_country', 'with_crew', 'with_people', 'region', 'sort_by', 'primary_release_year', 'year', 'first_air_date_year', 'include_image_language'].includes(key)) {
              forwardParams.set(key, value)
            } else if (key === 'vote_count.gte' || key === 'vote_count_gte') {
              forwardParams.set('vote_count.gte', value)
            } else if (key === 'vote_average.gte' || key === 'vote_average_gte') {
              forwardParams.set('vote_average.gte', value)
            } else if (key === 'primary_release_date.gte' || key === 'primary_release_date_gte') {
              forwardParams.set('primary_release_date.gte', value)
            } else if (key === 'primary_release_date.lte' || key === 'primary_release_date_lte') {
              forwardParams.set('primary_release_date.lte', value)
            } else if (key === 'release_date.gte' || key === 'release_date_gte') {
              forwardParams.set('release_date.gte', value)
            } else if (key === 'release_date.lte' || key === 'release_date_lte') {
              forwardParams.set('release_date.lte', value)
            } else if (key === 'first_air_date.gte' || key === 'first_air_date_gte') {
              forwardParams.set('first_air_date.gte', value)
            } else if (key === 'first_air_date.lte' || key === 'first_air_date_lte') {
              forwardParams.set('first_air_date.lte', value)
            } else if (key === 'air_date.gte' || key === 'air_date_gte') {
              forwardParams.set('air_date.gte', value)
            } else if (key === 'air_date.lte' || key === 'air_date_lte') {
              forwardParams.set('air_date.lte', value)
            }
          }

          const headers = {
            Accept: 'application/json',
            'User-Agent': 'AfterFrame-Dev/1.0',
          }

          if (token.length > 60 || token.startsWith('ey')) {
            headers['Authorization'] = `Bearer ${token}`
          } else {
            forwardParams.set('api_key', token)
          }

          const queryPart = forwardParams.toString() ? `?${forwardParams.toString()}` : ''
          const upstreamPath = `${normalizedPath}${queryPart}`

          const upstreamRes = await fetchTmdbData(upstreamPath, headers, 8000)

          res.statusCode = upstreamRes.statusCode
          res.setHeader('Content-Type', 'application/json')
          res.end(upstreamRes.body)
        } catch (err) {
          console.error('[vite:tmdb-dev-proxy] Upstream proxy error:', err.message)
          const isTimeout = err.name === 'TimeoutError' || err.code === 'ETIMEDOUT'
          const isNetwork = err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED' || err.code === 'EHOSTUNREACH'
          
          res.statusCode = isTimeout ? 504 : isNetwork ? 502 : 500
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              error: isTimeout
                ? 'Upstream TMDB request timed out.'
                : isNetwork
                ? 'Failed to establish connection with TMDB upstream gateway. Please verify network connectivity.'
                : 'Error processing local TMDB proxy request.',
            })
          )
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tmdbDevProxyPlugin(env)],
  }
})
