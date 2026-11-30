import { useState, useEffect, useRef } from "react";
import {
  HeartPulse,
  Pill,
  FileText,
  MapPin,
  Info,
  UserRound,
  Search,
  ArrowRight,
  ArrowLeft,
  Globe,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  X,
  CheckCircle2,
  AlertCircle,
  Clock3,
  AlertTriangle,
  Menu,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Shield
} from "lucide-react";

import "./App.css";
import PrescriptionScanner from "./components/PrescriptionScanner";
import KendraLocator from "./components/KendraLocator";
import AuthModal from "./components/AuthModal";
import AdminCatalog from "./components/AdminCatalog";
import CapsuleLoader from "./components/CapsuleLoader";
import MedicineSearchBar from "./components/MedicineSearchBar";
import { useSearchParams } from "./hooks/useSearchParams";
import { translations } from "./i18n/translations";
import { speakMedicineExplanation, stopSpeaking } from "./utils/speechHelper";
import { saveOfflineComparison, getOfflineComparison } from "./utils/offlineStorage";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const popular = [
  "Crocin",
  "Amlodipine",
  "Metformin",
  "Atorvastatin",
];

function Brand({ subtitle }) {
  return (
    <span className="brand">
      <span className="brand-mark">
        <HeartPulse size={27} />
      </span>

      <span className="brand-copy">
        <strong>JanSync Aushadh</strong>
        <small>{subtitle || "Affordable Medicines. Healthier Lives."}</small>
      </span>
    </span>
  );
}

function Tile({ children, tone = "green" }) {
  return (
    <span className={`icon-tile tone-${tone}`}>
      {children}
    </span>
  );
}

export default function App() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState(() => {
    if (typeof window !== "undefined") {
      if (
        window.location.pathname.startsWith("/medicines") ||
        new URLSearchParams(window.location.search).get("q")
      ) {
        return "search";
      }
    }
    return "home";
  });

  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(() => Boolean(searchParams.get("q") && searchParams.get("q").trim().length >= 2));
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [picked, setPicked] = useState(null);

  const [language, setLanguage] = useState("English");
  const [languageOpen, setLanguageOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scannedPrescriptionItems, setScannedPrescriptionItems] = useState([]);
  const [activeDirectoryTab, setActiveDirectoryTab] = useState("generic");

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("jansync_user"));
    } catch {
      return null;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Keep a reference to the active search AbortController
  const activeSearchControllerRef = useRef(null);

  const t = translations[language] || translations["English"];

  // Sync the Medicines page via searchParams (?q=) inside a useEffect
  useEffect(() => {
    const qParam = (searchParams.get("q") || "").trim();

    if (qParam.length >= 2) {
      setQuery(qParam);
      setView("search");
      if (activeSearchControllerRef.current) {
        activeSearchControllerRef.current.abort();
      }
      const controller = new AbortController();
      activeSearchControllerRef.current = controller;
      executeSearch(qParam, controller);
      return () => {
        controller.abort();
      };
    } else {
      // If searchParams ?q= is empty or missing (e.g. clicking Medicines in the navbar or clearing input):
      // immediately abort any running search, force loading = false, reset query, clear data, error, and set hasSearched = false
      if (activeSearchControllerRef.current) {
        activeSearchControllerRef.current.abort();
        activeSearchControllerRef.current = null;
      }
      setLoading(false);
      setQuery("");
      setData(null);
      setError("");
      setHasSearched(false);
      setActiveDirectoryTab("generic");
    }
  }, [searchParams]);

  // Get the branded medicine from the comparison response first.
  const branded =
    comparisonData?.brandedMedicine ||
    data?.brandedMedicine ||
    data?.branded ||
    null;

  // Use alternatives returned by the matching API.
  const alternatives = (
    comparisonData?.alternatives ||
    data?.alternatives ||
    []
  ).map((item) =>
    item.medicine ? item : { medicine: item }
  );

  function go(next) {
    if (next === "home") {
      if (activeSearchControllerRef.current) {
        activeSearchControllerRef.current.abort();
        activeSearchControllerRef.current = null;
      }
      setLoading(false);
      setSearchParams({}, { replace: true });
    }
    setView(next);
    setMenuOpen(false);
    setError("");
  }

  async function executeSearch(name, controller) {
    setLoading(true);
    setError("");
    setHasSearched(true);
    setActiveDirectoryTab("generic");

    try {
      const response = await fetch(
        `${API}/api/medicines/search?q=${encodeURIComponent(name)}`,
        { signal: controller.signal }
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          json.message || "Medicine search failed."
        );
      }

      if (!controller.signal.aborted) {
        setData(json);
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error("Medicine search error:", err);
        setError(
          err.message || "Could not connect to the backend."
        );
      }
    } finally {
      // If this controller is still the active search (not superseded by a newer query)
      if (activeSearchControllerRef.current === controller || !activeSearchControllerRef.current) {
        setLoading(false);
      }
    }
  }

  function navigateSearch(term) {
    const name = (term || "").trim();
    if (!name) return;
    setQuery(name);
    setView("search");
    if (searchParams.get("q") === name) {
      if (activeSearchControllerRef.current) {
        activeSearchControllerRef.current.abort();
      }
      const controller = new AbortController();
      activeSearchControllerRef.current = controller;
      executeSearch(name, controller);
    } else {
      setSearchParams({ q: name });
    }
  }

  function handleNavMedicines() {
    if (activeSearchControllerRef.current) {
      activeSearchControllerRef.current.abort();
      activeSearchControllerRef.current = null;
    }
    setLoading(false);
    setQuery("");
    setData(null);
    setHasSearched(false);
    setError("");
    setActiveDirectoryTab("generic");
    setSearchParams({}, { replace: true });
    go("search");
  }

  function handleClearSearch() {
    if (activeSearchControllerRef.current) {
      activeSearchControllerRef.current.abort();
      activeSearchControllerRef.current = null;
    }
    setLoading(false);
    setQuery("");
    setData(null);
    setHasSearched(false);
    setError("");
    setActiveDirectoryTab("generic");
    setSearchParams({}, { replace: true });
  }

  async function searchMedicine(term = query) {
    const name = term.trim();
    if (!name || name.length < 2) {
      setError("Enter at least 2 characters to search.");
      return;
    }
    navigateSearch(name);
  }

  async function openAlternatives(brandName) {
    if (!brandName) {
      setError("The selected medicine has no brand name.");
      return;
    }

    setLoading(true);
    setError("");
    setComparisonData(null);

    try {
      const response = await fetch(
        `${API}/api/medicines/alternatives/${encodeURIComponent(
          brandName
        )}`
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          json.message || "Unable to find potential alternatives."
        );
      }

      if (!json.brandedMedicine) {
        throw new Error("Branded medicine not found in the database.");
      }

      // Save comparison to IndexedDB for offline resilience
      saveOfflineComparison(brandName, json);

      setComparisonData(json);
      setPicked(null);
      setView("comparison");
    } catch (err) {
      console.warn("Alternative matching error, checking IndexedDB:", err);
      // Fallback to offline IndexedDB
      const cached = await getOfflineComparison(brandName);
      if (cached && cached.data) {
        setComparisonData({
          ...cached.data,
          cachedOfflineNotice: cached.cachedAt
        });
        setPicked(null);
        setView("comparison");
      } else {
        setError(
          err.message || "Could not retrieve medicine alternatives."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  const current =
    picked ||
    alternatives[0]?.medicine ||
    null;

  const composition = (medicine) =>
    (medicine?.composition || [])
      .map((item) => `${item.saltName} ${item.strength}`)
      .join(", ") || "Not available";

  return (
    <div className="app-shell">
      {/* HEADER */}
      <header className="site-header">
        <div className="header-inner">
          <button
            className="brand-button"
            onClick={() => go("home")}
            aria-label="Home"
          >
            <Brand subtitle={t.brandSubtitle} />
          </button>

          <nav
            className={`desktop-nav ${
              menuOpen ? "nav-open" : ""
            }`}
          >
            <button
              className={
                ["search", "comparison"].includes(view)
                  ? "nav-link active"
                  : "nav-link"
              }
              onClick={handleNavMedicines}
            >
              <Pill size={17} />
              {t.navMedicines}
            </button>

            <button
              className={
                view === "prescription"
                  ? "nav-link active"
                  : "nav-link"
              }
              onClick={() => go("prescription")}
            >
              <FileText size={17} />
              {t.navPrescription}
            </button>

            <button
              className={
                view === "kendras"
                  ? "nav-link active"
                  : "nav-link"
              }
              onClick={() => go("kendras")}
            >
              <MapPin size={18} />
              {t.navKendras}
            </button>

            {currentUser?.role === "ADMIN" && (
              <button
                className={
                  view === "admin"
                    ? "nav-link active"
                    : "nav-link"
                }
                onClick={() => go("admin")}
              >
                <Shield size={17} />
                {t.navAdmin}
              </button>
            )}

            <button
              className="nav-link"
              onClick={() =>
                document
                  .getElementById("about")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Info size={17} />
              {t.navAbout}
            </button>
          </nav>

          <div className="header-actions">
            <div className="language-wrap">
              <button
                className="language-button"
                onClick={() =>
                  setLanguageOpen(!languageOpen)
                }
              >
                <Globe size={16} />
                <span>{language}</span>
                <ChevronDown size={14} />
              </button>

              {languageOpen && (
                <div className="language-menu">
                  {[
                    "English",
                    "हिन्दी",
                    "ಕನ್ನಡ",
                    "తెలుగు"
                  ].map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setLanguage(item);
                        setLanguageOpen(false);
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {currentUser ? (
              <div className="user-profile-menu">
                <span className="user-name-tag">
                  <UserRound size={15} />
                  {currentUser.name.split(" ")[0]}
                  {currentUser.role === "ADMIN" && (
                    <span className="admin-chip">Admin</span>
                  )}
                </span>
                <button
                  type="button"
                  className="logout-button"
                  onClick={() => {
                    localStorage.removeItem("jansync_token");
                    localStorage.removeItem("jansync_user");
                    setCurrentUser(null);
                    if (view === "admin") setView("home");
                  }}
                >
                  {t.navLogout}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="login-button"
                onClick={() => setAuthModalOpen(true)}
              >
                <UserRound size={17} />
                {t.navLogin}
              </button>
            )}

            <button
              className="mobile-menu-button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      {/* HOME PAGE */}
      {view === "home" && (
        <main className="home-page">
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                Affordable medicine information for everyone
              </div>

              <h1>
                Same care.
                <br />
                <em>More possibilities.</em>
              </h1>

              <p className="hero-description">
                Finding affordable medicines shouldn’t be
                complicated. Explore branded medicine
                information, compare potential lower-cost
                alternatives, and discover Jan Aushadhi
                Kendras — all in one place.
              </p>

              <MedicineSearchBar
                value={query}
                onChange={setQuery}
                onSearch={(term) => navigateSearch(term)}
                onClear={handleClearSearch}
                placeholder="Enter a medicine name (e.g. Crocin, Amlodipine…)"
                ariaLabel="Medicine name"
                disabled={loading}
              />

              <div className="popular-searches">
                <span>Popular searches:</span>

                {popular.map((medicine) => (
                  <button
                    type="button"
                    key={medicine}
                    onClick={() => {
                      navigateSearch(medicine);
                    }}
                  >
                    {medicine}
                  </button>
                ))}
              </div>

              {error && (
                <p className="inline-error">
                  <AlertTriangle size={16} />
                  {error}
                </p>
              )}
            </div>

            <div
              className="hero-visual"
              aria-label="Medicine products photograph"
            >
              <div
                className="hero-photo"
                role="img"
                aria-label="Medicine bottles, tablets and green leaves"
              />

              <div className="verified-float">
                <ShieldCheck size={24} />
                <span>
                  Medicine information
                  <br />
                  <strong>review the listed sources</strong>
                </span>
              </div>
            </div>
          </section>

          <section
            className="benefit-strip"
            aria-label="Platform highlights"
          >
            <article className="benefit-item">
              <Tile tone="brown">
                <Pill size={21} />
              </Tile>
              <div>
                <strong>Medicine information</strong>
                <p>
                  Explore available brand, composition and
                  strength details.
                </p>
              </div>
            </article>

            <article className="benefit-item">
              <Tile tone="brown">
                <span className="rupee-mark">₹</span>
              </Tile>
              <div>
                <strong>Price transparency</strong>
                <p>
                  Compare listed prices when suitable data
                  is available.
                </p>
              </div>
            </article>

            <article className="benefit-item">
              <Tile tone="brown">
                <MapPin size={21} />
              </Tile>
              <div>
                <strong>Kendra discovery</strong>
                <p>
                  Explore Jan Aushadhi store information.
                </p>
              </div>
            </article>
          </section>

          <section
            className="content-section story-section"
            id="about"
          >
            <div className="section-heading">
              <span className="section-kicker">
                WHY JANSYNC AUSHADH?
              </span>

              <h2>
                Making medicine information easier to understand.
              </h2>

              <p>
                Brand names, generic names, prices and store
                information can be confusing. JanSync Aushadh
                brings useful details together so people can
                explore options and have more informed
                conversations with a qualified healthcare
                professional.
              </p>
            </div>

            <div className="story-grid">
              <article className="story-card">
                <span className="story-icon">
                  <Pill size={23} />
                </span>
                <h3>Confusing medicine names</h3>
                <p>
                  Review available compositions, strengths
                  and dosage forms in one place.
                </p>
              </article>

              <article className="story-card">
                <span className="story-icon">
                  <span className="rupee-mark">₹</span>
                </span>
                <h3>Understanding medicine costs</h3>
                <p>
                  Compare listed prices and pack sizes to
                  understand what is being compared.
                </p>
              </article>

              <article className="story-card">
                <span className="story-icon">
                  <MapPin size={23} />
                </span>
                <h3>Finding affordable sources</h3>
                <p>
                  Explore Jan Aushadhi Kendra information
                  and location details where available.
                </p>
              </article>
            </div>
          </section>

          <section
            className="content-section features-section"
            id="features"
          >
            <div className="section-heading">
              <span className="section-kicker">
                EXPLORE THE PLATFORM
              </span>
              <h2>Four tools. One simpler experience.</h2>
              <p>
                Start with the information you need and
                explore at your own pace.
              </p>
            </div>

            <div className="feature-grid">
              <button
                className="feature-card"
                onClick={() => go("search")}
              >
                <Tile tone="brown">
                  <Pill size={24} />
                </Tile>
                <h3>Search medicines</h3>
                <p>
                  Find brand records and review potential
                  generic candidates in the available database.
                </p>
                <span className="feature-link">
                  Search medicines <ArrowRight size={16} />
                </span>
              </button>

              <button
                className="feature-card"
                onClick={() => go("search")}
              >
                <Tile tone="brown">
                  <SlidersHorizontal size={24} />
                </Tile>
                <h3>Compare medicines</h3>
                <p>
                  Review composition, strength, dosage form,
                  pack size and listed prices side by side.
                </p>
                <span className="feature-link">
                  Explore comparisons <ArrowRight size={16} />
                </span>
              </button>

              <button
                className="feature-card"
                onClick={() => go("prescription")}
              >
                <Tile tone="brown">
                  <FileText size={24} />
                </Tile>
                <h3>Prescription assistance</h3>
                <p>
                  Upload an image or PDF. This version previews
                  the file; OCR extraction is not connected yet.
                </p>
                <span className="feature-link">
                  Open prescription tool <ArrowRight size={16} />
                </span>
              </button>

              <button
                className="feature-card"
                onClick={() => go("kendras")}
              >
                <Tile tone="brown">
                  <MapPin size={24} />
                </Tile>
                <h3>Find Jan Aushadhi Kendras</h3>
                <p>
                  Explore store information. Current locations
                  are illustrative samples, not verified live
                  listings.
                </p>
                <span className="feature-link">
                  Explore Kendras <ArrowRight size={16} />
                </span>
              </button>
            </div>
          </section>

          <section className="how-section how-section-expanded">
            <div className="how-intro">
              <span className="section-kicker">HOW IT WORKS</span>
              <h2>From searching to understanding.</h2>
              <p>
                Three simple steps to explore the information
                available on the platform.
              </p>
            </div>

            <div className="how-step">
              <span className="step-number brown-number">1</span>
              <div>
                <strong>Search</strong>
                <small>
                  Enter a medicine name or open a platform tool.
                </small>
              </div>
            </div>

            <ChevronRight className="step-chevron" />

            <div className="how-step">
              <span className="step-number brown-number">2</span>
              <div>
                <strong>Review</strong>
                <small>
                  Check available product details and source
                  information.
                </small>
              </div>
            </div>

            <ChevronRight className="step-chevron" />

            <div className="how-step">
              <span className="step-number brown-number">3</span>
              <div>
                <strong>Explore options</strong>
                <small>
                  Compare details and explore Kendra information.
                </small>
              </div>
            </div>
          </section>

          <section className="content-section trust-section">
            <div className="section-heading">
              <span className="section-kicker">
                TRANSPARENCY MATTERS
              </span>
              <h2>
                Information to explore. Decisions to make carefully.
              </h2>
              <p>
                JanSync Aushadh is an informational platform,
                not a substitute for professional medical advice.
              </p>
            </div>

            <div className="trust-grid">
              <article>
                <ShieldCheck size={23} />
                <div>
                  <h3>Know the source</h3>
                  <p>
                    Source details should be shown with records
                    wherever available.
                  </p>
                </div>
              </article>

              <article>
                <CheckCircle2 size={23} />
                <div>
                  <h3>Compare like for like</h3>
                  <p>
                    Price differences are meaningful only when
                    strength, pack size and quantity are comparable.
                  </p>
                </div>
              </article>

              <article>
                <AlertTriangle size={23} />
                <div>
                  <h3>Use medicine information responsibly</h3>
                  <p>
                    A database match does not prove clinical
                    equivalence. Ask a qualified healthcare
                    professional before changing medication.
                  </p>
                </div>
              </article>
            </div>
          </section>

          <section className="cta-section">
            <div>
              <span className="section-kicker">GET STARTED</span>
              <h2>Start exploring your medicine options.</h2>
              <p>
                Search medicine information, compare available
                details and explore Jan Aushadhi Kendra information
                in one place.
              </p>
            </div>

            <div className="cta-actions">
              <button
                className="primary-button"
                onClick={() => go("search")}
              >
                Search medicines <ArrowRight size={17} />
              </button>

              <button
                className="secondary-button"
                onClick={() => go("kendras")}
              >
                Find Kendras
              </button>
            </div>
          </section>

          <footer className="site-footer site-footer-expanded">
            <button
              className="brand-button footer-brand"
              onClick={() => go("home")}
              aria-label="Back to home"
            >
              <Brand />
            </button>

            <p>
              Medicine information for more informed conversations.
            </p>

            <div className="footer-links">
              <button
                onClick={() =>
                  document
                    .getElementById("about")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                About
              </button>

              <button
                onClick={() =>
                  document
                    .getElementById("features")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Features
              </button>

              <button
                onClick={() =>
                  alert(
                    "Source details should be displayed with medicine records when available."
                  )
                }
              >
                Data sources
              </button>

              <button
                onClick={() =>
                  alert(
                    "Add your privacy policy before deploying this project."
                  )
                }
              >
                Privacy
              </button>
            </div>

            <small className="footer-disclaimer">
              Informational use only. This platform does not
              recommend starting, stopping or changing prescribed
              medication.
            </small>
          </footer>
        </main>
      )}

      {/* MEDICINES PAGE — FIXED */}
      {view === "search" && (
        <main className="page-content">
          {scannedPrescriptionItems.length > 0 && (
            <div className="scanned-prescription-nav-banner">
              <button
                type="button"
                className="back-to-prescription-action-btn"
                onClick={() => go("prescription")}
              >
                <ArrowLeft size={16} />
                ← Back to Scanned Prescription ({scannedPrescriptionItems.length} {scannedPrescriptionItems.length === 1 ? "item" : "items"})
              </button>
              <span className="scanned-prescription-nav-info">
                Prescription photo preserved • Check all medicines one by one
              </span>
            </div>
          )}

          <div className="page-heading-row">
            <div>
              <span className="eyebrow">MEDICINE DIRECTORY</span>
              <h1 className="page-title">Find your medicine</h1>
              <p>
                Search medicine names and explore the available
                product information.
              </p>
            </div>
          </div>

          <MedicineSearchBar
            value={query}
            onChange={setQuery}
            onSearch={(term) => {
              navigateSearch(term);
            }}
            onClear={handleClearSearch}
            placeholder="Enter a medicine name..."
            ariaLabel="Search medicines"
            disabled={loading}
          />

          {error && (
            <p className="inline-error">
              <AlertTriangle size={16} />
              {error}
            </p>
          )}

          {loading && (
            <CapsuleLoader
              label="Searching the medicine database..."
              sublabel="Matching salts and PMBJP generics"
            />
          )}

          {!hasSearched && !loading && !error && (
            <section className="content-section">
              <h2>Start your search</h2>
              <p>
                Enter a medicine name above to see matching
                branded and generic medicine records from the
                available database.
              </p>

              <div className="popular-searches">
                <span>Try searching:</span>

                {popular.map((medicine) => (
                  <button
                    type="button"
                    key={medicine}
                    onClick={() => {
                      navigateSearch(medicine);
                    }}
                  >
                    {medicine}
                  </button>
                ))}
              </div>
            </section>
          )}

          {!loading && data && hasSearched && (() => {
            const searchIntent = data.searchIntent || "brand";
            const brandedList = data.results?.brandedMedicines || data.brandedMedicines || [];
            const genericList = data.results?.genericMedicines || data.genericMedicines || [];

            const renderBrandedGrid = () => (
              brandedList.length > 0 ? (
                <div className="medicine-results-grid">
                  {brandedList.map((medicine) => (
                    <article
                      className="medicine-result-card"
                      key={medicine._id || medicine.brandName}
                    >
                      <div className="medicine-result-header">
                        <div className="medicine-result-icon">
                          <Pill size={22} />
                        </div>

                        <span className="medicine-result-label">
                          Branded medicine
                        </span>
                      </div>

                      <h3>{medicine.brandName}</h3>

                      <p className="medicine-manufacturer">
                        {medicine.manufacturer || "Manufacturer not available"}
                      </p>

                      <div className="medicine-result-price">
                        {medicine.mrp != null
                          ? `₹${Number(medicine.mrp).toFixed(2)}`
                          : "Price unavailable"}
                        <span>Listed MRP</span>
                      </div>

                      {/* PMBJP Match Telemetry Preview Pill */}
                      {medicine.exactGenericMatchCount > 0 && medicine.bestGenericPreview ? (
                        <div className="generic-match-preview-pill">
                          <CheckCircle2 size={14} />
                          <span>
                            {medicine.exactGenericMatchCount} Exact PMBJP {medicine.exactGenericMatchCount === 1 ? "Match" : "Matches"} • Save up to {medicine.bestGenericPreview.savingsPercent}% (₹{Number(medicine.bestGenericPreview.price).toFixed(2)})
                          </span>
                        </div>
                      ) : (
                        <div className="generic-match-neutral-pill">
                          <AlertCircle size={14} />
                          <span>No PMBJP Generic Listed</span>
                        </div>
                      )}

                      <div className="medicine-result-details">
                        <div>
                          <span>Composition</span>
                          <strong>{composition(medicine)}</strong>
                        </div>

                        <div>
                          <span>Dosage form</span>
                          <strong>{medicine.dosageForm || "Not available"}</strong>
                        </div>

                        <div>
                          <span>Pack size</span>
                          <strong>{medicine.packSize || "Not available"}</strong>
                        </div>
                      </div>

                      {medicine.exactGenericMatchCount > 0 ? (
                        <button
                          type="button"
                          className="alternatives-button primary-brown-btn"
                          disabled={loading}
                          onClick={() => openAlternatives(medicine.brandName)}
                        >
                          Compare Generic Substitute →
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="alternatives-button muted-details-btn"
                          disabled={loading}
                          onClick={() => openAlternatives(medicine.brandName)}
                        >
                          View Composition Details
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="no-results-banner">
                  <Info size={18} />
                  <span>No branded medicines found matching "{data.searchTerm || query}".</span>
                </div>
              )
            );

            const renderGenericGrid = () => (
              genericList.length > 0 ? (
                <div className="medicine-results-grid">
                  {genericList.map((medicine) => (
                    <article
                      className="medicine-result-card medicine-result-card--generic"
                      key={medicine._id || medicine.medicineName}
                    >
                      <div className="medicine-result-header">
                        <div className="medicine-result-icon generic-icon">
                          <Pill size={22} />
                        </div>

                        <span className="medicine-result-label generic-label">
                          Jan Aushadhi / Generic
                        </span>

                        {medicine.pmBjpCode && (
                          <span className="medicine-result-tag">
                            Code: {medicine.pmBjpCode}
                          </span>
                        )}
                      </div>

                      <h3>{medicine.medicineName}</h3>

                      <p className="medicine-manufacturer">
                        {medicine.manufacturer ||
                          "Pradhan Mantri Bhartiya Janaushadhi Pariyojana"}
                      </p>

                      <div className="medicine-result-price generic-price">
                        {medicine.price != null
                          ? `₹${Number(medicine.price).toFixed(2)}`
                          : "Price unavailable"}
                        <span>Jan Aushadhi Maximum Price</span>
                      </div>

                      <div className="medicine-result-details">
                        <div>
                          <span>Composition</span>
                          <strong>{composition(medicine)}</strong>
                        </div>

                        <div>
                          <span>Dosage form</span>
                          <strong>{medicine.dosageForm || "Not available"}</strong>
                        </div>

                        <div>
                          <span>Pack size</span>
                          <strong>{medicine.packSize || "Not available"}</strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="alternatives-button generic-action-button"
                        onClick={() => {
                          setSelectedKendra(0);
                          go("kendras");
                        }}
                      >
                        <MapPin size={16} />
                        Find Jan Aushadhi Kendras
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="no-results-banner">
                  <Info size={18} />
                  <span>No generic medicines found matching "{data.searchTerm || query}".</span>
                </div>
              )
            );

            return (
              <section className="search-results">
                <div className="search-results-summary">
                  <h2>Search results</h2>
                  <p>
                    Found matches for:{" "}
                    <strong>{data.searchTerm || query}</strong>
                  </p>
                </div>

                {searchIntent === "brand" ? (
                  <>
                    <div className="search-section-header">
                      <h3>
                        Branded medicines
                        <span className="results-count-pill">
                          {brandedList.length}
                        </span>
                      </h3>
                    </div>

                    {renderBrandedGrid()}
                  </>
                ) : (
                  <>
                    {/* Generic Search Intent: Render Segmented Pill Toggle if overlapping Retail Brands exist */}
                    {brandedList.length > 0 ? (
                      <div className="search-section-header directory-toggle-header">
                        <div className="segmented-pill-toggle" role="tablist">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={activeDirectoryTab === "generic"}
                            className={`segmented-pill-btn ${activeDirectoryTab === "generic" ? "active" : ""}`}
                            onClick={() => setActiveDirectoryTab("generic")}
                          >
                            Jan Aushadhi Generics ({genericList.length})
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={activeDirectoryTab === "brand"}
                            className={`segmented-pill-btn ${activeDirectoryTab === "brand" ? "active" : ""}`}
                            onClick={() => setActiveDirectoryTab("brand")}
                          >
                            Retail Brands ({brandedList.length})
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="search-section-header">
                        <h3>
                          Generic medicines (Jan Aushadhi)
                          <span className="results-count-pill">
                            {genericList.length}
                          </span>
                        </h3>
                      </div>
                    )}

                    {/* Single Visible Grid: In-place switch */}
                    {activeDirectoryTab === "brand" && brandedList.length > 0
                      ? renderBrandedGrid()
                      : renderGenericGrid()}
                  </>
                )}

                <p className="safety-note">
                  <ShieldCheck size={16} />
                  A database composition match does not establish clinical
                  equivalence or therapeutic interchangeability. Always verify
                  with a qualified healthcare professional before substituting medication.
                </p>
              </section>
            );
          })()}
        </main>
      )}

      {/* COMPARISON PAGE */}
      {view === "comparison" && (
        <main className="page-content">
          <div className="comparison-nav-bar">
            <button
              className="back-link"
              onClick={() => go("search")}
            >
              ← Back to results
            </button>
            {scannedPrescriptionItems.length > 0 && (
              <button
                type="button"
                className="back-to-prescription-action-btn"
                onClick={() => go("prescription")}
              >
                <ArrowLeft size={16} />
                ← Back to Scanned Prescription ({scannedPrescriptionItems.length} {scannedPrescriptionItems.length === 1 ? "item" : "items"})
              </button>
            )}
          </div>

           <div className="page-heading-row">
            <div>
              <span className="eyebrow">PRODUCT DETAILS</span>
              <h1 className="page-title">Compare medicines</h1>
              <p>
                Review product details and price information
                side by side.
              </p>
            </div>
          </div>

          {loading && (
            <CapsuleLoader
              label="Comparing bioequivalent PMBJP substitutes..."
              sublabel="Verifying compositions and prices"
            />
          )}

          {comparisonData?.cachedOfflineNotice && (
            <div className="offline-cached-banner">
              <Clock3 size={15} />
              <span>
                {t.offlineCachedBadge} ({comparisonData.cachedOfflineNotice})
              </span>
            </div>
          )}

          <div className="comparison-tools-bar">
            <button
              type="button"
              className="speech-tool-btn"
              onClick={() => {
                const generic = alternatives[0]?.medicine;
                speakMedicineExplanation({
                  brandName: branded?.brandName || "",
                  genericName: generic?.medicineName || "",
                  saltName: branded?.composition?.[0]?.saltName || "",
                  strength: branded?.composition?.[0]?.strength || "",
                  mrp: branded?.mrp,
                  price: generic?.price,
                  lang: language
                });
              }}
            >
              <Volume2 size={16} />
              <span>{t.speechListen}</span>
            </button>
            <button
              type="button"
              className="speech-stop-btn"
              onClick={() => stopSpeaking()}
            >
              <VolumeX size={15} />
              <span>{t.speechStop}</span>
            </button>
          </div>

          <div className="comparison-cards">
  {/* Branded medicine */}
  <article className="compare-product">
    <div className="compare-product-top">
      <div className="medicine-art">
        <Pill size={28} />
      </div>

      <div>
        <span className="tag tag-brown">
          Branded medicine
        </span>

        <h2>
          {branded?.brandName || "Medicine not available"}
        </h2>

        <p>
          {branded?.manufacturer || "Manufacturer not available"}
        </p>
      </div>
    </div>

    <strong className="large-price">
      ₹{branded?.mrp ?? "—"}
    </strong>

    <small>
      Pack size: {branded?.packSize || "Not available"}
    </small>

    <p>
      Composition: {composition(branded)}
    </p>

    <p>
      Dosage form: {branded?.dosageForm || "Not available"}
    </p>
  </article>

  {/* Potential generic alternatives */}
  {alternatives.length > 0 ? (
    alternatives.map((item, index) => {
      const medicine = item.medicine;
      const comparison = item.comparison;

      return (
        <article
          className="compare-product compare-generic"
          key={medicine._id || index}
        >
          <div className="compare-product-top">
            <div className="medicine-art generic-art">
              <Pill size={28} />
            </div>

            <div>
              <span className="tag tag-green">
                Potential generic candidate
              </span>

              <h2>
                {medicine.medicineName || "Generic medicine"}
              </h2>

              <p>
                {medicine.manufacturer ||
                  "Manufacturer not available"}
              </p>
            </div>
          </div>

          <strong className="large-price">
            ₹{medicine.price ?? "—"}
          </strong>

          <small>
            Pack size: {medicine.packSize || "Not available"}
          </small>

          <p>
            Composition: {composition(medicine)}
          </p>

          <p>
            Dosage form: {medicine.dosageForm || "Not available"}
          </p>

          {item.packSizeComparable && comparison ? (
            <div className="savings-panel">
              <div>
                <strong>Price comparison</strong>

                <p>
                  Branded price: ₹{branded?.mrp ?? "—"}
                </p>

                <p>
                  Generic price: ₹{medicine.price ?? "—"}
                </p>

                <p>
                  Potential difference: ₹
                  {(
                    Number(branded.mrp) -
                    Number(medicine.price)
                  ).toFixed(2)}
                </p>
              </div>
            </div>
          ) : (
            <p className="info-message">
              A reliable price comparison is unavailable
              because comparable pack-size information is
              missing or does not match.
            </p>
          )}

          <p className="safety-note">
            {item.notice ||
              "This is a preliminary database match, not confirmation of clinical interchangeability."}
          </p>
        </article>
      );
    })
  ) : (
    <div className="empty-copy">
      <Pill size={28} />

      <h3>No potential alternatives found</h3>

      <p>
        The current database did not return any matching
        generic candidates for this branded medicine.
      </p>
    </div>
  )}
</div>
        <section className="comparison-table-wrap">
  <h2>Branded medicine information</h2>

  <table className="comparison-table">
    <tbody>
      <tr>
        <th>Medicine name</th>
        <td>
          {branded?.brandName || "Not available"}
        </td>
      </tr>

      <tr>
        <th>Active ingredients</th>
        <td>{composition(branded)}</td>
      </tr>

      <tr>
        <th>Dosage form</th>
        <td>
          {branded?.dosageForm || "Not available"}
        </td>
      </tr>

      <tr>
        <th>Pack size</th>
        <td>
          {branded?.packSize || "Not available"}
        </td>
      </tr>

      <tr>
        <th>Manufacturer</th>
        <td>
          {branded?.manufacturer || "Not available"}
        </td>
      </tr>

      <tr>
        <th>Listed MRP</th>
        <td>₹{branded?.mrp ?? "Not available"}</td>
      </tr>
    </tbody>
  </table>
</section>

          <div className="savings-panel">
            <Tile>
              <ShieldCheck size={23} />
            </Tile>

            <div>
              <strong>Potential price difference</strong>
              <p>
                Compare prices only when pack sizes and quantities
                are equivalent.
              </p>
            </div>

            <div className="savings-amount">
              {branded?.mrp != null && current?.price != null
                ? `₹${Math.max(0, branded.mrp - current.price)}`
                : "—"}
              <small>potential difference</small>
            </div>
          </div>

          <p className="safety-note">
            <ShieldCheck size={17} />
            This comparison does not establish clinical
            equivalence. Do not change prescribed medication
            based on this page alone.
          </p>
        </main>
      )}

      {/* PRESCRIPTION PAGE — Permanently mounted to persist scanned image, cards and crop region across tab switches */}
      <main
        className="page-content"
        style={{ display: view === "prescription" ? "block" : "none" }}
      >
        <div className="page-heading-row">
          <div>
            <span className="eyebrow">PRESCRIPTION SUPPORT (JANSYNC-VISION)</span>
            <h1 className="page-title">Scan prescription</h1>
            <p>
              Scan prescription image using client-side OCR, review and confirm detected medicines, then search for potential generic alternatives.
            </p>
          </div>
        </div>

        <PrescriptionScanner
          onSelectMedicine={(medicineName) => {
            searchMedicine(medicineName);
          }}
          onScannedItemsChange={(items) => {
            setScannedPrescriptionItems(items);
          }}
        />
      </main>

      {/* KENDRA LOCATOR PAGE */}
      {view === "kendras" && (
        <main className="page-content">
          <div className="page-heading-row">
            <div>
              <span className="eyebrow">STORE LOCATOR (JANSYNC-GEO)</span>
              <h1 className="page-title">
                Find Jan Aushadhi Kendras
              </h1>
              <p>
                Explore nearby Jan Aushadhi Kendras using interactive OpenStreetMap maps, PIN code lookup, and route directions.
              </p>
            </div>
          </div>

          <KendraLocator />
        </main>
      )}

      {/* ADMIN CATALOGUE MANAGEMENT PAGE */}
      {view === "admin" && currentUser?.role === "ADMIN" && (
        <main className="page-content">
          <div className="page-heading-row">
            <div>
              <span className="eyebrow">PORTAL ADMINISTRATION</span>
              <h1 className="page-title">Catalog Management</h1>
              <p>
                Add and manage verified branded medicines, Jan Aushadhi generic records,
                and Kendra store entries.
              </p>
            </div>
          </div>

          <AdminCatalog
            currentUser={currentUser}
            onCatalogueUpdated={() => searchMedicine()}
          />
        </main>
      )}

      {/* AUTHENTICATION MODAL */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user) => {
          setCurrentUser(user);
          if (user.role === "ADMIN") {
            setView("admin");
          }
        }}
      />

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav
        className="mobile-bottom-nav"
        aria-label="Mobile navigation"
      >
        <button
          className={view === "home" ? "selected" : ""}
          onClick={() => go("home")}
        >
          <HeartPulse size={19} />
          <span>Home</span>
        </button>

        <button
          className={
            ["search", "comparison"].includes(view)
              ? "selected"
              : ""
          }
          onClick={handleNavMedicines}
        >
          <Pill size={19} />
          <span>Medicines</span>
        </button>

        <button
          className={
            view === "prescription" ? "selected" : ""
          }
          onClick={() => go("prescription")}
        >
          <FileText size={19} />
          <span>Prescription</span>
        </button>

        <button
          className={view === "kendras" ? "selected" : ""}
          onClick={() => go("kendras")}
        >
          <MapPin size={19} />
          <span>Kendras</span>
        </button>
      </nav>
    </div>
  );
}