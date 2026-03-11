const fetchAPI = async (endpoint) => {
    try {
        const res = await fetch(`http://localhost:3001${endpoint}`);
        return { endpoint, ok: res.ok, status: res.status, data: res.ok ? await res.json() : null };
    } catch (e) { return { endpoint, ok: false, error: e.message }; }
};
Promise.all([
    fetchAPI('/api/flixhq/movie'),
    fetchAPI('/api/flixhq/tv'),
    fetchAPI('/api/flixhq/tv-shows'),
    fetchAPI('/api/flixhq/batman'),
    fetchAPI('/api/flixhq/search?query=batman'),
    fetchAPI('/api/flixhq/search/batman'),
    fetchAPI('/api/flixhq/movies')
]).then(results => console.log(JSON.stringify(results.map(r => ({ endpoint: r.endpoint, status: r.status, ok: r.ok, hasData: !!r.data })), null, 2)));
