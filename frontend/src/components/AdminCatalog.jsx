import { useState } from "react";
import {
  ShieldCheck,
  PlusCircle,
  Pill,
  MapPin,
  CheckCircle2,
  AlertTriangle
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AdminCatalog({ currentUser, onCatalogueUpdated }) {
  const [section, setSection] = useState("branded"); // "branded" | "generic" | "kendra"
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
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
    setNotice("");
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
      if (!res.ok) throw new Error(data.message || "Failed to add branded medicine");

      setNotice(`✔ Branded medicine "${brandName}" added to catalog successfully!`);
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
    setNotice("");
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
      if (!res.ok) throw new Error(data.message || "Failed to add generic medicine");

      setNotice(`✔ Generic medicine "${genericName}" added to catalog successfully!`);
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
    setNotice("");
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
      if (!res.ok) throw new Error(data.message || "Failed to add Kendra");

      setNotice(`✔ Jan Aushadhi Kendra "${kendraName}" added successfully!`);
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

  return (
    <div className="admin-catalog-view">
      <div className="admin-badge-strip">
        <ShieldCheck size={20} />
        <div>
          <strong>Role-Based Access: Catalog Administrator ({currentUser?.name})</strong>
          <small>Manage medicines catalogue and Jan Aushadhi store listings</small>
        </div>
      </div>

      <div className="admin-nav-tabs">
        <button
          type="button"
          className={`admin-nav-btn ${section === "branded" ? "active" : ""}`}
          onClick={() => {
            setSection("branded");
            setNotice("");
            setError("");
          }}
        >
          <Pill size={16} />
          Add Branded Medicine
        </button>

        <button
          type="button"
          className={`admin-nav-btn ${section === "generic" ? "active" : ""}`}
          onClick={() => {
            setSection("generic");
            setNotice("");
            setError("");
          }}
        >
          <PlusCircle size={16} />
          Add Generic Medicine
        </button>

        <button
          type="button"
          className={`admin-nav-btn ${section === "kendra" ? "active" : ""}`}
          onClick={() => {
            setSection("kendra");
            setNotice("");
            setError("");
          }}
        >
          <MapPin size={16} />
          Add Kendra Store
        </button>
      </div>

      {notice && (
        <div className="admin-notice-success">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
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
          <h3>Add New Branded Medicine</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Brand Name</label>
              <input
                required
                placeholder="e.g. Crocin Advance"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Manufacturer</label>
              <input
                required
                placeholder="e.g. GlaxoSmithKline"
                value={brandMfr}
                onChange={(e) => setBrandMfr(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Salt / Active Ingredient</label>
              <input
                required
                placeholder="e.g. Paracetamol"
                value={brandSalt}
                onChange={(e) => setBrandSalt(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Strength</label>
              <input
                required
                placeholder="e.g. 500mg, 650mg, 0.5g"
                value={brandStrength}
                onChange={(e) => setBrandStrength(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Dosage Form</label>
              <select value={brandForm} onChange={(e) => setBrandForm(e.target.value)}>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
                <option value="Drops">Eye/Ear Drops</option>
              </select>
            </div>

            <div className="form-group">
              <label>Pack Size</label>
              <input
                required
                placeholder="e.g. 10 tablets, 15 tablets"
                value={brandPack}
                onChange={(e) => setBrandPack(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Maximum Retail Price (₹ MRP)</label>
              <input
                type="number"
                step="0.01"
                required
                placeholder="e.g. 45.00"
                value={brandMrp}
                onChange={(e) => setBrandMrp(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="primary-button admin-submit-btn" disabled={loading}>
            {loading ? "Adding..." : "Save Branded Medicine"}
          </button>
        </form>
      )}

      {/* Generic Form */}
      {section === "generic" && (
        <form className="admin-form-card" onSubmit={handleAddGeneric}>
          <h3>Add Jan Aushadhi / Generic Medicine</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Generic Medicine Name</label>
              <input
                required
                placeholder="e.g. Paracetamol 500mg"
                value={genericName}
                onChange={(e) => setGenericName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Manufacturer / Agency</label>
              <input
                required
                value={genericMfr}
                onChange={(e) => setGenericMfr(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Salt / Active Ingredient</label>
              <input
                required
                placeholder="e.g. Paracetamol"
                value={genericSalt}
                onChange={(e) => setGenericSalt(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Strength</label>
              <input
                required
                placeholder="e.g. 500mg"
                value={genericStrength}
                onChange={(e) => setGenericStrength(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Dosage Form</label>
              <select value={genericForm} onChange={(e) => setGenericForm(e.target.value)}>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
              </select>
            </div>

            <div className="form-group">
              <label>Pack Size</label>
              <input
                required
                placeholder="e.g. 10 tablets"
                value={genericPack}
                onChange={(e) => setGenericPack(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Jan Aushadhi Price (₹)</label>
              <input
                type="number"
                step="0.01"
                required
                placeholder="e.g. 7.50"
                value={genericPrice}
                onChange={(e) => setGenericPrice(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>PMBJP Drug Code (optional)</label>
              <input
                placeholder="e.g. PMBJP00042"
                value={pmBjpCode}
                onChange={(e) => setPmBjpCode(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="primary-button admin-submit-btn" disabled={loading}>
            {loading ? "Adding..." : "Save Generic Medicine"}
          </button>
        </form>
      )}

      {/* Kendra Form */}
      {section === "kendra" && (
        <form className="admin-form-card" onSubmit={handleAddKendra}>
          <h3>Add Jan Aushadhi Kendra Store</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Kendra Name</label>
              <input
                required
                placeholder="e.g. Jan Aushadhi Kendra - Rajajinagar"
                value={kendraName}
                onChange={(e) => setKendraName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Full Address</label>
              <input
                required
                placeholder="e.g. 34, 1st Main Road, Rajajinagar"
                value={kendraAddr}
                onChange={(e) => setKendraAddr(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>City</label>
              <input
                required
                value={kendraCity}
                onChange={(e) => setKendraCity(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>State</label>
              <input
                required
                value={kendraState}
                onChange={(e) => setKendraState(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>PIN Code</label>
              <input
                required
                placeholder="e.g. 560010"
                value={kendraPin}
                onChange={(e) => setKendraPin(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Contact Phone</label>
              <input
                placeholder="e.g. +91 80 2315 4400"
                value={kendraPhone}
                onChange={(e) => setKendraPhone(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Latitude (Coordinates)</label>
              <input
                required
                placeholder="e.g. 12.9863"
                value={kendraLat}
                onChange={(e) => setKendraLat(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Longitude (Coordinates)</label>
              <input
                required
                placeholder="e.g. 77.5539"
                value={kendraLng}
                onChange={(e) => setKendraLng(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="primary-button admin-submit-btn" disabled={loading}>
            {loading ? "Adding..." : "Save Kendra Store"}
          </button>
        </form>
      )}
    </div>
  );
}
