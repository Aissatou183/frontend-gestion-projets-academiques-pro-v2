import { useState } from "react";
import { isAuthenticated, getRole } from "./api/auth";

import LoginPage from "./pages/LoginPage";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";

import UtilisateursPage from "./pages/admin/UtilisateursPage";
import SujetsPage from "./pages/SujetsPage";
import EncadrementsPage from "./pages/EncadrementsPage";
import LivrablesPage from "./pages/LivrablesPage";
import SuiviEvaluationPage from "./pages/SuiviEvaluationPage";
import SoutenancesPage from "./pages/SoutenancesPage";

export default function App() {
  const [auth, setAuth] = useState(isAuthenticated());
  const [page, setPage] = useState("dashboard");

  const role = getRole()?.replace("ROLE_", "");

  if (!auth) {
    return <LoginPage onLogin={() => setAuth(true)} />;
  }

  const renderPage = () => {
    switch (page) {
      case "dashboard":
        return <Dashboard setPage={setPage} />;

      case "utilisateurs":
        if (role !== "ADMINISTRATEUR") {
          return <Dashboard setPage={setPage} />;
        }
        return <UtilisateursPage />;

      case "sujets":
        return <SujetsPage />;

      case "encadrements":
        return <EncadrementsPage />;

      case "livrables":
        return <LivrablesPage />;

      case "suivi":
        return <SuiviEvaluationPage />;

      case "soutenances":
        return <SoutenancesPage />;

      default:
        return <Dashboard setPage={setPage} />;
    }
  };

  return (
    <Layout page={page} setPage={setPage}>
      {renderPage()}
    </Layout>
  );
}