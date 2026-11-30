import { useState, useEffect, useRef } from "react";
import {
  HeartPulse,
  Pill,
  FileText,
  MapPin,
  Info,
  UserRound,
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
import { useLanguage } from "./context/LanguageContext";
import { speakMedicineExplanation, stopSpeaking } from "./utils/speechHelper";
import { saveOfflineComparison, getOfflineComparison } from "./utils/offlineStorage";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const popular = [
  "Crocin",
  "Amlodipine",
  "Metformin",
  "Atorvastatin"
];

function Brand({ subtitle }) {
  return (
    <span className="brand">
      <span className="brand-mark">
        <HeartPulse size={27} />
      </span>

      <span className="brand-copy">
        <strong>JanSync Aushadh</strong>
        <small>{subtitle}</small>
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
  const { language, setLanguage, t, supportedLanguages, format } = useLanguage();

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
  const [hasSearched, setHasSearched] = useState(() =>
    Boolean(searchParams.get("q") && searchParams.get("q").trim().length >= 2)
  );
  const [errorState, setErrorState] = useState({ key: "", raw: "" });
  const [data, setData] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [picked, setPicked] = useState(null);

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
  const languageWrapRef = useRef(null);

  const error = errorState.key ? t[errorState.key] : errorState.raw;

  // Close language dropdown on click-outside or Escape key
  useEffect(() => {
    if (!languageOpen) return;

    function handlePointerDown(e) {
      if (languageWrapRef.current && !languageWrapRef.current.contains(e.target)) {
        setLanguageOpen(false);
      }
    }

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setLanguageOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [languageOpen]);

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
      setErrorState({ key: "", raw: "" });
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
    setLanguageOpen(false);
    setErrorState({ key: "", raw: "" });
  }

  function handleNavAbout() {
    setMenuOpen(false);
    setLanguageOpen(false);
    if (view !== "home") {
      go("home");
      setTimeout(() => {
        document.getElementById("about")?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      document.getElementById("about")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  async function executeSearch(name, controller) {
    setLoading(true);
    setErrorState({ key: "", raw: "" });
    setHasSearched(true);
    setActiveDirectoryTab("generic");

    try {
      const response = await fetch(
        `${API}/api/medicines/search?q=${encodeURIComponent(name)}`,
        { signal: controller.signal }
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.message || "__SEARCH_FAILED__");
      }

      if (!controller.signal.aborted) {
        setData(json);
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error("Medicine search error:", err);
        if (err.message === "__SEARCH_FAILED__") {
          setErrorState({ key: "errSearchFailed", raw: "" });
        } else {
          setErrorState(
            err.message ? { key: "", raw: err.message } : { key: "errBackendConnect", raw: "" }
          );
        }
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
    setErrorState({ key: "", raw: "" });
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
    setErrorState({ key: "", raw: "" });
    setActiveDirectoryTab("generic");
    setSearchParams({}, { replace: true });
  }

  async function searchMedicine(term = query) {
    const name = term.trim();
    if (!name || name.length < 2) {
      setErrorState({ key: "errMinSearchChars", raw: "" });
      return;
    }
    navigateSearch(name);
  }

  async function openAlternatives(brandName) {
    if (!brandName) {
      setErrorState({ key: "errNoBrandName", raw: "" });
      return;
    }

    setLoading(true);
    setErrorState({ key: "", raw: "" });
    setComparisonData(null);

    try {
      const response = await fetch(
        `${API}/api/medicines/alternatives/${encodeURIComponent(brandName)}`
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.message || "__UNABLE_ALTERNATIVES__");
      }

      if (!json.brandedMedicine) {
        throw new Error("__BRANDED_NOT_FOUND__");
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
      } else if (err.message === "__UNABLE_ALTERNATIVES__") {
        setErrorState({ key: "errUnableAlternatives", raw: "" });
      } else if (err.message === "__BRANDED_NOT_FOUND__") {
        setErrorState({ key: "errBrandedNotFound", raw: "" });
      } else {
        setErrorState(
          err.message ? { key: "", raw: err.message } : { key: "errRetrieveAlternatives", raw: "" }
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

  // Keep pharmaceutical composition in original Latin/English notation
  const composition = (medicine) =>
    (medicine?.composition || [])
      .map((item) => `${item.saltName} ${item.strength}`)
      .join(", ") || t.notAvailable;

  return (
    <div className="app-shell">
      {/* HEADER */}
      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand-button"
            onClick={() => go("home")}
            aria-label={t.ariaLabelHome}
          >
            <Brand subtitle={t.brandSubtitle} />
          </button>

          <nav
            className={`desktop-nav ${
              menuOpen ? "nav-open" : ""
            }`}
          >
            <button
              type="button"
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
              type="button"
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
              type="button"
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
                type="button"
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
              type="button"
              className="nav-link"
              onClick={handleNavAbout}
            >
              <Info size={17} />
              {t.navAbout}
            </button>
          </nav>

          <div className="header-actions">
            <div className="language-wrap" ref={languageWrapRef}>
              <button
                type="button"
                className="language-button"
                aria-haspopup="listbox"
                aria-expanded={languageOpen}
                aria-label={t.languageSelectorLabel}
                onClick={() => setLanguageOpen((prev) => !prev)}
              >
                <Globe size={16} />
                <span>{language}</span>
                <ChevronDown size={14} />
              </button>

              {languageOpen && (
                <div
                  className="language-menu"
                  role="listbox"
                  aria-label={t.languageSelectorLabel}
                >
                  {supportedLanguages.map((item) => (
                    <button
                      type="button"
                      key={item}
                      role="option"
                      aria-selected={language === item}
                      className={language === item ? "active-lang" : ""}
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
                    <span className="admin-chip">{t.adminChip}</span>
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
              type="button"
              className="mobile-menu-button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={t.ariaLabelToggleMenu}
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
                {t.heroEyebrow}
              </div>

              <h1>
                {t.heroTitleLine1}
                <br />
                <em>{t.heroTitleLine2}</em>
              </h1>

              <p className="hero-description">
                {t.heroDescription}
              </p>

              <MedicineSearchBar
                value={query}
                onChange={setQuery}
                onSearch={(term) => navigateSearch(term)}
                onClear={handleClearSearch}
                placeholder={t.searchPlaceholder}
                ariaLabel={t.searchAriaLabel}
                submitButtonText={t.searchButton}
                disabled={loading}
              />

              <div className="popular-searches">
                <span>{t.popularSearches}</span>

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
              aria-label={t.heroVisualAria}
            >
              <div
                className="hero-photo"
                role="img"
                aria-label={t.heroPhotoAria}
              />

              <div className="verified-float">
                <ShieldCheck size={24} />
                <span>
                  {t.verifiedFloatLine1}
                  <br />
                  <strong>{t.verifiedFloatLine2}</strong>
                </span>
              </div>
            </div>
          </section>

          <section
            className="benefit-strip"
            aria-label={t.benefitStripAria}
          >
            <article className="benefit-item">
              <Tile tone="brown">
                <Pill size={21} />
              </Tile>
              <div>
                <strong>{t.benefit1Title}</strong>
                <p>{t.benefit1Desc}</p>
              </div>
            </article>

            <article className="benefit-item">
              <Tile tone="brown">
                <span className="rupee-mark">₹</span>
              </Tile>
              <div>
                <strong>{t.benefit2Title}</strong>
                <p>{t.benefit2Desc}</p>
              </div>
            </article>

            <article className="benefit-item">
              <Tile tone="brown">
                <MapPin size={21} />
              </Tile>
              <div>
                <strong>{t.benefit3Title}</strong>
                <p>{t.benefit3Desc}</p>
              </div>
            </article>
          </section>

          <section
            className="content-section story-section"
            id="about"
          >
            <div className="section-heading">
              <span className="section-kicker">
                {t.aboutKicker}
              </span>

              <h2>{t.aboutTitle}</h2>

              <p>{t.aboutDescription}</p>
            </div>

            <div className="story-grid">
              <article className="story-card">
                <span className="story-icon">
                  <Pill size={23} />
                </span>
                <h3>{t.story1Title}</h3>
                <p>{t.story1Desc}</p>
              </article>

              <article className="story-card">
                <span className="story-icon">
                  <span className="rupee-mark">₹</span>
                </span>
                <h3>{t.story2Title}</h3>
                <p>{t.story2Desc}</p>
              </article>

              <article className="story-card">
                <span className="story-icon">
                  <MapPin size={23} />
                </span>
                <h3>{t.story3Title}</h3>
                <p>{t.story3Desc}</p>
              </article>
            </div>
          </section>

          <section
            className="content-section features-section"
            id="features"
          >
            <div className="section-heading">
              <span className="section-kicker">
                {t.featuresKicker}
              </span>
              <h2>{t.featuresTitle}</h2>
              <p>{t.featuresSubtitle}</p>
            </div>

            <div className="feature-grid">
              <button
                type="button"
                className="feature-card"
                onClick={() => go("search")}
              >
                <Tile tone="brown">
                  <Pill size={24} />
                </Tile>
                <h3>{t.feature1Title}</h3>
                <p>{t.feature1Desc}</p>
                <span className="feature-link">
                  {t.feature1Cta} <ArrowRight size={16} />
                </span>
              </button>

              <button
                type="button"
                className="feature-card"
                onClick={() => go("search")}
              >
                <Tile tone="brown">
                  <SlidersHorizontal size={24} />
                </Tile>
                <h3>{t.feature2Title}</h3>
                <p>{t.feature2Desc}</p>
                <span className="feature-link">
                  {t.feature2Cta} <ArrowRight size={16} />
                </span>
              </button>

              <button
                type="button"
                className="feature-card"
                onClick={() => go("prescription")}
              >
                <Tile tone="brown">
                  <FileText size={24} />
                </Tile>
                <h3>{t.feature3Title}</h3>
                <p>{t.feature3Desc}</p>
                <span className="feature-link">
                  {t.feature3Cta} <ArrowRight size={16} />
                </span>
              </button>

              <button
                type="button"
                className="feature-card"
                onClick={() => go("kendras")}
              >
                <Tile tone="brown">
                  <MapPin size={24} />
                </Tile>
                <h3>{t.feature4Title}</h3>
                <p>{t.feature4Desc}</p>
                <span className="feature-link">
                  {t.feature4Cta} <ArrowRight size={16} />
                </span>
              </button>
            </div>
          </section>

          <section className="how-section how-section-expanded">
            <div className="how-intro">
              <span className="section-kicker">{t.howKicker}</span>
              <h2>{t.howTitle}</h2>
              <p>{t.howSubtitle}</p>
            </div>

            <div className="how-step">
              <span className="step-number brown-number">1</span>
              <div>
                <strong>{t.howStep1Title}</strong>
                <small>{t.howStep1Desc}</small>
              </div>
            </div>

            <ChevronRight className="step-chevron" />

            <div className="how-step">
              <span className="step-number brown-number">2</span>
              <div>
                <strong>{t.howStep2Title}</strong>
                <small>{t.howStep2Desc}</small>
              </div>
            </div>

            <ChevronRight className="step-chevron" />

            <div className="how-step">
              <span className="step-number brown-number">3</span>
              <div>
                <strong>{t.howStep3Title}</strong>
                <small>{t.howStep3Desc}</small>
              </div>
            </div>
          </section>

          <section className="content-section trust-section">
            <div className="section-heading">
              <span className="section-kicker">
                {t.trustKicker}
              </span>
              <h2>{t.trustTitle}</h2>
              <p>{t.trustSubtitle}</p>
            </div>

            <div className="trust-grid">
              <article>
                <ShieldCheck size={23} />
                <div>
                  <h3>{t.trust1Title}</h3>
                  <p>{t.trust1Desc}</p>
                </div>
              </article>

              <article>
                <CheckCircle2 size={23} />
                <div>
                  <h3>{t.trust2Title}</h3>
                  <p>{t.trust2Desc}</p>
                </div>
              </article>

              <article>
                <AlertTriangle size={23} />
                <div>
                  <h3>{t.trust3Title}</h3>
                  <p>{t.trust3Desc}</p>
                </div>
              </article>
            </div>
          </section>

          <section className="cta-section">
            <div>
              <span className="section-kicker">{t.ctaKicker}</span>
              <h2>{t.ctaTitle}</h2>
              <p>{t.ctaSubtitle}</p>
            </div>

            <div className="cta-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => go("search")}
              >
                {t.ctaPrimaryBtn} <ArrowRight size={17} />
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() => go("kendras")}
              >
                {t.ctaSecondaryBtn}
              </button>
            </div>
          </section>

          <footer className="site-footer site-footer-expanded">
            <button
              type="button"
              className="brand-button footer-brand"
              onClick={() => go("home")}
              aria-label={t.ariaLabelBackToHome}
            >
              <Brand subtitle={t.brandSubtitle} />
            </button>

            <p>{t.footerTagline}</p>

            <div className="footer-links">
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("about")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                {t.footerAbout}
              </button>

              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("features")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                {t.footerFeatures}
              </button>

              <button
                type="button"
                onClick={() => alert(t.footerDataSourcesAlert)}
              >
                {t.footerDataSources}
              </button>

              <button
                type="button"
                onClick={() => alert(t.footerPrivacyAlert)}
              >
                {t.footerPrivacy}
              </button>
            </div>

            <small className="footer-disclaimer">
              {t.footerDisclaimer}
            </small>
          </footer>
        </main>
      )}

      {/* MEDICINES PAGE */}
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
                ← {t.backToPrescriptionLabel} ({scannedPrescriptionItems.length}{" "}
                {scannedPrescriptionItems.length === 1 ? t.itemSingular : t.itemPlural})
              </button>
              <span className="scanned-prescription-nav-info">
                {t.prescriptionPreservedHint}
              </span>
            </div>
          )}

          <div className="page-heading-row">
            <div>
              <span className="eyebrow">{t.directoryEyebrow}</span>
              <h1 className="page-title">{t.directoryTitle}</h1>
              <p>{t.directorySubtitle}</p>
            </div>
          </div>

          <MedicineSearchBar
            value={query}
            onChange={setQuery}
            onSearch={(term) => {
              navigateSearch(term);
            }}
            onClear={handleClearSearch}
            placeholder={t.searchShortPlaceholder}
            ariaLabel={t.directorySearchAria}
            submitButtonText={t.searchButton}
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
              label={t.loaderSearchingLabel}
              sublabel={t.loaderSearchingSublabel}
            />
          )}

          {!hasSearched && !loading && !error && (
            <section className="content-section">
              <h2>{t.startSearchTitle}</h2>
              <p>{t.startSearchDesc}</p>

              <div className="popular-searches">
                <span>{t.trySearching}</span>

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
                          {t.brandedBadge}
                        </span>
                      </div>

                      <h3>{medicine.brandName}</h3>

                      <p className="medicine-manufacturer">
                        {medicine.manufacturer || t.manufacturerUnavailable}
                      </p>

                      <div className="medicine-result-price">
                        {medicine.mrp != null
                          ? `₹${Number(medicine.mrp).toFixed(2)}`
                          : t.priceUnavailable}
                        <span>{t.listedMrp}</span>
                      </div>

                      {/* PMBJP Match Telemetry Preview Pill */}
                      {medicine.exactGenericMatchCount > 0 && medicine.bestGenericPreview ? (
                        <div className="generic-match-preview-pill">
                          <CheckCircle2 size={14} />
                          <span>
                            {format(
                              medicine.exactGenericMatchCount === 1
                                ? t.exactMatchSingle
                                : t.exactMatchPlural,
                              { count: medicine.exactGenericMatchCount }
                            )}{" "}
                            •{" "}
                            {format(t.saveUpToPercent, {
                              percent: medicine.bestGenericPreview.savingsPercent
                            })}{" "}
                            (₹{Number(medicine.bestGenericPreview.price).toFixed(2)})
                          </span>
                        </div>
                      ) : (
                        <div className="generic-match-neutral-pill">
                          <AlertCircle size={14} />
                          <span>{t.noPmbjpGenericListed}</span>
                        </div>
                      )}

                      <div className="medicine-result-details">
                        <div>
                          <span>{t.composition}</span>
                          <strong>{composition(medicine)}</strong>
                        </div>

                        <div>
                          <span>{t.dosageForm}</span>
                          <strong>{medicine.dosageForm || t.notAvailable}</strong>
                        </div>

                        <div>
                          <span>{t.packSize}</span>
                          <strong>{medicine.packSize || t.notAvailable}</strong>
                        </div>
                      </div>

                      {medicine.exactGenericMatchCount > 0 ? (
                        <button
                          type="button"
                          className="alternatives-button primary-brown-btn"
                          disabled={loading}
                          onClick={() => openAlternatives(medicine.brandName)}
                        >
                          {t.compareGenericSubstitute}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="alternatives-button muted-details-btn"
                          disabled={loading}
                          onClick={() => openAlternatives(medicine.brandName)}
                        >
                          {t.viewCompositionDetails}
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="no-results-banner">
                  <Info size={18} />
                  <span>
                    {format(t.noBrandedFound, { query: data.searchTerm || query })}
                  </span>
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
                          {t.genericBadge}
                        </span>

                        {medicine.pmBjpCode && (
                          <span className="medicine-result-tag">
                            {t.codeLabel}: {medicine.pmBjpCode}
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
                          : t.priceUnavailable}
                        <span>{t.janAushadhiMaxPrice}</span>
                      </div>

                      <div className="medicine-result-details">
                        <div>
                          <span>{t.composition}</span>
                          <strong>{composition(medicine)}</strong>
                        </div>

                        <div>
                          <span>{t.dosageForm}</span>
                          <strong>{medicine.dosageForm || t.notAvailable}</strong>
                        </div>

                        <div>
                          <span>{t.packSize}</span>
                          <strong>{medicine.packSize || t.notAvailable}</strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="alternatives-button generic-action-button"
                        onClick={() => {
                          go("kendras");
                        }}
                      >
                        <MapPin size={16} />
                        {t.locateKendra}
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="no-results-banner">
                  <Info size={18} />
                  <span>
                    {format(t.noGenericFound, { query: data.searchTerm || query })}
                  </span>
                </div>
              )
            );

            return (
              <section className="search-results">
                <div className="search-results-summary">
                  <h2>{t.searchResultsTitle}</h2>
                  <p>
                    {t.foundMatchesFor}{" "}
                    <strong>{data.searchTerm || query}</strong>
                  </p>
                </div>

                {searchIntent === "brand" ? (
                  <>
                    <div className="search-section-header">
                      <h3>
                        {t.brandedHeader}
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
                            {format(t.tabJanAushadhiGenerics, { count: genericList.length })}
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={activeDirectoryTab === "brand"}
                            className={`segmented-pill-btn ${activeDirectoryTab === "brand" ? "active" : ""}`}
                            onClick={() => setActiveDirectoryTab("brand")}
                          >
                            {format(t.tabRetailBrands, { count: brandedList.length })}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="search-section-header">
                        <h3>
                          {t.genericHeader}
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
                  {t.safetyDisclaimer}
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
              type="button"
              className="back-link"
              onClick={() => go("search")}
            >
              {t.backToResults}
            </button>
            {scannedPrescriptionItems.length > 0 && (
              <button
                type="button"
                className="back-to-prescription-action-btn"
                onClick={() => go("prescription")}
              >
                <ArrowLeft size={16} />
                ← {t.backToPrescriptionLabel} ({scannedPrescriptionItems.length}{" "}
                {scannedPrescriptionItems.length === 1 ? t.itemSingular : t.itemPlural})
              </button>
            )}
          </div>

          <div className="page-heading-row">
            <div>
              <span className="eyebrow">{t.comparisonEyebrow}</span>
              <h1 className="page-title">{t.comparisonTitle}</h1>
              <p>{t.comparisonSubtitle}</p>
            </div>
          </div>

          {loading && (
            <CapsuleLoader
              label={t.loaderComparingLabel}
              sublabel={t.loaderComparingSublabel}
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
                    {t.brandedBadge}
                  </span>

                  <h2>
                    {branded?.brandName || t.medicineNotAvailable}
                  </h2>

                  <p>
                    {branded?.manufacturer || t.manufacturerUnavailable}
                  </p>
                </div>
              </div>

              <strong className="large-price">
                ₹{branded?.mrp ?? "—"}
              </strong>

              <small>
                {t.packSize}: {branded?.packSize || t.notAvailable}
              </small>

              <p>
                {t.composition}: {composition(branded)}
              </p>

              <p>
                {t.dosageForm}: {branded?.dosageForm || t.notAvailable}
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
                          {t.potentialGenericCandidate}
                        </span>

                        <h2>
                          {medicine.medicineName || t.genericMedicineFallback}
                        </h2>

                        <p>
                          {medicine.manufacturer || t.manufacturerUnavailable}
                        </p>
                      </div>
                    </div>

                    <strong className="large-price">
                      ₹{medicine.price ?? "—"}
                    </strong>

                    <small>
                      {t.packSize}: {medicine.packSize || t.notAvailable}
                    </small>

                    <p>
                      {t.composition}: {composition(medicine)}
                    </p>

                    <p>
                      {t.dosageForm}: {medicine.dosageForm || t.notAvailable}
                    </p>

                    {item.packSizeComparable && comparison ? (
                      <div className="savings-panel">
                        <div>
                          <strong>{t.priceComparisonTitle}</strong>

                          <p>
                            {t.brandedPriceLabel}: ₹{branded?.mrp ?? "—"}
                          </p>

                          <p>
                            {t.genericPriceLabel}: ₹{medicine.price ?? "—"}
                          </p>

                          <p>
                            {t.potentialDifferenceLabel}: ₹
                            {(
                              Number(branded.mrp) -
                              Number(medicine.price)
                            ).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="info-message">
                        {t.packSizeIncomparableNotice}
                      </p>
                    )}

                    <p className="safety-note">
                      {item.notice || t.preliminaryMatchNotice}
                    </p>
                  </article>
                );
              })
            ) : (
              <div className="empty-copy">
                <Pill size={28} />

                <h3>{t.noAlternativesTitle}</h3>

                <p>{t.noAlternativesDesc}</p>
              </div>
            )}
          </div>

          <section className="comparison-table-wrap">
            <h2>{t.brandedInfoTableTitle}</h2>

            <table className="comparison-table">
              <tbody>
                <tr>
                  <th>{t.tableMedicineName}</th>
                  <td>
                    {branded?.brandName || t.notAvailable}
                  </td>
                </tr>

                <tr>
                  <th>{t.tableActiveIngredients}</th>
                  <td>{composition(branded)}</td>
                </tr>

                <tr>
                  <th>{t.tableDosageForm}</th>
                  <td>
                    {branded?.dosageForm || t.notAvailable}
                  </td>
                </tr>

                <tr>
                  <th>{t.tablePackSize}</th>
                  <td>
                    {branded?.packSize || t.notAvailable}
                  </td>
                </tr>

                <tr>
                  <th>{t.tableManufacturer}</th>
                  <td>
                    {branded?.manufacturer || t.notAvailable}
                  </td>
                </tr>

                <tr>
                  <th>{t.tableListedMrp}</th>
                  <td>
                    {branded?.mrp != null ? `₹${branded.mrp}` : t.notAvailable}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          <div className="savings-panel">
            <Tile>
              <ShieldCheck size={23} />
            </Tile>

            <div>
              <strong>{t.potentialPriceDifferenceTitle}</strong>
              <p>{t.potentialPriceDifferenceDesc}</p>
            </div>

            <div className="savings-amount">
              {branded?.mrp != null && current?.price != null
                ? `₹${Math.max(0, Number(branded.mrp) - Number(current.price)).toFixed(2)}`
                : "—"}
              <small>{t.potentialDifferenceSmall}</small>
            </div>
          </div>

          <p className="safety-note">
            <ShieldCheck size={17} />
            {t.comparisonSafetyNote}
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
            <span className="eyebrow">{t.prescriptionEyebrow}</span>
            <h1 className="page-title">{t.prescriptionTitle}</h1>
            <p>{t.prescriptionSubtitle}</p>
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
              <span className="eyebrow">{t.kendrasEyebrow}</span>
              <h1 className="page-title">
                {t.kendraLocatorTitle}
              </h1>
              <p>{t.kendraLocatorSubtitle}</p>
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
              <span className="eyebrow">{t.adminEyebrow}</span>
              <h1 className="page-title">{t.adminTitle}</h1>
              <p>{t.adminSubtitle}</p>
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
        aria-label={t.ariaLabelMobileNav}
      >
        <button
          type="button"
          className={view === "home" ? "selected" : ""}
          onClick={() => go("home")}
        >
          <HeartPulse size={19} />
          <span>{t.navHome}</span>
        </button>

        <button
          type="button"
          className={
            ["search", "comparison"].includes(view)
              ? "selected"
              : ""
          }
          onClick={handleNavMedicines}
        >
          <Pill size={19} />
          <span>{t.navMedicines}</span>
        </button>

        <button
          type="button"
          className={
            view === "prescription" ? "selected" : ""
          }
          onClick={() => go("prescription")}
        >
          <FileText size={19} />
          <span>{t.navPrescription}</span>
        </button>

        <button
          type="button"
          className={view === "kendras" ? "selected" : ""}
          onClick={() => go("kendras")}
        >
          <MapPin size={19} />
          <span>{t.navKendrasShort}</span>
        </button>
      </nav>
    </div>
  );
}
