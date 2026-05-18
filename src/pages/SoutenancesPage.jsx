import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle,
  UserPlus,
  Archive,
  Trash2,
  X,
  Users,
  RefreshCcw,
  PlayCircle,
  Pencil,
  Save,
  ClipboardCheck,
} from "lucide-react";

import { soutenanceApi, encadrementApi, userApi } from "../api/api";
import { getRole } from "../api/auth";
import { Card, Badge, ErrorBox, SuccessBox, Empty } from "../components/UI";

const normalizeArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const normalizeRole = (role = "") =>
  String(role || "").replace("ROLE_", "").trim().toUpperCase();

const roleLabel = {
  PRESIDENT: "Président",
  ENCADREUR: "Encadreur",
  EXAMINATEUR: "Examinateur",
  RAPPORTEUR: "Rapporteur",
  INVITE: "Invité",
};

const safeText = (value, fallback = "-") => {
  if (value === null || value === undefined || value === "") return fallback;
  return value;
};

const badgeType = (statut) => {
  switch (statut) {
    case "PLANIFIEE":
      return "warning";
    case "EN_COURS":
      return "info";
    case "TERMINEE":
      return "success";
    case "ARCHIVEE":
      return "primary";
    case "ANNULEE":
      return "danger";
    default:
      return "default";
  }
};

export default function SoutenancesPage() {
  const rawRole = getRole();
  const role = normalizeRole(rawRole);

  const isAdmin = role === "ADMINISTRATEUR" || role === "ADMIN";
  const isEnseignant = role === "ENSEIGNANT";

  const [showForm, setShowForm] = useState(false);
  const [showEvaluationForm, setShowEvaluationForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [evaluationSoutenanceId, setEvaluationSoutenanceId] = useState(null);

  const [soutenances, setSoutenances] = useState([]);
  const [encadrements, setEncadrements] = useState([]);
  const [enseignants, setEnseignants] = useState([]);

  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [form, setForm] = useState({
    encadrementId: "",
    dateSoutenance: "",
    heureDebut: "",
    heureFin: "",
    salle: "",
  });

  const [juryForm, setJuryForm] = useState({
    enseignantId: "",
    roleJury: "PRESIDENT",
  });

  const [membres, setMembres] = useState([]);

  const [evaluationForm, setEvaluationForm] = useState({
    noteRapport: "",
    notePresentation: "",
    noteReponses: "",
    observations: "",
    recommandations: "",
  });

  const getError = (e) => {
    const message =
      e?.response?.data?.message ||
      e?.response?.data?.error ||
      e?.userMessage ||
      e?.message ||
      "Erreur serveur ou service indisponible.";

    if (
      e?.response?.status === 401 ||
      String(message).toLowerCase().includes("token") ||
      String(message).toLowerCase().includes("jwt")
    ) {
      localStorage.clear();

      setTimeout(() => {
        window.location.href = "/login";
      }, 1000);

      return "Session expirée. Redirection vers la connexion...";
    }

    if (e?.response?.status === 403) {
      return "Accès refusé. Vérifiez votre rôle.";
    }

    if (e?.code === "ERR_NETWORK") {
      return "Service indisponible. Vérifiez que Docker est démarré.";
    }

    return message;
  };

  const clearFeedback = () => {
    setError("");
    setMsg("");
  };

  const formatDate = (date) => {
    if (!date) return "-";

    try {
      return new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "long",
      }).format(new Date(date));
    } catch {
      return date;
    }
  };

  const formatDateTime = (date) => {
    if (!date) return "-";

    try {
      return new Date(date).toLocaleString("fr-FR");
    } catch {
      return date;
    }
  };

  const enseignantsMap = useMemo(() => {
    const map = {};

    enseignants.forEach((e) => {
      map[Number(e.id)] = e;
    });

    return map;
  }, [enseignants]);

  const soutenancesTriees = useMemo(() => {
    return [...soutenances].sort((a, b) => {
      const da = new Date(a.dateSoutenance || 0);
      const db = new Date(b.dateSoutenance || 0);
      return db - da;
    });
  }, [soutenances]);

  const load = async () => {
    setError("");
    setLoading(true);

    try {
      const soutRes = await soutenanceApi.get(
        isAdmin ? "/soutenances" : "/soutenances/mes-soutenances"
      );

      setSoutenances(normalizeArray(soutRes.data));

      if (isAdmin) {
        const [encRes, ensRes] = await Promise.all([
          encadrementApi.get("/encadrements"),
          userApi.get("/utilisateurs/enseignants"),
        ]);

        setEncadrements(normalizeArray(encRes.data));
        setEnseignants(normalizeArray(ensRes.data));
      }
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  const resetForm = () => {
    setEditingId(null);

    setForm({
      encadrementId: "",
      dateSoutenance: "",
      heureDebut: "",
      heureFin: "",
      salle: "",
    });

    setJuryForm({
      enseignantId: "",
      roleJury: "PRESIDENT",
    });

    setMembres([]);
  };

  const resetEvaluationForm = () => {
    setEvaluationSoutenanceId(null);

    setEvaluationForm({
      noteRapport: "",
      notePresentation: "",
      noteReponses: "",
      observations: "",
      recommandations: "",
    });
  };

  const ouvrirFormAjout = () => {
    clearFeedback();
    resetEvaluationForm();
    setShowEvaluationForm(false);
    resetForm();
    setShowForm(true);
  };

  const fermerForm = () => {
    clearFeedback();
    resetForm();
    setShowForm(false);
  };

  const ouvrirEvaluation = (soutenance) => {
    clearFeedback();
    resetForm();
    setShowForm(false);

    setEvaluationSoutenanceId(soutenance.id);

    setEvaluationForm({
      noteRapport: "",
      notePresentation: "",
      noteReponses: "",
      observations: "",
      recommandations: "",
    });

    setShowEvaluationForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const fermerEvaluation = () => {
    clearFeedback();
    resetEvaluationForm();
    setShowEvaluationForm(false);
  };

  const modifierSoutenance = (soutenance) => {
    clearFeedback();

    if (!isAdmin) {
      setError("Action réservée à l’administrateur.");
      return;
    }

    if (soutenance.statut !== "PLANIFIEE") {
      setError("Impossible de modifier cette soutenance dans son état actuel.");
      return;
    }

    setShowEvaluationForm(false);
    resetEvaluationForm();

    const juryList = normalizeArray(soutenance.jury)
      .filter((m) => m.roleJury !== "ENCADREUR")
      .map((m) => ({
        enseignantId: Number(m.enseignantId),
        roleJury: m.roleJury,
        enseignantNomComplet:
          m.enseignantNomComplet || `Enseignant ${m.enseignantId}`,
      }));

    setEditingId(soutenance.id);

    setForm({
      encadrementId: soutenance.encadrementId || "",
      dateSoutenance: soutenance.dateSoutenance || "",
      heureDebut: soutenance.heureDebut || "",
      heureFin: soutenance.heureFin || "",
      salle: soutenance.salle || "",
    });

    setMembres(juryList);

    setJuryForm({
      enseignantId: "",
      roleJury: "EXAMINATEUR",
    });

    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const ajouterMembreLocal = () => {
    clearFeedback();

    if (!juryForm.enseignantId) {
      setError("Veuillez choisir un enseignant.");
      return;
    }

    const enseignantId = Number(juryForm.enseignantId);

    if (membres.some((m) => Number(m.enseignantId) === enseignantId)) {
      setError("Cet enseignant est déjà ajouté au jury.");
      return;
    }

    if (juryForm.roleJury === "ENCADREUR") {
      setError("L’encadreur est ajouté automatiquement par le backend.");
      return;
    }

    if (
      juryForm.roleJury === "PRESIDENT" &&
      membres.some((m) => m.roleJury === "PRESIDENT")
    ) {
      setError("Un seul président est autorisé.");
      return;
    }

    const enseignant = enseignantsMap[enseignantId];

    setMembres((prev) => [
      ...prev,
      {
        enseignantId,
        roleJury: juryForm.roleJury,
        enseignantNomComplet: enseignant
          ? `${enseignant.prenom || ""} ${enseignant.nom || ""}`.trim()
          : `Enseignant ${enseignantId}`,
      },
    ]);

    setJuryForm({
      enseignantId: "",
      roleJury: "EXAMINATEUR",
    });

    setMsg("Membre ajouté avec succès.");
  };

  const retirerMembre = (enseignantId) => {
    clearFeedback();

    setMembres((prev) =>
      prev.filter((m) => Number(m.enseignantId) !== Number(enseignantId))
    );
  };

  const validerFormulaire = () => {
    if (!isAdmin) {
      setError("Action réservée à l’administrateur.");
      return false;
    }

    if (!form.encadrementId) {
      setError("Veuillez choisir un encadrement.");
      return false;
    }

    if (!form.dateSoutenance) {
      setError("Veuillez choisir une date.");
      return false;
    }

    if (!form.heureDebut) {
      setError("Veuillez choisir l’heure de début.");
      return false;
    }

    if (!form.heureFin) {
      setError("Veuillez choisir l’heure de fin.");
      return false;
    }

    if (!form.salle.trim()) {
      setError("Veuillez saisir la salle.");
      return false;
    }

    if (form.heureFin <= form.heureDebut) {
      setError("L’heure de fin doit être supérieure à l’heure de début.");
      return false;
    }

    const hasPresident = membres.some((m) => m.roleJury === "PRESIDENT");

    const hasMembreAcademique = membres.some(
      (m) => m.roleJury === "EXAMINATEUR" || m.roleJury === "RAPPORTEUR"
    );

    if (!hasPresident) {
      setError("Le jury doit contenir un président.");
      return false;
    }

    if (!hasMembreAcademique) {
      setError("Le jury doit contenir au moins un examinateur ou rapporteur.");
      return false;
    }

    return true;
  };

  const validerEvaluation = () => {
    if (!evaluationSoutenanceId) {
      setError("Aucune soutenance sélectionnée pour l’évaluation.");
      return false;
    }

    const noteRapport = Number(evaluationForm.noteRapport);
    const notePresentation = Number(evaluationForm.notePresentation);
    const noteReponses = Number(evaluationForm.noteReponses);

    if (Number.isNaN(noteRapport) || noteRapport < 0 || noteRapport > 20) {
      setError("La note du rapport doit être comprise entre 0 et 20.");
      return false;
    }

    if (
      Number.isNaN(notePresentation) ||
      notePresentation < 0 ||
      notePresentation > 20
    ) {
      setError("La note de présentation doit être comprise entre 0 et 20.");
      return false;
    }

    if (Number.isNaN(noteReponses) || noteReponses < 0 || noteReponses > 20) {
      setError("La note des réponses doit être comprise entre 0 et 20.");
      return false;
    }

    return true;
  };

  const enregistrerSoutenance = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!validerFormulaire()) return;

    const payload = {
      encadrementId: Number(form.encadrementId),
      dateSoutenance: form.dateSoutenance,
      heureDebut: form.heureDebut,
      heureFin: form.heureFin,
      salle: form.salle.trim(),
      membres: membres.map((m) => ({
        enseignantId: Number(m.enseignantId),
        roleJury: m.roleJury,
      })),
    };

    setActionLoading(true);

    try {
      if (editingId) {
        await soutenanceApi.put(`/soutenances/${editingId}`, payload);
        setMsg("Soutenance modifiée avec succès.");
      } else {
        await soutenanceApi.post("/soutenances", payload);
        setMsg("Soutenance planifiée avec succès.");
      }

      resetForm();
      setShowForm(false);

      await load();
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setActionLoading(false);
    }
  };

  const enregistrerEvaluation = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!validerEvaluation()) return;

    const payload = {
      noteRapport: Number(evaluationForm.noteRapport),
      notePresentation: Number(evaluationForm.notePresentation),
      noteReponses: Number(evaluationForm.noteReponses),
      observations: evaluationForm.observations.trim(),
      recommandations: evaluationForm.recommandations.trim(),
    };

    setActionLoading(true);

    try {
      await soutenanceApi.post(
        `/soutenances/${evaluationSoutenanceId}/evaluation`,
        payload
      );

      setMsg("Soutenance évaluée avec succès.");

      fermerEvaluation();

      await load();
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setActionLoading(false);
    }
  };

  const demarrer = async (id) => {
    if (!window.confirm("Démarrer cette soutenance ?")) return;

    clearFeedback();
    setActionLoading(true);

    try {
      await soutenanceApi.put(`/soutenances/${id}/demarrer`);
      setMsg("Soutenance démarrée avec succès.");
      await load();
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setActionLoading(false);
    }
  };

  const terminer = async (id) => {
    if (!window.confirm("Terminer cette soutenance ?")) return;

    clearFeedback();
    setActionLoading(true);

    try {
      await soutenanceApi.put(`/soutenances/${id}/terminer`);
      setMsg("Soutenance terminée avec succès.");
      await load();
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setActionLoading(false);
    }
  };

  const annuler = async (id) => {
    if (!window.confirm("Annuler cette soutenance ?")) return;

    clearFeedback();
    setActionLoading(true);

    try {
      await soutenanceApi.put(`/soutenances/${id}/annuler`);
      setMsg("Soutenance annulée avec succès.");
      await load();
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setActionLoading(false);
    }
  };

  const archiver = async (id) => {
    if (!window.confirm("Archiver le rapport final de cette soutenance ?")) {
      return;
    }

    clearFeedback();
    setActionLoading(true);

    try {
      await soutenanceApi.put(`/soutenances/${id}/archiver`);
      setMsg("Rapport final archivé avec succès.");
      await load();
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setActionLoading(false);
    }
  };

  const supprimer = async (id) => {
    if (!window.confirm("Supprimer définitivement cette soutenance ?")) return;

    clearFeedback();
    setActionLoading(true);

    try {
      await soutenanceApi.delete(`/soutenances/${id}`);
      setMsg("Soutenance supprimée avec succès.");
      await load();
    } catch (e) {
      setMsg("");
      setError(getError(e));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="soutenances-page">
      <ErrorBox message={error} />
      <SuccessBox message={msg} />

      <div className="page-header-pro">
        <div>
          <span className="page-kicker">4.6 Soutenances</span>

          <h1>Gestion des soutenances</h1>

          <p>
            Planification des soutenances, constitution des jurys, évaluation
            finale et archivage des rapports.
          </p>
        </div>

        <div className="card-actions">
          {isAdmin && (
            <button
              type="button"
              className="primary-btn"
              disabled={actionLoading}
              onClick={() => {
                if (showForm) {
                  fermerForm();
                } else {
                  ouvrirFormAjout();
                }
              }}
            >
              <CalendarDays size={16} />
              {showForm ? "Cacher le formulaire" : "Planifier une soutenance"}
            </button>
          )}

          <button
            type="button"
            className="secondary-btn"
            onClick={load}
            disabled={loading || actionLoading}
          >
            <RefreshCcw size={16} />
            Actualiser
          </button>
        </div>
      </div>

      {isAdmin && showForm && (
        <Card
          title={
            editingId ? "Modifier une soutenance" : "Planifier une soutenance"
          }
          subtitle={
            editingId
              ? "Modification autorisée uniquement pour une soutenance planifiée."
              : "L’encadreur principal est ajouté automatiquement côté backend."
          }
        >
          <form className="form-grid" onSubmit={enregistrerSoutenance}>
            <div className="form-group full">
              <label>Encadrement</label>

              <select
                value={form.encadrementId}
                disabled={!!editingId || actionLoading}
                onChange={(e) =>
                  setForm({ ...form, encadrementId: e.target.value })
                }
              >
                <option value="">Choisir un encadrement</option>

                {encadrements.map((e) => (
                  <option key={e.id} value={e.id}>
                    {safeText(e.sujetTitre, "Sujet sans titre")} -{" "}
                    {safeText(e.etudiantNomComplet, "Étudiant non défini")}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Date</label>

              <input
                type="date"
                value={form.dateSoutenance}
                disabled={actionLoading}
                onChange={(e) =>
                  setForm({ ...form, dateSoutenance: e.target.value })
                }
              />
            </div>

            <div className="form-group">
              <label>Heure début</label>

              <input
                type="time"
                value={form.heureDebut}
                disabled={actionLoading}
                onChange={(e) =>
                  setForm({ ...form, heureDebut: e.target.value })
                }
              />
            </div>

            <div className="form-group">
              <label>Heure fin</label>

              <input
                type="time"
                value={form.heureFin}
                disabled={actionLoading}
                onChange={(e) =>
                  setForm({ ...form, heureFin: e.target.value })
                }
              />
            </div>

            <div className="form-group">
              <label>Salle</label>

              <input
                placeholder="Ex : Salle 12"
                value={form.salle}
                disabled={actionLoading}
                onChange={(e) => setForm({ ...form, salle: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Enseignant jury</label>

              <select
                value={juryForm.enseignantId}
                disabled={actionLoading}
                onChange={(e) =>
                  setJuryForm({ ...juryForm, enseignantId: e.target.value })
                }
              >
                <option value="">Choisir un enseignant</option>

                {enseignants.map((ens) => (
                  <option key={ens.id} value={ens.id}>
                    {`${ens.prenom || ""} ${ens.nom || ""}`.trim() ||
                      ens.email ||
                      `Enseignant ${ens.id}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Rôle dans le jury</label>

              <select
                value={juryForm.roleJury}
                disabled={actionLoading}
                onChange={(e) =>
                  setJuryForm({ ...juryForm, roleJury: e.target.value })
                }
              >
                <option value="PRESIDENT">Président</option>
                <option value="EXAMINATEUR">Examinateur</option>
                <option value="RAPPORTEUR">Rapporteur</option>
                <option value="INVITE">Invité</option>
              </select>
            </div>

            <div className="form-group">
              <label>&nbsp;</label>

              <button
                type="button"
                className="secondary-btn"
                disabled={actionLoading}
                onClick={ajouterMembreLocal}
              >
                <UserPlus size={16} />
                Ajouter membre
              </button>
            </div>

            <div className="form-group full">
              <label>Membres du jury choisis</label>

              {membres.length === 0 ? (
                <Empty text="Aucun membre ajouté. Ajoutez au moins un président et un examinateur ou rapporteur." />
              ) : (
                <div className="cards-list">
                  {membres.map((m) => (
                    <div key={m.enseignantId} className="item-card compact-card">
                      <div className="suivi-head">
                        <div>
                          <h3>{safeText(m.enseignantNomComplet)}</h3>
                          <p>{roleLabel[m.roleJury] || m.roleJury}</p>
                        </div>

                        <button
                          type="button"
                          className="danger-btn"
                          disabled={actionLoading}
                          onClick={() => retirerMembre(m.enseignantId)}
                        >
                          <X size={15} />
                          Retirer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="form-group full">
              <div className="card-actions">
                <button
                  type="submit"
                  className="primary-btn"
                  disabled={actionLoading}
                >
                  {editingId ? <Save size={16} /> : <CalendarDays size={16} />}
                  {editingId
                    ? "Enregistrer les modifications"
                    : "Enregistrer la soutenance"}
                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  disabled={actionLoading}
                  onClick={fermerForm}
                >
                  <X size={16} />
                  Annuler
                </button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {showEvaluationForm && (
        <Card
          title="Évaluer la soutenance"
          subtitle="Saisir les notes du rapport, de la présentation et des réponses."
        >
          <form className="form-grid" onSubmit={enregistrerEvaluation}>
            <div className="form-group">
              <label>Note rapport /20</label>

              <input
                type="number"
                min="0"
                max="20"
                step="0.5"
                value={evaluationForm.noteRapport}
                disabled={actionLoading}
                onChange={(e) =>
                  setEvaluationForm({
                    ...evaluationForm,
                    noteRapport: e.target.value,
                  })
                }
              />
            </div>

            <div className="form-group">
              <label>Note présentation /20</label>

              <input
                type="number"
                min="0"
                max="20"
                step="0.5"
                value={evaluationForm.notePresentation}
                disabled={actionLoading}
                onChange={(e) =>
                  setEvaluationForm({
                    ...evaluationForm,
                    notePresentation: e.target.value,
                  })
                }
              />
            </div>

            <div className="form-group">
              <label>Note réponses /20</label>

              <input
                type="number"
                min="0"
                max="20"
                step="0.5"
                value={evaluationForm.noteReponses}
                disabled={actionLoading}
                onChange={(e) =>
                  setEvaluationForm({
                    ...evaluationForm,
                    noteReponses: e.target.value,
                  })
                }
              />
            </div>

            <div className="form-group full">
              <label>Observations</label>

              <textarea
                rows={3}
                value={evaluationForm.observations}
                disabled={actionLoading}
                onChange={(e) =>
                  setEvaluationForm({
                    ...evaluationForm,
                    observations: e.target.value,
                  })
                }
              />
            </div>

            <div className="form-group full">
              <label>Recommandations</label>

              <textarea
                rows={3}
                value={evaluationForm.recommandations}
                disabled={actionLoading}
                onChange={(e) =>
                  setEvaluationForm({
                    ...evaluationForm,
                    recommandations: e.target.value,
                  })
                }
              />
            </div>

            <div className="form-group full">
              <div className="card-actions">
                <button
                  type="submit"
                  className="success-btn"
                  disabled={actionLoading}
                >
                  <ClipboardCheck size={16} />
                  Enregistrer l’évaluation
                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  disabled={actionLoading}
                  onClick={fermerEvaluation}
                >
                  <X size={16} />
                  Cacher le formulaire
                </button>
              </div>
            </div>
          </form>
        </Card>
      )}

      <Card title="Soutenances" subtitle="Liste des soutenances enregistrées.">
        {loading ? (
          <Empty text="Chargement des soutenances..." />
        ) : soutenancesTriees.length === 0 ? (
          <Empty text="Aucune soutenance disponible." />
        ) : (
          <div className="cards-grid">
            {soutenancesTriees.map((s) => {
              const juryList =
                normalizeArray(s.jury).length > 0
                  ? normalizeArray(s.jury)
                  : normalizeArray(s.membresJury);

              const peutEvaluer =
                s.statut === "EN_COURS" && (isAdmin || isEnseignant);

              return (
                <div className="item-card pro-card" key={s.id}>
                  <div className="suivi-head">
                    <div>
                      <h3>{safeText(s.sujetTitre, "Sujet sans titre")}</h3>
                      <p>
                        {safeText(s.etudiantNomComplet, "Étudiant non défini")}
                      </p>
                    </div>

                    <Badge type={badgeType(s.statut)}>
                      {safeText(s.statut, "NON_DEFINI")}
                    </Badge>
                  </div>

                  <div className="meta">
                    <span>
                      <CalendarDays size={14} />
                      {formatDate(s.dateSoutenance)}
                    </span>

                    <span>
                      {safeText(s.heureDebut)} - {safeText(s.heureFin)}
                    </span>

                    <span>Salle : {safeText(s.salle)}</span>
                  </div>

                  <div className="jury-box">
                    <h4>
                      <Users size={15} />
                      Jury
                    </h4>

                    {juryList.length === 0 ? (
                      <p>Aucun jury défini.</p>
                    ) : (
                      <div className="jury-list">
                        {juryList.map((m) => (
                          <div
                            key={
                              m.id || `${s.id}-${m.enseignantId}-${m.roleJury}`
                            }
                            className="jury-row"
                          >
                            <span>
                              {safeText(
                                m.enseignantNomComplet,
                                `Enseignant ${m.enseignantId || ""}`
                              )}
                            </span>

                            <Badge>
                              {roleLabel[m.roleJury] || safeText(m.roleJury)}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="meta">
                    <span>
                      Rapport final ID : {s.rapportFinalId || "Non lié"}
                    </span>

                    <span>Archive : {s.rapportArchive ? "Oui" : "Non"}</span>

                    {s.dateArchivage && (
                      <span>
                        Date archivage : {formatDateTime(s.dateArchivage)}
                      </span>
                    )}
                  </div>

                  <div className="card-actions">
                    {isAdmin && s.statut === "PLANIFIEE" && (
                      <button
                        type="button"
                        className="secondary-btn"
                        disabled={actionLoading}
                        onClick={() => modifierSoutenance(s)}
                      >
                        <Pencil size={15} />
                        Modifier
                      </button>
                    )}

                    {isAdmin && s.statut === "PLANIFIEE" && (
                      <button
                        type="button"
                        className="primary-btn"
                        disabled={actionLoading}
                        onClick={() => demarrer(s.id)}
                      >
                        <PlayCircle size={15} />
                        Démarrer
                      </button>
                    )}

                    {peutEvaluer && (
                      <button
                        type="button"
                        className="success-btn"
                        disabled={actionLoading}
                        onClick={() => ouvrirEvaluation(s)}
                      >
                        <ClipboardCheck size={15} />
                        Évaluer
                      </button>
                    )}

                    {isAdmin &&
                      (s.statut === "PLANIFIEE" || s.statut === "EN_COURS") && (
                        <button
                          type="button"
                          className="success-btn"
                          disabled={actionLoading}
                          onClick={() => terminer(s.id)}
                        >
                          <CheckCircle size={15} />
                          Terminer
                        </button>
                      )}

                    {isAdmin && s.statut === "TERMINEE" && !s.rapportArchive && (
                      <button
                        type="button"
                        className="primary-btn"
                        disabled={actionLoading}
                        onClick={() => archiver(s.id)}
                      >
                        <Archive size={15} />
                        Archiver
                      </button>
                    )}

                    {isAdmin &&
                      (s.statut === "PLANIFIEE" || s.statut === "EN_COURS") && (
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={actionLoading}
                          onClick={() => annuler(s.id)}
                        >
                          <X size={15} />
                          Annuler
                        </button>
                      )}

                    {isAdmin && s.statut !== "ARCHIVEE" && (
                      <button
                        type="button"
                        className="danger-btn"
                        disabled={actionLoading}
                        onClick={() => supprimer(s.id)}
                      >
                        <Trash2 size={15} />
                        Supprimer
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}