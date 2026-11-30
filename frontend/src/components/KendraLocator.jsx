import { useState, useEffect, useRef } from "react";
import {
  MapPin,
  Search,
  LocateFixed,
  SlidersHorizontal,
  Clock3,
  Phone,
  Navigation,
  ExternalLink,
  ShieldAlert,
  Compass,
  AlertCircle
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet default marker icon paths in bundled environments
const defaultMarkerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const activeMarkerIcon = L.icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function KendraLocator() {
  const [kendras, setKendras] = useState([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mapMode, setMapMode] = useState(true);
  const [_userLocation, setUserLocation] = useState(null);
  const [geoNotice, setGeoNotice] = useState("");

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);

  // Fetch initial kendras
  useEffect(() => {
    fetchKendras("Bengaluru");
  }, []);

  async function fetchKendras(searchTerm = "") {
    setLoading(true);
    setGeoNotice("");
    try {
      const url = searchTerm.trim()
        ? `${API}/api/kendras/search?q=${encodeURIComponent(searchTerm.trim())}`
        : `${API}/api/kendras/search`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.kendras && json.kendras.length > 0) {
        setKendras(json.kendras);
        setSelectedIndex(0);
      } else {
        setKendras([]);
        setGeoNotice("No Kendras found for this location or PIN code.");
      }
    } catch (err) {
      console.error("Kendra fetch error:", err);
      setGeoNotice("Could not connect to Kendra directory backend.");
    } finally {
      setLoading(false);
    }
  }

  async function locateNearMe() {
    if (!navigator.geolocation) {
      setGeoNotice("Geolocation is not supported by your browser.");
      return;
    }

    setLoading(true);
    setGeoNotice("Detecting your location...");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserLocation({ lat: latitude, lng: longitude });

        try {
          const res = await fetch(
            `${API}/api/kendras/nearby?lat=${latitude}&lng=${longitude}&radius=25000`
          );
          const json = await res.json();
          if (json.kendras && json.kendras.length > 0) {
            setKendras(json.kendras);
            setSelectedIndex(0);
            setGeoNotice(`Found ${json.kendras.length} Kendras within 25 km of your location.`);
          } else {
            // Fallback to Bengaluru if user is far from seeded coordinates
            setGeoNotice(
              "No sample Kendras nearby your detected coordinates. Displaying Bengaluru catalogue."
            );
            fetchKendras("Bengaluru");
          }
        } catch (err) {
          console.error("Nearby kendras fetch error:", err);
          setGeoNotice("Failed to query nearby Kendras.");
        } finally {
          setLoading(false);
        }
      },
      (err) => {
        console.warn("Geolocation denied or unavailable:", err.message);
        setGeoNotice("Location access denied or unavailable. You can search by PIN code or city.");
        setLoading(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }

  // Initialize and update Leaflet Map
  useEffect(() => {
    if (!mapMode || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [12.9716, 77.5946],
        zoom: 12,
        scrollWheelZoom: false
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Clear existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (kendras.length > 0) {
      const group = [];

      kendras.forEach((k, idx) => {
        const coords = k.location?.coordinates || [77.5946, 12.9716];
        const [lng, lat] = coords;
        const isSelected = idx === selectedIndex;

        const marker = L.marker([lat, lng], {
          icon: isSelected ? activeMarkerIcon : defaultMarkerIcon
        }).addTo(map);

        const gMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
        const osmUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

        marker.bindPopup(`
          <div style="font-family: inherit; font-size: 13px; min-width: 200px;">
            <strong style="color: #252b32; font-size: 14px; display: block; margin-bottom: 4px;">
              ${k.kendraName}
            </strong>
            <p style="margin: 0 0 6px; color: #555e67; font-size: 12px;">${k.address}, ${k.city} - ${k.pinCode}</p>
            ${k.phone ? `<p style="margin: 0 0 4px; color: #87451f; font-weight: 600;">📞 ${k.phone}</p>` : ""}
            <p style="margin: 0 0 8px; color: #737b84; font-size: 11px;">⏰ ${k.openingHours || "09:30 AM - 08:30 PM"}</p>
            <div style="display: flex; gap: 8px; margin-top: 8px;">
              <a href="${gMapsUrl}" target="_blank" rel="noopener noreferrer" style="color: #87451f; font-weight: 700; text-decoration: underline; font-size: 12px;">Google Maps &rarr;</a>
              <a href="${osmUrl}" target="_blank" rel="noopener noreferrer" style="color: #4b5563; text-decoration: underline; font-size: 12px;">OSM</a>
            </div>
          </div>
        `);

        marker.on("click", () => {
          setSelectedIndex(idx);
        });

        markersRef.current.push(marker);
        group.push([lat, lng]);
      });

      if (group.length > 0) {
        map.fitBounds(L.latLngBounds(group), { padding: [40, 40], maxZoom: 14 });
      }
    }
  }, [mapMode, kendras, selectedIndex]);


  return (
    <div className="kendra-locator-component">
      {/* Search Header */}
      <div className="kendra-search-bar">
        <form
          className="kendra-input-wrap"
          onSubmit={(e) => {
            e.preventDefault();
            fetchKendras(query);
          }}
        >
          <Search size={20} className="kendra-search-icon" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by city, area, or PIN code (e.g. Koramangala, 560034)..."
            aria-label="Kendra search query"
          />
          <button type="submit" className="kendra-search-submit-btn" disabled={loading}>
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        <div className="kendra-actions-group">
          <button
            type="button"
            className="locate-me-btn"
            onClick={locateNearMe}
            disabled={loading}
            title="Locate nearest Kendras using GPS"
          >
            <LocateFixed size={17} />
            <span>Near Me</span>
          </button>

          <button
            type="button"
            className="secondary-button view-toggle-btn"
            onClick={() => setMapMode(!mapMode)}
          >
            <SlidersHorizontal size={16} />
            <span>{mapMode ? "List View" : "Map View"}</span>
          </button>
        </div>
      </div>

      {geoNotice && (
        <div className="kendra-notice-banner">
          <Compass size={16} />
          <span>{geoNotice}</span>
        </div>
      )}

      {/* Main Layout */}
      <div className={`kendra-layout ${!mapMode ? "list-only" : ""}`}>
        {/* Left List */}
        <section className="kendra-list-panel">
          <div className="kendra-list-header">
            <strong>Matching Kendras ({kendras.length})</strong>
            <small>Sorted by distance / relevance</small>
          </div>

          <div className="kendra-items-scroll">
            {kendras.length > 0 ? (
              kendras.map((k, idx) => {
                const isSelected = idx === selectedIndex;
                const coords = k.location?.coordinates || [77.5946, 12.9716];
                const gMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${coords[1]},${coords[0]}`;

                return (
                  <article
                    key={k._id || idx}
                    className={`kendra-card ${isSelected ? "kendra-card--selected" : ""}`}
                    onClick={() => {
                      setSelectedIndex(idx);
                      if (mapInstanceRef.current && markersRef.current[idx]) {
                        markersRef.current[idx].openPopup();
                        mapInstanceRef.current.setView([coords[1], coords[0]], 14);
                      }
                    }}
                  >
                    <div className="kendra-card-top">
                      <div className="kendra-icon-box">
                        <MapPin size={20} />
                      </div>

                      <div className="kendra-card-title-group">
                        <h3>{k.kendraName}</h3>
                        <p className="kendra-address">{k.address}, {k.city} - {k.pinCode}</p>
                      </div>
                    </div>

                    <div className="kendra-card-meta">
                      {k.phone && (
                        <span>
                          <Phone size={13} />
                          {k.phone}
                        </span>
                      )}
                      <span>
                        <Clock3 size={13} />
                        {k.openingHours || "09:30 AM - 08:30 PM"}
                      </span>
                      {k.distanceDisplay && (
                        <span className="distance-badge">
                          <Navigation size={12} />
                          {k.distanceDisplay} away
                        </span>
                      )}
                    </div>

                    <div className="kendra-card-actions">
                      <a
                        href={gMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="directions-link"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Navigation size={13} />
                        Google Maps Directions
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="kendra-empty-state">
                <AlertCircle size={24} />
                <p>No Kendras found matching your query.</p>
                <small>Try searching for "Bengaluru", "560034", or click "Near Me".</small>
              </div>
            )}
          </div>

          <div className="kendra-disclaimer">
            <ShieldAlert size={14} />
            <span>
              Illustrative seed listings for MCA major project evaluation. Verified PMBJP Kendra
              records should be synchronized from official national portals.
            </span>
          </div>
        </section>

        {/* Right Map */}
        {mapMode && (
          <section className="kendra-map-container">
            <div ref={mapContainerRef} className="leaflet-map-host" />
          </section>
        )}
      </div>
    </div>
  );
}
