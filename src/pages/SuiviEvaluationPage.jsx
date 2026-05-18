import { useEffect, useState } from "react";
import {
  BarChart3,
  FileSpreadsheet,
  FileText,
  History,
  Download,
  CheckCircle,
  AlertTriangle,
  Star,
  RefreshCw,
} from "lucide-react";

import { suiviApi, encadrementApi, livrableApi } from "../api/api";
import { getRole } from "../api/auth";
import { Card, Badge, ErrorBox, SuccessBox, Empty } from "../components/UI";

export default function SuiviEvaluationPage() {
  const role = getRole()?.replace("ROLE_", "");

  const [encadrements, setEncadrements] = useState([]);
  const [selected, setSelected] = useState("");

  const [indicateurs, setIndicateurs] = useState(null);
  const [hist, setHist] = useState([]);
  const [suivis, setSuivis] = useState([]);
  const [livrables, setLivrables] = useState([]);
  const [evaluations, setEvaluations] = useState([]);

  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    avancementPourcentage: 50,
    qualiteTravail: 15,
    respectDelais: 14,
    participationEtudiant: 16,
    observations: "",
    recommandations: "",
  });

  const [evalForm, setEvalForm] = useState({
    noteGlobale: 16,
    appreciation: "",
    pointsForts: "",
    pointsAAmeliorer: "",
  });

  const safeArray = (data) => {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.content)) return data.content;
    if (Array.isArray(data.data)) return data.data;
    return [];
  };

  const getError = (e, fallback = "Erreur serveur ou service indisponible.") => {
    const message =
      e?.response?.data?.message ||
      e?.response?.data?.error ||
      e?.response?.data?.details ||
      e?.userMessage ||
      e?.message ||
      fallback;

    if (
      e?.response?.status === 401 ||
      String(message).toLowerCase().includes("token") ||
      String(message).toLowerCase().includes("jwt")
    ) {
      localStorage.clear();

      setTimeout(() => {
        window.location.href = "/login";
      }, 1000);

      return "Session expirée. Redirection vers la page de connexion...";
    }

    if (e?.response?.status === 403) {
      return "Accès refusé. Vous n’avez pas les droits nécessaires.";
    }

    if (e?.response?.status === 404) {
      return "Ressource introuvable.";
    }

    if (e?.code === "ERR_NETWORK") {
      return "Service indisponible. Vérifiez que les microservices sont démarrés.";
    }

    return typeof message === "string" ? message : fallback;
  };

  const formatDate = (value) => {
    if (!value) return "Date non définie";

    try {
      return new Date(value).toLocaleString("fr-FR");
    } catch {
      return value;
    }
  };

  const risqueClass = (risque) => {
    switch ((risque || "").toUpperCase()) {
      case "FAIBLE":
        return "badge-success";
      case "MOYEN":
        return "badge-warning";
      case "ELEVE":
      case "ÉLEVÉ":
        return "badge-danger";
      default:
        return "";
    }
  };

  const statutClass = (statut) => {
    switch ((statut || "").toUpperCase()) {
      case "VALIDE":
      case "VALIDÉ":
      case "EVALUE":
      case "ÉVALUÉ":
        return "badge-success";
      case "EN_ATTENTE":
      case "EN_ATTENTE_VALIDATION":
      case "DEPOSE":
      case "DÉPOSÉ":
      case "EN_RETARD":
        return "badge-warning";
      case "REJETE":
      case "REJETÉ":
        return "badge-danger";
      default:
        return "";
    }
  };

  const projetClass = (statut) => {
    switch ((statut || "").toUpperCase()) {
      case "TERMINE":
        return "badge-success";
      case "A_SURVEILLER":
        return "badge-danger";
      case "EN_ATTENTION":
      case "EN_COURS":
        return "badge-warning";
      default:
        return "";
    }
  };

  const verifierNote20 = (valeur, nom) => {
    const n = Number(valeur);

    if (Number.isNaN(n) || n < 0 || n > 20) {
      setError(`${nom} doit être compris entre 0 et 20.`);
      return false;
    }

    return true;
  };

  const resetData = () => {
    setIndicateurs(null);
    setHist([]);
    setSuivis([]);
    setLivrables([]);
    setEvaluations([]);
  };

  const load = async () => {
    if (loading) return;

    setError("");
    setMsg("");

    try {
      setLoading(true);

      const endpoint =
        role === "ADMINISTRATEUR"
          ? "/encadrements"
          : "/encadrements/mes-encadrements";

      const res = await encadrementApi.get(endpoint);
      setEncadrements(safeArray(res.data));
    } catch (e) {
      setError(getError(e, "Erreur lors du chargement des encadrements."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const charger = async (id) => {
    if (loading) return;

    if (!id) {
      setSelected("");
      resetData();
      return;
    }

    setSelected(id);
    setError("");
    setMsg("");
    setLoading(true);

    try {
      const results = await Promise.allSettled([
        suiviApi.get(`/indicateurs/${id}`),
        suiviApi.get(`/historique/encadrement/${id}`),
        suiviApi.get(`/suivi/encadrement/${id}`),
        livrableApi.get(`/livrables/encadrement/${id}`),
        suiviApi.get(`/evaluations/encadrement/${id}`),
      ]);

      const [indRes, histRes, suivisRes, livrablesRes, evalRes] = results;

      setIndicateurs(indRes.status === "fulfilled" ? indRes.value.data : null);
      setHist(histRes.status === "fulfilled" ? safeArray(histRes.value.data) : []);
      setSuivis(suivisRes.status === "fulfilled" ? safeArray(suivisRes.value.data) : []);
      setLivrables(livrablesRes.status === "fulfilled" ? safeArray(livrablesRes.value.data) : []);
      setEvaluations(evalRes.status === "fulfilled" ? safeArray(evalRes.value.data) : []);

      const erreurs = [];

      if (indRes.status === "rejected") erreurs.push("indicateurs");
      if (histRes.status === "rejected") erreurs.push("historique");
      if (suivisRes.status === "rejected") erreurs.push("suivis");
      if (livrablesRes.status === "rejected") erreurs.push("livrables");
      if (evalRes.status === "rejected") erreurs.push("évaluations");

      if (erreurs.length > 0) {
        setError("Chargement partiel : impossible de charger " + erreurs.join(", ") + ".");
      }
    } catch (e) {
      setError(getError(e, "Erreur lors du chargement du projet."));
    } finally {
      setLoading(false);
    }
  };

  const creerSuivi = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setMsg("");

    if (!selected) {
      setError("Veuillez choisir un encadrement.");
      return;
    }

    const avancement = Number(form.avancementPourcentage);

    if (Number.isNaN(avancement) || avancement < 0 || avancement > 100) {
      setError("L’avancement doit être compris entre 0 et 100.");
      return;
    }

    if (!verifierNote20(form.qualiteTravail, "La qualité du travail")) return;
    if (!verifierNote20(form.respectDelais, "Le respect des délais")) return;
    if (!verifierNote20(form.participationEtudiant, "La participation")) return;

    if (!form.observations.trim()) {
      setError("Les observations sont obligatoires.");
      return;
    }

    try {
      setLoading(true);

      await suiviApi.post("/suivi", {
        encadrementId: Number(selected),
        avancementPourcentage: avancement,
        qualiteTravail: Number(form.qualiteTravail),
        respectDelais: Number(form.respectDelais),
        participationEtudiant: Number(form.participationEtudiant),
        observations: form.observations.trim(),
        recommandations:
          form.recommandations.trim() ||
          "Poursuivre le travail et améliorer les points signalés.",
      });

      setMsg("Suivi ajouté avec succès.");

      setForm({
        avancementPourcentage: 50,
        qualiteTravail: 15,
        respectDelais: 14,
        participationEtudiant: 16,
        observations: "",
        recommandations: "",
      });

      await charger(selected);
    } catch (e) {
      setError(getError(e, "Erreur lors de la création du suivi."));
    } finally {
      setLoading(false);
    }
  };

  const evaluer = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setMsg("");

    if (!selected) {
      setError("Veuillez choisir un encadrement.");
      return;
    }

    if (!verifierNote20(evalForm.noteGlobale, "La note globale")) return;

    if (!evalForm.appreciation.trim()) {
      setError("L’appréciation est obligatoire.");
      return;
    }

    try {
      setLoading(true);

      await suiviApi.post("/evaluations", {
        encadrementId: Number(selected),
        noteGlobale: Number(evalForm.noteGlobale),
        appreciation: evalForm.appreciation.trim(),
        pointsForts: evalForm.pointsForts.trim(),
        pointsAAmeliorer: evalForm.pointsAAmeliorer.trim(),
      });

      setMsg("Évaluation enregistrée avec succès.");

      setEvalForm({
        noteGlobale: 16,
        appreciation: "",
        pointsForts: "",
        pointsAAmeliorer: "",
      });

      await charger(selected);
    } catch (e) {
      setError(getError(e, "Erreur lors de l’évaluation."));
    } finally {
      setLoading(false);
    }
  };

  const rapport = async (type) => {
    if (loading) return;

    if (!selected) {
      setError("Veuillez choisir un encadrement.");
      return;
    }

    setError("");
    setMsg("");

    try {
      setLoading(true);

      const res = await suiviApi.get(`/rapports/${selected}/${type}`, {
        responseType: "blob",
      });

      const extension = type === "pdf" ? "pdf" : "xlsx";
      const defaultMime =
        type === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

      const contentType = res.headers["content-type"] || defaultMime;
      const blob = new Blob([res.data], { type: contentType });
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport-suivi-${selected}.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);

      setMsg(type === "pdf" ? "Rapport PDF téléchargé." : "Rapport Excel téléchargé.");
    } catch (e) {
      setError(getError(e, "Erreur lors du téléchargement du rapport."));
    } finally {
      setLoading(false);
    }
  };

  const ouvrirLivrable = async (livrable) => {
    if (loading) return;

    if (!livrable?.id) {
      setError("Livrable invalide.");
      return;
    }

    setError("");

    try {
      setLoading(true);

      let res;

      try {
        res = await livrableApi.get(`/livrables/${livrable.id}/download`, {
          responseType: "blob",
        });
      } catch {
        res = await livrableApi.get(`/livrables/${livrable.id}/telecharger`, {
          responseType: "blob",
        });
      }

      const nomFichier =
        livrable.nomFichierOriginal ||
        livrable.nomFichierStocke ||
        livrable.nomFichier ||
        `livrable-${livrable.id}`;

      const contentType = res.headers["content-type"] || "application/octet-stream";
      const blob = new Blob([res.data], { type: contentType });
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = nomFichier;
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(getError(e, "Erreur lors du téléchargement du livrable."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="suivi-page">
      <ErrorBox message={error} />
      <SuccessBox message={msg} />

      <div className="page-header-pro">
        <div>
          <span className="page-kicker">4.5 Suivi & Évaluation</span>
          <h1>Analyse des projets</h1>
          <p>
            Indicateurs d’avancement, historique des actions, évaluations,
            livrables et rapports PDF/Excel.
          </p>
        </div>
      </div>

      <Card title="Choisir un projet" subtitle="Sélectionnez un encadrement.">
        <div className="actions">
          <select
            value={selected}
            disabled={loading}
            onChange={(e) => charger(e.target.value)}
          >
            <option value="">Choisir un encadrement</option>

            {encadrements.map((encadrement, index) => (
              <option key={encadrement.id || index} value={encadrement.id}>
                {(encadrement.sujetTitre || "Sujet sans titre") +
                  " - " +
                  (encadrement.etudiantNomComplet || "Étudiant") +
                  " - " +
                  (encadrement.typeEncadreur || "")}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="secondary-btn"
            disabled={loading}
            onClick={load}
          >
            <RefreshCw size={16} />
            Actualiser
          </button>
        </div>
      </Card>

      {loading && <Empty text="Chargement en cours..." />}

      {indicateurs && (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <BarChart3 size={24} />
              <div>
                <span>Avancement</span>
                <strong>{indicateurs.avancementActuel ?? 0}%</strong>
              </div>
            </div>

            <div className="stat-card">
              <FileText size={24} />
              <div>
                <span>Livrables</span>
                <strong>{indicateurs.nombreLivrables ?? livrables.length}</strong>
              </div>
            </div>

            <div className="stat-card">
              <CheckCircle size={24} />
              <div>
                <span>Moyenne livrables</span>
                <strong>{indicateurs.moyenneLivrables ?? 0}/20</strong>
              </div>
            </div>

            <div className="stat-card">
              <AlertTriangle size={24} />
              <div>
                <span>Risque</span>
                <strong>{indicateurs.niveauRisque || "NON DÉFINI"}</strong>
              </div>
            </div>

            <div className="stat-card">
              <CheckCircle size={24} />
              <div>
                <span>Statut projet</span>
                <strong>{indicateurs.statutProjet || "EN_COURS"}</strong>
                <br />
                <Badge className={projetClass(indicateurs.statutProjet)}>
                  {indicateurs.statutProjet || "EN_COURS"}
                </Badge>
              </div>
            </div>
          </div>

          <Card title="Rapports PDF / Excel" subtitle="Rapport complet du projet.">
            <div className="actions">
              <button
                type="button"
                className="primary-btn"
                disabled={loading}
                onClick={() => rapport("pdf")}
              >
                <Download size={17} />
                Télécharger PDF
              </button>

              <button
                type="button"
                className="secondary-btn"
                disabled={loading}
                onClick={() => rapport("excel")}
              >
                <FileSpreadsheet size={17} />
                Télécharger Excel
              </button>
            </div>
          </Card>
        </>
      )}

      {selected && (
        <Card title="Travaux déposés par l’étudiant" subtitle="Livrables liés.">
          {livrables.length === 0 ? (
            <Empty text="Aucun livrable déposé pour ce projet." />
          ) : (
            <div className="cards-list">
              {livrables.map((livrable, index) => (
                <div key={livrable.id || index} className="item-card">
                  <div className="suivi-head">
                    <div>
                      <h3>{livrable.typeLivrable || "Livrable"}</h3>
                      <p>
                        Version : v{livrable.version || 1} — Statut :{" "}
                        {livrable.statut || "-"}
                      </p>
                    </div>

                    <div className="actions">
                      <Badge className={statutClass(livrable.statut)}>
                        {livrable.statut || "NON DÉFINI"}
                      </Badge>

                      <Badge>
                        {livrable.note !== null && livrable.note !== undefined
                          ? `${livrable.note}/20`
                          : "Non évalué"}
                      </Badge>
                    </div>
                  </div>

                  <div className="meta">
                    <span>
                      {livrable.nomFichierOriginal ||
                        livrable.nomFichierStocke ||
                        livrable.nomFichier ||
                        "Fichier"}
                    </span>

                    <span>{formatDate(livrable.dateDepot)}</span>
                  </div>

                  <button
                    type="button"
                    className="primary-btn"
                    disabled={loading}
                    onClick={() => ouvrirLivrable(livrable)}
                  >
                    Voir / télécharger
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {role === "ENSEIGNANT" && selected && (
        <div className="page-grid">
          <Card title="Créer un suivi" subtitle="Ajouter un état d’avancement.">
            <form className="form-grid" onSubmit={creerSuivi}>
              <div className="form-group">
                <label>Avancement (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.avancementPourcentage}
                  disabled={loading}
                  onChange={(e) =>
                    setForm({ ...form, avancementPourcentage: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Qualité du travail /20</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={form.qualiteTravail}
                  disabled={loading}
                  onChange={(e) =>
                    setForm({ ...form, qualiteTravail: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Respect des délais /20</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={form.respectDelais}
                  disabled={loading}
                  onChange={(e) =>
                    setForm({ ...form, respectDelais: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Participation /20</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={form.participationEtudiant}
                  disabled={loading}
                  onChange={(e) =>
                    setForm({ ...form, participationEtudiant: e.target.value })
                  }
                />
              </div>

              <div className="form-group full">
                <label>Observations</label>
                <textarea
                  value={form.observations}
                  disabled={loading}
                  onChange={(e) =>
                    setForm({ ...form, observations: e.target.value })
                  }
                  placeholder="Décrire l’état du projet..."
                />
              </div>

              <div className="form-group full">
                <label>Recommandations</label>
                <textarea
                  value={form.recommandations}
                  disabled={loading}
                  onChange={(e) =>
                    setForm({ ...form, recommandations: e.target.value })
                  }
                  placeholder="Conseils pour la suite..."
                />
              </div>

              <button type="submit" className="primary-btn" disabled={loading}>
                Ajouter suivi
              </button>
            </form>
          </Card>

          <Card title="Évaluation finale" subtitle="Noter et apprécier le projet.">
            <form className="form-grid" onSubmit={evaluer}>
              <div className="form-group">
                <label>Note globale /20</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={evalForm.noteGlobale}
                  disabled={loading}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, noteGlobale: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Appréciation</label>
                <textarea
                  value={evalForm.appreciation}
                  disabled={loading}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, appreciation: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Points forts</label>
                <textarea
                  value={evalForm.pointsForts}
                  disabled={loading}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, pointsForts: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Points à améliorer</label>
                <textarea
                  value={evalForm.pointsAAmeliorer}
                  disabled={loading}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, pointsAAmeliorer: e.target.value })
                  }
                />
              </div>

              <button type="submit" className="primary-btn" disabled={loading}>
                Évaluer
              </button>
            </form>
          </Card>
        </div>
      )}

      <Card title="Suivis" subtitle="Historique pédagogique du projet.">
        {suivis.length === 0 ? (
          <Empty text="Aucun suivi disponible." />
        ) : (
          <div className="cards-list">
            {suivis.map((suivi, index) => (
              <div key={suivi.id || index} className="item-card">
                <div className="suivi-head">
                  <div>
                    <strong>{suivi.avancementPourcentage ?? 0}%</strong>
                    <span className="progress-label">Progression du projet</span>
                  </div>

                  <Badge className={risqueClass(suivi.niveauRisque)}>
                    {suivi.niveauRisque || "RISQUE NON DÉFINI"}
                  </Badge>
                </div>

                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, Number(suivi.avancementPourcentage || 0))
                      )}%`,
                    }}
                  />
                </div>

                <div className="meta">
                  <span>Qualité : {suivi.qualiteTravail ?? 0}/20</span>
                  <span>Délais : {suivi.respectDelais ?? 0}/20</span>
                  <span>Participation : {suivi.participationEtudiant ?? 0}/20</span>
                  <span>{formatDate(suivi.dateSuivi)}</span>
                </div>

                <p>{suivi.observations || "Aucune observation."}</p>

                {suivi.recommandations && (
                  <p>
                    <strong>Recommandations :</strong> {suivi.recommandations}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Évaluations" subtitle="Évaluations enregistrées.">
        {evaluations.length === 0 ? (
          <Empty text="Aucune évaluation disponible." />
        ) : (
          <div className="cards-list">
            {evaluations.map((evaluation, index) => (
              <div key={evaluation.id || index} className="item-card">
                <div className="suivi-head">
                  <h3>Évaluation du projet</h3>

                  <Badge>
                    <Star size={14} />
                    {evaluation.noteGlobale ?? 0}/20
                  </Badge>
                </div>

                <p>
                  <strong>Appréciation :</strong>{" "}
                  {evaluation.appreciation || "Aucune appréciation."}
                </p>

                {evaluation.pointsForts && (
                  <p>
                    <strong>Points forts :</strong> {evaluation.pointsForts}
                  </p>
                )}

                {evaluation.pointsAAmeliorer && (
                  <p>
                    <strong>Points à améliorer :</strong>{" "}
                    {evaluation.pointsAAmeliorer}
                  </p>
                )}

                <div className="meta">
                  <span>{evaluation.enseignantNomComplet || "Enseignant"}</span>
                  <span>{formatDate(evaluation.dateEvaluation)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Historique des actions" subtitle="Traçabilité complète.">
        {hist.length === 0 ? (
          <Empty text="Aucune action enregistrée." />
        ) : (
          <div className="cards-list">
            {hist.map((action, index) => (
              <div key={action.id || index} className="item-card">
                <div className="suivi-head">
                  <h3>{action.titre || action.action || "Action"}</h3>
                  <History size={18} />
                </div>

                <p>{action.description || action.details || ""}</p>

                <div className="meta">
                  <span>{action.acteurNomComplet || "Utilisateur"}</span>
                  <span>{action.acteurRole || ""}</span>
                  <span>
                    {formatDate(action.dateAction || action.dateCreation || action.date)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}