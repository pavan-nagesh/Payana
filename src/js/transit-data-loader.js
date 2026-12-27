(() => {
  const ASSET_ROOT = "data/transit/";
  const FILES = [
    "bmtc_stops.tsv",
    "bmtc_routes.tsv",
    "bmtc_route_stops.tsv",
    "metro_stations.tsv",
    "metro_route_stops.tsv",
    "rail_stations.tsv",
    "rail_stops.tsv",
    "rail_trains.tsv",
    "karnataka_places.tsv",
  ];
  const TAB = String.fromCharCode(9);

  function parseRows(text) {
    return text.split(/\r?\n/).filter(Boolean).map((line) => line.split(TAB));
  }

  function validPoint(lat, lon) {
    return Number.isFinite(lat) && Number.isFinite(lon)
      && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
      && !(lat === 0 && lon === 0);
  }

  function createStop(mode, id, code, name, localName, lat, lon, extra = {}) {
    const latitude = Number(lat);
    const longitude = Number(lon);
    if (!validPoint(latitude, longitude) || !name) return null;
    return {
      id: String(id),
      key: `${mode}:${id}`,
      type: mode === "PLACE" ? "place" : "stop",
      mode,
      code: String(code || id),
      name: String(name),
      localName: String(localName || name),
      lat: latitude,
      lon: longitude,
      source: "Payana bundled reference data",
      ...extra,
    };
  }

  function parseAssets(textByFile) {
    const stops = new Map();
    const places = [];
    const routes = new Map();
    const stopRowsByRoute = [];
    const routeStopsByStop = new Map();

    for (const row of parseRows(textByFile["bmtc_stops.tsv"])) {
      const stop = createStop("BUS", row[0], row[1], row[2], row[3], row[4], row[5], { city: "Bengaluru" });
      if (stop) stops.set(stop.key, stop);
    }

    for (const row of parseRows(textByFile["metro_stations.tsv"])) {
      const stop = createStop("METRO", row[0], row[1], row[2], row[3], row[4], row[5], {
        interchange: row[6] === "1",
        city: row[7] || "Bengaluru",
      });
      if (stop) stops.set(stop.key, stop);
    }

    for (const row of parseRows(textByFile["rail_stations.tsv"])) {
      const stop = createStop("TRAIN", row[0], row[1], row[2], row[2], row[3], row[4], {
        interchange: row[5] === "1",
        city: row[6] || "",
      });
      if (stop) stops.set(stop.key, stop);
    }

    for (const row of parseRows(textByFile["karnataka_places.tsv"])) {
      const place = createStop("PLACE", row[0], row[1], row[2], row[3], row[4], row[5], {
        city: row[7] || "Karnataka",
        interchange: row[6] === "1",
      });
      if (place) places.push(place);
    }

    for (const row of parseRows(textByFile["bmtc_routes.tsv"])) {
      if (row.length < 9) continue;
      const route = {
        id: row[0],
        key: `BUS:${row[0]}`,
        liveRouteKey: String(row[1] || "").startsWith("BMTC-")
          ? `BMTC:${String(row[1]).slice("BMTC-".length)}`
          : null,
        liveRouteKeys: [
          String(row[1] || "").startsWith("BMTC-")
            ? `BMTC:${String(row[1]).slice("BMTC-".length)}`
            : null,
          row[3] ? `c:${row[3]}` : null,
        ].filter(Boolean),
        type: "route",
        mode: "BUS",
        code: row[3] || row[1],
        name: row[2],
        operator: "BMTC",
        origin: row[4],
        destination: row[5],
        firstDeparture: row[6],
        lastDeparture: row[7],
        headwayMinutes: Number(row[8]) || null,
        fareInr: Number(row[9]) || null,
        color: "#2383a5",
        source: "Bundled BMTC route reference",
      };
      routes.set(route.key, route);
    }

    const trainRows = new Map();
    for (const row of parseRows(textByFile["rail_trains.tsv"])) {
      if (row.length < 10) continue;
      trainRows.set(row[0], row);
      routes.set(`TRAIN:${row[0]}`, {
        id: row[0],
        key: `TRAIN:${row[0]}`,
        type: "route",
        mode: "TRAIN",
        code: row[7] || row[1],
        name: row[2],
        operator: row[3],
        color: row[4] || "#546b94",
        origin: row[5],
        destination: row[6],
        departure: row[8],
        arrival: row[9],
        coaches: row[10] || "",
        source: "Bundled Indian Railways catalog reference",
      });
    }

    const metroNames = {
      "4": { code: "BM-PURPLE", name: "Namma Metro Purple Line", color: "#7353b5" },
      "5": { code: "BM-GREEN", name: "Namma Metro Green Line", color: "#39845a" },
      "6": { code: "BM-YELLOW", name: "Namma Metro Yellow Line", color: "#c79620" },
    };
    for (const [id, info] of Object.entries(metroNames)) {
      routes.set(`METRO:${id}`, {
        id,
        key: `METRO:${id}`,
        type: "route",
        mode: "METRO",
        code: info.code,
        name: info.name,
        operator: "BMRCL",
        color: info.color,
        source: "Bundled Namma Metro station sequence reference",
      });
    }

    const routeFiles = [
      { file: "bmtc_route_stops.tsv", mode: "BUS" },
      { file: "metro_route_stops.tsv", mode: "METRO" },
      { file: "rail_stops.tsv", mode: "TRAIN" },
    ];
    for (const { file, mode } of routeFiles) {
      for (const row of parseRows(textByFile[file])) {
        if (row.length < 5) continue;
        const routeId = row[0];
        const stopId = row[1];
        const station = stops.get(`${mode}:${stopId}`);
        if (!station) continue;
        const routeKey = `${mode}:${routeId}`;
        if (!routes.has(routeKey)) continue;
        const stopRow = {
          routeKey,
          routeId,
          stop: station,
          sequence: Number(row[2]),
          distanceKm: Number(row[3]),
          offsetMinutes: Number(row[4]),
          platform: row[5] || "",
        };
        if (!Number.isFinite(stopRow.sequence)) continue;
        stopRowsByRoute.push(stopRow);
        const routeStopKeys = routeStopsByStop.get(station.key) || [];
        if (!routeStopKeys.includes(routeKey)) {
          routeStopKeys.push(routeKey);
          routeStopsByStop.set(station.key, routeStopKeys);
        }
      }
    }

    const groupedRows = new Map();
    stopRowsByRoute.forEach((row) => {
      const group = groupedRows.get(row.routeKey) || [];
      group.push(row);
      groupedRows.set(row.routeKey, group);
    });

    const paths = [];
    const pathsByKey = new Map();
    groupedRows.forEach((rows, routeKey) => {
      const route = routes.get(routeKey);
      rows.sort((a, b) => a.sequence - b.sequence);
      const uniqueRows = rows.filter((row, index) =>
        index === 0 || row.stop.key !== rows[index - 1].stop.key);
      if (uniqueRows.length < 2) return;
      const path = {
        route,
        stops: uniqueRows,
        coordinates: uniqueRows.map((row) => [row.stop.lat, row.stop.lon]),
      };
      paths.push(path);
      pathsByKey.set(routeKey, path);
    });

    const graph = buildGraph(paths, stops);
    const searchable = [...stops.values(), ...places, ...routes.values()];
    const summary = {
      bmtcStops: [...stops.values()].filter((stop) => stop.mode === "BUS").length,
      metroStations: [...stops.values()].filter((stop) => stop.mode === "METRO").length,
      railStations: [...stops.values()].filter((stop) => stop.mode === "TRAIN").length,
      karnatakaPlaces: places.length,
      bmtcRoutes: [...routes.values()].filter((route) => route.mode === "BUS").length,
      trains: trainRows.size,
      metroLines: Object.keys(metroNames).length,
      routeStopRecords: stopRowsByRoute.length,
      mappedRoutePaths: paths.length,
    };

    return {
      stops,
      places,
      routes,
      paths,
      pathsByKey,
      graph,
      routeStopsByStop,
      searchable,
      summary,
      sourceFiles: FILES.slice(),
    };
  }

  function buildGraph(paths, stops) {
    const graph = new Map();
    const addEdge = (edge) => {
      const outgoing = graph.get(edge.from) || [];
      outgoing.push(edge);
      graph.set(edge.from, outgoing);
    };

    paths.forEach(({ route, stops: routeStops }) => {
      for (let index = 1; index < routeStops.length; index += 1) {
        const previous = routeStops[index - 1];
        const current = routeStops[index];
        let distanceKm = current.distanceKm - previous.distanceKm;
        if (!(distanceKm > 0) || distanceKm > 500) {
          distanceKm = haversineKm(previous.stop.lat, previous.stop.lon, current.stop.lat, current.stop.lon);
        }
        let minutes = current.offsetMinutes - previous.offsetMinutes;
        if (!(minutes > 0) || minutes > 1440) {
          const speedKph = route.mode === "METRO" ? 30 : route.mode === "TRAIN" ? 45 : 20;
          minutes = Math.max(1, (distanceKm / speedKph) * 60);
        }
        const edge = {
          from: previous.stop.key,
          to: current.stop.key,
          mode: route.mode,
          routeKey: route.key,
          route,
          fromStop: previous.stop,
          toStop: current.stop,
          minutes,
          distanceKm,
          platform: current.platform,
          transfer: false,
        };
        addEdge(edge);
        if (route.mode === "METRO") {
          addEdge({
            ...edge,
            from: edge.to,
            to: edge.from,
            fromStop: edge.toStop,
            toStop: edge.fromStop,
            platform: previous.platform,
          });
        }
      }
    });

    addWalkingTransfers(graph, stops);
    return graph;
  }

  function addWalkingTransfers(graph, stops) {
    const cellWidth = 0.002;
    const buckets = new Map();
    const transitStops = [...stops.values()].filter((stop) => stop.mode !== "PLACE");
    transitStops.forEach((stop) => {
      const cell = `${Math.floor(stop.lat / cellWidth)}:${Math.floor(stop.lon / cellWidth)}`;
      const items = buckets.get(cell) || [];
      items.push(stop);
      buckets.set(cell, items);
    });

    for (const stop of transitStops) {
      const row = Math.floor(stop.lat / cellWidth);
      const col = Math.floor(stop.lon / cellWidth);
      for (let deltaRow = -1; deltaRow <= 1; deltaRow += 1) {
        for (let deltaCol = -1; deltaCol <= 1; deltaCol += 1) {
          const nearby = buckets.get(`${row + deltaRow}:${col + deltaCol}`) || [];
          for (const other of nearby) {
            if (other.key <= stop.key || other.mode === stop.mode) continue;
            const distanceKm = haversineKm(stop.lat, stop.lon, other.lat, other.lon);
            if (distanceKm > 0.2) continue;
            const minutes = Math.max(2, (distanceKm / 4.5) * 60);
            const forward = {
              from: stop.key, to: other.key, mode: "WALK", routeKey: "WALK",
              route: null, fromStop: stop, toStop: other, minutes, distanceKm, transfer: true,
            };
            const reverse = {
              ...forward, from: other.key, to: stop.key, fromStop: other, toStop: stop,
            };
            const first = graph.get(forward.from) || [];
            first.push(forward);
            graph.set(forward.from, first);
            const second = graph.get(reverse.from) || [];
            second.push(reverse);
            graph.set(reverse.from, second);
          }
        }
      }
    }
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const radians = (value) => (value * Math.PI) / 180;
    const dLat = radians(lat2 - lat1);
    const dLon = radians(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2
      + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function nearestTransitStops(model, point, maxWalkKm = 2.5, limit = 7, allowedModes = null) {
    return [...model.stops.values()]
      .filter((stop) => stop.mode !== "PLACE" && (!allowedModes || allowedModes.has(stop.mode)))
      .map((stop) => ({
        stop,
        distanceKm: haversineKm(point.lat, point.lon, stop.lat, stop.lon),
      }))
      .filter((item) => item.distanceKm <= maxWalkKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit)
      .map((item) => ({
        ...item,
        walkMinutes: item.distanceKm < 0.03 ? 0 : (item.distanceKm / 4.5) * 60,
      }));
  }

  class MinHeap {
    constructor() { this.items = []; }
    push(item) {
      this.items.push(item);
      let index = this.items.length - 1;
      while (index > 0) {
        const parent = Math.floor((index - 1) / 2);
        if (this.items[parent].cost <= item.cost) break;
        this.items[index] = this.items[parent];
        index = parent;
      }
      this.items[index] = item;
    }
    pop() {
      if (!this.items.length) return null;
      const first = this.items[0];
      const last = this.items.pop();
      if (this.items.length && last) {
        let index = 0;
        while (true) {
          const left = index * 2 + 1;
          const right = left + 1;
          if (left >= this.items.length) break;
          const child = right < this.items.length && this.items[right].cost < this.items[left].cost ? right : left;
          if (this.items[child].cost >= last.cost) break;
          this.items[index] = this.items[child];
          index = child;
        }
        this.items[index] = last;
      }
      return first;
    }
    get length() { return this.items.length; }
  }

  function findRoutes(model, origin, destination, options = {}) {
    const maxWalkKm = options.maxWalkKm || 2.5;
    const limit = options.limit || 3;
    const stopLimit = options.stopLimit || 7;
    const transferPenaltyMinutes = options.transferPenaltyMinutes ?? 8;
    const allowedModes = options.allowedModes ? new Set(options.allowedModes) : null;
    if (allowedModes && !allowedModes.size) return [];
    if (haversineKm(origin.lat, origin.lon, destination.lat, destination.lon) < 0.05) return [];
    const sources = nearestTransitStops(model, origin, maxWalkKm, stopLimit, allowedModes);
    const targets = nearestTransitStops(model, destination, maxWalkKm, stopLimit, allowedModes);
    if (!sources.length || !targets.length) return [];

    const targetByKey = new Map(targets.map((target) => [target.stop.key, target]));
    const distance = new Map();
    const previous = new Map();
    const sourceByState = new Map();
    const heap = new MinHeap();
    const makeStateKey = (stopKey, routeKey, walked) => `${stopKey}\u001f${routeKey || ""}\u001f${walked ? 1 : 0}`;
    sources.forEach((source) => {
      const stateKey = makeStateKey(source.stop.key, "", false);
      if (source.walkMinutes < (distance.get(stateKey) ?? Infinity)) {
        distance.set(stateKey, source.walkMinutes);
        previous.set(stateKey, null);
        sourceByState.set(stateKey, source);
        heap.push({
          stateKey,
          stopKey: source.stop.key,
          lastRouteKey: "",
          walkedSinceTransit: false,
          cost: source.walkMinutes,
        });
      }
    });

    const found = [];
    const settled = new Set();
    const bestCostByStop = new Map();
    while (heap.length) {
      const current = heap.pop();
      if (!current || settled.has(current.stateKey) || current.cost !== distance.get(current.stateKey)) continue;
      if (found.length >= limit && current.cost >= found[found.length - 1].totalMinutes) break;
      const bestAtStop = bestCostByStop.get(current.stopKey);
      if (bestAtStop !== undefined && current.cost > bestAtStop + transferPenaltyMinutes) continue;
      if (bestAtStop === undefined || current.cost < bestAtStop) {
        bestCostByStop.set(current.stopKey, current.cost);
      }
      settled.add(current.stateKey);
      const target = targetByKey.get(current.stopKey);
      if (target && current.cost + target.walkMinutes > 0) {
        const candidateTotal = current.cost + target.walkMinutes;
        if (found.length < limit || candidateTotal < found[found.length - 1].totalMinutes) {
          const path = [];
          let stateKey = current.stateKey;
          while (previous.get(stateKey)) {
            const parent = previous.get(stateKey);
            path.push(parent.edge);
            stateKey = parent.stateKey;
          }
          path.reverse();
          if (path.some((edge) => edge.mode !== "WALK")) {
            const signature = path
              .filter((edge) => edge.mode !== "WALK")
              .reduce((keys, edge) => {
                if (keys[keys.length - 1] !== edge.routeKey) keys.push(edge.routeKey);
                return keys;
              }, [])
              .join("|");
            const existingIndex = found.findIndex((result) => result.signature === signature);
            if (existingIndex === -1 || candidateTotal < found[existingIndex].totalMinutes) {
              const result = createRouteResult(
                path,
                sourceByState.get(stateKey),
                target,
                candidateTotal,
                signature,
                origin,
                destination,
              );
              if (existingIndex >= 0) found[existingIndex] = result;
              else found.push(result);
              found.sort((a, b) => a.totalMinutes - b.totalMinutes);
              if (found.length > limit) found.length = limit;
            }
          }
        }
      }

      for (const edge of model.graph.get(current.stopKey) || []) {
        if (edge.mode !== "WALK" && allowedModes && !allowedModes.has(edge.mode)) continue;
        const walkedSinceTransit = edge.mode === "WALK";
        const transferPenalty = edge.mode !== "WALK"
          && current.lastRouteKey
          && current.lastRouteKey !== edge.routeKey
          ? transferPenaltyMinutes
          : 0;
        const lastRouteKey = edge.mode === "WALK" ? current.lastRouteKey : edge.routeKey;
        const nextStateKey = makeStateKey(edge.to, lastRouteKey, walkedSinceTransit);
        const candidate = current.cost + edge.minutes + transferPenalty;
        const bestNextStop = bestCostByStop.get(edge.to);
        if (bestNextStop !== undefined && candidate > bestNextStop + transferPenaltyMinutes) continue;
        if (found.length >= limit && candidate >= found[found.length - 1].totalMinutes) continue;
        if (candidate < (distance.get(nextStateKey) ?? Infinity)) {
          distance.set(nextStateKey, candidate);
          previous.set(nextStateKey, { stateKey: current.stateKey, edge });
          sourceByState.set(nextStateKey, sourceByState.get(current.stateKey));
          heap.push({
            stateKey: nextStateKey,
            stopKey: edge.to,
            lastRouteKey,
            walkedSinceTransit,
            cost: candidate,
          });
        }
      }
    }

    return found.sort((a, b) => a.totalMinutes - b.totalMinutes);
  }

  function createRouteResult(path, source, target, totalMinutes, signature, origin, destination) {
    const legs = [];
    path.forEach((edge) => {
      const legKey = edge.mode === "WALK" ? "WALK" : edge.routeKey;
      let leg = legs[legs.length - 1];
      if (!leg || leg.key !== legKey) {
        leg = {
          key: legKey,
          mode: edge.mode,
          route: edge.route,
          routeCode: edge.route?.code || "Walk",
          routeName: edge.route?.name || "Walk between stops",
          stops: [edge.fromStop],
          minutes: 0,
          distanceKm: 0,
          transfer: edge.transfer,
        };
        legs.push(leg);
      }
      leg.stops.push(edge.toStop);
      leg.minutes += edge.minutes;
      leg.distanceKm += edge.distanceKm;
    });

    if (source && source.distanceKm > 0.03) {
      legs.unshift({
        key: `ACCESS:${source.stop.key}`,
        mode: "WALK",
        routeCode: "Walk",
        routeName: "Walk to nearest stop",
        stops: [{ ...source.stop, lat: origin.lat, lon: origin.lon }, source.stop],
        minutes: source.walkMinutes,
        distanceKm: source.distanceKm,
      });
    }
    if (target.distanceKm > 0.03) {
      const lastLeg = legs[legs.length - 1];
      const destinationPoint = { ...target.stop, lat: destination.lat, lon: destination.lon };
      if (lastLeg && lastLeg.mode === "WALK") {
        lastLeg.stops.push(destinationPoint);
        lastLeg.minutes += target.walkMinutes;
        lastLeg.distanceKm += target.distanceKm;
        lastLeg.routeName = "Walk to destination";
      } else {
        legs.push({
          key: `EGRESS:${target.stop.key}`,
          mode: "WALK",
          routeCode: "Walk",
          routeName: "Walk to destination",
          stops: [target.stop, destinationPoint],
          minutes: target.walkMinutes,
          distanceKm: target.distanceKm,
        });
      }
    }

    const points = [origin];
    if (path.length && path[0].fromStop) points.push(path[0].fromStop);
    path.forEach((edge) => points.push(edge.toStop));
    points.push(destination);
    return {
      signature,
      totalMinutes,
      totalDistanceKm: legs.reduce((sum, leg) => sum + leg.distanceKm, 0),
      legs,
      points: points.map((point) => [point.lat, point.lon]),
      sourceStop: source?.stop || path[0]?.fromStop,
      destinationStop: target.stop,
      sourceDistanceKm: source?.distanceKm || 0,
      destinationDistanceKm: target.distanceKm,
    };
  }

  function search(model, text, limit = 10) {
    const query = String(text || "").trim().toLocaleLowerCase();
    if (query.length < 2) return [];
    const tokens = query.split(/\s+/);
    const matches = [];
    for (const item of model.searchable) {
      const name = String(item.name || "").toLocaleLowerCase();
      const localName = String(item.localName || "").toLocaleLowerCase();
      const code = String(item.code || "").toLocaleLowerCase();
      const fields = [name, localName, code, item.city, item.origin, item.destination]
        .filter(Boolean).join(" ").toLocaleLowerCase();
      if (!tokens.every((token) => fields.includes(token))) continue;
      const score = name === query || localName === query || code === query ? 0
        : name.startsWith(query) || localName.startsWith(query) || code.startsWith(query) ? 1
          : name.includes(query) || localName.includes(query) || code.includes(query) ? 2 : 3;
      matches.push({ item, score, routePriority: item.type === "route" ? 1 : 0 });
    }
    matches.sort((a, b) => a.score - b.score || a.routePriority - b.routePriority || a.item.name.localeCompare(b.item.name));
    const results = [];
    const seen = new Set();
    for (const { item } of matches) {
      const signature = item.type === "route"
        ? `route:${item.key}`
        : `${item.type}:${item.mode}:${String(item.name || "").trim().toLocaleLowerCase()}`;
      if (seen.has(signature)) continue;
      seen.add(signature);
      results.push(item);
      if (results.length >= limit) break;
    }
    return results;
  }

  async function load(fetcher = fetch, baseUrl = document.baseURI) {
    const textEntries = await Promise.all(FILES.map(async (file) => {
      const response = await fetcher(new URL(`${ASSET_ROOT}${file}`, baseUrl));
      if (!response.ok) throw new Error(`${file} returned HTTP ${response.status}`);
      return [file, await response.text()];
    }));
    return parseAssets(Object.fromEntries(textEntries));
  }

  globalThis.PayanaTransitData = {
    files: FILES.slice(),
    parseAssets,
    load,
    search,
    findRoutes,
    nearestTransitStops,
    haversineKm,
  };
})();
