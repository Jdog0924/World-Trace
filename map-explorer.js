(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const stage = document.querySelector(".globe-stage");
  const toggle = $("map-mode");
  const mapHost = $("detail-map");
  const status = $("map-status");
  const results = $("map-search-results");
  const cincinnati = [-84.5120, 39.1031];
  const styles = {
    dark: "https://tiles.openfreemap.org/styles/dark",
    liberty: "https://tiles.openfreemap.org/styles/liberty",
    bright: "https://tiles.openfreemap.org/styles/bright"
  };
  let map = null;
  let maplibre = null;
  let active = false;
  let mapPromise = null;
  let styleReady = false;
  let lastSearchAt = 0;
  let osmCableLines = [];
  let pchIxps = [];

  function setStatus(message, state = "") {
    status.textContent = message;
    status.dataset.state = state;
  }

  function showMap() {
    active = true;
    stage.classList.add("detailed-map-active");
    toggle.setAttribute("aria-pressed", "true");
    toggle.textContent = "Classic globe";
    if (map) requestAnimationFrame(() => map.resize());
  }

  function showGlobe() {
    active = false;
    stage.classList.remove("detailed-map-active");
    toggle.setAttribute("aria-pressed", "false");
    toggle.textContent = "Return to atlas";
  }

  function matchingLayers(group) {
    if (!map || !styleReady) return [];
    const patterns = {
      roads: /transportation|road|bridge|tunnel/i,
      rail: /rail|transit|subway|tram/i,
      buildings: /building/i,
      water: /water|river|lake|ocean/i,
      green: /park|landcover|landuse|grass|wood|forest/i
    };
    return (map.getStyle().layers || []).filter((layer) => {
      const sourceLayer = layer["source-layer"] || "";
      return patterns[group].test(layer.id + " " + sourceLayer);
    });
  }

  function applyLayer(group, visible) {
    const layers = matchingLayers(group);
    layers.forEach((layer) => {
      try { map.setLayoutProperty(layer.id, "visibility", visible ? "visible" : "none"); } catch {}
    });
    const count = layers.length;
    const label = { roads: "road", rail: "rail", buildings: "building", water: "water", green: "green-space" }[group];
    const el = $("map-layer-" + group);
    if (el) el.dataset.layers = String(count);
    return count;
  }

  function add3DBuildings() {
    if (!map || !styleReady) return;
    const toggle3d = $("map-3d-buildings");
    if (map.getLayer("worldtrace-3d-buildings")) map.removeLayer("worldtrace-3d-buildings");
    const styleLayers = map.getStyle().layers || [];
    const building = map.getSource("openmaptiles")
      ? styleLayers.find((layer) => (layer["source-layer"] || "") === "building" && layer.source === "openmaptiles")
      : null;
    if (!building) {
      mapHost.dataset.buildings3d = "unavailable";
      toggle3d.disabled = true;
      return;
    }
    const before = styleLayers.find((layer) => layer.type === "symbol")?.id;
    try {
      map.addLayer({
        id: "worldtrace-3d-buildings",
        source: "openmaptiles",
        "source-layer": "building",
        type: "fill-extrusion",
        minzoom: 14,
        filter: ["!=", ["get", "hide_3d"], true],
        paint: {
          "fill-extrusion-color": "#8da8a7",
          "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 14, 0, 16, ["coalesce", ["get", "render_height"], ["get", "height"], 0]],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0],
          "fill-extrusion-opacity": 0.78
        }
      }, before);
      mapHost.dataset.buildings3d = "available";
      toggle3d.disabled = false;
      map.setLayoutProperty("worldtrace-3d-buildings", "visibility", toggle3d.checked ? "visible" : "none");
    } catch {
      mapHost.dataset.buildings3d = "unavailable";
      toggle3d.disabled = true;
    }
  }

  function syncOsmCableLayer() {
    if (!map || !styleReady) return;
    const sourceId = "worldtrace-osm-cables";
    const layerId = "worldtrace-osm-cables";
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    if (!osmCableLines.length) return;

    const features = osmCableLines.map((line) => ({
      type: "Feature",
      properties: { name: line.name || "Unidentified mapped cable", operator: line.operator || "" },
      geometry: { type: "LineString", coordinates: line.geometry }
    }));
    map.addSource(sourceId, {
      type: "geojson",
      data: { type: "FeatureCollection", features }
    });
    const firstSymbol = (map.getStyle().layers || []).find((layer) => layer.type === "symbol")?.id;
    map.addLayer({
      id: layerId,
      type: "line",
      source: sourceId,
      paint: {
        "line-color": "#e7a96d",
        "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.65, 5, 1.25, 10, 2.2],
        "line-opacity": 0.92
      }
    }, firstSymbol);
    map.setLayoutProperty(layerId, "visibility", $("map-layer-cables").checked ? "visible" : "none");
  }


  function syncPchIxps() {
    if (!map || !styleReady) return;
    const sourceId = "worldtrace-pch-ixps";
    const layerId = "worldtrace-pch-ixps";
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    if (!pchIxps.length) { $("map-layer-ixps").dataset.count = "0"; return; }
    map.addSource(sourceId, { type: "geojson", data: { type: "FeatureCollection", features: pchIxps } });
    const firstSymbol = (map.getStyle().layers || []).find((layer) => layer.type === "symbol")?.id;
    map.addLayer({
      id: layerId, type: "circle", source: sourceId,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 2.5, 5, 5, 10, 7],
        "circle-color": "#f1bd70", "circle-stroke-color": "#17242a",
        "circle-stroke-width": 1.4, "circle-opacity": 0.94
      }
    }, firstSymbol);
    $("map-layer-ixps").dataset.count = String(pchIxps.length);
    map.setLayoutProperty(layerId, "visibility", $("map-layer-ixps").checked ? "visible" : "none");
  }

  async function loadPchIxps() {
    const button = $("map-load-ixps");
    if (button.disabled) return;
    if (pchIxps.length) {
      syncPchIxps();
      setStatus(pchIxps.length + " active IXP locations are already loaded. Source: Packet Clearing House.", "success");
      return;
    }
    button.disabled = true;
    setStatus("Loading the active Internet exchange directory from Packet Clearing House…");
    try {
      const response = await fetch("https://www.pch.net/api/ixp/directory/Active", {
        headers: { "Accept": "application/json" }, credentials: "omit", signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error("PCH directory returned HTTP " + response.status);
      const records = await response.json();
      if (!Array.isArray(records)) throw new Error("PCH returned an unexpected directory format.");
      pchIxps = records.slice(0, 5000).flatMap((record) => {
        const latRaw = record?.lat, lonRaw = record?.lon;
        if (latRaw === null || latRaw === undefined || lonRaw === null || lonRaw === undefined ||
            String(latRaw).trim() === "" || String(lonRaw).trim() === "") return [];
        const lat = Number(latRaw), lon = Number(lonRaw);
        const name = typeof record?.name === "string" ? record.name.trim().slice(0, 140) : "";
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lon) ||
            lat < -90 || lat > 90 || lon < -180 || lon > 180 ||
            String(record?.stat || "").toLowerCase() !== "active") return [];
        const participantRaw = record?.prts;
        const participants = participantRaw === null || participantRaw === undefined || String(participantRaw).trim() === ""
          ? null : Number(participantRaw);
        const updated = /^\d{4}-\d{2}-\d{2}$/.test(String(record?.updt || "")) && record.updt !== "0000-00-00" ? record.updt : "";
        return [{
          type: "Feature",
          properties: {
            name, city: typeof record.cit === "string" ? record.cit.slice(0, 100) : "",
            country: typeof record.ctry === "string" ? record.ctry.slice(0, 100) : "",
            participants: Number.isFinite(participants) && participants >= 0 ? participants : null,
            updated, url: typeof record.url === "string" && /^https?:\/\//i.test(record.url) ? record.url.slice(0, 500) : ""
          },
          geometry: { type: "Point", coordinates: [lon, lat] }
        }];
      });
      if (!pchIxps.length) throw new Error("No valid active exchange locations were returned.");
      syncPchIxps();
      setStatus(pchIxps.length + " active IXP locations loaded from Packet Clearing House. Coordinates are provider-reported and may be approximate. No traffic is shown.", "success");
    } catch (error) {
      pchIxps = [];
      setStatus("Internet exchange data could not be loaded: " + (error?.message || "unknown error"), "error");
    } finally { button.disabled = false; }
  }

  function showIxpPopup(event) {
    if (!map || !map.getLayer("worldtrace-pch-ixps")) return;
    const feature = map.queryRenderedFeatures(event.point, { layers: ["worldtrace-pch-ixps"] })[0];
    if (!feature) return;
    const p = feature.properties || {};
    const content = document.createElement("div");
    const title = document.createElement("strong"); title.textContent = p.name || "Internet exchange";
    const location = document.createElement("p"); location.textContent = [p.city, p.country].filter(Boolean).join(", ") || "Location not specified";
    const detail = document.createElement("p");
    detail.textContent = (p.participants !== null && p.participants !== "" ? p.participants + " reported participants" : "Participant count unavailable") +
      (p.updated ? " · directory updated " + p.updated : " · provider update date unavailable");
    content.append(title, location, detail);
    if (p.url) { const link = document.createElement("a"); link.href = p.url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Exchange website"; content.append(link); }
    new maplibre.Popup({ closeButton: true, maxWidth: "280px" }).setLngLat(feature.geometry.coordinates).setDOMContent(content).addTo(map);
  }

  function restoreLayers() {
    styleReady = true;
    mapHost.dataset.style = $("map-style").value;
    const groups = ["roads", "rail", "buildings", "water", "green"];
    const counts = Object.fromEntries(groups.map((key) => [key, applyLayer(key, $("map-layer-" + key).checked)]));
    add3DBuildings();
    syncOsmCableLayer();
    syncPchIxps();
    if (typeof map.setFog === "function") { try { map.setFog({ color: "#dce9e7", "high-color": "#254d62", "space-color": "#071018", "horizon-blend": 0.12 }); } catch {} }
    const available = Object.entries(counts).filter(([, count]) => count > 0).map(([key, count]) => key + " " + count);
    const unavailable = Object.entries(counts).filter(([, count]) => count === 0).map(([key]) => key);
    $("map-layer-availability").textContent = "Layer coverage in this style: " +
      (available.length ? available.join(", ") : "no matching optional layers found") +
      (unavailable.length ? ". Not exposed: " + unavailable.join(", ") : "") +
      (mapHost.dataset.buildings3d === "available" ? ". 3D building heights available." : ". 3D building heights unavailable in this style.");
    setStatus(
      "Vector map ready. Street and building detail loads as you zoom." +
      (osmCableLines.length ? " " + osmCableLines.length + " community-mapped cable routes are available." : " Load mapped cable routes to add sourced submarine lines.") +
      " Map data © OpenStreetMap contributors.",
      "success"
    );
  }

  async function initializeMap() {
    if (mapPromise) return mapPromise;
    if (map) return map;
    mapPromise = (async () => {
    setStatus("Loading the detailed map and vector tiles…");
    try {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/maplibre-gl@6.23.0/dist/maplibre-gl.css";
      document.head.append(css);
      maplibre = await import("https://unpkg.com/maplibre-gl@6.23.0/dist/maplibre-gl.mjs");
      map = new maplibre.Map({
        container: mapHost,
        style: styles.liberty,
        center: [0, 20],
        zoom: 1.35,
        minZoom: 0,
        maxZoom: 22,
        projection: "globe",
        attributionControl: true,
        cooperativeGestures: true,
        pitchWithRotate: true,
        dragRotate: true,
        maxPitch: 70
      });
      map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), "top-right");
      map.addControl(new maplibre.ScaleControl({ maxWidth: 120, unit: "metric" }), "bottom-left");
      map.on("click", showIxpPopup);
      map.on("style.load", restoreLayers);
      map.on("error", (event) => {
        if (event?.error) setStatus("A map tile or style could not load. Check your connection and try again.", "error");
      });
      map.on("moveend", () => {
        const center = map.getCenter();
        $("map-coordinates").textContent = center.lat.toFixed(4) + "°, " + center.lng.toFixed(4) + "° · zoom " + map.getZoom().toFixed(1);
      });
      await new Promise((resolve, reject) => {
        let settled = false;
        const finish = (error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          if (error) reject(error);
          else resolve();
        };
        const timeout = setTimeout(() => finish(new Error("Map style did not become ready within 15 seconds.")), 15000);
        map.once("style.load", () => finish());
        // A fast style (or cached style) can finish before the listener is attached.
        // Check after registering the listener so neither timing path is missed.
        if (typeof map.isStyleLoaded === "function" && map.isStyleLoaded()) finish();
      });
      return map;
    } catch (error) {
      setStatus("The detailed map could not start: " + (error?.message || "unknown error"), "error");
      if (map) { map.remove(); map = null; }
      return null;
    } finally {
      mapPromise = null;
    }
    })();
    return mapPromise;
  }

  async function openDetailedMap() {
    toggle.disabled = true;
    toggle.setAttribute("aria-busy", "true");
    toggle.textContent = "Loading atlas…";
    // Leave the locally rendered globe visible until a vector style is ready.
    const ready = await initializeMap();
    if (ready) {
      showMap();
      requestAnimationFrame(() => ready.resize());
    } else {
      showGlobe();
      toggle.textContent = "Retry atlas";
      $("view-status").textContent = "Detailed atlas unavailable · classic globe stays available";
    }
    toggle.disabled = false;
    toggle.removeAttribute("aria-busy");
  }

  async function searchPlace() {
    const query = $("map-search").value.trim();
    if (query.length < 2) {
      setStatus("Enter at least two characters to search.", "notice");
      return;
    }
    const button = $("map-search-button");
    if (button.disabled) return;
    button.disabled = true;
    const wait = 1000 - (Date.now() - lastSearchAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastSearchAt = Date.now();
    setStatus("Preparing the map and searching OpenStreetMap place names…");
    try {
      const ready = await initializeMap();
      if (!ready) return;
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.search = new URLSearchParams({ q: query, format: "jsonv2", limit: "6", addressdetails: "1" }).toString();
      const response = await fetch(url, { headers: { "Accept": "application/json" }, credentials: "omit" });
      if (!response.ok) throw new Error("Place search returned HTTP " + response.status);
      const matches = await response.json();
      results.replaceChildren();
      if (!Array.isArray(matches) || !matches.length) {
        setStatus("No matching places found. Try a more specific name.", "notice");
        return;
      }
      matches.forEach((item) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "map-result";
        const title = document.createElement("strong");
        title.textContent = item.name || item.display_name.split(",")[0];
        const subtitle = document.createElement("span");
        subtitle.textContent = item.display_name;
        button.append(title, subtitle);
        button.addEventListener("click", () => {
          const lng = Number(item.lon), lat = Number(item.lat);
          if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
          if (!map || !map.isStyleLoaded()) {
            setStatus("The map is still loading. Please select the place again in a moment.", "notice");
            return;
          }
          map.flyTo({ center: [lng, lat], zoom: 15, pitch: 48, bearing: 0, duration: 2200, essential: false });
          results.replaceChildren();
          setStatus("Showing " + (item.name || item.display_name) + ". Zoom further for available street and building detail.", "success");
        });
        results.append(button);
      });
      setStatus(matches.length + " place matches. Select one to fly to it.", "success");
    } catch (error) {
      setStatus("Place search failed: " + (error?.message || "unknown error"), "error");
    } finally {
      button.disabled = false;
    }
  }

  window.addEventListener("worldtrace:osm-cables-loaded", (event) => {
    const incoming = event.detail && Array.isArray(event.detail.lines) ? event.detail.lines : [];
    osmCableLines = incoming.filter((line) =>
      line && Array.isArray(line.geometry) && line.geometry.length >= 2 &&
      line.geometry.every((point) => Array.isArray(point) && point.length >= 2 &&
        Number.isFinite(point[0]) && Number.isFinite(point[1]) &&
        point[0] >= -180 && point[0] <= 180 && point[1] >= -90 && point[1] <= 90)
    );
    syncOsmCableLayer();
    if (osmCableLines.length) {
      setStatus(osmCableLines.length + " community-mapped cable routes added. Coverage is incomplete and routes are not independently verified.", "success");
    }
  });

  $("map-load-ixps").addEventListener("click", loadPchIxps);
  $("map-layer-ixps").addEventListener("change", (event) => {
    if (map && map.getLayer("worldtrace-pch-ixps")) map.setLayoutProperty("worldtrace-pch-ixps", "visibility", event.target.checked ? "visible" : "none");
  });

  $("map-load-cables").addEventListener("click", () => {
    if (osmCableLines.length) {
      syncOsmCableLayer();
      setStatus(osmCableLines.length + " mapped cable routes are already loaded in this page.", "success");
      return;
    }
    setStatus("Requesting mapped submarine cable lines from OpenStreetMap…");
    $("load-osm-cables").click();
  });

  $("map-layer-cables").addEventListener("change", (event) => {
    if (map && map.getLayer("worldtrace-osm-cables")) {
      map.setLayoutProperty("worldtrace-osm-cables", "visibility", event.target.checked ? "visible" : "none");
    }
  });

  toggle.addEventListener("click", () => {
    if (active) showGlobe();
    else openDetailedMap();
  });
  $("map-cincinnati").addEventListener("click", async () => {
    await openDetailedMap();
    if (map) {
      map.flyTo({ center: cincinnati, zoom: 12.5, pitch: 52, bearing: -18, duration: 2600, essential: false });
      setStatus("Flying to Cincinnati, Ohio. Continue zooming into Anderson Township and nearby streets.", "success");
    }
  });
  $("map-home").addEventListener("click", async () => {
    await openDetailedMap();
    if (map) map.flyTo({ center: [0, 20], zoom: 1.35, pitch: 0, bearing: 0, duration: 1800 });
  });
  $("map-search-button").addEventListener("click", searchPlace);
  $("map-search").addEventListener("keydown", (event) => {
    if (event.key === "Enter") searchPlace();
  });
  $("map-style").addEventListener("change", async (event) => {
    if (!map) return;
    const center = map.getCenter(), zoom = map.getZoom(), pitch = map.getPitch(), bearing = map.getBearing();
    styleReady = false;
    map.setStyle(styles[event.target.value] || styles.dark);
    map.once("style.load", () => map.jumpTo({ center, zoom, pitch, bearing }));
  });
  ["roads", "rail", "buildings", "water", "green"].forEach((key) => {
    $("map-layer-" + key).addEventListener("change", (event) => {
      if (map && styleReady) applyLayer(key, event.target.checked);
    });
  });
  $("map-3d-buildings").addEventListener("change", (event) => {
    if (map && map.getLayer("worldtrace-3d-buildings")) map.setLayoutProperty("worldtrace-3d-buildings", "visibility", event.target.checked ? "visible" : "none");
  });
  $("map-exit").addEventListener("click", showGlobe);
  // The detailed vector globe is the primary atlas. Keep the original canvas globe as a fallback.
  openDetailedMap();
})();
