(function () {
  const stopById = Object.fromEntries(TRIP.stops.map(s => [s.id, s]));

  function formatDateRange(stop) {
    return stop.dateLabel;
  }

  function popupHtml(stop) {
    const hotel = stop.hotel
      ? `<div class="popup-info"><div class="popup-hotel">${stop.hotel}</div>${stop.nights ? `<div>${stop.nights} night${stop.nights === 1 ? "" : "s"}</div>` : ""}${stop.transport ? `<div class="popup-note">${stop.transport}</div>` : ""}${stop.hotelUrl ? `<a class="popup-link" href="${stop.hotelUrl}" target="_blank" rel="noopener">Open hotel ↗</a>` : ""}</div>`
      : `<div class="popup-info">${stop.note ? `<div>${stop.note}</div>` : ""}${stop.transport ? `<div class="popup-note">${stop.transport}</div>` : ""}</div>`;

    return `
      <p class="popup-date">${formatDateRange(stop)}</p>
      <h3 class="popup-title">${stop.place}</h3>
      <p class="popup-country">${stop.country}</p>
      ${hotel}
    `;
  }

  function markerIcon(stop) {
    return L.divIcon({
      className: "",
      html: `<div class="trip-marker ${stop.type === "hotel" ? "" : "stop"}"></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      popupAnchor: [0, -10]
    });
  }

  function greatCirclePoints(start, end, steps = 80) {
    const toRad = d => d * Math.PI / 180;
    const toDeg = r => r * 180 / Math.PI;
    const lat1 = toRad(start.lat), lon1 = toRad(start.lng);
    const lat2 = toRad(end.lat), lon2 = toRad(end.lng);

    const d = 2 * Math.asin(Math.sqrt(
      Math.sin((lat2 - lat1) / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2
    ));

    if (!d) return [[start.lat, start.lng], [end.lat, end.lng]];

    const points = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const A = Math.sin((1 - f) * d) / Math.sin(d);
      const B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
      const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
      const z = A * Math.sin(lat1) + B * Math.sin(lat2);
      const lat = Math.atan2(z, Math.sqrt(x * x + y * y));
      const lon = Math.atan2(y, x);
      points.push([toDeg(lat), toDeg(lon)]);
    }
    return points;
  }

  function initMap() {
    const map = L.map("map", {
      zoomControl: true,
      worldCopyJump: true,
      scrollWheelZoom: false
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    const lineStyles = {
      flight: { color: "#b28a5a", weight: 2.1, opacity: .9, dashArray: "7 8" },
      road: { color: "#4a2c2a", weight: 3, opacity: .82 },
      ferry: { color: "#7f8f91", weight: 2.3, opacity: .8, dashArray: "3 7" }
    };

    const routeCoord = (stop, override) => override || { lat: stop.lat, lng: stop.lng };

    function addPolyline(points, segment) {
      return L.polyline(points, lineStyles[segment.mode])
        .bindTooltip(segment.label, { sticky: true, direction: "top", opacity: .92 })
        .addTo(map);
    }

    async function drawRoadSegment(segment, from, to) {
      const start = routeCoord(from, segment.routeFrom);
      const end = routeCoord(to, segment.routeTo);
      const via = segment.via || [];
      const coords = [start, ...via, end]
        .map(p => `${p.lng},${p.lat}`)
        .join(";");

      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Routing HTTP ${response.status}`);
        const result = await response.json();
        const geometry = result?.routes?.[0]?.geometry?.coordinates;
        if (!geometry?.length) throw new Error("No route geometry returned");
        const points = geometry.map(([lng, lat]) => [lat, lng]);
        addPolyline(points, segment);
      } catch (error) {
        console.warn(`Road routing failed for ${segment.label}; using schematic fallback.`, error);
        addPolyline([[start.lat, start.lng], ...via.map(p => [p.lat, p.lng]), [end.lat, end.lng]], segment);
      }
    }

    TRIP.segments.forEach(segment => {
      const from = stopById[segment.from];
      const to = stopById[segment.to];
      if (!from || !to) return;

      if (segment.mode === "road") {
        drawRoadSegment(segment, from, to);
        return;
      }

      const start = routeCoord(from, segment.routeFrom);
      const end = routeCoord(to, segment.routeTo);
      const points = segment.mode === "flight"
        ? greatCirclePoints(start, end)
        : [[start.lat, start.lng], [end.lat, end.lng]];
      addPolyline(points, segment);
    });

    const markers = [];
    TRIP.stops.forEach(stop => {
      const marker = L.marker([stop.lat, stop.lng], { icon: markerIcon(stop), title: stop.place })
        .bindPopup(popupHtml(stop))
        .addTo(map);
      markers.push(marker);
    });

    const bounds = L.latLngBounds(TRIP.stops.map(s => [s.lat, s.lng]));
    map.fitBounds(bounds.pad(.08));

    document.querySelectorAll("[data-map-view]").forEach(button => {
      button.addEventListener("click", () => {
        document.querySelectorAll("[data-map-view]").forEach(b => b.classList.remove("active"));
        button.classList.add("active");
        if (button.dataset.mapView === "australia") {
          map.fitBounds([[-39.5, 113.0], [-30.0, 145.8]], { padding: [28, 28] });
        } else {
          map.fitBounds(bounds.pad(.08));
        }
      });
    });

    // Clicking a stay card focuses its map marker.
    document.addEventListener("click", e => {
      const el = e.target.closest("[data-stop-id]");
      if (!el) return;
      const id = el.getAttribute("data-stop-id");
      const stop = stopById[id];
      if (!stop) return;
      e.preventDefault();
      document.querySelector("#map-section").scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        map.setView([stop.lat, stop.lng], stop.country === "Australia" ? 8 : 5, { animate: true });
        const idx = TRIP.stops.findIndex(s => s.id === id);
        if (markers[idx]) markers[idx].openPopup();
      }, 520);
    });
  }

  function buildTimeline() {
    const container = document.getElementById("timeline-list");
    const today = new Date();
    const todayIso = today.toISOString().slice(0, 10);

    const entries = [
      ["27 Dec", "Köln → Istanbul", "TK1676 · 18:10–23:25", "Flight"],
      ["28 Dec", "Istanbul → Singapore", "TK54 · 01:50–17:40", "Flight"],
      ["28 Dec – 1 Jan", "Singapore", "Conrad Singapore Orchard · 4 nights", "Stay"],
      ["1 Jan", "Singapore → Perth", "SQ213 · 07:20–12:35 · The Melbourne Hotel", "Flight + Stay"],
      ["2 Jan", "Fremantle", "Garde Hotel / Warders Cottages", "Stay"],
      ["3–7 Jan", "Albany", "430 km from Perth/Fremantle · Quality Apartments Banksia Albany", "Road trip"],
      ["7–11 Jan", "Prevelly", "350 km · Margarets Beach Resort", "Road trip"],
      ["11 Jan", "Busselton", "60 km · Paradise Motel", "Road trip"],
      ["12 Jan", "Perth Airport", "220 km · Perth Airport Bed & Breakfast", "Road trip"],
      ["13–15 Jan", "Adelaide", "JQ857 · Vibe Hotel Adelaide", "Flight + Stay"],
      ["15 Jan", "Cape Jervis", "110 km · Cape Jervis Station Accommodation", "Road trip"],
      ["16 Jan", "Kangaroo Island → Victor Harbor", "Kangaroo Island day trip · 60 km to Victor Harbor · PanCo", "Day trip"],
      ["17–19 Jan", "Robe", "360 km · Whittle Home – New Tiny Home", "Road trip"],
      ["19–21 Jan", "Mount Gambier", "130 km · The Lodge by Abode Accommodations", "Road trip"],
      ["21–23 Jan", "Port Fairy", "160 km · Seacombe House Accommodation", "Road trip"],
      ["23–25 Jan", "Timboon / Twelve Apostles", "100 km · Timboon Tiny Homes · Great Ocean Road", "Road trip"],
      ["25–28 Jan", "Melbourne", "200 km · Vibe Hotel Melbourne Docklands", "Road trip"],
      ["28 Jan", "Melbourne → Singapore → Istanbul", "SQ248 · TK55", "Flights"],
      ["29 Jan – 1 Feb", "Istanbul", "3 nights · hotel still open", "Stay"],
      ["1 Feb", "Istanbul → Köln", "TK1671 · 09:05–10:30", "Flight"]
    ];

    container.innerHTML = entries.map((entry, i) => {
      const relevantStop = TRIP.stops[Math.min(i, TRIP.stops.length - 1)];
      const active = relevantStop && relevantStop.date === todayIso ? " active" : "";
      return `
        <article class="timeline-item${active}">
          <div class="timeline-date">${entry[0]}</div>
          <div class="timeline-body">
            <h3 class="timeline-title">${entry[1]}</h3>
            <p class="timeline-meta">${entry[2]}</p>
            <span class="timeline-tag">${entry[3]}</span>
          </div>
        </article>
      `;
    }).join("");
  }

  function buildStays() {
    const container = document.getElementById("stay-grid");
    const stays = TRIP.stops.filter(s => s.type === "hotel" && s.hotel);
    container.innerHTML = stays.map(stop => `
      <article class="stay-card">
        <div>
          <div class="stay-top">
            <h3 class="stay-place">${stop.place}</h3>
            <div class="stay-dates">${stop.dateLabel}</div>
          </div>
          <p class="stay-hotel">${stop.hotel}</p>
          <p class="stay-nights">${stop.nights || ""} night${stop.nights === 1 ? "" : "s"}</p>
        </div>
        <div>
          <a class="stay-link" href="${stop.hotelUrl}" target="_blank" rel="noopener">Hotel website</a>
          <br />
          <a class="stay-link" href="#map-section" data-stop-id="${stop.id}">Show on map</a>
        </div>
      </article>
    `).join("");
  }

  function buildStatus() {
    const el = document.getElementById("trip-status");
    const now = new Date();
    const start = new Date(TRIP.start);
    const end = new Date(TRIP.end);
    const oneDay = 86400000;

    if (now < start) {
      const days = Math.ceil((start - now) / oneDay);
      el.textContent = `${days} day${days === 1 ? "" : "s"} until departure`;
    } else if (now <= end) {
      const day = Math.floor((now - start) / oneDay) + 1;
      el.textContent = `Trip day ${day} of 37`;
    } else {
      el.textContent = "Journey complete · 37 days of memories";
    }
  }

  buildStatus();
  buildTimeline();
  buildStays();
  initMap();
})();
