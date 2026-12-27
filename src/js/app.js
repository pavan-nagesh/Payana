const BENGALURU = [12.9716, 77.5946];
const KARNATAKA_VIEWBOX = "74,18.5,78.6,11.5";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const WALK_ROUTER_URL = "https://routing.openstreetmap.de/routed-foot/route/v1/driving";
const CAR_ROUTER_URL = "https://router.project-osrm.org/route/v1/driving";
const ESRI_IMAGERY_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const OSM_BUILDINGS_URL = "https://overpass-api.de/api/interpreter";
const LIVE_BMTC_REFRESH_MS = 20000;
const configuredApiBase = window.PAYANA_API_BASE_URL ||
  (window.location.port === "8000" && ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? `${window.location.protocol}//${window.location.hostname}:8080`
    : "");
const LIVE_BMTC_ENDPOINT = `${String(configuredApiBase).replace(/\/+$/, "")}/api/v1/tracking/bmtc/vehicles`;
const NEARBY_DEFAULT_RADIUS_KM = 5;
const LOCATION_TIMEOUT_MS = 30000;
const POI_SEARCH_CATEGORIES = [
  {
    label: "Education",
    keywords: ["college", "colleges", "university", "universities", "school", "schools", "kindergarten", "library", "libraries"],
    tags: { amenity: "college|university|school|kindergarten|library" },
  },
  {
    label: "Healthcare",
    keywords: ["hospital", "hospitals", "clinic", "clinics", "doctor", "doctors", "pharmacy", "pharmacies", "dentist", "dentists", "chemist", "medical", "healthcare"],
    tags: { amenity: "hospital|clinic|doctors|pharmacy|dentist", shop: "chemist|medical_supply" },
  },
  {
    label: "Food & drink",
    keywords: ["restaurant", "restaurants", "cafe", "cafes", "coffee", "eatery", "food", "bakery", "bar", "bars"],
    tags: { amenity: "restaurant|fast_food|cafe|food_court|bar|pub", shop: "bakery" },
  },
  {
    label: "Hotels & stays",
    keywords: ["hotel", "hotels", "hostel", "hostels", "motel", "guesthouse", "guesthouses", "lodging"],
    tags: { tourism: "hotel|hostel|motel|guest_house|resort" },
  },
  {
    label: "Shopping",
    keywords: ["store", "stores", "shop", "shops", "shopping", "supermarket", "supermarkets", "mall", "malls", "market", "markets", "grocery"],
    tags: { shop: "*", amenity: "marketplace" },
  },
  {
    label: "Transit & travel",
    keywords: ["bus stop", "bus stops", "bus station", "bus stations", "train station", "railway station", "metro station", "airport"],
    tags: {
      highway: "bus_stop",
      public_transport: "platform|station",
      railway: "station|halt|tram_stop|subway_entrance",
      aeroway: "aerodrome",
    },
  },
  {
    label: "Services",
    keywords: ["bank", "banks", "atm", "atms", "fuel", "petrol", "postoffice", "post office", "police", "cinema", "worship", "temple", "mosque", "church"],
    tags: { amenity: "bank|atm|fuel|post_office|police|cinema|place_of_worship" },
  },
  {
    label: "Parks & attractions",
    keywords: ["park", "parks", "attraction", "attractions", "museum", "museums", "zoo", "zoos", "playground", "stadium"],
    tags: { tourism: "attraction|museum|zoo", leisure: "park|playground|stadium" },
  },
];
const CURATED_MAP_PLACES = [
  {
    type: "place",
    mode: "PLACE",
    key: "OSM:way/1328835878",
    id: "1328835878",
    code: "way/1328835878",
    placeType: "college",
    name: "RV Institute of Technology and Management",
    label: "RV Institute of Technology and Management",
    displayName: "Konanakunte, Bengaluru, Karnataka, 560062",
    lat: 12.8726777,
    lon: 77.5758139,
    bounds: [[12.8720942, 77.5753812], [12.8734565, 77.576268]],
    aliases: [
      "rvitm",
      "rvitm college",
      "r v institute of technology and management",
      "rv institute of technology and management",
    ],
    source: "OpenStreetMap",
  },
];

const elements = {
  sidebar: document.querySelector(".sidebar"),
  mapSearch: document.querySelector("#map-search"),
  mapSearchResults: document.querySelector("#map-search-results"),
  placeDetails: document.querySelector("#place-details"),
  from: document.querySelector("#from-place"),
  to: document.querySelector("#to-place"),
  form: document.querySelector("#place-form"),
  routeList: document.querySelector("#route-list"),
  routeCount: document.querySelector("#route-count"),
  routeMessage: document.querySelector("#route-message"),
  routeDetails: document.querySelector("#route-details"),
  routeLiveStatus: document.querySelector("#route-live-status"),
  startNavigation: document.querySelector("#start-navigation"),
};

const places = { from: null, to: null };
const suggestionControllers = { from: null, to: null };
const suggestionTimers = { from: null, to: null };
const featureLayers = {};
let mapSearchController = null;
let map;
let renderer;
let model;
let liveRoutesByKey = new Map();
let selectedRoute = null;
let routeOptions = [];
let routeSearchGeneration = 0;
let transitGeometryController = null;
let activeNavigationWatch = null;
let activeView = "menu";
let appViewHistory = ["menu"];
let appViewHistoryIndex = 0;
let journeyMapView = null;
let currentLocationMarker = null;
let currentLocationAccuracyCircle = null;
let latestLocation = null;
let navigationStepIndex = 0;
let nearbyLocation = null;
let nearbyStops = [];
let nearbyLiveVehicles = [];
let nearbyRadiusCircle = null;
let nearbyStopMarkers = new Map();
let nearbyLiveActive = false;
let selectedSearchPlace = null;
let liveRefreshTimer = null;
let liveRequestController = null;
let liveVehicleMarkers = new Map();
let routePreferences = {
  sort: "fastest",
  modes: { CAR: false, BUS: true, METRO: true, TRAIN: true, WALK: true },
};
let lastGeocoderRequest = 0;
let geocoderQueue = Promise.resolve();
let imageryLayer = null;
let buildings3dLayer = null;
let threeDMap = null;
let threeDBuildingLayerIds = [];
let threeDLocationMarker = null;
let threeDPlaceMarker = null;
let selectedPlaceMarker = null;
const THREE_D_ROUTE_SOURCE = "payana-active-route";
const THREE_D_ROUTE_CASING_LAYER = "payana-active-route-casing";
const THREE_D_ROUTE_LAYER = "payana-active-route-line";
const THREE_D_ROUTE_ARROWS_SOURCE = "payana-active-route-arrows";
const THREE_D_ROUTE_ARROWS_LAYER = "payana-active-route-arrows-layer";
const THREE_D_ROUTE_POINTS_SOURCE = "payana-active-route-points";
const THREE_D_ROUTE_POINTS_LAYER = "payana-active-route-points-layer";
const THREE_D_ARROW_IMAGE = "payana-ground-arrow";
const THREE_D_LOC_ACC_SOURCE = "payana-location-accuracy";
const THREE_D_LOC_ACC_LAYER = "payana-location-accuracy-layer";
const GROUND_3D_ZOOM = 20.0;
const GROUND_3D_PITCH = 83;
const OVERVIEW_3D_ZOOM = 16;
const OVERVIEW_3D_PITCH = 58;
let threeDCameraMode = "ground";
let threeDRouteCoords = [];
let threeDRouteStepIndex = 0;
let smoothPhoneBearing = null;
let smoothPhonePitch = null;
let hasAbsoluteOrientation = false;
let identifiedRoad = null;
let roadIdentifyTimer = null;
let roadIdentifyRequest = null;
let lastRoadIdentifyPoint = null;
let locationWatch = null;
let locationFollowEnabled = false;
let lastLocationContextPoint = null;
let buildings3dRequest = null;
let buildingReloadTimer = null;
let threeDOrbit = null;
let orientationEnabled = false;
let activeMapMode = "map";
let mapModeGeneration = 0;

function setMessage(message, type = "") {
  elements.routeMessage.textContent = message;
  elements.routeMessage.classList.toggle("error", type === "error");
}

function request(url, options = {}, timeoutMs = 18000) {
  const controller = new AbortController();
  const externalSignal = options.signal;
  const abort = () => controller.abort();
  externalSignal?.addEventListener("abort", abort, { once: true });
  if (externalSignal?.aborted) controller.abort();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal })
    .then((response) => {
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      return response;
    })
    .finally(() => {
      clearTimeout(timeout);
      externalSignal?.removeEventListener("abort", abort);
    });
}

function safeText(value, fallback = "Unknown") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function initializeMap() {
  if (!window.L) {
    setMessage("Map could not load. Check your connection and refresh.", "error");
    return;
  }

  map = L.map("city-map", {
    zoomControl: true,
    preferCanvas: true,
    dragging: true,
    touchZoom: true,
    scrollWheelZoom: true,
    doubleClickZoom: true,
    keyboard: true,
  }).setView(BENGALURU, 12);
  map.zoomControl.setPosition("bottomright");
  map.attributionControl.setPrefix("");
  renderer = L.canvas({ padding: 0.4 });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  imageryLayer = L.tileLayer(ESRI_IMAGERY_URL, {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri",
  });
  // Keep the map canvas clean; attribution remains available from the info button.
  map.attributionControl.remove();
  buildings3dLayer = L.layerGroup();

  featureLayers.selected = L.layerGroup().addTo(map);
  featureLayers.liveVehicles = L.layerGroup().addTo(map);
  featureLayers.nearbyStops = L.layerGroup().addTo(map);

  map.on("click", handleMapClick);
  const mapContainer = map.getContainer();
  mapContainer.addEventListener("contextmenu", (event) => {
    if (activeMapMode === "3d") event.preventDefault();
  });
  mapContainer.addEventListener("pointerdown", (event) => {
    if (activeMapMode !== "3d" || event.button !== 2) return;
    threeDOrbit = { x: event.clientX, y: event.clientY, yaw: 0, pitch: 0 };
    map.dragging.disable();
    mapContainer.setPointerCapture(event.pointerId);
  });
  mapContainer.addEventListener("pointermove", (event) => {
    if (!threeDOrbit) return;
    threeDOrbit.yaw = Math.max(-180, Math.min(180, threeDOrbit.yaw + (event.clientX - threeDOrbit.x) * 0.45));
    threeDOrbit.pitch = Math.max(-35, Math.min(35, threeDOrbit.pitch + (event.clientY - threeDOrbit.y) * 0.22));
    threeDOrbit.x = event.clientX;
    threeDOrbit.y = event.clientY;
    mapContainer.style.setProperty("--three-d-yaw", `${threeDOrbit.yaw}deg`);
    mapContainer.style.setProperty("--three-d-pitch", `${threeDOrbit.pitch}deg`);
  });
  const stopThreeDOrbit = (event) => {
    if (!threeDOrbit) return;
    threeDOrbit = null;
    map.dragging.enable();
    if (event?.pointerId !== undefined && mapContainer.hasPointerCapture(event.pointerId)) {
      mapContainer.releasePointerCapture(event.pointerId);
    }
  };
  mapContainer.addEventListener("pointerup", stopThreeDOrbit);
  mapContainer.addEventListener("pointercancel", stopThreeDOrbit);
  window.addEventListener("resize", () => map.invalidateSize());
  loadLocalData();
}

function initializeThreeDMap() {
  if (threeDMap || !window.maplibregl) return threeDMap;
  const container = document.querySelector("#three-d-map");
  if (!container) return null;
  threeDMap = new maplibregl.Map({
    container,
    style: "https://tiles.openfreemap.org/styles/liberty",
    center: [BENGALURU[1], BENGALURU[0]],
    zoom: GROUND_3D_ZOOM,
    pitch: GROUND_3D_PITCH,
    bearing: 0,
    minZoom: 12,
    maxZoom: 22,
    maxPitch: 85,
    antialias: true,
    attributionControl: false,
    dragRotate: true,
    touchZoomRotate: true,
    keyboard: true,
  });
  // Keep one compass: Payana's compass control also resets the 3D bearing.
  threeDMap.addControl(new maplibregl.NavigationControl({ showZoom: true, showCompass: false }), "top-right");
  threeDMap.on("move", () => {
    const bearing = Math.round((threeDMap.getBearing() + 360) % 360);
    updateCompass(bearing);
  });
  threeDMap.on("moveend", () => {
    if (activeMapMode !== "3d" || !threeDMap) return;
    const center = threeDMap.getCenter();
    updateRoadChipFromTiles(center.lat, center.lng);
    clearTimeout(roadIdentifyTimer);
    roadIdentifyTimer = setTimeout(() => {
      const movedEnough = !lastRoadIdentifyPoint
        || distanceKm(lastRoadIdentifyPoint, { lat: center.lat, lon: center.lng }) * 1000 > 25;
      if (movedEnough) identifyRoadAt(center.lat, center.lng, false);
    }, 550);
  });
  threeDMap.on("style.load", () => {
    registerGroundArrowImage(threeDMap);
    const layers = threeDMap.getStyle()?.layers || [];
    threeDBuildingLayerIds = layers
      .filter((layer) => /building/i.test(layer.id) && layer.type === "fill-extrusion")
      .map((layer) => layer.id);
    layers.forEach((layer) => {
      if (!/building/i.test(layer.id) || layer.type !== "fill-extrusion") return;
      const heightExpr = [
        "coalesce",
        ["get", "render_height"],
        ["get", "height"],
        ["*", ["coalesce", ["get", "building:levels"], 3], 3.4],
      ];
      threeDMap.setPaintProperty(layer.id, "fill-extrusion-color", [
        "coalesce",
        ["get", "colour"],
        [
          "interpolate",
          ["linear"],
          heightExpr,
          0, "#e2e7ea",
          10, "#cad5dc",
          25, "#abc0ce",
          60, "#839fb4",
        ],
      ]);
      threeDMap.setPaintProperty(layer.id, "fill-extrusion-height", heightExpr);
      threeDMap.setPaintProperty(layer.id, "fill-extrusion-base", ["coalesce", ["get", "render_min_height"], 0]);
      threeDMap.setPaintProperty(layer.id, "fill-extrusion-opacity", 0.96);
      threeDMap.setPaintProperty(layer.id, "fill-extrusion-vertical-gradient", true);
    });
    if (typeof threeDMap.setLight === "function") {
      threeDMap.setLight({
        anchor: "viewport",
        color: "#fff7e8",
        intensity: 0.55,
        position: [1.2, 210, 35],
      });
    }
    threeDMap.on("click", (event) => {
      if (!threeDBuildingLayerIds.length) return;
      const features = threeDMap.queryRenderedFeatures(event.point, { layers: threeDBuildingLayerIds });
      const properties = features[0]?.properties || {};
      if (!features.length) return;
      const name = safeText(properties.name || properties["name:en"], "Mapped building");
      const levels = properties["building:levels"] || properties.levels;
      const popupContent = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = name;
      popupContent.append(title);
      if (levels) {
        const meta = document.createElement("small");
        meta.textContent = `${levels} levels`;
        popupContent.append(document.createElement("br"), meta);
      }
      new maplibregl.Popup({ closeButton: true, maxWidth: "260px" })
        .setLngLat(event.lngLat)
        .setDOMContent(popupContent)
        .addTo(threeDMap);
    });
    if (typeof threeDMap.setSky === "function") {
      threeDMap.setSky({
        "sky-color": "#7ec0ee",
        "horizon-color": "#dcefff",
        "fog-color": "#dcefff",
        "sky-horizon-blend": 0.45,
        "horizon-fog-blend": 0.5,
        "fog-ground-blend": 0.25,
      });
    }
    if (selectedRoute) renderThreeDRoute(selectedRoute);
    if (latestLocation) updateThreeDLocationOverlay(latestLocation.lat, latestLocation.lon, latestLocation.accuracy);
    const center = threeDMap.getCenter();
    updateRoadChipFromTiles(center.lat, center.lng);
    identifyRoadAt(center.lat, center.lng, !selectedRoute && !latestLocation?.heading);
  });
  threeDMap.on("error", (event) => {
    if (event?.error?.message) setMessage(`3D map: ${event.error.message}`, "error");
  });
  return threeDMap;
}

function registerGroundArrowImage(sceneMap) {
  if (!sceneMap || sceneMap.hasImage(THREE_D_ARROW_IMAGE)) return;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.moveTo(32, 8);
  ctx.lineTo(54, 46);
  ctx.lineTo(42, 46);
  ctx.lineTo(32, 28);
  ctx.lineTo(22, 46);
  ctx.lineTo(10, 46);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0e4d92";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.fill();
  const imageData = ctx.getImageData(0, 0, size, size);
  sceneMap.addImage(THREE_D_ARROW_IMAGE, imageData, { pixelRatio: 2 });
}

function bearingDegrees(fromLat, fromLon, toLat, toLon) {
  const rad = Math.PI / 180;
  const φ1 = fromLat * rad;
  const φ2 = toLat * rad;
  const Δλ = (toLon - fromLon) * rad;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function shortestAngleDelta(fromDeg, toDeg) {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

function extractRouteCoordinates(option) {
  if (!option) return [];
  const raw = option.type === "transit"
    ? option.data.points
    : option.data.geometry?.coordinates?.map(([lon, lat]) => [lat, lon]);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(([lat, lon]) => [Number(lat), Number(lon)])
    .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
}

function buildArrowFeatures(latLonPoints, spacingMeters = 40) {
  const features = [];
  if (!Array.isArray(latLonPoints) || latLonPoints.length < 2) return features;
  let carried = spacingMeters * 0.5;
  for (let i = 1; i < latLonPoints.length; i += 1) {
    const [lat1, lon1] = latLonPoints[i - 1];
    const [lat2, lon2] = latLonPoints[i];
    const segMeters = distanceKm({ lat: lat1, lon: lon1 }, { lat: lat2, lon: lon2 }) * 1000;
    if (!(segMeters > 1)) continue;
    const bearing = bearingDegrees(lat1, lon1, lat2, lon2);
    let dist = carried;
    while (dist < segMeters && features.length < 250) {
      const t = dist / segMeters;
      features.push({
        type: "Feature",
        properties: { bearing },
        geometry: {
          type: "Point",
          coordinates: [lon1 + (lon2 - lon1) * t, lat1 + (lat2 - lat1) * t],
        },
      });
      dist += spacingMeters;
    }
    carried = dist - segMeters;
  }
  return features;
}

function sampleRoutePoints(latLonPoints, maxArrows = 16) {
  if (!Array.isArray(latLonPoints) || latLonPoints.length < 2) return [];
  let totalMeters = 0;
  for (let i = 1; i < latLonPoints.length; i += 1) {
    totalMeters += distanceKm(
      { lat: latLonPoints[i - 1][0], lon: latLonPoints[i - 1][1] },
      { lat: latLonPoints[i][0], lon: latLonPoints[i][1] },
    ) * 1000;
  }
  if (totalMeters < 80) return [];
  const spacing = Math.max(90, totalMeters / (maxArrows + 1));
  return buildArrowFeatures(latLonPoints, spacing).map((feature) => ({
    lat: feature.geometry.coordinates[1],
    lon: feature.geometry.coordinates[0],
    bearing: feature.properties.bearing,
  }));
}

function renderTwoDRouteArrows(latLonPoints, color = "#1f7ad1") {
  if (!featureLayers.selected || !window.L) return;
  sampleRoutePoints(latLonPoints, 14).forEach(({ lat, lon, bearing }) => {
    L.marker([lat, lon], {
      interactive: false,
      keyboard: false,
      zIndexOffset: 250,
      icon: L.divIcon({
        className: "route-direction-arrow",
        html: `<span style="--arrow-color:${color};transform:rotate(${Math.round(bearing)}deg)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18V6m0 0-5 5m5-5 5 5"/></svg></span>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    }).addTo(featureLayers.selected);
  });
}

function setRoadChipText(text) {
  const chip = document.querySelector("#three-d-road-chip");
  if (!chip) return;
  chip.textContent = text;
  chip.hidden = activeMapMode !== "3d" || !text;
}

function updateRoadChipFromTiles(lat, lon) {
  if (!threeDMap || !threeDMap.isStyleLoaded()) return;
  try {
    const point = threeDMap.project([lon, lat]);
    const box = [[point.x - 40, point.y - 40], [point.x + 40, point.y + 40]];
    const roadLayers = (threeDMap.getStyle()?.layers || [])
      .filter((layer) => /(road|street|highway|transportation|bridge|tunnel)/i.test(layer.id) && !/label/i.test(layer.id))
      .map((layer) => layer.id);
    const nameLayers = (threeDMap.getStyle()?.layers || [])
      .filter((layer) => /(road|street|highway|transportation).*name|highway.*label|road.*label/i.test(layer.id))
      .map((layer) => layer.id);
    const features = threeDMap.queryRenderedFeatures(box, {
      layers: [...new Set([...nameLayers, ...roadLayers])].filter((id) => threeDMap.getLayer(id)),
    });
    const named = features.find((f) => f.properties?.name || f.properties?.["name:en"]);
    const anyRoad = named || features.find((f) => f.properties?.class);
    if (!anyRoad) return;
    const label = safeText(
      anyRoad.properties?.["name:en"] || anyRoad.properties?.name || "",
      anyRoad.properties?.class ? `${String(anyRoad.properties.class).replace(/_/g, " ")} road` : "",
    );
    if (!label) return;
    const bearing = Math.round((threeDMap.getBearing() + 360) % 360);
    setRoadChipText(`${label} · ${headingCompassDirection(bearing)} ${bearing}°`);
  } catch (_) { /* tile query optional */ }
}

function nearestPointOnSegment(lat, lon, aLat, aLon, bLat, bLon) {
  const cosLat = Math.cos(lat * Math.PI / 180);
  const px = lon * cosLat;
  const py = lat;
  const ax = aLon * cosLat;
  const ay = aLat;
  const bx = bLon * cosLat;
  const by = bLat;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq)) : 0;
  const snapLat = aLat + (bLat - aLat) * t;
  const snapLon = aLon + (bLon - aLon) * t;
  return {
    lat: snapLat,
    lon: snapLon,
    distanceMeters: distanceKm({ lat, lon }, { lat: snapLat, lon: snapLon }) * 1000,
    bearing: bearingDegrees(aLat, aLon, bLat, bLon),
  };
}

async function identifyRoadAt(lat, lon, alignCamera = false) {
  roadIdentifyRequest?.abort();
  const controller = new AbortController();
  roadIdentifyRequest = controller;
  lastRoadIdentifyPoint = { lat, lon };
  const query = `[out:json][timeout:10];(way["highway"](around:45,${lat},${lon});way["building"](around:30,${lat},${lon}););out tags geom 12;`;
  try {
    const response = await request(`${OVERPASS_URL}?data=${encodeURIComponent(query)}`, {
      signal: controller.signal,
    }, 12000);
    const data = await response.json();
    if (controller.signal.aborted || activeMapMode !== "3d") return;
    const elements = data.elements || [];
    let bestRoad = null;
    for (const el of elements) {
      if (!el.tags?.highway || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
      for (let i = 1; i < el.geometry.length; i += 1) {
        const a = el.geometry[i - 1];
        const b = el.geometry[i];
        const candidate = nearestPointOnSegment(lat, lon, a.lat, a.lon, b.lat, b.lon);
        if (!bestRoad || candidate.distanceMeters < bestRoad.distanceMeters) {
          bestRoad = {
            ...candidate,
            name: el.tags.name || el.tags["name:en"] || el.tags.ref || "",
            type: el.tags.highway.replace(/_/g, " "),
          };
        }
      }
    }
    const building = elements.find((el) => el.tags?.building && el.tags?.name);
    identifiedRoad = bestRoad;
    if (bestRoad) {
      const roadTitle = bestRoad.name || `${bestRoad.type} road`;
      const roadType = bestRoad.name ? ` · ${bestRoad.type}` : "";
      const nearBuilding = building ? ` · near ${building.tags.name}` : "";
      setRoadChipText(`${roadTitle}${roadType} · ${headingCompassDirection(bestRoad.bearing)} ${Math.round(bestRoad.bearing)}°${nearBuilding}`);
      const locContext = document.querySelector("#location-context");
      if (locContext && latestLocation && distanceKm(latestLocation, { lat, lon }) * 1000 < 50) {
        const alt = Number.isFinite(latestLocation.altitude) ? `Altitude ${Math.round(latestLocation.altitude)} m · ` : "";
        locContext.textContent = `${alt}On ${roadTitle}${nearBuilding}`;
      }
      if (alignCamera && threeDMap && threeDCameraMode === "ground" && !orientationEnabled) {
        let targetBearing = bestRoad.bearing;
        if (threeDRouteCoords.length >= 2) {
          const routeBearing = bearingDegrees(
            threeDRouteCoords[0][0], threeDRouteCoords[0][1],
            threeDRouteCoords[1][0], threeDRouteCoords[1][1],
          );
          const opposite = (bestRoad.bearing + 180) % 360;
          if (Math.abs(shortestAngleDelta(routeBearing, opposite)) < Math.abs(shortestAngleDelta(routeBearing, bestRoad.bearing))) {
            targetBearing = opposite;
          }
        }
        threeDMap.easeTo({
          center: bestRoad.distanceMeters <= 35 ? [bestRoad.lon, bestRoad.lat] : [lon, lat],
          bearing: targetBearing,
          zoom: GROUND_3D_ZOOM,
          pitch: GROUND_3D_PITCH,
          duration: 600,
        });
      }
    } else if (building) {
      setRoadChipText(`Near ${building.tags.name}`);
    }
  } catch (_) { /* keep existing tile road chip on error/abort */ }
}

function updateThreeDLocationOverlay(lat, lon, accuracyMeters = 15) {
  if (!threeDMap) return;
  const draw = () => {
    const meters = Math.max(5, Math.min(250, Number(accuracyMeters) || 15));
    const metersPerPixel = (156543.03392 * Math.cos(lat * Math.PI / 180)) / (2 ** threeDMap.getZoom());
    const radiusPx = Math.max(10, Math.min(120, meters / Math.max(0.05, metersPerPixel)));
    const data = {
      type: "FeatureCollection",
      features: [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lon, lat] } }],
    };
    const source = threeDMap.getSource(THREE_D_LOC_ACC_SOURCE);
    if (source) source.setData(data);
    else {
      threeDMap.addSource(THREE_D_LOC_ACC_SOURCE, { type: "geojson", data });
      threeDMap.addLayer({
        id: THREE_D_LOC_ACC_LAYER,
        type: "circle",
        source: THREE_D_LOC_ACC_SOURCE,
        paint: {
          "circle-radius": radiusPx,
          "circle-color": "#287be0",
          "circle-opacity": 0.14,
          "circle-stroke-color": "#287be0",
          "circle-stroke-width": 1.5,
          "circle-stroke-opacity": 0.55,
          "circle-pitch-alignment": "map",
        },
      });
    }
    if (threeDMap.getLayer(THREE_D_LOC_ACC_LAYER)) {
      threeDMap.setPaintProperty(THREE_D_LOC_ACC_LAYER, "circle-radius", radiusPx);
    }
  };
  if (threeDMap.isStyleLoaded()) draw();
  else threeDMap.once("style.load", draw);
}

function computeDeviceLook(alphaDeg, betaDeg, gammaDeg) {
  const rad = Math.PI / 180;
  const a = alphaDeg * rad;
  const b = betaDeg * rad;
  const g = gammaDeg * rad;
  const cX = Math.cos(b);
  const sX = Math.sin(b);
  const cY = Math.cos(g);
  const sY = Math.sin(g);
  const cZ = Math.cos(a);
  const sZ = Math.sin(a);
  // W3C R = Rz(alpha) * Rx(beta) * Ry(gamma); rear camera points along device -Z.
  const vx = -(cZ * sY + sZ * sX * cY);
  const vy = -(sZ * sY - cZ * sX * cY);
  const vz = -(cX * cY);
  const horiz = Math.hypot(vx, vy);
  let hx = vx;
  let hy = vy;
  if (horiz < 0.15) {
    // Nearly flat: use device top (+Y) so compass heading remains stable.
    hx = -sZ * cX;
    hy = cZ * cX;
  }
  const bearing = (Math.atan2(hx, hy) * 180 / Math.PI + 360) % 360;
  const elevDeg = Math.asin(Math.max(-1, Math.min(1, vz))) * 180 / Math.PI;
  const pitch = Math.max(0, Math.min(85, 90 + elevDeg));
  return { bearing, pitch, elevDeg };
}

function getGroundStartCamera() {
  if (latestLocation) {
    let bearing = Number.isFinite(latestLocation.heading) ? latestLocation.heading : null;
    if (bearing === null && identifiedRoad && distanceKm(latestLocation, identifiedRoad) * 1000 < 50) {
      bearing = identifiedRoad.bearing;
    }
    if (bearing === null && threeDRouteCoords.length >= 2) {
      bearing = bearingDegrees(
        threeDRouteCoords[0][0], threeDRouteCoords[0][1],
        threeDRouteCoords[1][0], threeDRouteCoords[1][1],
      );
    }
    return { center: [latestLocation.lon, latestLocation.lat], bearing: bearing ?? 0 };
  }
  if (threeDRouteCoords.length >= 2) {
    const start = threeDRouteCoords[0];
    const next = threeDRouteCoords[Math.min(1, threeDRouteCoords.length - 1)];
    return {
      center: [start[1], start[0]],
      bearing: bearingDegrees(start[0], start[1], next[0], next[1]),
    };
  }
  const center = map.getCenter();
  if (identifiedRoad && distanceKm({ lat: center.lat, lon: center.lng }, identifiedRoad) * 1000 < 50) {
    return { center: [identifiedRoad.lon, identifiedRoad.lat], bearing: identifiedRoad.bearing };
  }
  return { center: [center.lng, center.lat], bearing: 0 };
}

function setThreeDCameraMode(mode, animate = true) {
  threeDCameraMode = mode === "overview" ? "overview" : "ground";
  if (!threeDMap) return;
  const start = getGroundStartCamera();
  const options = {
    center: start.center,
    zoom: threeDCameraMode === "ground" ? GROUND_3D_ZOOM : OVERVIEW_3D_ZOOM,
    pitch: threeDCameraMode === "ground" ? GROUND_3D_PITCH : OVERVIEW_3D_PITCH,
    bearing: threeDCameraMode === "ground" ? start.bearing : -18,
  };
  if (animate) threeDMap.easeTo({ ...options, duration: 650 });
  else threeDMap.jumpTo(options);
  updateRoadChipFromTiles(start.center[1], start.center[0]);
}

function stepAlongGroundRoute(delta = 1) {
  if (!threeDMap || activeMapMode !== "3d") return;
  if (threeDRouteCoords.length >= 2) {
    threeDRouteStepIndex = Math.max(0, Math.min(threeDRouteCoords.length - 1, threeDRouteStepIndex + delta));
    const current = threeDRouteCoords[threeDRouteStepIndex];
    const lookIndex = Math.min(threeDRouteCoords.length - 1, threeDRouteStepIndex + (delta >= 0 ? 1 : -1));
    const next = threeDRouteCoords[lookIndex === threeDRouteStepIndex ? Math.min(threeDRouteCoords.length - 1, threeDRouteStepIndex + 1) : lookIndex];
    const bearing = next && (next[0] !== current[0] || next[1] !== current[1])
      ? bearingDegrees(current[0], current[1], next[0], next[1])
      : threeDMap.getBearing();
    threeDMap.easeTo({
      center: [current[1], current[0]],
      bearing,
      zoom: GROUND_3D_ZOOM,
      pitch: GROUND_3D_PITCH,
      duration: 500,
    });
    return;
  }
  // Free street-level step forward/back along current look bearing.
  const center = threeDMap.getCenter();
  const bearingRad = threeDMap.getBearing() * Math.PI / 180;
  const stepMeters = 28 * delta;
  const dLat = (stepMeters * Math.cos(bearingRad)) / 111320;
  const dLon = (stepMeters * Math.sin(bearingRad)) / (111320 * Math.cos(center.lat * Math.PI / 180));
  threeDMap.easeTo({ center: [center.lng + dLon, center.lat + dLat], duration: 400 });
}

function disablePhoneOrientation() {
  if (!orientationEnabled) return;
  window.removeEventListener("deviceorientationabsolute", updatePhoneHeading, true);
  window.removeEventListener("deviceorientation", updatePhoneHeading, true);
  orientationEnabled = false;
  hasAbsoluteOrientation = false;
  smoothPhoneBearing = null;
  smoothPhonePitch = null;
  document.querySelector(".map-panel")?.classList.remove("road-view-enabled");
}

async function setMapMode(mode) {
  const modeGeneration = ++mapModeGeneration;
  const mapButton = document.querySelector("#map-mode-map");
  const imageryButton = document.querySelector("#map-mode-imagery");
  const threeDButton = document.querySelector("#map-mode-3d");
  const modeToggle = document.querySelector("#map-mode-toggle");
  const imageryActive = mode === "imagery";
  const threeDActive = mode === "3d";
  const mapPanel = document.querySelector(".map-panel");
  const scene = document.querySelector("#three-d-map");
  const appShell = document.querySelector(".app-shell");
  activeMapMode = mode;
  appShell?.classList.toggle("three-d-fullscreen", threeDActive);
  if (imageryActive) imageryLayer?.addTo(map);
  else imageryLayer && map.removeLayer(imageryLayer);
  mapButton.classList.toggle("active", !imageryActive && !threeDActive);
  imageryButton.classList.toggle("active", imageryActive);
  threeDButton.classList.toggle("active", threeDActive);
  mapButton.setAttribute("aria-pressed", String(!imageryActive && !threeDActive));
  imageryButton.setAttribute("aria-pressed", String(imageryActive));
  threeDButton.setAttribute("aria-pressed", String(threeDActive));
  modeToggle.firstChild.textContent = `${threeDActive ? "3D" : imageryActive ? "Aerial" : "Map"} `;
  document.querySelector("#map-mode-menu").hidden = true;
  modeToggle.setAttribute("aria-expanded", "false");
  const roadChip = document.querySelector("#three-d-road-chip");
  if (threeDActive) {
    const sceneMap = initializeThreeDMap();
    mapPanel?.classList.add("three-d-active");
    if (scene) scene.hidden = false;
    if (roadChip) roadChip.hidden = false;
    threeDCameraMode = "ground";
    threeDRouteStepIndex = 0;
    if (sceneMap) {
      setThreeDCameraMode("ground", false);
      if (selectedRoute) renderThreeDRoute(selectedRoute);
      if (latestLocation) updateThreeDLocationOverlay(latestLocation.lat, latestLocation.lon, latestLocation.accuracy);
      const start = getGroundStartCamera();
      updateRoadChipFromTiles(start.center[1], start.center[0]);
      identifyRoadAt(start.center[1], start.center[0], !selectedRoute && !latestLocation?.heading);
      requestAnimationFrame(() => sceneMap.resize());
    }
    startPhoneMotionAuto();
    if (modeGeneration !== mapModeGeneration) {
      mapPanel?.classList.remove("three-d-active", "road-view-enabled");
      if (scene) scene.hidden = true;
      if (roadChip) roadChip.hidden = true;
      return;
    }
  } else if (buildings3dLayer) {
    disablePhoneOrientation();
    clearTimeout(roadIdentifyTimer);
    roadIdentifyRequest?.abort();
    mapPanel?.classList.remove("three-d-active", "road-view-enabled");
    if (scene) scene.hidden = true;
    if (roadChip) roadChip.hidden = true;
    if (threeDMap) {
      const center = threeDMap.getCenter();
      map.setView([center.lat, center.lng], Math.min(18, Math.round(threeDMap.getZoom())));
    }
  }
}

function focusPlaceOnMaps(place, options = {}) {
  if (!place || !Number.isFinite(Number(place.lat)) || !Number.isFinite(Number(place.lon))) return;
  const point = [Number(place.lat), Number(place.lon)];
  if (options.preserveView !== true) {
    map.setView(point, Math.max(map.getZoom(), 15), { animate: true });
  }
  selectedPlaceMarker?.remove();
  selectedPlaceMarker = L.circleMarker(point, {
    radius: 9,
    color: "#fff",
    weight: 3,
    fillColor: "#287be0",
    fillOpacity: 1,
  }).bindTooltip(place.label || "Selected place", { direction: "top" }).addTo(map);
  if (threeDMap && activeMapMode === "3d") {
    if (options.preserveView !== true) {
      threeDMap.easeTo({ center: [point[1], point[0]], zoom: Math.max(15, threeDMap.getZoom()), duration: 650 });
    }
    if (!threeDPlaceMarker) {
      threeDPlaceMarker = new maplibregl.Marker({ color: "#287be0" }).setLngLat([point[1], point[0]]).addTo(threeDMap);
    } else {
      threeDPlaceMarker.setLngLat([point[1], point[0]]);
    }
  }
}

function clearThreeDRoute() {
  threeDRouteCoords = [];
  threeDRouteStepIndex = 0;
  if (!threeDMap) return;
  try {
    [
      THREE_D_ROUTE_ARROWS_LAYER,
      THREE_D_ROUTE_POINTS_LAYER,
      THREE_D_ROUTE_LAYER,
      THREE_D_ROUTE_CASING_LAYER,
    ].forEach((layerId) => {
      if (threeDMap.getLayer(layerId)) threeDMap.removeLayer(layerId);
    });
    [THREE_D_ROUTE_ARROWS_SOURCE, THREE_D_ROUTE_POINTS_SOURCE, THREE_D_ROUTE_SOURCE].forEach((sourceId) => {
      if (threeDMap.getSource(sourceId)) threeDMap.removeSource(sourceId);
    });
  } catch (_) { /* style may not be ready yet */ }
}

function renderThreeDRouteFromPoints(latLonPoints, lineColor = "#1f7ad1") {
  threeDRouteCoords = latLonPoints;
  threeDRouteStepIndex = 0;
  if (!threeDMap || latLonPoints.length < 2) return;
  const coordinates = latLonPoints.map(([lat, lon]) => [lon, lat]);
  const draw = () => {
    registerGroundArrowImage(threeDMap);
    const lineCollection = {
      type: "FeatureCollection",
      features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } }],
    };
    const arrowCollection = {
      type: "FeatureCollection",
      features: buildArrowFeatures(latLonPoints, 28),
    };
    const endpointCollection = {
      type: "FeatureCollection",
      features: [
        { type: "Feature", properties: { kind: "start" }, geometry: { type: "Point", coordinates: coordinates[0] } },
        { type: "Feature", properties: { kind: "end" }, geometry: { type: "Point", coordinates: coordinates[coordinates.length - 1] } },
      ],
    };

    const existingLine = threeDMap.getSource(THREE_D_ROUTE_SOURCE);
    if (existingLine) existingLine.setData(lineCollection);
    else {
      threeDMap.addSource(THREE_D_ROUTE_SOURCE, { type: "geojson", data: lineCollection });
      threeDMap.addLayer({
        id: THREE_D_ROUTE_CASING_LAYER,
        type: "line",
        source: THREE_D_ROUTE_SOURCE,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 8, 17, 16, 20, 28],
          "line-opacity": 0.92,
        },
      });
      threeDMap.addLayer({
        id: THREE_D_ROUTE_LAYER,
        type: "line",
        source: THREE_D_ROUTE_SOURCE,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": lineColor,
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 5, 17, 11, 20, 20],
          "line-opacity": 0.96,
        },
      });
    }
    if (threeDMap.getLayer(THREE_D_ROUTE_LAYER)) {
      threeDMap.setPaintProperty(THREE_D_ROUTE_LAYER, "line-color", lineColor);
    }

    const existingArrows = threeDMap.getSource(THREE_D_ROUTE_ARROWS_SOURCE);
    if (existingArrows) existingArrows.setData(arrowCollection);
    else {
      threeDMap.addSource(THREE_D_ROUTE_ARROWS_SOURCE, { type: "geojson", data: arrowCollection });
      if (threeDMap.hasImage(THREE_D_ARROW_IMAGE)) {
        threeDMap.addLayer({
          id: THREE_D_ROUTE_ARROWS_LAYER,
          type: "symbol",
          source: THREE_D_ROUTE_ARROWS_SOURCE,
          layout: {
            "icon-image": THREE_D_ARROW_IMAGE,
            "icon-size": ["interpolate", ["linear"], ["zoom"], 14, 0.55, 18, 0.95, 20, 1.35],
            "icon-rotate": ["get", "bearing"],
            "icon-rotation-alignment": "map",
            "icon-pitch-alignment": "map",
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          },
        });
      }
    }

    const existingPoints = threeDMap.getSource(THREE_D_ROUTE_POINTS_SOURCE);
    if (existingPoints) existingPoints.setData(endpointCollection);
    else {
      threeDMap.addSource(THREE_D_ROUTE_POINTS_SOURCE, { type: "geojson", data: endpointCollection });
      threeDMap.addLayer({
        id: THREE_D_ROUTE_POINTS_LAYER,
        type: "circle",
        source: THREE_D_ROUTE_POINTS_SOURCE,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 14, 6, 19, 12],
          "circle-color": ["match", ["get", "kind"], "start", "#5d8c2f", "#d3662c"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 3,
          "circle-pitch-alignment": "map",
        },
      });
    }
  };
  if (threeDMap.isStyleLoaded()) draw();
  else threeDMap.once("style.load", draw);
}

function renderThreeDRoute(option) {
  const latLonPoints = extractRouteCoordinates(option);
  const lineColor = option.type === "car" ? "#1f7ad1" : option.type === "walk" ? "#5d8c2f" : "#1f7ad1";
  renderThreeDRouteFromPoints(latLonPoints, lineColor);
}

function updatePhoneHeading(event) {
  const isAbsoluteEvent = event.type === "deviceorientationabsolute" || event.absolute === true || Number.isFinite(event.webkitCompassHeading);
  if (isAbsoluteEvent && Number.isFinite(event.alpha)) {
    hasAbsoluteOrientation = true;
  } else if (hasAbsoluteOrientation && !Number.isFinite(event.webkitCompassHeading)) {
    // Ignore relative deviceorientation events once true compass events are active.
    return;
  }
  const hasEuler = Number.isFinite(event.alpha) && Number.isFinite(event.beta) && Number.isFinite(event.gamma);
  let targetBearing = null;
  let targetPitch = GROUND_3D_PITCH;
  if (hasEuler) {
    const look = computeDeviceLook(event.alpha, event.beta, event.gamma);
    targetBearing = Number.isFinite(event.webkitCompassHeading) ? event.webkitCompassHeading : look.bearing;
    targetPitch = look.pitch;
  } else if (Number.isFinite(event.webkitCompassHeading)) {
    targetBearing = event.webkitCompassHeading;
    if (Number.isFinite(event.beta)) targetPitch = Math.max(0, Math.min(85, event.beta));
  } else {
    return;
  }
  if (smoothPhoneBearing === null) smoothPhoneBearing = targetBearing;
  else smoothPhoneBearing = (smoothPhoneBearing + shortestAngleDelta(smoothPhoneBearing, targetBearing) * 0.28 + 360) % 360;
  if (smoothPhonePitch === null) smoothPhonePitch = targetPitch;
  else smoothPhonePitch += (targetPitch - smoothPhonePitch) * 0.25;

  const heading = Math.round(smoothPhoneBearing);
  document.querySelector(".map-panel")?.style.setProperty("--phone-heading", `${heading}deg`);
  updateCompass(heading);
  if (orientationEnabled && threeDMap && activeMapMode === "3d") {
    threeDMap.jumpTo({
      bearing: smoothPhoneBearing,
      pitch: Math.max(0, Math.min(85, smoothPhonePitch)),
    });
  }
}

async function startPhoneMotionAuto() {
  if (orientationEnabled || typeof DeviceOrientationEvent === "undefined") return;
  try {
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission !== "granted") return;
    }
    hasAbsoluteOrientation = false;
    window.addEventListener("deviceorientationabsolute", updatePhoneHeading, true);
    window.addEventListener("deviceorientation", updatePhoneHeading, true);
    orientationEnabled = true;
    smoothPhoneBearing = threeDMap ? threeDMap.getBearing() : null;
    smoothPhonePitch = threeDMap ? threeDMap.getPitch() : null;
    document.querySelector(".map-panel")?.classList.add("road-view-enabled");
  } catch (_) { /* keep touch/drag look-around active */ }
}

async function load3DBuildings(force = false) {
  if (!map || !buildings3dLayer) return;
  if (!force && buildings3dLayer.getLayers().length) return;
  buildings3dLayer.clearLayers();
  buildings3dRequest?.abort();
  buildings3dRequest = new AbortController();
  const bounds = map.getBounds().pad(-0.25);
  const query = `[out:json][timeout:20];(way["building"](${bounds.getSouth()},${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()}););out geom 300;`;
  try {
    const response = await request(`${OSM_BUILDINGS_URL}?data=${encodeURIComponent(query)}`, {
      signal: buildings3dRequest.signal,
    }, 24000);
    const data = await response.json();
    if (data.elements?.length) {
      data.elements.forEach((building) => render3DBuilding(building));
      setMessage(`${data.elements.length} real OpenStreetMap buildings shown. Right-drag to orbit the 3D view; left-drag to move.`);
    } else {
      setMessage("No mapped buildings were found at this zoom. Move or zoom the map to load real buildings.");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      setMessage("Real 3D building data is unavailable right now. Try moving or zooming the map again.", "error");
    }
  }
}

function render3DBuilding(building) {
  const geometry = building.geometry || [];
  if (geometry.length < 4) return;
  const footprint = geometry.map((point) => [point.lat, point.lon]);
  const tags = building.tags || {};
  const levels = Number.parseFloat(tags["building:levels"] || tags.levels || "") || 2;
  const height = Math.max(1, Math.min(14, levels)) * 0.000055;
  const wall = footprint.map(([lat, lon]) => [lat - height, lon - height * 0.45]);
  L.polygon(wall, { stroke: false, fillColor: "#4f6774", fillOpacity: 0.5 }).addTo(buildings3dLayer);
  L.polygon(footprint, {
    color: "#3f5965",
    weight: 1.2,
    fillColor: levels > 5 ? "#d18d5c" : "#9ebdca",
    fillOpacity: 0.84,
  }).bindTooltip(`${safeText(tags.name, "Mapped building")} · ${Math.round(levels)} levels`).addTo(buildings3dLayer);
}

function showLocationWelcome() {
  if (sessionStorage.getItem("payana-location-welcome-seen") === "1") return;
  document.querySelector("#location-welcome").hidden = false;
}

function closeLocationWelcome() {
  sessionStorage.setItem("payana-location-welcome-seen", "1");
  document.querySelector("#location-welcome").hidden = true;
}

async function loadLocalData() {
  try {
    model = await PayanaTransitData.load(fetch, document.baseURI);
    liveRoutesByKey = new Map([...model.routes.values()]
      .flatMap((route) => (route.liveRouteKeys || []).map((key) => [key, route])));
    setMessage("Search for a place, or click the map to see a nearby place.");
  } catch (error) {
    setMessage(`Could not load the bundled transport data: ${error.message}. Serve the repository root over HTTP and reload.`, "error");
  }
}

function handleMapClick(event) {
  reverseGeocode(event.latlng.lat, event.latlng.lng)
    .then((place) => {
      showPlaceDetails(place);
      navigateToView("place");
    })
    .catch((error) => setMessage(`Could not identify that map location: ${error.message}`, "error"));
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function searchMap(query) {
  if (mapSearchController) mapSearchController.abort();
  if (query.trim().length < 2) {
    elements.mapSearchResults.replaceChildren();
    elements.mapSearchResults.classList.remove("open");
    return;
  }
  const controller = new AbortController();
  mapSearchController = controller;
  let category = null;
  try {
    const search = await searchPlaces(query, controller.signal);
    category = search.category;
    const { results, warning: searchWarning } = search;
    if (controller.signal.aborted || elements.mapSearch.value.trim() !== query.trim()) return;
    elements.mapSearchResults.replaceChildren();
    if (category) {
      const context = document.createElement("div");
      context.className = "top-search-context";
      context.textContent = `Searching ${category.label.toLowerCase()} in the visible map area. Pan or zoom to change the area.`;
      elements.mapSearchResults.append(context);
    } else {
      const context = document.createElement("div");
      context.className = "top-search-context";
      context.textContent = map.getZoom() < 12
        ? "Searching place names across Karnataka. Zoom in to search named map features."
        : "Searching place names across Karnataka and named features in the visible map area.";
      elements.mapSearchResults.append(context);
    }
    if (searchWarning) {
      const warning = document.createElement("div");
      warning.className = "top-search-context top-search-warning";
      warning.textContent = searchWarning;
      elements.mapSearchResults.append(warning);
    }
    results.forEach((place) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "option");
      const name = document.createElement("span");
      name.className = "top-search-result-name";
      name.textContent = place.label;
      const details = document.createElement("small");
      details.className = "top-search-result-meta";
      details.textContent = [place.placeType, place.displayName].filter(Boolean).join(" · ");
      button.append(name, details);
      button.addEventListener("click", () => {
        elements.mapSearchResults.classList.remove("open");
        elements.mapSearch.value = place.label;
        if (place.bounds && ["district", "taluk"].includes(place.placeType)) {
          map.fitBounds(place.bounds, { padding: [24, 24], maxZoom: 11 });
          focusPlaceOnMaps({ ...place, lat: map.getCenter().lat, lon: map.getCenter().lng }, { preserveView: true });
        } else {
          focusPlaceOnMaps(place);
        }
        showPlaceDetails(place);
        navigateToView("place");
      });
      elements.mapSearchResults.append(button);
    });
    if (!results.length) {
      const empty = document.createElement("button");
      empty.type = "button";
      empty.disabled = true;
      empty.textContent = category
        ? `No ${category.label.toLowerCase()} found in this map area. Pan or zoom and try again.`
        : "No places found";
      elements.mapSearchResults.append(empty);
    }
    elements.mapSearchResults.classList.add("open");
  } catch (error) {
    if (error.name === "AbortError") return;
    elements.mapSearchResults.replaceChildren();
    const unavailable = document.createElement("button");
    unavailable.type = "button";
    unavailable.disabled = true;
    unavailable.textContent = category
      ? `${category.label} search unavailable. Please try again.`
      : "Place search unavailable";
    elements.mapSearchResults.append(unavailable);
    elements.mapSearchResults.classList.add("open");
  }
}

function findPoiSearchCategory(query) {
  const normalized = query.toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return POI_SEARCH_CATEGORIES.find((category) => category.keywords.some((keyword) => {
    const normalizedKeyword = keyword.replace(/[^a-z0-9]+/g, " ").trim();
    return ` ${normalized} `.includes(` ${normalizedKeyword} `);
  })) || null;
}

function findCuratedMapPlaces(query) {
  const normalizedQuery = normalizeSearchText(query);
  return CURATED_MAP_PLACES.filter((place) => place.aliases.some((alias) => {
    const normalizedAlias = normalizeSearchText(alias);
    return ` ${normalizedQuery} `.includes(` ${normalizedAlias} `);
  }));
}

function normalizeSearchText(text) {
  return String(text).toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function getBundledMapSearchResults(query) {
  if (!model || !window.PayanaTransitData) return [];
  return PayanaTransitData.search(model, query, 10)
    .filter((item) => item.type !== "route"
      && Number.isFinite(Number(item.lat))
      && Number.isFinite(Number(item.lon)))
    .map((item) => ({
      ...item,
      type: "place",
      key: `LOCAL:${item.key}`,
      placeType: item.mode === "BUS" ? "Bus stop"
        : item.mode === "METRO" ? "Metro station"
          : item.mode === "TRAIN" ? "Railway station"
            : item.placeType || "Place",
      label: item.name,
      displayName: [item.city, item.code && item.code !== item.name ? item.code : ""].filter(Boolean).join(" · ")
        || "Bundled map data",
    }));
}

async function searchVisibleMapFeatures(query, signal) {
  if (!map || map.getZoom() < 12) return [];
  const bounds = map.getBounds();
  const bbox = [
    bounds.getSouth(),
    bounds.getWest(),
    bounds.getNorth(),
    bounds.getEast(),
  ].map((value) => Number(value.toFixed(5))).join(",");
  const pattern = query.trim().slice(0, 80).split(/\s+/)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\"]/g, "\\$&"))
    .join(".*");
  const selectors = ["name", "brand", "operator"].map((key) =>
    `nwr["${key}"~"${pattern}",i](${bbox});`).join("");
  const overpassQuery = `[out:json][timeout:15];(${selectors});out center 80;`;
  const response = await request(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: new URLSearchParams({ data: overpassQuery }).toString(),
    signal,
  }, 22000);
  const data = await response.json();
  const center = map.getCenter();
  return (data.elements || []).map((item) => {
    const tags = item.tags || {};
    const name = tags.name || tags.brand || tags.operator;
    const latitude = Number(item.lat ?? item.center?.lat);
    const longitude = Number(item.lon ?? item.center?.lon);
    const placeType = tags.amenity || tags.shop || tags.tourism || tags.leisure || tags.building || "Map feature";
    const address = tags["addr:full"] || [
      tags["addr:street"],
      tags["addr:suburb"],
      tags["addr:city"],
      tags["addr:state"],
    ].filter(Boolean).join(", ");
    return {
      type: "place",
      mode: "PLACE",
      key: `OSM:${item.type}/${item.id}`,
      id: String(item.id),
      code: `${item.type}/${item.id}`,
      placeType: String(placeType).replace(/_/g, " "),
      name,
      label: name,
      displayName: address || "OpenStreetMap map feature",
      lat: latitude,
      lon: longitude,
      source: "OpenStreetMap",
    };
  }).filter((place) => place.label && Number.isFinite(place.lat) && Number.isFinite(place.lon))
    .sort((a, b) => distanceKm(center, { lat: a.lat, lon: a.lon })
      - distanceKm(center, { lat: b.lat, lon: b.lon }))
    .slice(0, 10);
}

function mergeSearchPlaces(...groups) {
  const seen = new Set();
  const merged = [];
  for (const place of groups.flat()) {
    const coordinates = Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lon))
      ? `${Number(place.lat).toFixed(4)},${Number(place.lon).toFixed(4)}`
      : "";
    const osmCode = /^(node|way|relation)\//.test(place.code || "") ? place.code : "";
    const signature = osmCode || `${normalizeSearchText(place.label || place.name)}|${coordinates}`;
    if (seen.has(signature)) continue;
    seen.add(signature);
    merged.push(place);
    if (merged.length >= 10) break;
  }
  return merged;
}

async function searchNearbyPlaces(category, query, signal) {
  if (!map || map.getZoom() < 12) {
    return [];
  }
  const bounds = map.getBounds();
  const bbox = [
    bounds.getSouth(),
    bounds.getWest(),
    bounds.getNorth(),
    bounds.getEast(),
  ].map((value) => Number(value.toFixed(5))).join(",");
  const selectors = Object.entries(category.tags).map(([key, values]) => {
    const filter = values === "*" ? `["${key}"]` : `["${key}"~"^(${values})$"]`;
    return `nwr${filter}["name"](${bbox});`;
  }).join("");
  const overpassQuery = `[out:json][timeout:15];(${selectors});out center 80;`;
  const response = await request(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: new URLSearchParams({ data: overpassQuery }).toString(),
    signal,
  }, 22000);
  const data = await response.json();
  const remainingTerms = query.toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((term) => term && !["near", "nearby", "me", "my", "in", "around", "the", "of", "best", "top", "good", "open", "find", "search", "closest", "nearest"].includes(term)
      && !category.keywords.some((keyword) => keyword.includes(term) || term.includes(keyword)));
  const center = map.getCenter();
  const results = (data.elements || []).map((item) => {
    const tags = item.tags || {};
    const name = tags.name || tags["name:en"] || tags.brand || tags.operator;
    const latitude = Number(item.lat ?? item.center?.lat);
    const longitude = Number(item.lon ?? item.center?.lon);
    const rawType = tags.amenity || tags.shop || tags.tourism || tags.leisure || "";
    const placeType = rawType
      ? rawType.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())
      : category.label;
    const address = tags["addr:full"] || [
      tags["addr:street"],
      tags["addr:suburb"],
      tags["addr:city"],
      tags["addr:state"],
    ].filter(Boolean).join(", ");
    return {
      type: "place",
      mode: "PLACE",
      key: `OSM:${item.type}/${item.id}`,
      id: String(item.id),
      code: `${item.type}/${item.id}`,
      placeType,
      name,
      label: name,
      displayName: address || category.label,
      lat: latitude,
      lon: longitude,
      source: "OpenStreetMap",
    };
  }).filter((place) => place.label && Number.isFinite(place.lat) && Number.isFinite(place.lon))
    .filter((place) => remainingTerms.every((term) => place.label.toLocaleLowerCase().includes(term)))
    .sort((a, b) => distanceKm(center, { lat: a.lat, lon: a.lon })
      - distanceKm(center, { lat: b.lat, lon: b.lon }));
  return results.slice(0, 10);
}

function showPlaceDetails(place) {
  selectedSearchPlace = place;
  document.querySelector("#place-detail-name").textContent = place.label;
  const type = document.querySelector("#place-detail-type");
  type.textContent = place.placeType || "";
  type.hidden = !place.placeType;
  document.querySelector("#place-detail-address").textContent = place.displayName || place.label;
  elements.placeDetails.hidden = false;
}

function openDirectionsToSearchPlace() {
  if (!selectedSearchPlace) return;
  setPlace("to", selectedSearchPlace);
  navigateToView("plan");
  setMessage(`Destination set to ${selectedSearchPlace.label}. Choose a start place to get directions.`);
}

function clearPlaceDetails() {
  selectedSearchPlace = null;
  elements.placeDetails.hidden = true;
  selectedPlaceMarker?.remove();
  selectedPlaceMarker = null;
  threeDPlaceMarker?.remove();
  threeDPlaceMarker = null;
}

function clearSearchSelection() {
  if (!elements.mapSearch.value.trim()) clearPlaceDetails();
}

function updateMapSearch(shouldClearDetails = true) {
  clearTimeout(updateMapSearch.timer);
  mapSearchController?.abort();
  elements.mapSearchResults.replaceChildren();
  elements.mapSearchResults.classList.remove("open");
  if (shouldClearDetails) clearPlaceDetails();
  if (elements.mapSearch.value.trim().length >= 2) {
    elements.mapSearchResults.classList.add("open");
    const loading = document.createElement("div");
    loading.className = "top-search-context";
    loading.textContent = "Finding suggestions…";
    elements.mapSearchResults.append(loading);
  }
  updateMapSearch.timer = setTimeout(() => searchMap(elements.mapSearch.value), 180);
}

function debounceGeocoder(which) {
  clearTimeout(suggestionTimers[which]);
  const input = which === "from" ? elements.from : elements.to;
  const query = input.value.trim();
  if (places[which]?.label !== query) places[which] = null;
  if (query.length < 2) {
    closeSuggestions(which);
    return;
  }
  suggestionTimers[which] = setTimeout(() => showSuggestions(which, query), 350);
}

async function showSuggestions(which, query) {
  if (suggestionControllers[which]) suggestionControllers[which].abort();
  const controller = new AbortController();
  suggestionControllers[which] = controller;
  try {
    const search = await searchPlaces(query, controller.signal);
    if (controller.signal.aborted || (which === "from" ? elements.from : elements.to).value.trim() !== query) return;
    renderSuggestions(which, search.results, search.warning);
  } catch (error) {
    if (error.name === "AbortError") return;
    showSuggestionError(which, "Place search is unavailable. Check your connection and try again.");
  }
}

async function searchPlaces(query, signal) {
  const category = findPoiSearchCategory(query);
  const curatedResults = findCuratedMapPlaces(query);
  const curated = curatedResults.length > 0;
  if (curated) {
    return { results: curatedResults, category, curated, warning: "" };
  }
  if (category) {
    const nearbyResults = await searchNearbyPlaces(category, query, signal);
    return {
      results: mergeSearchPlaces(nearbyResults, getBundledMapSearchResults(query)),
      category,
      curated,
      warning: "",
    };
  }

  const [geocoded, visibleFeatures] = await Promise.allSettled([
    geocode(query, signal),
    searchVisibleMapFeatures(query, signal),
  ]);
  if (signal?.aborted) return { results: [], category, curated, warning: "" };
  const geocodedResults = geocoded.status === "fulfilled" ? geocoded.value : [];
  const visibleMapResults = visibleFeatures.status === "fulfilled" ? visibleFeatures.value : [];
  const warning = geocoded.status === "rejected" && visibleFeatures.status === "rejected"
    ? "Online place and map search are unavailable; showing bundled matches only."
    : geocoded.status === "rejected"
      ? "Place-name search is unavailable; showing map and bundled matches."
      : visibleFeatures.status === "rejected"
        ? "Map-feature search is unavailable; showing place-name and bundled matches."
        : "";
  return {
    results: mergeSearchPlaces(
      getBundledMapSearchResults(query),
      geocodedResults,
      visibleMapResults,
    ),
    category,
    curated,
    warning,
  };
}

async function geocode(query, signal) {
  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "in",
    viewbox: KARNATAKA_VIEWBOX,
    bounded: "1",
  });
  return queueNominatim(async () => {
    if (signal?.aborted) throw new DOMException("Request aborted", "AbortError");
    const response = await request(`${NOMINATIM_URL}/search?${params}`, { signal }, 14000);
    const data = await response.json();
    const seenLabels = new Set();
    return data.map((item) => {
      const placeType = item.category === "boundary" && item.type === "administrative"
        ? ({ state_district: "district", county: "taluk" })[item.addresstype] || item.type
        : item.type?.replace(/_/g, " ") || "";
      const boundingBox = item.boundingbox?.map(Number);
      return {
        type: "place",
        mode: "PLACE",
        key: `OSM:${item.place_id}`,
        id: String(item.place_id),
        code: item.osm_type && item.osm_id ? `${item.osm_type}/${item.osm_id}` : "OSM",
        placeType,
        name: item.name || (item.display_name ? item.display_name.split(",")[0] : query),
        label: item.name || (item.display_name ? item.display_name.split(",")[0] : query),
        displayName: item.display_name || "",
        lat: Number(item.lat),
        lon: Number(item.lon),
        bounds: boundingBox?.length === 4
          ? [[boundingBox[0], boundingBox[2]], [boundingBox[1], boundingBox[3]]]
          : null,
        source: "OpenStreetMap Nominatim",
      };
    }).filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lon))
      .filter((place) => {
        const normalizedLabel = place.label.trim().toLocaleLowerCase();
        if (seenLabels.has(normalizedLabel)) return false;
        seenLabels.add(normalizedLabel);
        return true;
      });
  });
}

async function reverseGeocode(lat, lon) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon), format: "jsonv2", zoom: "18" });
  return queueNominatim(async () => {
    const response = await request(`${NOMINATIM_URL}/reverse?${params}`, {}, 14000);
    const item = await response.json();
    return {
      type: "place",
      mode: "PLACE",
      key: `OSM:${item.osm_type || "point"}:${item.osm_id || `${lat},${lon}`}`,
      id: String(item.osm_id || makeId()),
      code: "OSM",
      placeType: item.type?.replace(/_/g, " ") || "",
      name: item.name || (item.display_name ? item.display_name.split(",")[0] : `${lat.toFixed(5)}, ${lon.toFixed(5)}`),
      label: item.name || (item.display_name ? item.display_name.split(",")[0] : `${lat.toFixed(5)}, ${lon.toFixed(5)}`),
      displayName: item.display_name || `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
      lat,
      lon,
      source: "OpenStreetMap Nominatim",
    };
  });
}

function queueNominatim(operation) {
  const queued = geocoderQueue.then(async () => {
    const elapsed = Date.now() - lastGeocoderRequest;
    if (elapsed < 1100) await new Promise((resolve) => setTimeout(resolve, 1100 - elapsed));
    lastGeocoderRequest = Date.now();
    return operation();
  });
  geocoderQueue = queued.catch(() => {});
  return queued;
}

function showSuggestionError(which, message) {
  const list = document.querySelector(`#${which}-suggestions`);
  list.replaceChildren();
  const option = document.createElement("div");
  option.className = "autocomplete-option";
  option.textContent = message;
  list.append(option);
  list.classList.add("open");
  (which === "from" ? elements.from : elements.to).setAttribute("aria-expanded", "true");
}

function renderSuggestions(which, results, warning = "") {
  const list = document.querySelector(`#${which}-suggestions`);
  list.replaceChildren();
  if (warning) {
    const message = document.createElement("div");
    message.className = "autocomplete-option";
    message.textContent = warning;
    list.append(message);
  }
  if (!results.length && !warning) {
    const empty = document.createElement("div");
    empty.className = "autocomplete-option";
    empty.textContent = "No places found";
    list.append(empty);
  }
  results.forEach((place) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "autocomplete-option";
    option.setAttribute("role", "option");
    option.textContent = place.label || place.name;
    option.addEventListener("click", () => setPlace(which, place));
    list.append(option);
  });
  list.classList.add("open");
  (which === "from" ? elements.from : elements.to).setAttribute("aria-expanded", "true");
}

function closeSuggestions(which) {
  document.querySelector(`#${which}-suggestions`).classList.remove("open");
  (which === "from" ? elements.from : elements.to).setAttribute("aria-expanded", "false");
}

function setPlace(which, place) {
  suggestionControllers[which]?.abort();
  clearTimeout(suggestionTimers[which]);
  const label = safeText(place.label || place.name);
  const normalized = { ...place, name: label, label };
  places[which] = normalized;
  const input = which === "from" ? elements.from : elements.to;
  input.value = label;
  input.setAttribute("aria-expanded", "false");
  document.querySelector(`#${which}-suggestions`).classList.remove("open");
}

async function resolvePlace(which) {
  const input = which === "from" ? elements.from : elements.to;
  const value = input.value.trim();
  if (!value) throw new Error(`Enter a ${which === "from" ? "starting place" : "destination"}.`);
  if (places[which]?.label === value
    && Number.isFinite(places[which].lat) && Number.isFinite(places[which].lon)) return places[which];

  const search = await searchPlaces(value);
  if (!search.results.length) throw new Error(`Could not find “${value}” in Karnataka or the visible map area.`);
  setPlace(which, search.results[0]);
  return places[which];
}

async function planJourney(event) {
  event.preventDefault();
  const searchGeneration = ++routeSearchGeneration;
  if (!journeyMapView && map) {
    journeyMapView = { center: map.getCenter(), zoom: map.getZoom() };
  }
  closeSuggestions("from");
  closeSuggestions("to");
  const selectedModes = [...document.querySelectorAll("[data-route-mode]:checked")]
    .map((input) => input.dataset.routeMode);
  if (!selectedModes.length) {
    setMessage("Select at least one travel mode.", "error");
    return;
  }
  if (activeNavigationWatch !== null) {
    stopNavigation("Navigation stopped because you planned a new route.");
  }
  const transitModes = selectedModes.filter((mode) => ["BUS", "METRO", "TRAIN"].includes(mode));
  transitGeometryController?.abort();
  transitGeometryController = null;
  elements.startNavigation.disabled = true;
  selectedRoute = null;
  routeOptions = [];
  featureLayers.selected?.clearLayers();
  stopLiveVehicleTracking();
  elements.routeDetails.hidden = true;
  elements.routeLiveStatus.hidden = true;
  resetNavigationSummary();
  elements.routeList.replaceChildren();
  elements.routeCount.textContent = "Searching…";
  document.querySelector("#results-title").textContent = "Route options";
  setMessage("Comparing available routes…");

  try {
    const [from, to] = await Promise.all([resolvePlace("from"), resolvePlace("to")]);
    if (searchGeneration !== routeSearchGeneration) return;
    if (distanceKm(from, to) < 0.05) {
      elements.routeCount.textContent = "Same location";
      setMessage("Your starting point and destination are at the same location. Choose a different destination to plan a route.");
      return;
    }
    if (map) {
      map.fitBounds(L.latLngBounds([from.lat, from.lon], [to.lat, to.lon]).pad(0.18), { maxZoom: 15 });
    }

    const sources = [];
    if (transitModes.length) {
      sources.push({
        type: "transit",
        promise: Promise.resolve().then(() => {
          if (!model) throw new Error("Local BMTC, metro and rail reference data is not ready.");
          return PayanaTransitData.findRoutes(model, from, to, {
            limit: 5,
            stopLimit: 7,
            allowedModes: transitModes,
          });
        }),
      });
    }
    if (selectedModes.includes("WALK")) {
      sources.push({ type: "walk", promise: findWalkingRoutes(from, to) });
    }
    if (selectedModes.includes("CAR")) {
      sources.push({ type: "car", promise: findDrivingRoutes(from, to) });
    }

    const outcomes = await Promise.allSettled(sources.map((source) => source.promise));
    if (searchGeneration !== routeSearchGeneration) return;
    const options = [];
    const failures = [];
    outcomes.forEach((outcome, index) => {
      if (outcome.status === "rejected") {
        failures.push(`${sources[index].type}: ${outcome.reason.message}`);
        return;
      }
      outcome.value.forEach((route) => options.push(createRouteOption(sources[index].type, route)));
    });
    renderRouteOptions(options);
    if (failures.length) {
      setMessage(options.length
        ? `Some route sources were unavailable: ${failures.join(" · ")}`
        : failures.join(" · "), options.length ? "" : "error");
    }
  } catch (error) {
    if (searchGeneration !== routeSearchGeneration) return;
    elements.routeCount.textContent = "Route unavailable";
    resetNavigationSummary();
    setMessage(error.name === "AbortError"
      ? "The routing service took too long to respond. Please try again."
      : error.message, "error");
    elements.startNavigation.disabled = true;
  }
}

function createRouteOption(type, data) {
  const totalMinutes = type === "transit" ? data.totalMinutes : data.duration / 60;
  const distanceKm = type === "transit" ? data.totalDistanceKm : data.distance / 1000;
  const transitLegs = type === "transit" ? data.legs.filter((leg) => leg.mode !== "WALK") : [];
  return {
    type,
    data,
    totalMinutes,
    distanceKm,
    transfers: Math.max(0, transitLegs.length - 1),
  };
}

function renderRouteOptions(options) {
  elements.routeList.replaceChildren();
  routeOptions = sortRouteOptions(options);
  if (!routeOptions.length) {
    elements.routeCount.textContent = "No route found";
    elements.routeDetails.hidden = true;
    setMessage("No route was found for the selected modes. Try enabling more modes or using nearby places.", "error");
    return;
  }
  elements.routeCount.textContent = `${routeOptions.length} option${routeOptions.length === 1 ? "" : "s"}`;
  routeOptions.forEach((option, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `route-card${index === 0 ? " selected" : ""}`;
    const time = document.createElement("span");
    time.className = "route-time";
    const timeValue = document.createElement("strong");
    timeValue.textContent = String(Math.max(1, Math.round(option.totalMinutes)));
    const timeUnit = document.createElement("small");
    timeUnit.textContent = "min";
    time.append(timeValue, timeUnit);
    const details = document.createElement("span");
    details.className = "route-details";
    const badges = document.createElement("span");
    badges.className = "route-badges";
    if (option.type === "transit") {
      const displayedLegs = option.data.legs.filter((leg) => leg.mode !== "WALK").slice(0, 3);
      displayedLegs.forEach((leg, legIndex) => {
        if (legIndex) {
          const arrow = document.createElement("span");
          arrow.className = "route-arrow";
          arrow.textContent = "→";
          badges.append(arrow);
        }
        const badge = document.createElement("span");
        badge.className = `badge ${leg.mode.toLowerCase()}`;
        badge.textContent = shortLegName(leg);
        badges.append(badge);
      });
      if (displayedLegs.length < option.data.legs.filter((leg) => leg.mode !== "WALK").length) {
        const more = document.createElement("span");
        more.className = "badge";
        more.textContent = "+";
        badges.append(more);
      }
    } else {
      const badge = document.createElement("span");
      badge.className = `badge ${option.type === "walk" ? "walk" : "car"}`;
      badge.textContent = option.type === "walk" ? "Walk" : "Car";
      badges.append(badge);
    }
    const summary = document.createElement("span");
    summary.className = "route-subtext";
    summary.textContent = `${option.type === "transit" ? `${option.transfers} transfer${option.transfers === 1 ? "" : "s"} · ` : ""}${option.distanceKm.toFixed(1)} km · estimate`;
    details.append(badges, summary);
    const chevron = document.createElement("span");
    chevron.className = "route-chevron";
    chevron.textContent = "›";
    card.append(time, details, chevron);
    card.addEventListener("click", () => selectRouteOption(option, card));
    elements.routeList.append(card);
  });
  selectRouteOption(routeOptions[0], elements.routeList.firstElementChild);
}

function shortLegName(leg) {
  if (leg.mode === "WALK") return "Walk";
  if (leg.mode === "METRO") return leg.route?.name?.replace("Namma Metro ", "") || "Metro";
  return leg.route?.code || leg.routeCode;
}

function sortRouteOptions(options) {
  const sortBy = document.querySelector("#route-sort").value;
  return [...options].sort((a, b) => sortBy === "fewest-transfers"
    ? a.transfers - b.transfers || a.totalMinutes - b.totalMinutes
    : a.totalMinutes - b.totalMinutes || a.transfers - b.transfers);
}

function selectRouteOption(option, card) {
  if (activeNavigationWatch !== null) stopNavigation("Route changed. Start navigation again to follow the new route.");
  transitGeometryController?.abort();
  transitGeometryController = null;
  document.querySelectorAll(".route-card").forEach((item) => item.classList.remove("selected"));
  card.classList.add("selected");
  selectedRoute = option;
  renderThreeDRoute(option);
  navigationStepIndex = 0;
  document.querySelector("#navigation-guidance").hidden = true;
  stopLiveVehicleTracking();
  featureLayers.selected.clearLayers();
  if (option.type === "transit") {
    const roadLegs = [];
    option.data.legs.forEach((leg) => {
      if (leg.stops.length < 2) return;
      const color = leg.mode === "WALK" ? "#9aa39b" : leg.route?.color || "#516d92";
      const layer = L.polyline(leg.stops.map((stop) => [stop.lat, stop.lon]), {
        renderer,
        color,
        weight: leg.mode === "WALK" ? 3 : 5,
        opacity: 0.88,
        dashArray: leg.mode === "WALK" || leg.mode === "BUS" ? "6 7" : null,
      }).addTo(featureLayers.selected);
      if (["BUS", "WALK"].includes(leg.mode)) roadLegs.push({ leg, layer });
    });
    renderTwoDRouteArrows(option.data.points, "#1f7ad1");
    map.fitBounds(L.latLngBounds(option.data.points).pad(0.16), { maxZoom: 15 });
    if (roadLegs.length) {
      transitGeometryController = new AbortController();
      loadTransitRoadGeometry(option, roadLegs, transitGeometryController);
    }
  } else {
    const color = option.type === "car" ? "#1f7ad1" : "#5d8c2f";
    const path = L.geoJSON(option.data.geometry, {
      style: { color, weight: 6, opacity: 0.9, lineCap: "round" },
    }).addTo(featureLayers.selected);
    const arrowPoints = extractRouteCoordinates(option);
    renderTwoDRouteArrows(arrowPoints, color);
    map.fitBounds(path.getBounds().pad(0.13), { maxZoom: 16 });
  }
  const minutes = Math.max(1, Math.round(option.totalMinutes));
  const label = option.type === "transit" ? "mixed transit" : option.type;
  setNavigationSummary(`${minutes} min estimated`, `${label} · not live`);
  renderRouteDetails(option);
  startLiveVehicleTracking(option);
  elements.startNavigation.disabled = false;
  setMessage("Route times are estimates. Check route details for service and feed availability.");
}

async function loadTransitRoadGeometry(option, roadLegs, controller) {
  const outcomes = await Promise.allSettled(roadLegs.map(({ leg }) =>
    findRoadGeometryForLeg(leg, controller.signal)));
  if (controller.signal.aborted || selectedRoute !== option) return;
  let failedLegs = 0;
  outcomes.forEach((outcome, index) => {
    if (outcome.status === "rejected") {
      failedLegs += 1;
      return;
    }
    const { leg, layer } = roadLegs[index];
    featureLayers.selected.removeLayer(layer);
    L.geoJSON(outcome.value, {
      style: {
        color: leg.mode === "WALK" ? "#9aa39b" : leg.route?.color || "#516d92",
        weight: leg.mode === "WALK" ? 3 : 5,
        opacity: 0.88,
        dashArray: leg.mode === "WALK" ? "6 7" : null,
      },
    }).addTo(featureLayers.selected);
  });
  // Rebuild street-level 3D route arrows using snapped road coordinates where available.
  const snappedPoints = [];
  option.data.legs.forEach((leg) => {
    const roadIndex = roadLegs.findIndex((item) => item.leg === leg);
    const outcome = roadIndex >= 0 ? outcomes[roadIndex] : null;
    const legCoords = outcome?.status === "fulfilled" && Array.isArray(outcome.value?.coordinates)
      ? outcome.value.coordinates.map(([lon, lat]) => [Number(lat), Number(lon)])
      : (leg.stops || []).map((stop) => [Number(stop.lat), Number(stop.lon)]);
    legCoords.forEach((point) => {
      if (!Number.isFinite(point[0]) || !Number.isFinite(point[1])) return;
      const prev = snappedPoints[snappedPoints.length - 1];
      if (!prev || prev[0] !== point[0] || prev[1] !== point[1]) snappedPoints.push(point);
    });
  });
  if (snappedPoints.length >= 2) {
    renderThreeDRouteFromPoints(snappedPoints, "#1f7ad1");
  }
  setMessage(failedLegs
    ? "Road geometry is unavailable for some bus or walking legs; dashed lines connect mapped stops only."
    : "Bus and walking legs follow mapped roads between stops. Bus paths are estimates, not live vehicle traces.");
}

async function findRoadGeometryForLeg(leg, signal) {
  const routeUrl = leg.mode === "WALK" ? WALK_ROUTER_URL : CAR_ROUTER_URL;
  const coordinates = leg.stops.map((stop) => `${stop.lon},${stop.lat}`).join(";");
  const params = new URLSearchParams({
    overview: "full",
    steps: "false",
    geometries: "geojson",
  });
  const response = await request(`${routeUrl}/${coordinates}?${params}`, { signal }, 22000);
  const data = await response.json();
  const geometry = data.routes?.[0]?.geometry;
  if (data.code !== "Ok" || !Array.isArray(geometry?.coordinates) || geometry.coordinates.length < 2) {
    throw new Error(data.message || "Road geometry was not returned.");
  }
  return geometry;
}

function renderRouteDetails(option) {
  const panel = elements.routeDetails;
  panel.replaceChildren();
  panel.hidden = false;
  const heading = document.createElement("h2");
  heading.className = "route-detail-heading";
  heading.textContent = "Route details";
  panel.append(heading);

  if (option.type !== "transit") {
    const details = document.createElement("p");
    details.className = "route-leg-detail";
    details.textContent = option.type === "car"
      ? "Car route from OpenStreetMap routing. Time is an estimate and does not include live traffic."
      : "Walking route from OpenStreetMap routing. Time is an estimate.";
    panel.append(details);
    const instructions = document.createElement("div");
    instructions.className = "route-leg-detail route-step-list";
    const instructionTitle = document.createElement("strong");
    instructionTitle.textContent = option.type === "car" ? "Driving directions" : "Walking directions";
    instructions.append(instructionTitle);
    const steps = option.data.legs?.flatMap((leg) => leg.steps || []) || [];
    if (!steps.length) {
      const fallback = document.createElement("span");
      fallback.textContent = "Follow the highlighted route on the map.";
      instructions.append(fallback);
    } else {
      const list = document.createElement("ol");
      steps.slice(0, 8).forEach((step) => {
        const maneuver = step.maneuver || {};
        const road = step.name ? ` on ${step.name}` : "";
        const item = document.createElement("li");
        item.textContent = maneuver.type === "arrive"
          ? "Arrive at your destination"
          : maneuver.type === "depart"
            ? `Start${road}`
            : `${maneuver.type === "continue" ? "Continue" : maneuver.type === "roundabout" ? `Take exit ${maneuver.exit || ""}` : `Turn ${maneuver.modifier || "ahead"}`}${road}`;
        list.append(item);
      });
      instructions.append(list);
    }
    panel.append(instructions);
    return;
  }

  option.data.legs.forEach((leg) => {
    const section = document.createElement("div");
    section.className = "route-leg-detail";
    const title = document.createElement("strong");
    const route = leg.route;
    title.textContent = leg.mode === "BUS" ? `BMTC bus ${route?.code || leg.routeCode}`
      : leg.mode === "METRO" ? route?.name || "Namma Metro"
        : leg.mode === "TRAIN" ? `${route?.operator || "Rail"} ${route?.code || leg.routeCode}`
          : "Walk connection";
    const fromStop = leg.stops[0]?.name || "Start";
    const toStop = leg.stops[leg.stops.length - 1]?.name || "End";
    const endpoint = document.createElement("span");
    endpoint.textContent = `${fromStop} → ${toStop}`;
    const summary = document.createElement("small");
    summary.textContent = `${Math.max(0, leg.stops.length - 1)} stops · ${Math.max(1, Math.round(leg.minutes))} min (reference estimate)`;
    section.append(title, endpoint, summary);
    if (leg.mode === "BUS") {
      const roadNote = document.createElement("small");
      roadNote.textContent = "Road path is an estimate between mapped stops, not a verified live BMTC vehicle trace.";
      section.append(roadNote);
    } else if (leg.mode === "METRO" || leg.mode === "TRAIN") {
      const trackNote = document.createElement("small");
      trackNote.textContent = "Mapped station sequence; live vehicle position and track geometry are not configured.";
      section.append(trackNote);
    }

    if (leg.mode !== "WALK" && leg.stops.length > 0) {
      const stopDetails = document.createElement("details");
      const summaryElement = document.createElement("summary");
      summaryElement.textContent = `Show ${leg.stops.length} stops`;
      const stopList = document.createElement("ol");
      leg.stops.forEach((stop) => {
        const item = document.createElement("li");
        item.textContent = stop.name;
        stopList.append(item);
      });
      stopDetails.append(summaryElement, stopList);
      section.append(stopDetails);
    }

    const schedule = [];
    if (route?.firstDeparture || route?.lastDeparture) {
      schedule.push(`${route.firstDeparture || "—"}–${route.lastDeparture || "—"} schedule reference`);
    }
    if (route?.headwayMinutes) schedule.push(`about ${route.headwayMinutes} min between services`);
    if (route?.fareInr) schedule.push(`fare reference ₹${route.fareInr}`);
    if (schedule.length) {
      const note = document.createElement("small");
      note.textContent = schedule.join(" · ");
      section.append(note);
    }
    panel.append(section);
  });
}

function setRouteLiveStatus(message) {
  elements.routeLiveStatus.textContent = message;
  elements.routeLiveStatus.hidden = !message;
}

function stopLiveVehicleTracking() {
  const wasNearby = nearbyLiveActive;
  clearInterval(liveRefreshTimer);
  liveRefreshTimer = null;
  nearbyLiveActive = false;
  liveRequestController?.abort();
  liveRequestController = null;
  liveVehicleMarkers.forEach((marker) => marker.remove());
  liveVehicleMarkers.clear();
  nearbyLiveVehicles = [];
  if (wasNearby) updateNearbyLiveStatus("Nearby live GPS refresh paused.");
}

function startLiveVehicleTracking(option) {
  if (option.type !== "transit") {
    setRouteLiveStatus("Live vehicle tracking is available only for transit routes with an active data feed.");
    return;
  }
  const routeKeys = [...new Set(option.data.legs
    .filter((leg) => leg.mode === "BUS")
    .flatMap((leg) => leg.route?.liveRouteKeys || [leg.route?.liveRouteKey])
    .filter(Boolean))];
  const usesTrainOrMetro = option.data.legs.some((leg) => ["TRAIN", "METRO"].includes(leg.mode));
  const railNotice = usesTrainOrMetro ? " Train and metro legs remain schedule-only." : "";
  if (!routeKeys.length) {
    setRouteLiveStatus(usesTrainOrMetro
      ? "Train and metro routes use static reference data here; no live position feed is configured."
      : "This route has no BMTC live-tracking match.");
    return;
  }
  setRouteLiveStatus("Connecting to the BMTC live GPS feed…");
  const refresh = () => refreshLiveBusPositions(new Set(routeKeys), null, railNotice);
  refresh();
  liveRefreshTimer = setInterval(refresh, LIVE_BMTC_REFRESH_MS);
}

function startNearbyLiveTracking() {
  if (!nearbyLocation) return;
  stopLiveVehicleTracking();
  if (!document.querySelector('[data-nearby-mode="BUS"]')?.checked) {
    updateNearbyLiveStatus("Enable BMTC bus in the nearby filters to check live vehicle positions.");
    return;
  }
  nearbyLiveActive = true;
  updateNearbyLiveStatus("Checking for BMTC GPS positions within range…");
  const refresh = () => refreshLiveBusPositions(null, nearbyLocation);
  refresh();
  liveRefreshTimer = setInterval(refresh, LIVE_BMTC_REFRESH_MS);
}

async function refreshLiveBusPositions(routeKeys = null, nearbyCenter = null, railNotice = "") {
  if (liveRequestController) return;
  const controller = new AbortController();
  liveRequestController = controller;
  try {
    const response = await request(LIVE_BMTC_ENDPOINT, { signal: controller.signal }, 12000);
    const feed = await response.json();
    if (!Array.isArray(feed.vehicles)) throw new Error("BMTC feed returned an unexpected response.");
    const present = new Set();
    const maxDistanceKm = Number(document.querySelector("#nearby-radius").value) || NEARBY_DEFAULT_RADIUS_KM;
    const vehicles = feed.vehicles.filter((vehicle) =>
      (!nearbyCenter || document.querySelector('[data-nearby-mode="BUS"]')?.checked)
      && (!routeKeys || routeKeys.has(vehicle.routeKey))
      && Number.isFinite(vehicle.latitude)
      && Number.isFinite(vehicle.longitude)
      && vehicle.latitude >= -90 && vehicle.latitude <= 90
      && vehicle.longitude >= -180 && vehicle.longitude <= 180
      && !(vehicle.latitude === 0 && vehicle.longitude === 0)
      && vehicle.ageSeconds >= 0
      && vehicle.ageSeconds <= 300
      && (!nearbyCenter || distanceKm(nearbyCenter, vehicle) <= maxDistanceKm));
    if (nearbyCenter && nearbyLiveActive) {
      nearbyLiveVehicles = [...vehicles].sort((a, b) => distanceKm(nearbyCenter, a) - distanceKm(nearbyCenter, b));
    }
    const vehiclesToMark = nearbyCenter ? nearbyLiveVehicles.slice(0, 25) : vehicles;
    vehiclesToMark.forEach((vehicle) => {
      present.add(vehicle.vehicleNumber);
      let marker = liveVehicleMarkers.get(vehicle.vehicleNumber);
      if (!marker) {
        marker = L.marker([vehicle.latitude, vehicle.longitude], {
          icon: L.divIcon({
            className: "live-bus-marker",
            html: "<span><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M5 4h14a2 2 0 0 1 2 2v12H3V6a2 2 0 0 1 2-2Zm0 3v6h14V7H5Zm1 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm12 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z\"/></svg></span>",
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          }),
        }).addTo(featureLayers.liveVehicles);
        marker.bindTooltip("");
        liveVehicleMarkers.set(vehicle.vehicleNumber, marker);
      }
      marker.setLatLng([vehicle.latitude, vehicle.longitude]);
      marker.setTooltipContent(createLiveBusTooltip(vehicle));
      const glyph = marker.getElement()?.querySelector("span");
      if (glyph && Number.isFinite(vehicle.headingDegrees)) {
        glyph.style.transform = `rotate(${vehicle.headingDegrees}deg)`;
      }
    });
    liveVehicleMarkers.forEach((marker, vehicleNumber) => {
      if (!present.has(vehicleNumber)) {
        marker.remove();
        liveVehicleMarkers.delete(vehicleNumber);
      }
    });
    const feedTime = Number.isFinite(feed.timestampEpochSeconds) && feed.timestampEpochSeconds > 0
      ? new Date(feed.timestampEpochSeconds * 1000).toLocaleTimeString()
      : "time unavailable";
    if (nearbyCenter && nearbyLiveActive) {
      renderNearbyResults();
      updateNearbyLiveStatus(vehicles.length
        ? `${vehicles.length} BMTC vehicle${vehicles.length === 1 ? "" : "s"} with fresh GPS within ${maxDistanceKm} km · feed ${feedTime}. These are positions, not arrival predictions.`
        : `No fresh BMTC GPS positions found within ${maxDistanceKm} km · checked ${feedTime}.`);
    } else {
      setRouteLiveStatus(vehicles.length
        ? `${vehicles.length} BMTC bus${vehicles.length === 1 ? "" : "es"} reporting GPS via Reclaim.city · feed ${feedTime}. Positions refresh every 20 seconds.${railNotice}`
        : `No fresh BMTC GPS positions reported for this route · feed ${feedTime}.${railNotice}`);
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      clearInterval(liveRefreshTimer);
      liveRefreshTimer = null;
      if (nearbyCenter && nearbyLiveActive) {
        updateNearbyLiveStatus(`Nearby stops are shown from reference data; live BMTC positions are unavailable (${error.message}).`);
      } else {
        setRouteLiveStatus(`Live BMTC GPS is unavailable (${error.message}). Route directions remain available from bundled reference data.${railNotice}`);
      }
    }
  } finally {
    if (liveRequestController === controller) liveRequestController = null;
  }
}

function createLiveBusTooltip(vehicle) {
  const tooltip = document.createElement("span");
  const age = Math.max(0, Math.round(vehicle.ageSeconds));
  const route = liveRoutesByKey.get(vehicle.routeKey);
  tooltip.textContent = `${route?.code ? `${route.code} · ` : ""}${vehicle.vehicleNumber} · GPS ${age < 60 ? "just now" : `${Math.floor(age / 60)} min ago`}`;
  return tooltip;
}

function distanceKm(origin, destination) {
  const lat1 = Number(origin.lat ?? origin.latitude);
  const lon1 = Number(origin.lon ?? origin.lng ?? origin.longitude);
  const lat2 = Number(destination.lat ?? destination.latitude);
  const lon2 = Number(destination.lon ?? destination.lng ?? destination.longitude);
  const radians = (value) => value * Math.PI / 180;
  const deltaLat = radians(lat2 - lat1);
  const deltaLon = radians(lon2 - lon1);
  const a = Math.sin(deltaLat / 2) ** 2
    + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(deltaLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateNearbyLiveStatus(message) {
  const status = document.querySelector("#nearby-status");
  status.textContent = message;
}

function scanNearbyTransit() {
  updateNearbyLiveStatus("Your browser may ask permission to use your location.");
  requestCurrentLocation((position) => {
    nearbyLocation = {
      lat: position.coords.latitude,
      lon: position.coords.longitude,
    };
    setPlace("from", {
      label: "My current location",
      name: "My current location",
      lat: nearbyLocation.lat,
      lon: nearbyLocation.lon,
      source: "Browser geolocation",
    });
    if (!model) {
      updateNearbyLiveStatus("Transit reference data is still loading. Please try again in a moment.");
      return;
    }
    const radius = Number(document.querySelector("#nearby-radius").value) || NEARBY_DEFAULT_RADIUS_KM;
    if (nearbyRadiusCircle) nearbyRadiusCircle.remove();
    nearbyRadiusCircle = L.circle([nearbyLocation.lat, nearbyLocation.lon], {
      radius: radius * 1000,
      color: "#668f3b",
      weight: 1,
      fillColor: "#668f3b",
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(map);
    map.setView([nearbyLocation.lat, nearbyLocation.lon], 14);
    nearbyStops = collectNearbyStops(radius);
    renderNearbyResults();
    updateNearbyLiveStatus(`Showing the nearest mapped bus stops and stations within ${radius} km. Checking live BMTC GPS…`);
    startNearbyLiveTracking();
  }, {
    centerMap: false,
    onError: (message) => updateNearbyLiveStatus(message),
  });
}

function collectNearbyStops(radiusKm) {
  const enabledModes = new Set([...document.querySelectorAll("[data-nearby-mode]:checked")]
    .map((input) => input.dataset.nearbyMode));
  const perModeCount = { BUS: 12, METRO: 12, TRAIN: 12 };
  const counts = { BUS: 0, METRO: 0, TRAIN: 0 };
  const candidates = [...model.stops.values()]
    .filter((stop) => enabledModes.has(stop.mode))
    .map((stop) => ({ stop, distance: distanceKm(nearbyLocation, stop) }))
    .filter((item) => item.distance <= radiusKm)
    .sort((a, b) => a.distance - b.distance);
  const selected = [];
  candidates.forEach((item) => {
    const mode = item.stop.mode;
    if (counts[mode] >= perModeCount[mode]) return;
    counts[mode] += 1;
    selected.push({ ...item, platformInfo: nearbyPlatformInfo(item.stop) });
  });
  return selected.sort((a, b) => a.distance - b.distance).slice(0, 30);
}

function nearbyPlatformInfo(stop) {
  if (!["TRAIN", "METRO"].includes(stop.mode)) return "";
  const routeKeys = model.routeStopsByStop.get(stop.key) || [];
  const platforms = new Set();
  const routes = new Set();
  routeKeys.forEach((routeKey) => {
    const path = model.pathsByKey.get(routeKey);
    const routeStop = path?.stops.find((row) => row.stop.key === stop.key);
    if (routeStop?.platform && /^(pf|platform)\b/i.test(routeStop.platform)) {
      platforms.add(routeStop.platform);
    }
    const route = model.routes.get(routeKey);
    if (route?.code || route?.name) routes.add(route.code || route.name);
  });
  const parts = [];
  if (platforms.size) parts.push(`Mapped platform reference: ${[...platforms].join(", ")}`);
  if (routes.size) {
    const category = stop.mode === "TRAIN" ? "Train services in reference data" : "Lines in reference data";
    parts.push(`${category}: ${[...routes].slice(0, 3).join(", ")}`);
  }
  if (stop.mode === "TRAIN") parts.push("No live arrival or platform assignment");
  return parts.join(" · ");
}

function renderNearbyResults() {
  const list = document.querySelector("#nearby-list");
  list.replaceChildren();
  nearbyStopMarkers.forEach((marker) => marker.remove());
  nearbyStopMarkers.clear();

  const radiusKm = Number(document.querySelector("#nearby-radius").value) || NEARBY_DEFAULT_RADIUS_KM;
  const visibleStops = nearbyStops.filter((item) => item.distance <= radiusKm
    && document.querySelector(`[data-nearby-mode="${item.stop.mode}"]`)?.checked);
  const visibleBuses = nearbyLiveActive
    ? nearbyLiveVehicles.filter((vehicle) => distanceKm(nearbyLocation, vehicle) <= radiusKm
      && document.querySelector('[data-nearby-mode="BUS"]')?.checked).slice(0, 15)
    : [];
  visibleBuses.forEach((vehicle) => {
    const route = liveRoutesByKey.get(vehicle.routeKey);
    const distance = distanceKm(nearbyLocation, vehicle);
    addNearbyCard(list, {
      name: `${route?.code ? `BMTC ${route.code}` : "BMTC bus"} · ${vehicle.vehicleNumber}`,
      mode: "BUS",
      meta: `Live GPS position · ${formatDistanceKm(distance * 1000)} away`,
      note: `GPS ${Math.max(0, Math.round(vehicle.ageSeconds)) < 60 ? "just now" : `${Math.floor(vehicle.ageSeconds / 60)} min ago`} · no arrival-time estimate`,
      point: { lat: vehicle.latitude, lon: vehicle.longitude },
      vehicle: true,
    });
  });

  visibleStops.forEach(({ stop, distance, platformInfo }) => {
    const modeName = ({ BUS: "Bus stop", METRO: "Metro station", TRAIN: "Railway station" })[stop.mode];
    addNearbyCard(list, {
      name: stop.name,
      mode: stop.mode,
      meta: `${modeName} · ${formatDistanceKm(distance * 1000)} away`,
      note: platformInfo || "Mapped stop location · reference data",
      point: stop,
      stop,
    });
    const marker = L.marker([stop.lat, stop.lon], {
      icon: L.divIcon({
        className: `nearby-stop-marker ${stop.mode.toLowerCase()}`,
        html: stop.mode === "BUS" ? "B" : stop.mode === "METRO" ? "M" : "T",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    }).addTo(featureLayers.nearbyStops);
    marker.bindTooltip(`${modeName}: ${stop.name}`);
    nearbyStopMarkers.set(stop.key, marker);
  });

  if (!nearbyLocation) {
    list.append(createNearbyEmpty("Choose Use my location to find transit around you."));
  } else if (!visibleStops.length && !visibleBuses.length) {
    list.append(createNearbyEmpty(`No mapped stops found within ${radiusKm} km for the selected modes.`));
  }
}

function addNearbyCard(list, item) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "nearby-card";
  const mode = document.createElement("span");
  mode.className = "nearby-mode";
  mode.textContent = item.vehicle ? "LIVE BUS POSITION" : item.mode === "BUS" ? "BMTC" : item.mode === "METRO" ? "METRO" : "TRAIN";
  const name = document.createElement("strong");
  name.textContent = item.name;
  const meta = document.createElement("span");
  meta.textContent = item.meta;
  button.append(mode, name, meta);
  if (item.note) {
    const note = document.createElement("small");
    note.textContent = item.note;
    button.append(note);
  }
  button.addEventListener("click", () => {
    const { lat, lon } = item.point;
    map.setView([lat, lon], 17);
    if (item.stop) {
      setPlace("to", { ...item.stop, label: item.stop.name });
      navigateToView("plan");
      setMessage(`Destination set to ${item.stop.name}. Your current location is the starting point.`);
    }
  });
  list.append(button);
}

function createNearbyEmpty(message) {
  const empty = document.createElement("div");
  empty.className = "nearby-empty";
  empty.textContent = message;
  return empty;
}

async function findWalkingRoutes(from, to) {
  const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;
  const params = new URLSearchParams({ alternatives: "true", steps: "true", overview: "full", geometries: "geojson" });
  const response = await request(`${WALK_ROUTER_URL}/${coords}?${params}`, {}, 22000);
  const data = await response.json();
  if (data.code !== "Ok" || !data.routes?.length) throw new Error(data.message || "No pedestrian path found.");
  return data.routes.map((route) => ({ ...route, waypoints: data.waypoints || [] }));
}

async function findDrivingRoutes(from, to) {
  const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;
  const params = new URLSearchParams({ alternatives: "true", steps: "true", overview: "full", geometries: "geojson" });
  const response = await request(`${CAR_ROUTER_URL}/${coords}?${params}`, {}, 22000);
  const data = await response.json();
  if (data.code !== "Ok" || !data.routes?.length) throw new Error(data.message || "No drivable route found.");
  return data.routes.slice(0, 2);
}

function walkingInstructions(route) {
  const steps = route.legs?.flatMap((leg) => leg.steps || []) || [];
  const instructions = steps.slice(0, 5).map((step) => {
    const maneuver = step.maneuver || {};
    const road = step.name ? ` onto ${step.name}` : "";
    if (maneuver.type === "arrive") return "Arrive at your destination";
    if (maneuver.type === "depart") return `Start${road}`;
    if (maneuver.type === "roundabout" || maneuver.type === "rotary") {
      return `At the roundabout, take exit ${maneuver.exit || ""}${road}`.trim();
    }
    if (["turn", "fork", "end of road"].includes(maneuver.type)) {
      return `Turn ${maneuver.modifier || "ahead"}${road}`;
    }
    return `${maneuver.type === "continue" ? "Continue" : "Proceed"}${road}`;
  });
  return `Walking directions from OpenStreetMap (estimated, not live): ${[...new Set(instructions)].join(" · ") || "Follow the route shown on the map."}`;
}

function setNavigationSummary(title, detail) {
  elements.startNavigation.querySelector("small").textContent = `${elements.from.value} → ${elements.to.value}`;
  elements.startNavigation.querySelector("strong").textContent = title;
  elements.startNavigation.querySelector("b").textContent = "Start";
  elements.startNavigation.setAttribute("aria-label", "Start turn-by-turn navigation");
  elements.startNavigation.setAttribute("aria-pressed", "false");
  elements.startNavigation.dataset.detail = detail;
}

function resetNavigationSummary() {
  elements.startNavigation.querySelector("small").textContent = "Choose a route first";
  elements.startNavigation.querySelector("strong").textContent = "Navigation is not active";
  elements.startNavigation.querySelector("b").textContent = "Start";
  elements.startNavigation.setAttribute("aria-label", "Start turn-by-turn navigation");
  elements.startNavigation.setAttribute("aria-pressed", "false");
  delete elements.startNavigation.dataset.detail;
}

function startNavigation() {
  if (!selectedRoute) return;
  const button = elements.startNavigation;
  if (activeNavigationWatch !== null) {
    stopNavigation("Navigation stopped. Your location is no longer being followed.");
    return;
  }
  if (!navigator.geolocation) {
    setMessage("This browser does not support location access. The route remains visible on the map.", "error");
    return;
  }
  navigationStepIndex = 0;
  document.querySelector("#navigation-guidance").hidden = false;
  document.querySelector("#navigation-instruction").textContent = "Waiting for GPS location…";
  document.querySelector("#navigation-distance").textContent = "Keep the app open to follow the route.";
  button.querySelector("b").textContent = "Stop";
  button.setAttribute("aria-label", "Stop turn-by-turn navigation");
  button.setAttribute("aria-pressed", "true");
  setMessage("Navigation started. Your live location stays on this device.");
  activeNavigationWatch = navigator.geolocation.watchPosition(
    updateNavigationPosition,
    (error) => {
      stopNavigation(`Location unavailable: ${error.message}. Your route remains visible.`, true);
    },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
  );
}

function stopNavigation(message, failed = false) {
  if (activeNavigationWatch !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(activeNavigationWatch);
  }
  activeNavigationWatch = null;
  elements.startNavigation.querySelector("b").textContent = "Start";
  elements.startNavigation.setAttribute("aria-label", "Start turn-by-turn navigation");
  elements.startNavigation.setAttribute("aria-pressed", "false");
  document.querySelector("#navigation-guidance").hidden = true;
  if (message) setMessage(message, failed ? "error" : "");
}

function updateNavigationPosition(position) {
  const point = displayCurrentLocation(position, { follow: true, centerMap: true });
  updateNavigationGuidance(point);
}

function setNavigationTurnArrow(maneuver = {}, fallbackDegrees = 0) {
  const arrow = document.querySelector("#navigation-turn-arrow");
  if (!arrow) return;
  let angle = fallbackDegrees;
  const modifier = String(maneuver.modifier || "").toLowerCase();
  if (modifier.includes("sharp left")) angle = -135;
  else if (modifier.includes("slight left")) angle = -45;
  else if (modifier.includes("left")) angle = -90;
  else if (modifier.includes("sharp right")) angle = 135;
  else if (modifier.includes("slight right")) angle = 45;
  else if (modifier.includes("right")) angle = 90;
  else if (modifier.includes("uturn")) angle = 180;
  else if (modifier.includes("straight")) angle = 0;
  arrow.style.transform = `rotate(${Math.round(angle)}deg)`;
}

function updateNavigationGuidance(point) {
  const instruction = document.querySelector("#navigation-instruction");
  const details = document.querySelector("#navigation-distance");
  const steps = selectedRoute.type === "transit"
    ? []
    : selectedRoute.data.legs?.flatMap((leg) => leg.steps || []) || [];
  if (!steps.length) {
    if (selectedRoute.type === "transit") {
      const stops = selectedRoute.data.legs
        .filter((leg) => leg.mode !== "WALK")
        .flatMap((leg) => leg.stops)
        .filter((stop, index, all) => index === 0 || stop.key !== all[index - 1].key);
      if (stops.length) {
        const nearestIndex = stops.reduce((nearest, stop, index) => {
          const currentDistance = map.distance(point, [stop.lat, stop.lon]);
          return currentDistance < nearest.distance ? { index, distance: currentDistance } : nearest;
        }, { index: 0, distance: Number.POSITIVE_INFINITY });
        const nextStop = stops[Math.min(nearestIndex.index + 1, stops.length - 1)];
        const stopBearing = bearingDegrees(point.lat, point.lng, nextStop.lat, nextStop.lon);
        const turnDelta = Number.isFinite(latestLocation?.heading)
          ? shortestAngleDelta(latestLocation.heading, stopBearing)
          : 0;
        setNavigationTurnArrow({}, turnDelta);
        instruction.textContent = nextStop === stops[nearestIndex.index]
          ? `At route end: ${nextStop.name}`
          : `Next mapped stop: ${nextStop.name}`;
        details.textContent = `${formatDistanceKm(map.distance(point, [nextStop.lat, nextStop.lon]))} ${headingCompassDirection(stopBearing)} · transit stops are reference data; no live arrival or platform feed.`;
        return;
      }
    }
    setNavigationTurnArrow({}, 0);
    const destinationDistance = places.to
      ? formatDistanceKm(distanceKm(point, places.to) * 1000)
      : "destination distance unavailable";
    instruction.textContent = selectedRoute.type === "transit"
      ? "Follow the highlighted transit route"
      : "Follow the highlighted route";
    details.textContent = `Your GPS position is on the map · ${destinationDistance} straight-line to destination. Transit references are not live.`;
    return;
  }

  const routeCoordinates = selectedRoute.data.geometry?.coordinates;
  const locationAccuracy = latestLocation?.accuracy || positionAccuracyMeters();
  if (Array.isArray(routeCoordinates) && routeCoordinates.length > 1) {
    const distanceFromRoute = routeCoordinates.reduce((nearest, [longitude, latitude]) =>
      Math.min(nearest, distanceKm(point, { lat: latitude, lon: longitude }) * 1000), Infinity);
    const offRouteThreshold = Math.max(80, Math.min(250, locationAccuracy * 1.5));
    if (distanceFromRoute > offRouteThreshold) {
      instruction.textContent = "You are off the highlighted route";
      details.textContent = `${formatDistanceKm(distanceFromRoute)} from the route · GPS accuracy ±${Math.round(locationAccuracy)} m. Stop and find a new route from your current location.`;
      return;
    }
  }

  while (navigationStepIndex < steps.length - 1) {
    const location = steps[navigationStepIndex].maneuver?.location;
    if (!Array.isArray(location) || location.length < 2) break;
    if (point.distanceTo([location[1], location[0]]) > Math.max(35, Math.min(120, locationAccuracy))) break;
    navigationStepIndex += 1;
  }
  const step = steps[navigationStepIndex];
  const maneuver = step.maneuver || {};
  const road = step.name ? ` onto ${step.name}` : "";
  if (maneuver.type === "arrive") {
      const remaining = Array.isArray(routeCoordinates) && routeCoordinates.length > 1
        ? remainingDistanceAlongCoordinates(routeCoordinates, point)
        : Array.isArray(maneuver.location) && maneuver.location.length >= 2
          ? point.distanceTo([maneuver.location[1], maneuver.location[0]])
          : 0;
      const arrivalThreshold = Math.max(35, Math.min(120, locationAccuracy));
      instruction.textContent = remaining > arrivalThreshold
        ? "Continue toward your destination"
        : "Arrive at your destination";
      details.textContent = `${formatDistanceKm(remaining)} to destination along the route · GPS accuracy ±${Math.round(locationAccuracy)} m`;
      return;
  }
  let action = maneuver.type === "depart" ? `Continue${road}`
      : maneuver.type === "roundabout" || maneuver.type === "rotary"
        ? `At the roundabout, take exit ${maneuver.exit || ""}${road}`.trim()
        : ["turn", "fork", "end of road"].includes(maneuver.type)
          ? `Turn ${maneuver.modifier || "ahead"}${road}`
          : `Continue${road}`;
  if (!action) action = "Continue on the route";
  setNavigationTurnArrow(maneuver, 0);
  instruction.textContent = action;
  const nextTurnMeters = remainingDistanceOnStep(step, point);
  const remainingMeters = nextTurnMeters
    + steps.slice(navigationStepIndex + 1).reduce((total, item) => total + (item.distance || 0), 0);
  details.textContent = `${formatDistanceKm(nextTurnMeters)} to next instruction · about ${formatDistanceKm(remainingMeters)} route remaining · GPS accuracy ±${Math.round(locationAccuracy)} m`;
}

function remainingDistanceOnStep(step, point) {
  const coordinates = step.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return step.distance || 0;
  return remainingDistanceAlongCoordinates(coordinates, point);
}

function remainingDistanceAlongCoordinates(coordinates, point) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return 0;
  let closestIndex = 0;
  let closestDistance = Infinity;
  coordinates.forEach(([longitude, latitude], index) => {
    const distance = distanceKm(point, { lat: latitude, lon: longitude }) * 1000;
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });
  let remaining = closestDistance;
  for (let index = closestIndex; index < coordinates.length - 1; index += 1) {
    const [lon1, lat1] = coordinates[index];
    const [lon2, lat2] = coordinates[index + 1];
    remaining += distanceKm({ lat: lat1, lon: lon1 }, { lat: lat2, lon: lon2 }) * 1000;
  }
  return remaining;
}

function positionAccuracyMeters() {
  return currentLocationAccuracyCircle?.getRadius() || 0;
}

function formatDistanceKm(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(meters))} m`;
}

function updateLocationPermissionState(state) {
  if (latestLocation) return;
  const status = document.querySelector("#location-status");
  status.classList.toggle("location-error", state === "denied");
  status.textContent = state === "granted"
    ? "Location permission is allowed. Your position will be shown on the map."
    : state === "denied"
      ? "Location permission is blocked. Allow it in your browser's site settings, then try again."
      : state === "prompt"
        ? "Location permission is ready. Asking the browser for your position…"
        : "Asking the browser for location access…";
}

async function checkLocationPermission() {
  if (!navigator.permissions?.query) {
    updateLocationPermissionState("unknown");
    return;
  }
  try {
    const permission = await navigator.permissions.query({ name: "geolocation" });
    updateLocationPermissionState(permission.state);
    permission.addEventListener("change", () => updateLocationPermissionState(permission.state));
  } catch (error) {
    updateLocationPermissionState("unknown");
    console.warn(`Could not read the browser's location permission state: ${error.message}`);
  }
}

function setLocationInfoVisible(visible) {
  document.querySelector("#location-info").hidden = !visible;
  document.querySelector("#compass-control").setAttribute("aria-expanded", String(visible));
}

function requestCurrentLocation(onSuccess, options = {}) {
  setLocationInfoVisible(true);
  if (!navigator.geolocation) {
    const message = "This browser does not support location access.";
    document.querySelector("#location-status").textContent = message;
    options.onError?.(message);
    return;
  }
  document.querySelector("#location-status").classList.remove("location-error");
  const status = document.querySelector("#location-status");
  status.textContent = "Finding your location…";
  if (options.watch) setLocationFollowMode(true);
  let delivered = false;
  const deliver = (position, refined = false) => {
    delivered = true;
    displayCurrentLocation(position, options);
    onSuccess?.(position);
    if (refined) status.textContent += " · GPS refined";
  };
  const requestPrecise = () => navigator.geolocation.getCurrentPosition(
    (position) => deliver(position, true),
    (error) => {
      if (!delivered) {
        const message = error.code === 1
          ? "Location access was denied. Allow it in your browser's site settings and try again."
          : error.code === 2
            ? "Your device could not determine a location. Check device location services and try again."
            : "Location lookup timed out. Move somewhere with a clearer GPS signal and try again.";
        status.classList.add("location-error");
        status.textContent = message;
        options.onError?.(message);
      }
    },
    { enableHighAccuracy: true, timeout: options.preciseTimeout || 10000, maximumAge: 0 },
  );
  navigator.geolocation.getCurrentPosition(
    (position) => {
      deliver(position);
      if (options.refine !== false && (position.coords.accuracy || Infinity) > 80) requestPrecise();
    },
    () => requestPrecise(),
    { enableHighAccuracy: false, timeout: options.quickTimeout || 4000, maximumAge: options.maximumAge ?? 60000 },
  );
  if (options.watch && locationWatch === null) {
    locationWatch = navigator.geolocation.watchPosition(
      (position) => displayCurrentLocation(position, { follow: locationFollowEnabled, centerMap: locationFollowEnabled }),
      () => {},
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
  }
}

function displayCurrentLocation(position, options = {}) {
  const { latitude, longitude, accuracy, heading, altitude } = position.coords;
  const point = L.latLng(latitude, longitude);
  latestLocation = {
    lat: latitude,
    lon: longitude,
    accuracy: Number.isFinite(accuracy) ? Math.max(0, accuracy) : 0,
    heading: Number.isFinite(heading) ? heading : null,
    altitude: Number.isFinite(altitude) ? altitude : null,
  };
  if (!currentLocationMarker) {
    currentLocationMarker = L.marker(point, {
      icon: L.divIcon({
        className: "current-location-marker",
        html: "<span></span>",
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
      zIndexOffset: 1000,
      keyboard: false,
    }).addTo(map);
    currentLocationMarker.bindTooltip("Your current location");
    currentLocationAccuracyCircle = L.circle(point, {
      radius: Math.max(latestLocation.accuracy, 10),
      color: "#287be0",
      weight: 1,
      fillColor: "#287be0",
      fillOpacity: 0.1,
      interactive: false,
    }).addTo(map);
  } else {
    currentLocationMarker.setLatLng(point);
    currentLocationAccuracyCircle.setLatLng(point);
    currentLocationAccuracyCircle.setRadius(Math.max(latestLocation.accuracy, 10));
  }
  const markerElement = currentLocationMarker.getElement()?.querySelector("span");
  if (markerElement) {
    markerElement.style.transform = Number.isFinite(heading) ? `rotate(${heading}deg)` : "";
  }
  updateCompass(heading);
  if (options.follow) {
    if (map.getZoom() < 18) map.setView(point, 18, { animate: true });
    else map.panTo(point, { animate: true, duration: 0.4 });
  } else if (options.centerMap !== false) {
    const accuracyZoom = latestLocation.accuracy <= 50 ? 17
      : latestLocation.accuracy <= 150 ? 16
        : 15;
    map.setView(point, options.zoom || Math.max(map.getZoom(), accuracyZoom), { animate: true });
  }
  if (activeMapMode === "3d" && threeDMap) {
    const cameraUpdate = { center: [longitude, latitude], duration: 350 };
    if (threeDCameraMode === "ground" && !orientationEnabled) {
      cameraUpdate.zoom = GROUND_3D_ZOOM;
      cameraUpdate.pitch = GROUND_3D_PITCH;
      if (Number.isFinite(heading)) cameraUpdate.bearing = heading;
    }
    threeDMap.easeTo(cameraUpdate);
    updateThreeDLocationOverlay(latitude, longitude, latestLocation.accuracy);
    if (!threeDLocationMarker) {
      const markerElement = document.createElement("div");
      markerElement.className = "three-d-location-marker";
      markerElement.innerHTML = "<span></span>";
      threeDLocationMarker = new maplibregl.Marker({ element: markerElement, anchor: "center" })
        .setLngLat([longitude, latitude])
        .addTo(threeDMap);
    } else {
      threeDLocationMarker.setLngLat([longitude, latitude]);
    }
    const markerArrow = threeDLocationMarker.getElement()?.querySelector("span");
    if (markerArrow && Number.isFinite(heading)) markerArrow.style.transform = `rotate(${heading}deg)`;
    updateRoadChipFromTiles(latitude, longitude);
    if (!lastRoadIdentifyPoint || distanceKm(lastRoadIdentifyPoint, { lat: latitude, lon: longitude }) * 1000 > 20) {
      identifyRoadAt(latitude, longitude, false);
    }
  }

  const latitudeHemisphere = latitude >= 0 ? "N" : "S";
  const longitudeHemisphere = longitude >= 0 ? "E" : "W";
  const locationStatus = document.querySelector("#location-status");
  locationStatus.classList.remove("location-error");
  const accuracyText = latestLocation.accuracy > 250
    ? `GPS accuracy ±${Math.round(latestLocation.accuracy)} m · Move outdoors for a better fix.`
    : `GPS accuracy ±${Math.round(latestLocation.accuracy)} m`;
  locationStatus.textContent = `You are here: ${Math.abs(latitude).toFixed(5)}° ${latitudeHemisphere}, ${Math.abs(longitude).toFixed(5)}° ${longitudeHemisphere} · ${accuracyText}`;
  const altitudeText = Number.isFinite(latestLocation.altitude)
    ? `Altitude ${Math.round(latestLocation.altitude)} m`
    : "Altitude unavailable from this device";
  currentLocationMarker.setTooltipContent(`Your current location · ${altitudeText} · accuracy ±${Math.round(latestLocation.accuracy)} m`);
  document.querySelector("#share-location").disabled = false;
  document.querySelector("#location-heading").textContent = Number.isFinite(heading)
    ? `North is up · GPS heading ${headingCompassDirection(heading)} (${Math.round(heading)}°)`
    : "North is up · GPS heading appears while you are moving.";
  const locationContext = document.querySelector("#location-context");
  const contextMoved = !lastLocationContextPoint || map.distance(lastLocationContextPoint, point) > 120;
  if (contextMoved) {
    lastLocationContextPoint = point;
    locationContext.textContent = `${altitudeText} · Checking whether you are near a mapped road or building…`;
    updateLocationContext(latitude, longitude);
  }
  if (locationFollowEnabled) {
    locationStatus.textContent += " · Live follow on";
  }
  if (options.auto3d) setMapMode("3d");
  return point;
}

let locationContextRequest = null;
async function updateLocationContext(latitude, longitude) {
  locationContextRequest?.abort();
  locationContextRequest = new AbortController();
  const query = `[out:json][timeout:10];(way["building"](around:30,${latitude},${longitude});way["highway"](around:40,${latitude},${longitude}););out tags geom 10;`;
  try {
    const response = await request(`${OVERPASS_URL}?data=${encodeURIComponent(query)}`, {
      signal: locationContextRequest.signal,
    }, 14000);
    const data = await response.json();
    const elements = data.elements || [];
    const building = elements.find((element) => element.tags?.building);
    let bestRoad = null;
    for (const el of elements) {
      if (!el.tags?.highway || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
      for (let i = 1; i < el.geometry.length; i += 1) {
        const a = el.geometry[i - 1];
        const b = el.geometry[i];
        const candidate = nearestPointOnSegment(latitude, longitude, a.lat, a.lon, b.lat, b.lon);
        if (!bestRoad || candidate.distanceMeters < bestRoad.distanceMeters) {
          bestRoad = {
            ...candidate,
            name: el.tags.name || el.tags["name:en"] || el.tags.ref || "",
            type: el.tags.highway.replace(/_/g, " "),
          };
        }
      }
    }
    const altitudeText = Number.isFinite(latestLocation?.altitude)
      ? `Altitude ${Math.round(latestLocation.altitude)} m`
      : "Altitude unavailable from this device";
    const placeText = bestRoad
      ? `On/near ${bestRoad.name || `${bestRoad.type} road`}${building?.tags?.name ? ` · near ${building.tags.name}` : ""}`
      : building
        ? `Inside/near ${building.tags.name || "a mapped building"}`
        : "No nearby mapped road or building";
    document.querySelector("#location-context").textContent = `${altitudeText} · ${placeText}`;
  } catch (error) {
    if (error.name !== "AbortError") document.querySelector("#location-context").textContent = "Nearby road/building context is unavailable right now.";
  }
}

function headingCompassDirection(heading) {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(heading / 45) % 8];
}

function updateCompass(heading) {
  if (!Number.isFinite(heading)) return;
  const direction = headingCompassDirection(heading);
  const directionLabel = document.querySelector("#compass-direction");
  if (directionLabel) directionLabel.textContent = direction;
  const compass = document.querySelector("#compass-control");
  const needle = compass?.querySelector(".mini-compass-needle");
  if (needle) needle.style.transform = `rotate(${heading}deg)`;
  compass?.setAttribute("aria-label", `Compass: heading ${direction} (${Math.round(heading)} degrees)`);
}

function setLocationFollowMode(enabled) {
  locationFollowEnabled = enabled;
  const button = document.querySelector("#show-my-location");
  if (!button) return;
  button.setAttribute("aria-label", enabled ? "Stop following my live location" : "Center map on my current location");
  button.title = enabled ? "Stop following my live location" : "Center map on my location";
  button.classList.toggle("location-following", enabled);
  const status = document.querySelector("#location-status");
  if (enabled && latestLocation && !status.textContent.includes("Live follow on")) {
    status.textContent += " · Live follow on";
  }
}

function stopLocationWatch() {
  if (locationWatch !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatch);
  locationWatch = null;
  setLocationFollowMode(false);
  setMessage("Live location follow stopped. Your last position remains on the map.");
}

function setCurrentLocationAsOrigin(position) {
  setPlace("from", {
    label: "My current location",
    name: "My current location",
    lat: position.coords.latitude,
    lon: position.coords.longitude,
    source: "Browser geolocation",
  });
}

async function shareCurrentLocation() {
  if (!latestLocation) return;
  const { lat, lon, accuracy } = latestLocation;
  const mapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;
  const shareData = {
    title: "My location",
    text: `My location (${lat.toFixed(5)}, ${lon.toFixed(5)}), GPS accuracy about ${Math.round(accuracy)} m.`,
    url: mapUrl,
  };
  try {
    if (navigator.share) {
      await navigator.share(shareData);
      document.querySelector("#location-status").textContent = "Location shared using your device's share sheet.";
      return;
    }
    if (!navigator.clipboard?.writeText) {
      throw new Error("This browser cannot share or copy links. Open this site over HTTPS and try again.");
    }
    await navigator.clipboard.writeText(mapUrl);
    document.querySelector("#location-status").textContent = "Map link copied. Share it only with people you choose.";
  } catch (error) {
    if (error.name === "AbortError") {
      document.querySelector("#location-status").textContent = "Share cancelled. Your location was not shared.";
      return;
    }
    const status = document.querySelector("#location-status");
    status.classList.add("location-error");
    status.textContent = `Could not share your location: ${error.message}`;
  }
}

function useCurrentLocation() {
  requestCurrentLocation(async (position) => {
    const { latitude, longitude } = position.coords;
    try {
      const place = await reverseGeocode(latitude, longitude);
      setPlace("from", place);
      setMessage(`Starting point set to your current location (${place.label}).`);
    } catch (error) {
      setCurrentLocationAsOrigin(position);
      setMessage(`Location found, but place-name lookup failed: ${error.message}`, "error");
    }
  }, {
    zoom: 15,
    onError: (message) => setMessage(message, "error"),
  });
}

function safeStorageGet(storage, key) {
  try {
    return storage.getItem(key);
  } catch (_) {
    return null;
  }
}

function safeStorageSet(storage, key, value) {
  try {
    storage.setItem(key, value);
    return true;
  } catch (_) {
    return false;
  }
}

function handleSavedPlace(button) {
  const kind = button.dataset.place;
  const saved = safeStorageGet(localStorage, `payana-${kind}`);
  if (saved) {
    places.to = null;
    elements.to.value = saved;
    navigateToView("plan");
    setMessage(`${kind === "home" ? "Home" : "Work"} set as destination. Find routes to continue.`);
    return;
  }
  const value = window.prompt(`Name your ${kind} place (for example, Indiranagar):`);
  if (!value?.trim()) return;
  safeStorageSet(localStorage, `payana-${kind}`, value.trim());
  document.querySelector(`#${kind}-label`).textContent = value.trim();
  places.to = null;
  elements.to.value = value.trim();
}

function loadSavedPlaces() {
  ["home", "work"].forEach((key) => {
    const saved = safeStorageGet(localStorage, `payana-${key}`);
    if (saved) document.querySelector(`#${key}-label`).textContent = saved;
  });
}

function loadRoutePreferences() {
  const saved = safeStorageGet(localStorage, "payana-route-preferences");
  if (!saved) return;
  try {
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Saved route preferences are not a valid object.");
    }
    if (["fastest", "fewest-transfers"].includes(parsed.sort)) routePreferences.sort = parsed.sort;
    ["CAR", "BUS", "METRO", "TRAIN", "WALK"].forEach((mode) => {
      if (typeof parsed.modes?.[mode] === "boolean") routePreferences.modes[mode] = parsed.modes[mode];
    });
  } catch (error) {
    setMessage(`Could not load saved route preferences: ${error.message}`, "error");
  }
}

function saveRoutePreferences() {
  safeStorageSet(localStorage, "payana-route-preferences", JSON.stringify(routePreferences));
}

function syncRoutePreferenceControls() {
  document.querySelector("#route-sort").value = routePreferences.sort;
  document.querySelector("#default-route-sort").value = routePreferences.sort;
  document.querySelectorAll("[data-route-mode]").forEach((input) => {
    input.checked = routePreferences.modes[input.dataset.routeMode];
  });
  document.querySelectorAll("[data-preference-mode]").forEach((input) => {
    input.checked = routePreferences.modes[input.dataset.preferenceMode];
  });
}

function openSidebarView(view) {
  const nearbyPanel = document.querySelector("#nearby-panel");
  const savedPanel = document.querySelector("#saved-panel");
  const eagoPanel = document.querySelector("#eago-panel");
  const settingsPanel = document.querySelector("#settings-panel");
  const emergencyPanel = document.querySelector("#emergency-panel");
  const feedbackPanel = document.querySelector("#feedback-panel");
  elements.placeDetails.hidden = view !== "place" || !selectedSearchPlace;
  nearbyPanel.hidden = view !== "nearby";
  savedPanel.hidden = view !== "saved";
  eagoPanel.hidden = view !== "eago";
  settingsPanel.hidden = view !== "settings";
  emergencyPanel.hidden = view !== "emergency";
  feedbackPanel.hidden = view !== "feedback";
  elements.sidebar.classList.add("open");
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === view);
  });
  closeJourneyPanel(false);
  setOverlayVisible(true);
  if (view === "nearby" && nearbyLocation && model) {
    nearbyStops = collectNearbyStops(Number(document.querySelector("#nearby-radius").value) || NEARBY_DEFAULT_RADIUS_KM);
    renderNearbyResults();
    startNearbyLiveTracking();
  }
}

function navigateToView(view) {
  if (view !== activeView) {
    appViewHistory = appViewHistory.slice(0, appViewHistoryIndex + 1);
    appViewHistory.push(view);
    appViewHistoryIndex += 1;
    window.history.pushState({
      payanaNavigation: true,
      appView: view,
      appViewIndex: appViewHistoryIndex,
    }, "", window.location.href);
  }
  renderNavigationView(view);
}

function renderNavigationView(view) {
  if (activeView === "plan" && view !== "plan") clearJourneyOnExit();
  activeView = view;
  document.querySelector("#drawer-back").hidden = view === "menu";
  if (view === "plan") openJourneyPanel();
  else openSidebarView(view);
}

function clearJourneyOnExit() {
  routeSearchGeneration += 1;
  transitGeometryController?.abort();
  transitGeometryController = null;
  suggestionControllers.from?.abort();
  suggestionControllers.to?.abort();
  clearTimeout(suggestionTimers.from);
  clearTimeout(suggestionTimers.to);
  closeSuggestions("from");
  closeSuggestions("to");
  if (activeNavigationWatch !== null) {
    stopNavigation("Navigation stopped because you left the journey planner.");
  }
  stopLiveVehicleTracking();
  featureLayers.selected?.clearLayers();
  clearThreeDRoute();
  selectedRoute = null;
  routeOptions = [];
  navigationStepIndex = 0;
  elements.routeList.replaceChildren();
  elements.routeDetails.replaceChildren();
  elements.routeDetails.hidden = true;
  elements.routeLiveStatus.hidden = true;
  elements.startNavigation.disabled = true;
  document.querySelector("#navigation-guidance").hidden = true;
  document.querySelector("#results-title").textContent = "Transit routes";
  elements.routeCount.textContent = "Choose places to begin";
  resetNavigationSummary();
  if (journeyMapView && map) {
    map.setView(journeyMapView.center, journeyMapView.zoom, { animate: false });
  }
  journeyMapView = null;
}

function goBack() {
  if (appViewHistoryIndex > 0) {
    window.history.back();
    return;
  }
  renderNavigationView("menu");
}

function openJourneyPanel() {
  elements.sidebar.classList.remove("open");
  document.querySelector("#journey-panel").classList.add("open");
  setOverlayVisible(true);
}

function closeJourneyPanel(updateOverlay = true) {
  document.querySelector("#journey-panel").classList.remove("open");
  if (updateOverlay && !elements.sidebar.classList.contains("open")) setOverlayVisible(false);
}

function setOverlayVisible(visible) {
  document.body.classList.toggle("overlay-open", visible);
  document.querySelector("#drawer-backdrop").hidden = !visible;
  document.querySelector("#brand-menu").setAttribute("aria-expanded", String(elements.sidebar.classList.contains("open")));
}

function closePanels() {
  if (activeView === "plan") clearJourneyOnExit();
  activeView = "menu";
  document.querySelector("#drawer-back").hidden = true;
  elements.sidebar.classList.remove("open");
  closeJourneyPanel(false);
  setOverlayVisible(false);
}

window.history.replaceState({
  payanaNavigation: true,
  appView: activeView,
  appViewIndex: appViewHistoryIndex,
}, "", window.location.href);
window.addEventListener("popstate", (event) => {
  const state = event.state;
  if (state?.payanaNavigation && Number.isInteger(state.appViewIndex)) {
    appViewHistoryIndex = state.appViewIndex;
    appViewHistory[appViewHistoryIndex] = state.appView;
    renderNavigationView(state.appView);
    return;
  }
  appViewHistoryIndex = 0;
  renderNavigationView(appViewHistory[0] || "menu");
});

document.querySelector("#brand-menu").addEventListener("click", () => {
  if (elements.sidebar.classList.contains("open")) {
    closePanels();
    return;
  }
  navigateToView("menu");
});
document.querySelector("#drawer-close").addEventListener("click", closePanels);
document.querySelector("#drawer-back").addEventListener("click", goBack);
document.querySelector("#planner-back").addEventListener("click", goBack);
document.querySelector("#drawer-backdrop").addEventListener("click", closePanels);
document.querySelector("#close-planner").addEventListener("click", closePanels);
document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", () => navigateToView(item.dataset.view));
});
document.querySelector("#feedback-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = form.elements.message.value.trim();
  if (!message) return;
  const saved = safeStorageSet(localStorage, "payana-feedback", JSON.stringify({
    category: form.elements.category.value,
    message,
    submittedAt: new Date().toISOString(),
  }));
  form.reset();
  document.querySelector("#feedback-status").textContent = saved
    ? "Thanks. Your feedback was saved on this device."
    : "Could not save feedback in this browser's storage.";
});
document.querySelectorAll("[data-route-mode], [data-preference-mode]").forEach((input) => {
  input.addEventListener("change", () => {
    const mode = input.dataset.routeMode || input.dataset.preferenceMode;
    routePreferences.modes[mode] = input.checked;
    syncRoutePreferenceControls();
    saveRoutePreferences();
  });
});
document.querySelectorAll("[data-nearby-mode]").forEach((input) => {
  input.addEventListener("change", () => {
    if (!nearbyLocation || !model) return;
    nearbyStops = collectNearbyStops(Number(document.querySelector("#nearby-radius").value) || NEARBY_DEFAULT_RADIUS_KM);
    renderNearbyResults();
    if (input.dataset.nearbyMode === "BUS") {
      if (input.checked && nearbyLocation) startNearbyLiveTracking();
      if (!input.checked) {
        liveVehicleMarkers.forEach((marker) => marker.remove());
        liveVehicleMarkers.clear();
        nearbyLiveVehicles = [];
        updateNearbyLiveStatus("BMTC positions are hidden by the nearby mode filter.");
      }
    }
  });
});
document.querySelector("#nearby-radius").addEventListener("change", (event) => {
  const radiusKm = Number(event.currentTarget.value) || NEARBY_DEFAULT_RADIUS_KM;
  nearbyRadiusCircle?.setRadius(radiusKm * 1000);
  if (!nearbyLocation || !model) return;
  nearbyStops = collectNearbyStops(radiusKm);
  renderNearbyResults();
  if (nearbyLiveActive) refreshLiveBusPositions(null, nearbyLocation);
});
document.querySelector("#route-sort").addEventListener("change", (event) => {
  routePreferences.sort = event.currentTarget.value;
  syncRoutePreferenceControls();
  saveRoutePreferences();
  if (routeOptions.length) renderRouteOptions(routeOptions);
});
document.querySelector("#default-route-sort").addEventListener("change", (event) => {
  routePreferences.sort = event.currentTarget.value;
  syncRoutePreferenceControls();
  saveRoutePreferences();
});
elements.form.addEventListener("submit", planJourney);
elements.startNavigation.addEventListener("click", startNavigation);
document.querySelector("#locate-me").addEventListener("click", useCurrentLocation);
document.querySelector("#show-my-location").addEventListener("click", () => {
  if (locationWatch !== null && locationFollowEnabled) {
    stopLocationWatch();
    return;
  }
  requestCurrentLocation((position) => {
    setCurrentLocationAsOrigin(position);
    if (activeMapMode === "3d") {
      identifyRoadAt(position.coords.latitude, position.coords.longitude, !selectedRoute && !Number.isFinite(position.coords.heading));
    }
    setMessage("Your current location is shown on the map and set as the journey start.");
  }, {
    zoom: 16,
    watch: true,
    onError: (message) => setMessage(message, "error"),
  });
});
document.querySelector("#share-location").addEventListener("click", shareCurrentLocation);
document.querySelector("#map-mode-map").addEventListener("click", () => setMapMode("map"));
document.querySelector("#map-mode-imagery").addEventListener("click", () => setMapMode("imagery"));
document.querySelector("#map-mode-3d").addEventListener("click", () => setMapMode("3d"));
document.querySelector("#map-credit-button")?.addEventListener("click", (event) => {
  const popover = document.querySelector("#map-credit-popover");
  if (!popover) return;
  const open = popover.hidden;
  popover.hidden = !open;
  event.currentTarget.setAttribute("aria-expanded", String(open));
});
document.addEventListener("keydown", (event) => {
  if (activeMapMode !== "3d") return;
  if (event.key === "Escape") {
    setMapMode("map");
    return;
  }
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !threeDMap) return;
  if (event.target?.closest?.(".top-search, .autocomplete-list, .sidebar, .journey-panel")) return;
  if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
    event.preventDefault();
    stepAlongGroundRoute(1);
  } else if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") {
    event.preventDefault();
    stepAlongGroundRoute(-1);
  } else if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
    event.preventDefault();
    threeDMap.easeTo({ bearing: threeDMap.getBearing() - 18, duration: 220 });
  } else if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
    event.preventDefault();
    threeDMap.easeTo({ bearing: threeDMap.getBearing() + 18, duration: 220 });
  }
});
document.querySelector("#map-mode-toggle").addEventListener("click", (event) => {
  event.stopPropagation();
  const menu = document.querySelector("#map-mode-menu");
  menu.hidden = !menu.hidden;
  event.currentTarget.setAttribute("aria-expanded", String(!menu.hidden));
});
document.addEventListener("click", (event) => {
  const selector = document.querySelector(".topbar-map-selector");
  if (!selector.contains(event.target)) {
    document.querySelector("#map-mode-menu").hidden = true;
    document.querySelector("#map-mode-toggle").setAttribute("aria-expanded", "false");
  }
});
document.querySelector("#welcome-skip-location").addEventListener("click", closeLocationWelcome);
document.querySelector("#welcome-use-location").addEventListener("click", () => {
  closeLocationWelcome();
  requestCurrentLocation((position) => {
    setCurrentLocationAsOrigin(position);
    setMessage("Welcome to Payana. Your current location is ready as the journey start.");
  }, {
    zoom: 16,
    onError: (message) => setMessage(message, "error"),
  });
});
document.querySelector("#compass-control").addEventListener("click", () => {
  if (activeMapMode === "3d" && threeDMap) {
    threeDMap.easeTo({ bearing: 0, duration: 450 });
    updateCompass(0);
    setMessage("3D map bearing reset to north.");
  }
  setLocationInfoVisible(document.querySelector("#location-info").hidden);
});
document.querySelector("#nearby-search").addEventListener("click", scanNearbyTransit);
document.querySelector("#swap-places").addEventListener("click", () => {
  suggestionControllers.from?.abort();
  suggestionControllers.to?.abort();
  clearTimeout(suggestionTimers.from);
  clearTimeout(suggestionTimers.to);
  closeSuggestions("from");
  closeSuggestions("to");
  const from = places.from;
  const to = places.to;
  const fromText = elements.from.value;
  elements.from.value = elements.to.value;
  elements.to.value = fromText;
  places.from = to;
  places.to = from;
});
document.querySelectorAll(".place-input button").forEach((button) => {
  button.addEventListener("click", () => {
    const input = button.parentElement.querySelector("input");
    const which = input.id === "from-place" ? "from" : "to";
    suggestionControllers[which]?.abort();
    clearTimeout(suggestionTimers[which]);
    closeSuggestions(which);
    input.value = "";
    places[which] = null;
    input.focus();
  });
});
document.querySelectorAll(".place-field input").forEach((input) => {
  const which = input.id === "from-place" ? "from" : "to";
  input.addEventListener("input", () => debounceGeocoder(which));
  input.addEventListener("focus", () => debounceGeocoder(which));
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeSuggestions(which);
  });
});
document.addEventListener("click", (event) => {
  ["from", "to"].forEach((which) => {
    const input = which === "from" ? elements.from : elements.to;
    const list = document.querySelector(`#${which}-suggestions`);
    if (!input.contains(event.target) && !list.contains(event.target)) closeSuggestions(which);
  });
});
document.querySelectorAll(".recent-row button").forEach((button) => {
  button.addEventListener("click", () => handleSavedPlace(button));
});
document.querySelector("#map-search").addEventListener("input", () => updateMapSearch(true));
document.querySelector("#map-search").addEventListener("focus", () => updateMapSearch(false));
document.querySelector("#map-search").addEventListener("search", () => {
  clearSearchSelection();
  updateMapSearch(true);
});
document.querySelector(".top-search").addEventListener("keydown", (event) => {
  const results = [...elements.mapSearchResults.querySelectorAll("button:not(:disabled)")];
  if (event.key === "Escape") {
    elements.mapSearchResults.classList.remove("open");
    elements.mapSearch.blur();
    return;
  }
  if (!results.length || !["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
  const activeIndex = results.indexOf(document.activeElement);
  if (event.key === "Enter" && activeIndex >= 0) {
    event.preventDefault();
    results[activeIndex].click();
    return;
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const nextIndex = event.key === "ArrowDown"
      ? (activeIndex + 1) % results.length
      : (activeIndex - 1 + results.length) % results.length;
    results[nextIndex].focus();
  }
});
document.querySelector("#place-directions").addEventListener("click", openDirectionsToSearchPlace);
document.querySelector("#place-details-close").addEventListener("click", () => {
  clearPlaceDetails();
  closePanels();
});
document.addEventListener("click", (event) => {
  if (!elements.mapSearch.contains(event.target) && !elements.mapSearchResults.contains(event.target)) {
    elements.mapSearchResults.classList.remove("open");
  }
});
function applyTheme(dark) {
  document.body.classList.toggle("dark-theme", dark);
  const toggle = document.querySelector("#theme-toggle");
  toggle.setAttribute("aria-pressed", String(dark));
  toggle.textContent = dark ? "Light mode" : "Dark mode";
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute("content", dark ? "#202b24" : "#ffffff");
}

document.querySelector("#theme-toggle").addEventListener("click", () => {
  const dark = !document.body.classList.contains("dark-theme");
  applyTheme(dark);
  safeStorageSet(localStorage, "payana-theme", dark ? "dark" : "light");
});
document.querySelector("#notifications-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const panel = document.querySelector("#notification-popover");
  panel.hidden = !panel.hidden;
  button.setAttribute("aria-expanded", String(!panel.hidden));
});
document.addEventListener("click", (event) => {
  if (event.target.closest("#notifications-toggle") || event.target.closest("#notification-popover")) return;
  document.querySelector("#notification-popover").hidden = true;
  document.querySelector("#notifications-toggle").setAttribute("aria-expanded", "false");
});
window.addEventListener("beforeunload", () => {
  disablePhoneOrientation();
  stopEyeAssistCamera();
  clearInterval(eyeAssistTimer);
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  if (locationWatch !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(locationWatch);
    locationWatch = null;
  }
  stopNavigation();
  stopLiveVehicleTracking();
});

/* ===== Payana Eye Assist (Accessibility, Voice, Camera AR & Haptics) ===== */
const EYE_ASSIST_STORAGE_KEY = "payana-eye-assist";
let eyeAssistPrefs = {
  enabled: false,
  voice: true,
  camera: false,
  haptics: true,
  highContrast: false,
  intervalSeconds: 30,
};
let eyeAssistStream = null;
let eyeAssistTimer = null;
let eyeAssistRequest = null;
let lastSpokenGuidance = "";

function loadEyeAssistPrefs() {
  const saved = safeStorageGet(localStorage, EYE_ASSIST_STORAGE_KEY);
  if (!saved) return;
  try {
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object") return;
    if (typeof parsed.enabled === "boolean") eyeAssistPrefs.enabled = parsed.enabled;
    if (typeof parsed.voice === "boolean") eyeAssistPrefs.voice = parsed.voice;
    if (typeof parsed.camera === "boolean") eyeAssistPrefs.camera = parsed.camera;
    if (typeof parsed.haptics === "boolean") eyeAssistPrefs.haptics = parsed.haptics;
    if (typeof parsed.highContrast === "boolean") eyeAssistPrefs.highContrast = parsed.highContrast;
    if ([0, 15, 30].includes(Number(parsed.intervalSeconds))) {
      eyeAssistPrefs.intervalSeconds = Number(parsed.intervalSeconds);
    }
  } catch (_) { /* ignore malformed saved settings */ }
}

function saveEyeAssistPrefs() {
  safeStorageSet(localStorage, EYE_ASSIST_STORAGE_KEY, JSON.stringify(eyeAssistPrefs));
}

function triggerHaptic(pattern) {
  if (!eyeAssistPrefs.enabled || !eyeAssistPrefs.haptics) return;
  if (typeof navigator.vibrate === "function") {
    try { navigator.vibrate(pattern); } catch (_) { /* ignore unsupported */ }
  }
}

function speakGuidance(text, force = false) {
  if (!text) return;
  lastSpokenGuidance = text;
  const summary = document.querySelector("#eye-assist-summary");
  if (summary) summary.textContent = text;
  if (!eyeAssistPrefs.enabled || !eyeAssistPrefs.voice || !("speechSynthesis" in window)) return;
  if (!force && window.speechSynthesis.speaking) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  } catch (_) { /* ignore speech errors */ }
}

function clockFaceDirection(deltaDeg) {
  const hour = Math.round(((deltaDeg % 360) + 360) % 360 / 30) % 12;
  return hour === 0 ? 12 : hour;
}

function relativeDirectionPhrase(deltaDeg) {
  const abs = Math.abs(deltaDeg);
  const clock = clockFaceDirection(deltaDeg);
  if (abs <= 18) return `straight ahead (12 o'clock)`;
  if (deltaDeg < 0) return `on your left (${clock} o'clock)`;
  return `on your right (${clock} o'clock)`;
}

function currentLookPointAndBearing() {
  const point = latestLocation
    ? { lat: latestLocation.lat, lon: latestLocation.lon }
    : activeMapMode === "3d" && threeDMap
      ? { lat: threeDMap.getCenter().lat, lon: threeDMap.getCenter().lng }
      : { lat: map.getCenter().lat, lon: map.getCenter().lng };
  const bearing = orientationEnabled && Number.isFinite(smoothPhoneBearing)
    ? smoothPhoneBearing
    : activeMapMode === "3d" && threeDMap
      ? (threeDMap.getBearing() + 360) % 360
      : Number.isFinite(latestLocation?.heading)
        ? latestLocation.heading
        : identifiedRoad?.bearing ?? 0;
  return { point, bearing };
}

function findAheadBundledStops(point, bearing) {
  if (!model || !model.stops) return [];
  const results = [];
  for (const stop of model.stops.values()) {
    if (stop.mode === "PLACE") continue;
    const distMeters = distanceKm(point, stop) * 1000;
    if (distMeters > 150) continue;
    const bearingToStop = bearingDegrees(point.lat, point.lon, stop.lat, stop.lon);
    const delta = shortestAngleDelta(bearing, bearingToStop);
    if (Math.abs(delta) > 55) continue;
    const kind = stop.mode === "BUS" ? "bus stop" : stop.mode === "METRO" ? "metro station" : "rail station";
    results.push({
      distMeters,
      delta,
      priority: distMeters < 60 ? 1 : 2,
      text: `${stop.name} ${kind}, ${Math.round(distMeters)} metres ${relativeDirectionPhrase(delta)}`,
    });
  }
  return results.sort((a, b) => a.distMeters - b.distMeters).slice(0, 2);
}

async function describeWhatsAhead(forceSpeak = true) {
  if (!eyeAssistPrefs.enabled) return;
  const { point, bearing } = currentLookPointAndBearing();
  const parts = [];
  const dir = headingCompassDirection(bearing);
  parts.push(`Facing ${dir}.`);
  if (identifiedRoad && distanceKm(point, identifiedRoad) * 1000 < 60) {
    parts.push(`On ${identifiedRoad.name || `${identifiedRoad.type} road`}.`);
  }

  // Instant offline transit stops in forward cone.
  const stopItems = findAheadBundledStops(point, bearing);
  const navInstruction = document.querySelector("#navigation-instruction")?.textContent?.trim();
  const navHidden = document.querySelector("#navigation-guidance")?.hidden;
  if (!navHidden && navInstruction && navInstruction !== "Navigation is off") {
    parts.push(`Next step: ${navInstruction}.`);
  }

  const instantSummary = [...parts, ...stopItems.map((s) => s.text)].join(" ");
  if (forceSpeak) {
    triggerHaptic([35]);
    speakGuidance(instantSummary || `Facing ${dir}. Checking nearby mapped features.`, true);
  }

  // Enrich with mapped crossings, signals, buildings, and amenities ahead via Overpass.
  eyeAssistRequest?.abort();
  const controller = new AbortController();
  eyeAssistRequest = controller;
  const query = `[out:json][timeout:10];(node["highway"~"crossing|traffic_signals"](around:85,${point.lat},${point.lon});way["building"]["name"](around:90,${point.lat},${point.lon});node["amenity"]["name"](around:85,${point.lat},${point.lon}););out center tags 18;`;
  try {
    const response = await request(`${OVERPASS_URL}?data=${encodeURIComponent(query)}`, {
      signal: controller.signal,
    }, 10000);
    const data = await response.json();
    if (controller.signal.aborted || !eyeAssistPrefs.enabled) return;
    const aheadItems = [];
    for (const el of data.elements || []) {
      const lat = Number(el.lat ?? el.center?.lat);
      const lon = Number(el.lon ?? el.center?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const distMeters = distanceKm(point, { lat, lon }) * 1000;
      if (distMeters < 4 || distMeters > 95) continue;
      const delta = shortestAngleDelta(bearing, bearingDegrees(point.lat, point.lon, lat, lon));
      if (Math.abs(delta) > 55) continue;
      const tags = el.tags || {};
      if (tags.highway === "crossing") {
        aheadItems.push({ distMeters, priority: 0, text: `pedestrian crossing ${Math.round(distMeters)} metres ${relativeDirectionPhrase(delta)}` });
      } else if (tags.highway === "traffic_signals") {
        aheadItems.push({ distMeters, priority: 0, text: `traffic signal ${Math.round(distMeters)} metres ${relativeDirectionPhrase(delta)}` });
      } else if (tags.name) {
        const label = tags.amenity ? tags.amenity.replace(/_/g, " ") : "building";
        aheadItems.push({ distMeters, priority: 2, text: `${tags.name} (${label}), ${Math.round(distMeters)} metres ${relativeDirectionPhrase(delta)}` });
      }
    }
    const merged = [...aheadItems, ...stopItems]
      .sort((a, b) => a.priority - b.priority || a.distMeters - b.distMeters)
      .slice(0, 3);
    if (merged.length) {
      if (merged[0].priority === 0) triggerHaptic([60, 40, 60]);
      const fullText = [...parts, "Ahead:", `${merged.map((m) => m.text).join("; ")}.`].join(" ");
      speakGuidance(fullText, forceSpeak);
    } else if (!stopItems.length) {
      speakGuidance([...parts, "No named buildings, stops, or crossings mapped directly ahead."].join(" "), forceSpeak);
    }
  } catch (_) { /* keep instant offline summary */ }
}

async function startEyeAssistCamera() {
  const video = document.querySelector("#eye-assist-camera");
  const reticle = document.querySelector("#eye-assist-reticle");
  if (!video || eyeAssistStream) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    setMessage("Camera preview is unavailable in this browser. Eye Assist continues using voice and map data.", "error");
    eyeAssistPrefs.camera = false;
    syncEyeAssistControls();
    saveEyeAssistPrefs();
    return;
  }
  try {
    eyeAssistStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    video.srcObject = eyeAssistStream;
    video.hidden = false;
    if (reticle) reticle.hidden = false;
    await video.play().catch(() => {});
  } catch (error) {
    eyeAssistPrefs.camera = false;
    syncEyeAssistControls();
    saveEyeAssistPrefs();
    setMessage(`Camera permission unavailable (${error.message}). Using voice and 3D map instead.`, "error");
  }
}

function stopEyeAssistCamera() {
  const video = document.querySelector("#eye-assist-camera");
  const reticle = document.querySelector("#eye-assist-reticle");
  if (eyeAssistStream) {
    eyeAssistStream.getTracks().forEach((track) => track.stop());
    eyeAssistStream = null;
  }
  if (video) {
    video.srcObject = null;
    video.hidden = true;
  }
  if (reticle) reticle.hidden = true;
}

function configureEyeAssistTimer() {
  clearInterval(eyeAssistTimer);
  eyeAssistTimer = null;
  if (eyeAssistPrefs.enabled && eyeAssistPrefs.intervalSeconds > 0) {
    eyeAssistTimer = setInterval(() => {
      if (eyeAssistPrefs.enabled) describeWhatsAhead(false);
    }, eyeAssistPrefs.intervalSeconds * 1000);
  }
}

function syncEyeAssistControls() {
  const master = document.querySelector("#assist-eye-toggle");
  const options = document.querySelector("#assist-options");
  const hud = document.querySelector("#eye-assist-hud");
  const voice = document.querySelector("#assist-voice-toggle");
  const camera = document.querySelector("#assist-camera-toggle");
  const haptics = document.querySelector("#assist-haptics-toggle");
  const contrast = document.querySelector("#assist-contrast-toggle");
  const interval = document.querySelector("#assist-interval");
  if (master) {
    master.setAttribute("aria-pressed", String(eyeAssistPrefs.enabled));
    master.textContent = eyeAssistPrefs.enabled ? "On" : "Off";
  }
  if (options) options.hidden = !eyeAssistPrefs.enabled;
  if (hud) hud.hidden = !eyeAssistPrefs.enabled;
  if (voice) voice.checked = eyeAssistPrefs.voice;
  if (camera) camera.checked = eyeAssistPrefs.camera;
  if (haptics) haptics.checked = eyeAssistPrefs.haptics;
  if (contrast) contrast.checked = eyeAssistPrefs.highContrast;
  if (interval) interval.value = String(eyeAssistPrefs.intervalSeconds);
  document.body.classList.toggle("high-contrast-mode", eyeAssistPrefs.enabled && eyeAssistPrefs.highContrast);
}

function setEyeAssistEnabled(enabled) {
  eyeAssistPrefs.enabled = Boolean(enabled);
  syncEyeAssistControls();
  saveEyeAssistPrefs();
  if (eyeAssistPrefs.enabled) {
    startPhoneMotionAuto();
    if (eyeAssistPrefs.camera) startEyeAssistCamera();
    configureEyeAssistTimer();
    triggerHaptic([40, 30, 40]);
    speakGuidance("Eye Assist is on. Tap Describe ahead to hear roads, crossings, stops, and buildings in front of you.", true);
  } else {
    eyeAssistRequest?.abort();
    clearInterval(eyeAssistTimer);
    eyeAssistTimer = null;
    stopEyeAssistCamera();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if (activeMapMode !== "3d") disablePhoneOrientation();
  }
}

document.querySelector("#assist-eye-toggle")?.addEventListener("click", () => {
  setEyeAssistEnabled(!eyeAssistPrefs.enabled);
});
document.querySelector("#assist-voice-toggle")?.addEventListener("change", (event) => {
  eyeAssistPrefs.voice = event.currentTarget.checked;
  saveEyeAssistPrefs();
  if (!eyeAssistPrefs.voice && "speechSynthesis" in window) window.speechSynthesis.cancel();
});
document.querySelector("#assist-camera-toggle")?.addEventListener("change", (event) => {
  eyeAssistPrefs.camera = event.currentTarget.checked;
  saveEyeAssistPrefs();
  if (eyeAssistPrefs.enabled && eyeAssistPrefs.camera) startEyeAssistCamera();
  else stopEyeAssistCamera();
});
document.querySelector("#assist-haptics-toggle")?.addEventListener("change", (event) => {
  eyeAssistPrefs.haptics = event.currentTarget.checked;
  saveEyeAssistPrefs();
  if (eyeAssistPrefs.haptics) triggerHaptic([30]);
});
document.querySelector("#assist-contrast-toggle")?.addEventListener("change", (event) => {
  eyeAssistPrefs.highContrast = event.currentTarget.checked;
  saveEyeAssistPrefs();
  syncEyeAssistControls();
});
document.querySelector("#assist-interval")?.addEventListener("change", (event) => {
  eyeAssistPrefs.intervalSeconds = Number(event.currentTarget.value) || 0;
  saveEyeAssistPrefs();
  configureEyeAssistTimer();
});
document.querySelector("#eye-assist-describe")?.addEventListener("click", () => describeWhatsAhead(true));
document.querySelector("#eye-assist-repeat")?.addEventListener("click", () => {
  if (lastSpokenGuidance) speakGuidance(lastSpokenGuidance, true);
  else describeWhatsAhead(true);
});
document.querySelector("#eye-assist-stop")?.addEventListener("click", () => setEyeAssistEnabled(false));

const savedTheme = safeStorageGet(localStorage, "payana-theme") === "dark";
applyTheme(savedTheme);
loadEyeAssistPrefs();
syncEyeAssistControls();
if (eyeAssistPrefs.enabled) {
  configureEyeAssistTimer();
}
loadRoutePreferences();
syncRoutePreferenceControls();
loadSavedPlaces();
initializeMap();
checkLocationPermission();
