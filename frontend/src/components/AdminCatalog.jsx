import { useState } from "react";
import {
  ShieldCheck,
  PlusCircle,
  Pill,
  MapPin,
  CheckCircle2,
  AlertTriangle
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AdminCatalog({ currentUser, onCatalogueUpdated }) {
  const { t, format } = useLanguage();
  const [section, setSection] = useState("branded"); // "branded" | "generic" | "kendra"
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState({ key: "", vars: {}, raw: "" });
  const [error, setError] = useState("");

  // Branded Form
  const [brandName, setBrandName] = useState("");
  const [brandMfr, setBrandMfr] = useState("");
  const [brandSalt, setBrandSalt] = useState("");
  const [brandStrength, setBrandStrength] = useState("");
  const [brandForm, setBrandForm] = useState("Tablet");
  const [brandPack, setBrandPack] = useState("10 tablets");
  const [brandMrp, setBrandMrp] = useState("");

  // Generic Form
  const [genericName, setGenericName] = useState("");
  const [genericMfr, setGenericMfr] = useState("Pradhan Mantri Bhartiya Janaushadhi Pariyojana");
  const [genericSalt, setGenericSalt] = useState("");
  const [genericStrength, setGenericStrength] = useState("");
  const [genericForm, setGenericForm] = useState("Tablet");
  const [genericPack, setGenericPack] = useState("10 tablets");
  const [genericPrice, setGenericPrice] = useState("");
  const [pmBjpCode, setPmBjpCode] = useState("");

  // Kendra Form
  const [kendraName, setKendraName] = useState("");
  const [kendraAddr, setKendraAddr] = useState("");
  const [kendraCity, setKendraCity] = useState("Bengaluru");
  const [kendraState, setKendraState] = useState("Karnataka");
  const [kendraPin, setKendraPin] = useState("");
  const [kendraPhone, setKendraPhone] = useState("");
  const [kendraLat, setKendraLat] = useState("12.9716");
  const [kendraLng, setKendraLng] = useState("77.5946");

  async function handleAddBranded(e) {
    e.preventDefault();
    setNotice({ key: "", vars: {}, raw: "" });
    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("jansync_token");
      const body = {
        brandName: brandName.trim(),
        manufacturer: brandMfr.trim(),
        composition: [{ saltName: brandSalt.trim(), strength: brandStrength.trim() }],
        dosageForm: brandForm.trim(),
        packSize: brandPack.trim(),
        mrp: parseFloat(brandMrp),
        dataSource: "ADMIN_ENTRY",
        verificationStatus: "UNVERIFIED"
      };

      const res = await fetch(`${API}/api/medicines/branded`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || t.adminErrAddBranded);

      setNotice({ key: "adminBrandedAdded", vars: { name: brandName }, raw: "" });
      setBrandName("");
      setBrandMfr("");
      setBrandSalt("");
      setBrandStrength("");
      setBrandMrp("");
      if (onCatalogueUpdated) onCatalogueUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddGeneric(e) {
    e.preventDefault();
    setNotice({ key: "", vars: {}, raw: "" });
    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("jansync_token");
      const body = {
        medicineName: genericName.trim(),
        manufacturer: genericMfr.trim(),
        composition: [{ saltName: genericSalt.trim(), strength: genericStrength.trim() }],
        dosageForm: genericForm.trim(),
        packSize: genericPack.trim(),
        price: parseFloat(genericPrice),
        pmBjpCode: pmBjpCode.trim() || undefined,
        dataSource: "ADMIN_ENTRY",
        verificationStatus: "UNVERIFIED"
      };

      const res = await fetch(`${API}/api/medicines/generic`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || t.adminErrAddGeneric);

      setNotice({ key: "adminGenericAdded", vars: { name: genericName }, raw: "" });
      setGenericName("");
      setGenericSalt("");
      setGenericStrength("");
      setGenericPrice("");
      setPmBjpCode("");
      if (onCatalogueUpdated) onCatalogueUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddKendra(e) {
    e.preventDefault();
    setNotice({ key: "", vars: {}, raw: "" });
    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("jansync_token");
      const body = {
        kendraName: kendraName.trim(),
        address: kendraAddr.trim(),
        city: kendraCity.trim(),
        state: kendraState.trim(),
        pinCode: kendraPin.trim(),
        phone: kendraPhone.trim(),
        location: {
          type: "Point",
          coordinates: [parseFloat(kendraLng), parseFloat(kendraLat)]
        },
        dataSource: "ADMIN_ENTRY",
        verificationStatus: "UNVERIFIED"
      };

      const res = await fetch(`${API}/api/kendras`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || t.adminErrAddKendra);

      setNotice({ key: "adminKendraAdded", vars: { name: kendraName }, raw: "" });
      setKendraName("");
      setKendraAddr("");
      setKendraPin("");
      setKendraPhone("");
      if (onCatalogueUpdated) onCatalogueUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const noticeText = notice.key ? format(t[notice.key], notice.vars) : notice.raw;

  return (
    <div className="admin-catalog-view">
      <div className="admin-badge-strip">
        <ShieldCheck size={20} />
        <div>
          <strong>{format(t.adminBadgeRole, { name: currentUser?.name || "" })}</strong>
          <small>{t.adminBadgeSub}</small>
        </div>
      </div>

      <div className="admin-nav-tabs">
        <button
          type="button"
          className={`admin-nav-btn ${section === "branded" ? "active" : ""}`}
          onClick={() => {
            setSection("branded");
            setNotice({ key: "", vars: {}, raw: "" });
            setError("");
          }}
        >
          <Pill size={16} />
          {t.adminTabBranded}
        </button>

        <button
          type="button"
          className={`admin-nav-btn ${section === "generic" ? "active" : ""}`}
          onClick={() => {
            setSection("generic");
            setNotice({ key: "", vars: {}, raw: "" });
            setError("");
          }}
        >
          <PlusCircle size={16} />
          {t.adminTabGeneric}
        </button>

        <button
          type="button"
          className={`admin-nav-btn ${section === "kendra" ? "active" : ""}`}
          onClick={() => {
            setSection("kendra");
            setNotice({ key: "", vars: {}, raw: "" });
            setError("");
          }}
        >
          <MapPin size={16} />
          {t.adminTabKendra}
        </button>
      </div>

      {noticeText && (
        <div className="admin-notice-success">
          <CheckCircle2 size={16} />
          <span>{noticeText}</span>
        </div>
      )}

      {error && (
        <div className="admin-notice-error">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Branded Form */}
      {section === "branded" && (
        <form className="admin-form-card" onSubmit={handleAddBranded}>
          <h3>{t.adminBrandedFormTitle}</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label>{t.adminLabelBrandName}</label>
              <input
                required
                placeholder={t.adminPlaceholderBrandName}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelManufacturer}</label>
              <input
                required
                placeholder={t.adminPlaceholderManufacturer}
                value={brandMfr}
                onChange={(e) => setBrandMfr(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelSalt}</label>
              <input
                required
                placeholder={t.adminPlaceholderSalt}
                value={brandSalt}
                onChange={(e) => setBrandSalt(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelStrength}</label>
              <input
                required
                placeholder={t.adminPlaceholderStrength}
                value={brandStrength}
                onChange={(e) => setBrandStrength(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelDosageForm}</label>
              <select value={brandForm} onChange={(e) => setBrandForm(e.target.value)}>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
                <option value="Drops">Eye/Ear Drops</option>
              </select>
            </div>

            <div className="form-group">
              <label>{t.adminLabelPackSize}</label>
              <input
                required
                placeholder={t.adminPlaceholderBrandPack}
                value={brandPack}
                onChange={(e) => setBrandPack(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelMrp}</label>
              <input
                type="number"
                step="0.01"
                required
                placeholder={t.adminPlaceholderMrp}
                value={brandMrp}
                onChange={(e) => setBrandMrp(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="primary-button admin-submit-btn" disabled={loading}>
            {loading ? t.adminAdding : t.adminSaveBranded}
          </button>
        </form>
      )}

      {/* Generic Form */}
      {section === "generic" && (
        <form className="admin-form-card" onSubmit={handleAddGeneric}>
          <h3>{t.adminGenericFormTitle}</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label>{t.adminLabelGenericName}</label>
              <input
                required
                placeholder={t.adminPlaceholderGenericName}
                value={genericName}
                onChange={(e) => setGenericName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelAgency}</label>
              <input
                required
                value={genericMfr}
                onChange={(e) => setGenericMfr(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelSalt}</label>
              <input
                required
                placeholder={t.adminPlaceholderSalt}
                value={genericSalt}
                onChange={(e) => setGenericSalt(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelStrength}</label>
              <input
                required
                placeholder={t.adminPlaceholderGenericStrength}
                value={genericStrength}
                onChange={(e) => setGenericStrength(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelDosageForm}</label>
              <select value={genericForm} onChange={(e) => setGenericForm(e.target.value)}>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
              </select>
            </div>

            <div className="form-group">
              <label>{t.adminLabelPackSize}</label>
              <input
                required
                placeholder={t.adminPlaceholderGenericPack}
                value={genericPack}
                onChange={(e) => setGenericPack(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelGenericPrice}</label>
              <input
                type="number"
                step="0.01"
                required
                placeholder={t.adminPlaceholderGenericPrice}
                value={genericPrice}
                onChange={(e) => setGenericPrice(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelPmbjpCode}</label>
              <input
                placeholder={t.adminPlaceholderPmbjpCode}
                value={pmBjpCode}
                onChange={(e) => setPmBjpCode(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="primary-button admin-submit-btn" disabled={loading}>
            {loading ? t.adminAdding : t.adminSaveGeneric}
          </button>
        </form>
      )}

      {/* Kendra Form */}
      {section === "kendra" && (
        <form className="admin-form-card" onSubmit={handleAddKendra}>
          <h3>{t.adminKendraFormTitle}</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label>{t.adminLabelKendraName}</label>
              <input
                required
                placeholder={t.adminPlaceholderKendraName}
                value={kendraName}
                onChange={(e) => setKendraName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelFullAddress}</label>
              <input
                required
                placeholder={t.adminPlaceholderFullAddress}
                value={kendraAddr}
                onChange={(e) => setKendraAddr(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelCity}</label>
              <input
                required
                value={kendraCity}
                onChange={(e) => setKendraCity(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelState}</label>
              <input
                required
                value={kendraState}
                onChange={(e) => setKendraState(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelPinCode}</label>
              <input
                required
                placeholder={t.adminPlaceholderPinCode}
                value={kendraPin}
                onChange={(e) => setKendraPin(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelPhone}</label>
              <input
                placeholder={t.adminPlaceholderPhone}
                value={kendraPhone}
                onChange={(e) => setKendraPhone(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelLat}</label>
              <input
                required
                placeholder={t.adminPlaceholderLat}
                value={kendraLat}
                onChange={(e) => setKendraLat(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t.adminLabelLng}</label>
              <input
                required
                placeholder={t.adminPlaceholderLng}
                value={kendraLng}
                onChange={(e) => setKendraLng(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="primary-button admin-submit-btn" disabled={loading}>
            {loading ? t.adminAdding : t.adminSaveKendra}
          </button>
        </form>
      )}
    </div>
  );
}
