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
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.content)) return data.content;
    return [];
  };

  const getError = (e) =>
    e?.response?.data?.message ||
    e?.response?.data?.error ||
    e?.userMessage ||
    "Erreur serveur ou service indisponible.";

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
        return "badge-success";
      case "EN_ATTENTE":
      case "EN_ATTENTE_VALIDATION":
      case "DEPOSE":
      case "DÉPOSÉ":
        return "badge-warning";
      case "REJETE":
      case "REJETÉ":
        return "badge-danger";
      default:
        return "";
    }
  };

  const estEnRetard = (livrable) => {
    if (!livrable?.dateLimite) return false;
    return new Date(livrable.dateLimite) < new Date();
  };

  const verifierNote20 = (valeur, nom) => {
    const n = Number(valeur);

    if (Number.isNaN(n) || n < 0 || n > 20) {
      setError(`${nom} doit être compris entre 0 et 20.`);
      return false;
    }

    return true;
  };

  const load = async () => {
    setError("");

    try {
      const endpoint =
        role === "ADMINISTRATEUR"
          ? "/encadrements"
          : "/encadrements/mes-encadrements";

      const res = await encadrementApi.get(endpoint);
      setEncadrements(safeArray(res.data));
    } catch (e) {
      setError(getError(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetData = () => {
    setIndicateurs(null);
    setHist([]);
    setSuivis([]);
    setLivrables([]);
    setEvaluations([]);
  };

  const charger = async (id) => {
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
      setSuivis(
        suivisRes.status === "fulfilled" ? safeArray(suivisRes.value.data) : []
      );
      setLivrables(
        livrablesRes.status === "fulfilled"
          ? safeArray(livrablesRes.value.data)
          : []
      );
      setEvaluations(
        evalRes.status === "fulfilled" ? safeArray(evalRes.value.data) : []
      );

      const failed = results.filter((r) => r.status === "rejected");

      if (failed.length > 0) {
        setError("Certaines données n’ont pas pu être chargées.");
      }
    } catch (e) {
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  const creerSuivi = async (e) => {
    e.preventDefault();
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

    const observations =
      form.observations.trim() || "Suivi pédagogique ajouté par l’enseignant.";

    const recommandations =
      form.recommandations.trim() ||
      "Poursuivre le travail et améliorer les points signalés.";

    setLoading(true);

    try {
      await suiviApi.post("/suivi", {
        encadrementId: Number(selected),
        avancementPourcentage: avancement,
        qualiteTravail: Number(form.qualiteTravail),
        respectDelais: Number(form.respectDelais),
        participationEtudiant: Number(form.participationEtudiant),
        observations,
        recommandations,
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
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  const evaluer = async (e) => {
    e.preventDefault();
    setError("");
    setMsg("");

    if (!selected) {
      setError("Veuillez choisir un encadrement.");
      return;
    }

    if (!verifierNote20(evalForm.noteGlobale, "La note globale")) return;

    setLoading(true);

    try {
      await suiviApi.post("/evaluations", {
        encadrementId: Number(selected),
        noteGlobale: Number(evalForm.noteGlobale),
        appreciation:
          evalForm.appreciation.trim() ||
          "Évaluation globale du travail de l’étudiant.",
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
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  const rapport = async (type) => {
    if (!selected) {
      setError("Veuillez choisir un encadrement.");
      return;
    }

    setError("");
    setMsg("");
    setLoading(true);

    try {
      const res = await suiviApi.get(`/rapports/${selected}/${type}`, {
        responseType: "blob",
      });

      const extension = type === "pdf" ? "pdf" : "xlsx";
      const mimeType =
        type === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

      const blob = new Blob([res.data], { type: mimeType });
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport-suivi-${selected}.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);

      setMsg(
        type === "pdf"
          ? "Rapport PDF téléchargé avec succès."
          : "Rapport Excel téléchargé avec succès."
      );
    } catch (e) {
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  const ouvrirLivrable = async (livrable) => {
    if (!livrable?.id) {
      setError("Livrable invalide.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await livrableApi.get(`/livrables/${livrable.id}/download`, {
        responseType: "blob",
      });

      const nomFichier =
        livrable.nomFichierOriginal ||
        livrable.nomFichier ||
        `livrable-${livrable.id}`;

      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = nomFichier;
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(getError(e));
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

      <Card
        title="Choisir un projet"
        subtitle="Sélectionnez un encadrement pour afficher ses données."
      >
        <select value={selected} onChange={(e) => charger(e.target.value)}>
          <option value="">Choisir un encadrement</option>

          {encadrements.map((encadrement, index) => (
            <option key={encadrement.id || index} value={encadrement.id}>
              {(encadrement.sujetTitre || "Sujet sans titre") +
                " - " +
                (encadrement.etudiantNomComplet || "Étudiant")}
            </option>
          ))}
        </select>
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
                <strong>
                  {indicateurs.nombreLivrables ?? livrables.length}
                </strong>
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
          </div>

          <Card
            title="Rapports PDF / Excel"
            subtitle="Génération automatique du rapport complet du projet."
          >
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
        <Card
          title="Travaux déposés par l’étudiant"
          subtitle="Livrables liés à cet encadrement."
        >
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

                      {estEnRetard(livrable) && (
                        <Badge className="badge-danger">En retard</Badge>
                      )}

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
                  onChange={(e) =>
                    setForm({
                      ...form,
                      avancementPourcentage: e.target.value,
                    })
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
                  onChange={(e) =>
                    setForm({
                      ...form,
                      participationEtudiant: e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group full">
                <label>Observations</label>
                <textarea
                  value={form.observations}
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
                  onChange={(e) =>
                    setEvalForm({
                      ...evalForm,
                      noteGlobale: e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Appréciation</label>
                <textarea
                  value={evalForm.appreciation}
                  onChange={(e) =>
                    setEvalForm({
                      ...evalForm,
                      appreciation: e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Points forts</label>
                <textarea
                  value={evalForm.pointsForts}
                  onChange={(e) =>
                    setEvalForm({
                      ...evalForm,
                      pointsForts: e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Points à améliorer</label>
                <textarea
                  value={evalForm.pointsAAmeliorer}
                  onChange={(e) =>
                    setEvalForm({
                      ...evalForm,
                      pointsAAmeliorer: e.target.value,
                    })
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
                    <span className="progress-label">
                      Progression du projet
                    </span>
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
                        Math.max(
                          0,
                          Number(suivi.avancementPourcentage || 0)
                        )
                      )}%`,
                    }}
                  />
                </div>

                <div className="meta">
                  <span>Qualité : {suivi.qualiteTravail ?? 0}/20</span>
                  <span>Délais : {suivi.respectDelais ?? 0}/20</span>
                  <span>
                    Participation : {suivi.participationEtudiant ?? 0}/20
                  </span>
                  <span>{formatDate(suivi.dateSuivi)}</span>
                </div>

                <p>{suivi.observations || "Aucune observation."}</p>

                {suivi.recommandations && (
                  <p>
                    <strong>Recommandations :</strong>{" "}
                    {suivi.recommandations}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Évaluations" subtitle="Évaluations enregistrées pour ce projet.">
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
                    <strong>Points forts :</strong>{" "}
                    {evaluation.pointsForts}
                  </p>
                )}

                {evaluation.pointsAAmeliorer && (
                  <p>
                    <strong>Points à améliorer :</strong>{" "}
                    {evaluation.pointsAAmeliorer}
                  </p>
                )}

                <div className="meta">
                  <span>
                    {evaluation.enseignantNomComplet || "Enseignant"}
                  </span>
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
                    {formatDate(
                      action.dateAction ||
                        action.dateCreation ||
                        action.date
                    )}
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