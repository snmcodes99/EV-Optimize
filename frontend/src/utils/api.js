import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api',
  timeout: 90000  // OSM fetch can take up to 60s on first load
});

export const graphsAPI = {
  list:          ()                          => api.get('/graphs'),
  get:           (id)                        => api.get(`/graphs/${id}`),
  create:        (data)                      => api.post('/graphs', data),
  seed:          ()                          => api.post('/graphs/seed'),
  updateDemand:  (id, nodeId, demand)        => api.patch(`/graphs/${id}/demand`, { nodeId, demand }),
  delete:        (id)                        => api.delete(`/graphs/${id}`)
};

export const optimizeAPI = {
  run:     (params)   => api.post('/optimize', params),
  history: (graphId)  => api.get(`/optimize/history/${graphId}`)
};

export const osmAPI = {
  // Fetch a city from OpenStreetMap (uses cache if available)
  fetch:        (cityName, forceRefresh = false) =>
    api.post('/osm/fetch', { cityName, forceRefresh }),

  // Get list of supported cities with cached status
  cities:       () => api.get('/osm/cities')
};
