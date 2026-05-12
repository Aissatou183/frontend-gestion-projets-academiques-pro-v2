import { useState } from "react";
import { userApi } from "../api/api";
import { saveAuth } from "../api/auth";
import { Lock, Mail, Eye, EyeOff, ArrowRight } from "lucide-react";

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !motDePasse.trim()) {
      setError("Veuillez saisir votre email et votre mot de passe.");
      return;
    }

    try {
      setLoading(true);

      const res = await userApi.post("/auth/login", {
        email: email.trim().toLowerCase(),
        motDePasse
      });

      saveAuth(res.data);

      if (typeof onLogin === "function") {
        onLogin();
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.userMessage ||
          "Email ou mot de passe incorrect"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="premium-login-page">
      <div className="premium-login-bg-shape shape-one"></div>
      <div className="premium-login-bg-shape shape-two"></div>

      <form className="premium-login-card" onSubmit={submit}>
        <div className="premium-logo-box">
          <img src="/logo-uasz.png" alt="Logo UASZ" />
        </div>

        <h1>Connexion</h1>

        <p className="premium-login-subtitle">
          Accédez à votre espace administrateur, enseignant ou étudiant.
        </p>

        {error && <div className="premium-error">{error}</div>}

        <div className="premium-field">
          <label htmlFor="email">Email institutionnel</label>

          <div className="premium-input">
            <Mail size={18} />
            <input
              id="email"
              type="email"
              placeholder="exemple@uasz.sn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </div>
        </div>

        <div className="premium-field">
          <label htmlFor="motDePasse">Mot de passe</label>

          <div className="premium-input">
            <Lock size={18} />
            <input
              id="motDePasse"
              type={showPassword ? "text" : "password"}
              placeholder="Votre mot de passe"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              autoComplete="current-password"
            />

            <button
              type="button"
              className="premium-eye"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label="Afficher ou masquer le mot de passe"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <button type="submit" className="premium-login-btn" disabled={loading}>
          {loading ? "Connexion..." : "Se connecter"}
          {!loading && <ArrowRight size={18} />}
        </button>

        <div className="premium-login-footer">
          Université Assane Seck de Ziguinchor
        </div>
      </form>
    </div>
  );
}