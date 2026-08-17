const NLR_API_BASE = 'https://developer.nlr.gov/api/alt-fuel-stations/v1/nearest.json';
const API_KEY = 'DEMO_KEY';

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('EV Maps - Charger Explorer')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Autocomplete / Address Geocoder using Google Maps
 */
function getPlaceSuggestions(query) {
  if (!query || query.trim().length < 2) return JSON.stringify([]);
  try {
    const geo = Maps.newGeocoder().geocode(query.trim());
    if (geo.status === 'OK' && geo.results.length > 0) {
      const suggestions = geo.results.slice(0, 5).map(r => ({
        formattedAddress: r.formatted_address,
        lat: r.geometry.location.lat,
        lng: r.geometry.location.lng
      }));
      return JSON.stringify(suggestions);
    }
    return JSON.stringify([]);
  } catch (e) {
    return JSON.stringify([]);
  }
}

/**
 * Searches stations matching geographic coordinates or text location
 */
function searchEVStations(params) {
  try {
    let lat = 32.9857;
    let lng = -96.7502;

    if (params.location && params.location.trim().length > 0) {
      const geoResult = Maps.newGeocoder().geocode(params.location.trim());
      if (geoResult.status === 'OK' && geoResult.results.length > 0) {
        lat = geoResult.results[0].geometry.location.lat;
        lng = geoResult.results[0].geometry.location.lng;
      }
    } else if (params.lat && params.lng) {
      lat = Number(params.lat);
      lng = Number(params.lng);
    }

    const radius = Number(params.radius) || 15;

    let url = `${NLR_API_BASE}?api_key=${API_KEY}&fuel_type=ELEC&latitude=${lat}&longitude=${lng}&radius=${radius}&limit=60&access=public`;

    if (params.evConnectors && params.evConnectors.length > 0) {
      url += `&ev_connector_type=${encodeURIComponent(params.evConnectors.join(','))}`;
    }

    if (params.evChargingLevel && params.evChargingLevel !== 'all') {
      url += `&ev_charging_level=${encodeURIComponent(params.evChargingLevel)}`;
    }

    const response = UrlFetchApp.fetch(url, {
      method: 'get',
      headers: { 'Accept': 'application/json' },
      muteHttpExceptions: true
    });

    const statusCode = response.getResponseCode();
    let stations = [];

    if (statusCode === 200) {
      const data = JSON.parse(response.getContentText());
      stations = (data.fuel_stations || []).map(st => ({
        id: st.id,
        name: st.station_name || 'EV Charging Point',
        address: `${st.street_address || ''}, ${st.city || ''}, ${st.state || ''} ${st.zip || ''}`.trim(),
        lat: st.latitude,
        lng: st.longitude,
        distance: st.distance !== undefined ? Number(st.distance).toFixed(1) : null,
        network: st.ev_network || 'Non-Networked',
        pricing: st.ev_pricing || 'Check network app for rates',
        level2Ports: st.ev_level2_evse_num || 0,
        dcFastPorts: st.ev_dc_fast_num || 0,
        connectors: st.ev_connector_types || []
      }));
    }

    return JSON.stringify({
      success: true,
      centerLat: lat,
      centerLng: lng,
      fuel_stations: stations
    });

  } catch (err) {
    return JSON.stringify({
      success: false,
      error: err.toString(),
      fuel_stations: []
    });
  }
}
