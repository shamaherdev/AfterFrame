import dns from 'node:dns'
import https from 'node:https'

const TMDB_API_HOST = 'api.themoviedb.org'

async function testDefaultDns() {
  const start = performance.now()
  try {
    const addresses = await dns.promises.resolve4(TMDB_API_HOST)
    const duration = (performance.now() - start).toFixed(2)
    return { success: true, addresses, duration: `${duration}ms` }
  } catch (err) {
    const duration = (performance.now() - start).toFixed(2)
    return { success: false, error: err.message, duration: `${duration}ms` }
  }
}

async function testCustomResolver() {
  const resolver = new dns.promises.Resolver()
  resolver.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4'])
  const start = performance.now()
  try {
    const addresses = await resolver.resolve4(TMDB_API_HOST)
    const duration = (performance.now() - start).toFixed(2)
    return { success: true, addresses, duration: `${duration}ms` }
  } catch (err) {
    const duration = (performance.now() - start).toFixed(2)
    return { success: false, error: err.message, duration: `${duration}ms` }
  }
}

async function testHttpsConnection(hostname, directIp = null) {
  const start = performance.now()
  return new Promise((resolve) => {
    const options = {
      hostname: directIp || hostname,
      port: 443,
      path: '/3/configuration',
      method: 'GET',
      headers: {
        Host: hostname,
        'User-Agent': 'AfterFrame-Test/1.0',
      },
      timeout: 5000,
    }
    if (directIp) {
      options.servername = hostname
    }

    const req = https.request(options, (res) => {
      let body = ''
      res.on('data', (c) => (body += c))
      res.on('end', () => {
        const duration = (performance.now() - start).toFixed(2)
        resolve({
          statusCode: res.statusCode,
          duration: `${duration}ms`,
          bodySnippet: body.slice(0, 80),
        })
      })
    })

    req.on('timeout', () => {
      req.destroy()
      const duration = (performance.now() - start).toFixed(2)
      resolve({ error: 'Timeout', duration: `${duration}ms` })
    })

    req.on('error', (err) => {
      const duration = (performance.now() - start).toFixed(2)
      resolve({ error: err.message, duration: `${duration}ms` })
    })

    req.end()
  })
}

async function main() {
  console.log('Testing Default Node.js DNS:')
  const defaultDns = await testDefaultDns()
  console.log(JSON.stringify(defaultDns, null, 2))

  console.log('\nTesting Custom Resolver (8.8.8.8, 1.1.1.1):')
  const customDns = await testCustomResolver()
  console.log(JSON.stringify(customDns, null, 2))

  console.log('\nTesting Standard HTTPS to hostname:')
  const standardHttps = await testHttpsConnection(TMDB_API_HOST)
  console.log(JSON.stringify(standardHttps, null, 2))

  if (defaultDns.success && defaultDns.addresses?.length > 0) {
    console.log(`\nTesting Direct IP HTTPS with address ${defaultDns.addresses[0]}:`)
    const directIpHttps = await testHttpsConnection(TMDB_API_HOST, defaultDns.addresses[0])
    console.log(JSON.stringify(directIpHttps, null, 2))
  }
}

main().catch(console.error)
