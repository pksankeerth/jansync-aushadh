import { useState } from "react";
import {
  X,
  UserRound,
  Lock,
  Mail,
  Shield,
  AlertTriangle,
  CheckCircle2,
  ArrowRight
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState("login"); // "login" or "register"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("PATIENT"); // "PATIENT" or "ADMIN"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const endpoint = tab === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        tab === "login"
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password, role };

      const res = await fetch(`${API}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || t.authFailedDefault);
      }

      localStorage.setItem("jansync_token", data.token);
      localStorage.setItem("jansync_user", JSON.stringify(data.user));

      setSuccess(tab === "login" ? t.authLoginSuccess : t.authRegisterSuccess);
      setTimeout(() => {
        onAuthSuccess(data.user);
        onClose();
      }, 700);
    } catch (err) {
      setError(err.message || t.authUnexpectedError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="auth-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="auth-modal-header">
          <div className="auth-modal-title">
            <span className="auth-icon-badge">
              <UserRound size={20} />
            </span>
            <div>
              <h3>{tab === "login" ? t.authSignInTitle : t.authRegisterTitle}</h3>
              <small>{t.authSubtitle}</small>
            </div>
          </div>

          <button type="button" className="icon-close-modal" onClick={onClose} aria-label={t.cancelBtn}>
            <X size={18} />
          </button>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab-btn ${tab === "login" ? "active" : ""}`}
            onClick={() => {
              setTab("login");
              setError("");
            }}
          >
            {t.authTabLogin}
          </button>
          <button
            type="button"
            className={`auth-tab-btn ${tab === "register" ? "active" : ""}`}
            onClick={() => {
              setTab("register");
              setError("");
            }}
          >
            {t.authTabRegister}
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {tab === "register" && (
            <div className="form-group">
              <label htmlFor="auth-name">{t.authFullNameLabel}</label>
              <div className="input-with-icon">
                <UserRound size={17} />
                <input
                  id="auth-name"
                  type="text"
                  required
                  placeholder={t.authFullNamePlaceholder}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email">{t.authEmailLabel}</label>
            <div className="input-with-icon">
              <Mail size={17} />
              <input
                id="auth-email"
                type="email"
                required
                placeholder={t.authEmailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="auth-password">{t.authPasswordLabel}</label>
            <div className="input-with-icon">
              <Lock size={17} />
              <input
                id="auth-password"
                type="password"
                required
                placeholder={t.authPasswordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {tab === "register" && (
            <div className="form-group">
              <label>{t.authAccountRoleLabel}</label>
              <div className="role-selector">
                <label className={`role-pill ${role === "PATIENT" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="role"
                    value="PATIENT"
                    checked={role === "PATIENT"}
                    onChange={() => setRole("PATIENT")}
                  />
                  <span>{t.authRolePatient}</span>
                </label>

                <label className={`role-pill ${role === "ADMIN" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="role"
                    value="ADMIN"
                    checked={role === "ADMIN"}
                    onChange={() => setRole("ADMIN")}
                  />
                  <Shield size={14} />
                  <span>{t.authRoleAdmin}</span>
                </label>
              </div>
            </div>
          )}

          {error && (
            <div className="auth-error-msg">
              <AlertTriangle size={15} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="auth-success-msg">
              <CheckCircle2 size={15} />
              <span>{success}</span>
            </div>
          )}

          <button type="submit" className="primary-button auth-submit-btn" disabled={loading}>
            {loading ? (
              t.authPleaseWait
            ) : tab === "login" ? (
              <>
                {t.authSignInBtn} <ArrowRight size={16} />
              </>
            ) : (
              <>
                {t.authCreateAccountBtn} <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
