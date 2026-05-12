import { useEffect, useState } from "react";
import {
  Users,
  BookOpen,
  GraduationCap,
  CheckCircle,
  Clock,
  XCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { userApi, sujetApi, encadrementApi } from "../api/api";
import { getRole } from "../api/auth";

const initialStats = {
  utilisateurs: 0,
  enseignants: 0,
  etudiants: 0,
  sujets: 0,
  sujetsProposes: 0,
  sujetsAttente: 0,
  sujetsValides: 0,
  sujetsRejetes: 0,
  encadrements: 0,
};

export default function DashboardPage() {
  const role = getRole();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(initialStats);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const normalizeArray = (res) => {
    if (res.status !== "fulfilled") return [];
    const data = res.value?.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.content)) return data.content;
    return [];
  };

  const countByStatus = (items, status) =>
    items.filter((item) => item?.statut === status).length;

  const buildSujetStats = (sujets) => ({
    sujets: sujets.length,
    sujetsProposes: countByStatus(sujets, "PROPOSE"),
    sujetsAttente: countByStatus(sujets, "EN_ATTENTE_VALIDATION"),
    sujetsValides: countByStatus(sujets, "VALIDE"),
    sujetsRejetes: countByStatus(sujets, "REJETE"),
  });

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      if (role === "ADMINISTRATEUR") {
        const [usersRes, sujetsRes, encadrementsRes] =
          await Promise.allSettled([
            userApi.get("/utilisateurs"),
            sujetApi.get("/sujets"),
            encadrementApi.get("/encadrements"),
          ]);

        const users = normalizeArray(usersRes);
        const sujets = normalizeArray(sujetsRes);
        const encadrements = normalizeArray(encadrementsRes);

        setStats({
          ...initialStats,
          utilisateurs: users.length,
          enseignants: users.filter(
            (u) => u?.role === "ENSEIGNANT" || u?.role === "ROLE_ENSEIGNANT"
          ).length,
          etudiants: users.filter(
            (u) => u?.role === "ETUDIANT" || u?.role === "ROLE_ETUDIANT"
          ).length,
          ...buildSujetStats(sujets),
          encadrements: encadrements.length,
        });
      } else if (role === "ENSEIGNANT") {
        const [sujetsRes, encadrementsRes] = await Promise.allSettled([
          sujetApi.get("/sujets/mes-sujets"),
          encadrementApi.get("/encadrements/mes-encadrements"),
        ]);

        const sujets = normalizeArray(sujetsRes);
        const encadrements = normalizeArray(encadrementsRes);

        setStats({
          ...initialStats,
          ...buildSujetStats(sujets),
          encadrements: encadrements.length,
        });
      } else if (role === "ETUDIANT") {
        const [sujetsRes] = await Promise.allSettled([
          sujetApi.get("/sujets/disponibles"),
        ]);

        const sujets = normalizeArray(sujetsRes);

        setStats({
          ...initialStats,
          ...buildSujetStats(sujets),
        });
      } else {
        setStats(initialStats);
      }
    } catch (e) {
      setError("Erreur lors du chargement du tableau de bord.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <div>
          <span className="dashboard-kicker">Espace {role || "Utilisateur"}</span>
          <h1>Tableau de bord</h1>
          <p>Vue globale des informations importantes du système.</p>
        </div>

        <button className="refresh-btn" onClick={loadDashboard} disabled={loading}>
          {loading ? (
            <Loader2 className="spin" size={18} />
          ) : (
            <RefreshCw size={18} />
          )}
          Actualiser
        </button>
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      {loading ? (
        <div className="dashboard-loading">
          <Loader2 className="spin" size={32} />
          <span>Chargement des statistiques...</span>
        </div>
      ) : (
        <div className="dashboard-grid">
          {role === "ADMINISTRATEUR" && (
            <>
              <StatCard
                icon={<Users size={24} />}
                title="Utilisateurs"
                value={stats.utilisateurs}
                text="Comptes enregistrés"
              />
              <StatCard
                icon={<GraduationCap size={24} />}
                title="Étudiants"
                value={stats.etudiants}
                text="Étudiants inscrits"
              />
              <StatCard
                icon={<Users size={24} />}
                title="Enseignants"
                value={stats.enseignants}
                text="Encadreurs disponibles"
              />
            </>
          )}

          <StatCard
            icon={<BookOpen size={24} />}
            title="Sujets"
            value={stats.sujets}
            text={role === "ETUDIANT" ? "Sujets disponibles" : "Sujets enregistrés"}
          />

          <StatCard
            icon={<Clock size={24} />}
            title="En attente"
            value={stats.sujetsAttente}
            text="Sujets à valider"
            variant="warning"
          />

          <StatCard
            icon={<CheckCircle size={24} />}
            title="Validés"
            value={stats.sujetsValides}
            text="Sujets acceptés"
            variant="success"
          />

          <StatCard
            icon={<XCircle size={24} />}
            title="Rejetés"
            value={stats.sujetsRejetes}
            text="Sujets refusés"
            variant="danger"
          />

          {(role === "ADMINISTRATEUR" || role === "ENSEIGNANT") && (
            <StatCard
              icon={<GraduationCap size={24} />}
              title="Encadrements"
              value={stats.encadrements}
              text="Projets encadrés"
            />
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, title, value, text, variant = "" }) {
  return (
    <div className={`dashboard-card ${variant}`}>
      <div className="dashboard-icon">{icon}</div>
      <div>
        <h3>{title}</h3>
        <strong>{value}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}