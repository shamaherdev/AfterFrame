// Vercel Serverless Function: Secure TMDB Proxy
// Forwards validated requests to the fixed TMDB API origin without exposing credentials to the client.

const TMDB_API_ORIGIN = 'https://api.themoviedb.org/3';

// Strict whitelist of supported TMDB endpoints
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
];

export default async function handler(req, res) {
  // 1. Enforce GET method only
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed. Only GET requests are supported.' });
  }

  try {
    const rawPath = req.query.path;

    if (!rawPath || typeof rawPath !== 'string') {
      return res.status(400).json({ error: 'Missing required "path" query parameter.' });
    }

    // 2. Prevent path traversal & malformed paths
    const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    if (normalizedPath.includes('..') || normalizedPath.includes('//') || normalizedPath.includes('\\')) {
      return res.status(400).json({ error: 'Invalid path format.' });
    }

    // 3. Match against strict whitelist
    const isAllowed = ALLOWED_ENDPOINT_PATTERNS.some((pattern) => pattern.test(normalizedPath));
    if (!isAllowed) {
      return res.status(403).json({ error: 'Requested TMDB endpoint is not permitted.' });
    }

    // 4. Validate & sanitize query parameters
    const sanitizedParams = new URLSearchParams();

    if (req.query.page) {
      const pageNum = parseInt(req.query.page, 10);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= 1000) {
        sanitizedParams.set('page', String(pageNum));
      }
    }

    if (req.query.query && typeof req.query.query === 'string') {
      const cleanQuery = req.query.query.trim().slice(0, 100);
      if (cleanQuery.length > 0) {
        sanitizedParams.set('query', cleanQuery);
      }
    }

    if (req.query.language && typeof req.query.language === 'string') {
      if (/^[a-z]{2}(-[A-Z]{2})?$/.test(req.query.language)) {
        sanitizedParams.set('language', req.query.language);
      }
    }

    if (req.query.include_adult === 'true' || req.query.include_adult === 'false') {
      sanitizedParams.set('include_adult', req.query.include_adult);
    }

    if (req.query.include_image_language && typeof req.query.include_image_language === 'string') {
      const cleanLang = req.query.include_image_language.trim().slice(0, 50);
      if (/^[a-zA-Z0-9,null]+$/.test(cleanLang)) {
        sanitizedParams.set('include_image_language', cleanLang);
      }
    }

    if (req.query.with_genres && typeof req.query.with_genres === 'string') {
      if (/^[0-9]+(,[0-9]+)*$/.test(req.query.with_genres.trim())) {
        sanitizedParams.set('with_genres', req.query.with_genres.trim());
      }
    }

    if (req.query.sort_by && typeof req.query.sort_by === 'string') {
      const validSort = [
        'popularity.desc',
        'popularity.asc',
        'vote_average.desc',
        'vote_average.asc',
        'primary_release_date.desc',
        'primary_release_date.asc',
        'first_air_date.desc',
        'first_air_date.asc',
      ];
      if (validSort.includes(req.query.sort_by.trim())) {
        sanitizedParams.set('sort_by', req.query.sort_by.trim());
      }
    }

    const voteCountGte = req.query['vote_count.gte'] || req.query.vote_count_gte;
    if (voteCountGte && /^[0-9]+$/.test(String(voteCountGte).trim())) {
      sanitizedParams.set('vote_count.gte', String(voteCountGte).trim());
    }

    const voteAvgGte = req.query['vote_average.gte'] || req.query.vote_average_gte;
    if (voteAvgGte && /^[0-9]+(\.[0-9]+)?$/.test(String(voteAvgGte).trim())) {
      sanitizedParams.set('vote_average.gte', String(voteAvgGte).trim());
    }

    const relDateGte = req.query['primary_release_date.gte'] || req.query.primary_release_date_gte;
    if (relDateGte && /^\d{4}-\d{2}-\d{2}$/.test(String(relDateGte).trim())) {
      sanitizedParams.set('primary_release_date.gte', String(relDateGte).trim());
    }

    const relDateLte = req.query['primary_release_date.lte'] || req.query.primary_release_date_lte;
    if (relDateLte && /^\d{4}-\d{2}-\d{2}$/.test(String(relDateLte).trim())) {
      sanitizedParams.set('primary_release_date.lte', String(relDateLte).trim());
    }

    const firstAirDateGte = req.query['first_air_date.gte'] || req.query.first_air_date_gte;
    if (firstAirDateGte && /^\d{4}-\d{2}-\d{2}$/.test(String(firstAirDateGte).trim())) {
      sanitizedParams.set('first_air_date.gte', String(firstAirDateGte).trim());
    }

    const firstAirDateLte = req.query['first_air_date.lte'] || req.query.first_air_date_lte;
    if (firstAirDateLte && /^\d{4}-\d{2}-\d{2}$/.test(String(firstAirDateLte).trim())) {
      sanitizedParams.set('first_air_date.lte', String(firstAirDateLte).trim());
    }

    const airDateGte = req.query['air_date.gte'] || req.query.air_date_gte;
    if (airDateGte && /^\d{4}-\d{2}-\d{2}$/.test(String(airDateGte).trim())) {
      sanitizedParams.set('air_date.gte', String(airDateGte).trim());
    }

    const airDateLte = req.query['air_date.lte'] || req.query.air_date_lte;
    if (airDateLte && /^\d{4}-\d{2}-\d{2}$/.test(String(airDateLte).trim())) {
      sanitizedParams.set('air_date.lte', String(airDateLte).trim());
    }

    const releaseYear = req.query.primary_release_year || req.query.year;
    if (releaseYear && /^\d{4}$/.test(String(releaseYear).trim())) {
      sanitizedParams.set('primary_release_year', String(releaseYear).trim());
    }

    const firstAirYear = req.query.first_air_date_year;
    if (firstAirYear && /^\d{4}$/.test(String(firstAirYear).trim())) {
      sanitizedParams.set('first_air_date_year', String(firstAirYear).trim());
    }

    if (req.query.region && /^[A-Z]{2}$/.test(String(req.query.region).trim())) {
      sanitizedParams.set('region', String(req.query.region).trim());
    }

    const relGte = req.query['release_date.gte'] || req.query.release_date_gte;
    if (relGte && /^\d{4}-\d{2}-\d{2}$/.test(String(relGte).trim())) {
      sanitizedParams.set('release_date.gte', String(relGte).trim());
    }

    const relLte = req.query['release_date.lte'] || req.query.release_date_lte;
    if (relLte && /^\d{4}-\d{2}-\d{2}$/.test(String(relLte).trim())) {
      sanitizedParams.set('release_date.lte', String(relLte).trim());
    }

    if (req.query.with_crew && /^[0-9]+(,[0-9]+)*$/.test(String(req.query.with_crew).trim())) {
      sanitizedParams.set('with_crew', String(req.query.with_crew).trim());
    }

    if (req.query.with_people && /^[0-9]+(,[0-9]+)*$/.test(String(req.query.with_people).trim())) {
      sanitizedParams.set('with_people', String(req.query.with_people).trim());
    }

    if (req.query.without_genres && /^[0-9]+(,[0-9]+)*$/.test(String(req.query.without_genres).trim())) {
      sanitizedParams.set('without_genres', String(req.query.without_genres).trim());
    }

    if (req.query.with_origin_country && /^[A-Z]{2}(,[A-Z]{2})*$/.test(String(req.query.with_origin_country).trim())) {
      sanitizedParams.set('with_origin_country', String(req.query.with_origin_country).trim());
    }

    if (req.query.with_original_language && /^[a-z]{2}$/.test(String(req.query.with_original_language).trim())) {
      sanitizedParams.set('with_original_language', String(req.query.with_original_language).trim());
    }

    if (req.query.with_networks && /^[0-9]+(,[0-9]+)*$/.test(String(req.query.with_networks).trim())) {
      sanitizedParams.set('with_networks', String(req.query.with_networks).trim());
    }

    if (req.query.with_companies && /^[0-9]+(,[0-9]+)*$/.test(String(req.query.with_companies).trim())) {
      sanitizedParams.set('with_companies', String(req.query.with_companies).trim());
    }

    // 5. Verify server-side credentials
    const token = process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY;
    if (!token) {
      return res.status(503).json({
        error: 'TMDB server-side authentication is not configured on the host.',
      });
    }

    const headers = {
      Accept: 'application/json',
      'User-Agent': 'AfterFrame/1.0',
    };

    // 6. Handle authentication: Bearer token in header vs v3 API key in query params
    if (token.length > 60 || token.startsWith('ey')) {
      headers['Authorization'] = `Bearer ${token}`;
    } else {
      sanitizedParams.set('api_key', token);
    }

    // 7. Build upstream URL AFTER parameters (including api_key if applicable) are finalized
    const paramString = sanitizedParams.toString();
    const targetUrl = `${TMDB_API_ORIGIN}${normalizedPath}${paramString ? `?${paramString}` : ''}`;

    // 8. Request with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const upstreamResponse = await fetch(targetUrl, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!upstreamResponse.ok) {
      const statusCode = upstreamResponse.status >= 500 ? 502 : upstreamResponse.status;
      return res.status(statusCode).json({
        error: `Upstream TMDB error: HTTP ${upstreamResponse.status}`,
      });
    }

    const data = await upstreamResponse.json();

    // Cache responses at edge for 5 minutes, stale-while-revalidate for 10 minutes
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).json(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Upstream TMDB request timed out.' });
    }
    return res.status(500).json({ error: 'Internal server error processing TMDB request.' });
  }
}
