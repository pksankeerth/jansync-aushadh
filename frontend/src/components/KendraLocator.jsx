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
import { useLanguage } from "../context/LanguageContext";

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
  const { t, format } = useLanguage();
  const [kendras, setKendras] = useState([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mapMode, setMapMode] = useState(true);
  const [_userLocation, setUserLocation] = useState(null);
  const [geoNotice, setGeoNotice] = useState({ key: "", vars: {} });

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);

  // Fetch initial kendras
  useEffect(() => {
    fetchKendras("Bengaluru");
  }, []);

  async function fetchKendras(searchTerm = "") {
    setLoading(true);
    setGeoNotice({ key: "", vars: {} });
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
        setGeoNotice({ key: "kendraNoResultsNotice", vars: {} });
      }
    } catch (err) {
      console.error("Kendra fetch error:", err);
      setGeoNotice({ key: "kendraConnectError", vars: {} });
    } finally {
      setLoading(false);
    }
  }

  async function locateNearMe() {
    if (!navigator.geolocation) {
      setGeoNotice({ key: "geoUnsupported", vars: {} });
      return;
    }

    setLoading(true);
    setGeoNotice({ key: "geoDetecting", vars: {} });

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
            setGeoNotice({ key: "geoFoundCount", vars: { count: json.kendras.length } });
          } else {
            // Fallback to Bengaluru if user is far from seeded coordinates
            setGeoNotice({ key: "geoFallbackNotice", vars: {} });
            fetchKendras("Bengaluru");
          }
        } catch (err) {
          console.error("Nearby kendras fetch error:", err);
          setGeoNotice({ key: "geoQueryFailed", vars: {} });
        } finally {
          setLoading(false);
        }
      },
      (err) => {
        console.warn("Geolocation denied or unavailable:", err.message);
        setGeoNotice({ key: "geoDenied", vars: {} });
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
              <a href="${gMapsUrl}" target="_blank" rel="noopener noreferrer" style="color: #87451f; font-weight: 700; text-decoration: underline; font-size: 12px;">${t.popupGoogleMaps} &rarr;</a>
              <a href="${osmUrl}" target="_blank" rel="noopener noreferrer" style="color: #4b5563; text-decoration: underline; font-size: 12px;">${t.popupOsm}</a>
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
  }, [mapMode, kendras, selectedIndex, t.popupGoogleMaps, t.popupOsm]);

  const resolvedNotice = geoNotice.key ? format(t[geoNotice.key], geoNotice.vars) : "";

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
            placeholder={t.kendraSearchPlaceholder}
            aria-label={t.kendraSearchAria}
          />
          <button type="submit" className="kendra-search-submit-btn" disabled={loading}>
            {loading ? t.searching : t.searchButton}
          </button>
        </form>

        <div className="kendra-actions-group">
          <button
            type="button"
            className="locate-me-btn"
            onClick={locateNearMe}
            disabled={loading}
            title={t.nearMeTitle}
          >
            <LocateFixed size={17} />
            <span>{t.nearMeBtn}</span>
          </button>

          <button
            type="button"
            className="secondary-button view-toggle-btn"
            onClick={() => setMapMode(!mapMode)}
          >
            <SlidersHorizontal size={16} />
            <span>{mapMode ? t.listViewBtn : t.mapViewBtn}</span>
          </button>
        </div>
      </div>

      {resolvedNotice && (
        <div className="kendra-notice-banner">
          <Compass size={16} />
          <span>{resolvedNotice}</span>
        </div>
      )}

      {/* Main Layout */}
      <div className={`kendra-layout ${!mapMode ? "list-only" : ""}`}>
        {/* Left List */}
        <section className="kendra-list-panel">
          <div className="kendra-list-header">
            <strong>{format(t.matchingKendras, { count: kendras.length })}</strong>
            <small>{t.sortedByDistance}</small>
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
                          {k.distanceDisplay} {t.awaySuffix}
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
                        {t.googleMapsDirections}
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="kendra-empty-state">
                <AlertCircle size={24} />
                <p>{t.kendraEmptyTitle}</p>
                <small>{t.kendraEmptyHint}</small>
              </div>
            )}
          </div>

          <div className="kendra-disclaimer">
            <ShieldAlert size={14} />
            <span>{t.kendraDisclaimer}</span>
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
