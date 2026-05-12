import {
  Users, BookOpen, GraduationCap, FileText, BarChart3,
  CalendarDays, LogOut, Home, Menu
} from "lucide-react";
import { getRole, getNomComplet, getEmail, logout } from "../api/auth";
import { useState } from "react";

export default function Layout({ page, setPage, children }) {
  const [open, setOpen] = useState(false);
  const role = getRole();

  const common = [{ key: "dashboard", label: "Tableau de bord", icon: Home }];

  const admin = [
    { key: "utilisateurs", label: "Utilisateurs", icon: Users },
    { key: "sujets", label: "Sujets", icon: BookOpen },
    { key: "encadrements", label: "Encadrements", icon: GraduationCap },
    { key: "livrables", label: "Livrables", icon: FileText },
    { key: "suivi", label: "Suivi & évaluation", icon: BarChart3 },
    { key: "soutenances", label: "Soutenances", icon: CalendarDays },
  ];

  const enseignant = [
    { key: "sujets", label: "Mes sujets", icon: BookOpen },
    { key: "encadrements", label: "Mes encadrements", icon: GraduationCap },
    { key: "livrables", label: "Livrables", icon: FileText },
    { key: "suivi", label: "Suivi & évaluation", icon: BarChart3 },
    { key: "soutenances", label: "Soutenances", icon: CalendarDays },
  ];

  const etudiant = [
    { key: "sujets", label: "Choisir sujet", icon: BookOpen },
    { key: "encadrements", label: "Mon encadrement", icon: GraduationCap },
    { key: "livrables", label: "Mes livrables", icon: FileText },
    { key: "suivi", label: "Mon avancement", icon: BarChart3 },
    { key: "soutenances", label: "Ma soutenance", icon: CalendarDays },
  ];

  const items = [
    ...common,
    ...(role === "ADMINISTRATEUR"
      ? admin
      : role === "ENSEIGNANT"
      ? enseignant
      : etudiant),
  ];

  return (
    <div className="app-shell">
      <div
        className={`mobile-overlay ${open ? "show" : ""}`}
        onClick={() => setOpen(false)}
      />

      <aside className={`sidebar ${open ? "show" : ""}`}>
        <div className="brand">
          <img src="/logo-uasz.png" alt="Logo UASZ" className="brand-img" />
          <div>
            <h2>UASZ Projets</h2>
            <p>L'excellence, ma référence</p>
          </div>
        </div>

        <nav className="nav">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={`nav-item ${page === item.key ? "active" : ""}`}
                onClick={() => {
                  setPage(item.key);
                  setOpen(false);
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button className="logout" onClick={logout}>
          <LogOut size={18} />
          <span>Déconnexion</span>
        </button>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(true)}>
            <Menu size={22} />
          </button>

          <div className="topbar-title">
            <img src="/logo-uasz.png" alt="Logo UASZ" />
            <div>
              <h1>Gestion des projets académiques</h1>
              <p>
                {role} • {getNomComplet()} • {getEmail()}
              </p>
            </div>
          </div>

          <button className="top-logout" onClick={logout}>
            <LogOut size={18} />
            <span>Quitter</span>
          </button>
        </header>

        <section className="content">{children}</section>
      </main>
    </div>
  );
}