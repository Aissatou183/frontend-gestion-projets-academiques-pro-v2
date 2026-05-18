import { useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  Plus,
  X,
  CalendarDays,
  Check,
  Search,
  FileText,
  Star,
  Ban,
  Trash2,
  Pencil,
} from "lucide-react";

import { livrableApi, encadrementApi } from "../api/api";
import { getRole } from "../api/auth";
import { Card, Empty } from "../components/UI";

const normalizeArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  return [];
};

const normalizeText = (value) =>
  value?.toString().trim().toUpperCase() || "";

const emptyEcheance = {
  id: null,
  typeLivrable: "PROPOSITION",
  niveau: "",
  dateLimite: "",
  description: "",
};

const emptyLivrableForm = {
  encadrementId: "",
  typeLivrable: "PROPOSITION",
};

const emptyEvaluation = {
  note: "",
  commentaire: "",
};

const typeLabel = (type) => {
  switch (type) {
    case "PROPOSITION":
      return "Proposition";
    case "RAPPORT_INTERMEDIAIRE":
      return "Rapport intermédiaire";
    case "RAPPORT_FINAL":
      return "Rapport final";
    default:
      return type || "-";
  }
};

const statutLabel = (statut) => {
  switch (statut) {
    case "DEPOSE":
      return "Déposé";
    case "EN_RETARD":
      return "En retard";
    case "VALIDE":
      return "Validé";
    case "REJETE":
      return "Rejeté";
    case "EVALUE":
      return "Évalué";
    default:
      return statut || "-";
  }
};

const niveauOf = (item) =>
  (
    item?.etudiantNiveau ||
    item?.niveau ||
    item?.niveauEtudiant ||
    item?.etudiant?.niveau ||
    ""
  )
    .toString()
    .trim()
    .toUpperCase();

const formatDateTime = (date) => {
  if (!date) return "-";

  try {
    return new Date(date).toLocaleString("fr-FR");
  } catch {
    return date;
  }
};

const toDateTimeLocalValue = (date) => {
  if (!date) return "";
  return date.toString().slice(0, 16);
};

export default function LivrablesPage() {
  const role = normalizeText(getRole()?.replace("ROLE_", ""));

  const isAdmin = role === "ADMINISTRATEUR";
  const isEtudiant = role === "ETUDIANT";
  const isEnseignant = role === "ENSEIGNANT";

  const [livrables, setLivrables] = useState([]);
  const [encadrements, setEncadrements] = useState([]);
  const [echeances, setEcheances] = useState([]);

  const [file, setFile] = useState(null);
  const [data, setData] = useState(emptyLivrableForm);
  const [echeance, setEcheance] = useState(emptyEcheance);

  const [selectedLivrable, setSelectedLivrable] = useState(null);
  const [evaluation, setEvaluation] = useState(emptyEvaluation);
  const [commentaireRejet, setCommentaireRejet] = useState("");

  const [showLivrableModal, setShowLivrableModal] = useState(false);
  const [showEcheanceModal, setShowEcheanceModal] = useState(false);
  const [showEvaluationModal, setShowEvaluationModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);

  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const [previewUrl, setPreviewUrl] = useState("");
  const [previewName, setPreviewName] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("TOUS");
  const [statutFilter, setStatutFilter] = useState("TOUS");
  const [page, setPage] = useState(1);

  const pageSize = 6;

  const getError = (e, fallback) =>
    e?.response?.data?.message ||
    e?.response?.data?.error ||
    e?.userMessage ||
    fallback;

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const closePreview = () => {
    if (previewUrl) {
      window.URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl("");
    setPreviewName("");
  };

  const resetLivrableForm = () => {
    if (loading) return;

    setData(emptyLivrableForm);
    setFile(null);
    setShowLivrableModal(false);
  };

  const resetEcheanceForm = () => {
    setEcheance(emptyEcheance);
    setErrors({});
  };

  const closeEcheanceModal = () => {
    if (loading) return;

    setShowEcheanceModal(false);
    resetEcheanceForm();
  };

  const closeEvaluationModal = () => {
    if (loading) return;

    setShowEvaluationModal(false);
    setSelectedLivrable(null);
    setEvaluation(emptyEvaluation);
  };

  const closeRejectModal = () => {
    if (loading) return;

    setShowRejectModal(false);
    setSelectedLivrable(null);
    setCommentaireRejet("");
  };

  const load = async () => {
    try {
      setLoading(true);

      const livrableUrl = isAdmin ? "/livrables" : "/livrables/mes-livrables";

      const [livRes, echRes] = await Promise.all([
        livrableApi.get(livrableUrl),
        livrableApi.get("/echeances"),
      ]);

      setLivrables(
        normalizeArray(livRes.data).sort(
          (a, b) => Number(b.id || 0) - Number(a.id || 0)
        )
      );

      setEcheances(
        normalizeArray(echRes.data).sort(
          (a, b) => Number(b.id || 0) - Number(a.id || 0)
        )
      );

      if (isEtudiant || isAdmin) {
        const encUrl = isAdmin
          ? "/encadrements"
          : "/encadrements/mes-encadrements";

        const encRes = await encadrementApi.get(encUrl);

        const encadrementsActifs = normalizeArray(encRes.data).filter(
          (enc) => normalizeText(enc?.statut) === "ACTIF"
        );

        setEncadrements(encadrementsActifs);
      }
    } catch (e) {
      showToast("error", getError(e, "Erreur lors du chargement."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, statutFilter]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        window.URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const echeanceMap = useMemo(() => {
    const map = {};

    echeances.forEach((e) => {
      if (e?.typeLivrable && e?.niveau) {
        const key = `${e.typeLivrable}_${normalizeText(e.niveau)}`;
        map[key] = e;
      }
    });

    return map;
  }, [echeances]);

  const getEcheanceForLivrable = (livrable) => {
    const niveau = niveauOf(livrable);

    if (niveau) {
      return echeanceMap[`${livrable.typeLivrable}_${niveau}`];
    }

    return echeances.find((e) => e.typeLivrable === livrable.typeLivrable);
  };

  const isEnRetard = (livrable) => {
    const ech = getEcheanceForLivrable(livrable);

    if (!ech?.dateLimite) {
      return livrable.statut === "EN_RETARD";
    }

    const dateDepot = livrable.dateDepot
      ? new Date(livrable.dateDepot)
      : new Date();

    const dateLimite = new Date(ech.dateLimite);

    return dateDepot > dateLimite || livrable.statut === "EN_RETARD";
  };

  const getStatutDelai = (livrable) => {
    const ech = getEcheanceForLivrable(livrable);

    if (!ech?.dateLimite) {
      return {
        label: "Aucune échéance",
        className: "neutral",
        icon: <Clock size={14} />,
      };
    }

    if (isEnRetard(livrable)) {
      return {
        label: "En retard",
        className: "warning",
        icon: <AlertTriangle size={14} />,
      };
    }

    return {
      label: "À temps",
      className: "success",
      icon: <CheckCircle size={14} />,
    };
  };

  const getStatutClass = (statut) => {
    switch (statut) {
      case "DEPOSE":
      case "VALIDE":
        return "success";
      case "EN_RETARD":
        return "warning";
      case "REJETE":
        return "danger";
      case "EVALUE":
        return "info";
      default:
        return "neutral";
    }
  };

  const filteredLivrables = useMemo(() => {
    return livrables.filter((l) => {
      const q = search.trim().toLowerCase();

      const matchSearch =
        !q ||
        l.sujetTitre?.toLowerCase().includes(q) ||
        l.etudiantNomComplet?.toLowerCase().includes(q) ||
        l.enseignantNomComplet?.toLowerCase().includes(q) ||
        l.typeEncadreur?.toLowerCase().includes(q) ||
        l.nomFichierOriginal?.toLowerCase().includes(q) ||
        String(l.id || "").includes(q);

      const matchType = typeFilter === "TOUS" || l.typeLivrable === typeFilter;
      const matchStatut = statutFilter === "TOUS" || l.statut === statutFilter;

      return matchSearch && matchType && matchStatut;
    });
  }, [livrables, search, typeFilter, statutFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLivrables.length / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(1);
    }
  }, [page, totalPages]);

  const paginatedLivrables = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredLivrables.slice(start, start + pageSize);
  }, [filteredLivrables, page, totalPages]);

  const stats = useMemo(() => {
    const retards = livrables.filter((l) => isEnRetard(l)).length;
    const valides = livrables.filter((l) => l.statut === "VALIDE").length;
    const evalues = livrables.filter((l) => l.statut === "EVALUE").length;

    return {
      total: livrables.length,
      echeances: echeances.length,
      retards,
      valides,
      evalues,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [livrables, echeances]);

  const validateEcheance = () => {
    const newErrors = {};

    if (!echeance.typeLivrable) {
      newErrors.typeLivrable = "Le type est obligatoire.";
    }

    if (!echeance.niveau.trim()) {
      newErrors.niveau = "Le niveau est obligatoire.";
    }

    if (!["M1", "M2"].includes(normalizeText(echeance.niveau))) {
      newErrors.niveau = "Le niveau doit être M1 ou M2.";
    }

    if (!echeance.dateLimite) {
      newErrors.dateLimite = "La date et l’heure limite sont obligatoires.";
    }

    if (!echeance.description.trim()) {
      newErrors.description = "La description est obligatoire.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const enregistrerEcheance = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!validateEcheance()) {
      showToast("error", "Veuillez corriger les champs du formulaire.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        typeLivrable: echeance.typeLivrable,
        niveau: normalizeText(echeance.niveau),
        dateLimite: echeance.dateLimite,
        description: echeance.description.trim(),
      };

      if (echeance.id) {
        await livrableApi.put(`/echeances/${echeance.id}`, payload);
        showToast("success", "Échéance modifiée avec succès.");
      } else {
        await livrableApi.post("/echeances", payload);
        showToast("success", "Échéance créée avec succès.");
      }

      setShowEcheanceModal(false);
      resetEcheanceForm();
      await load();
    } catch (e) {
      showToast("error", getError(e, "Erreur lors de l’enregistrement."));
    } finally {
      setLoading(false);
    }
  };

  const editEcheance = (e) => {
    if (loading) return;

    setEcheance({
      id: e.id,
      typeLivrable: e.typeLivrable || "PROPOSITION",
      niveau: e.niveau || "",
      dateLimite: toDateTimeLocalValue(e.dateLimite),
      description: e.description || "",
    });

    setShowEcheanceModal(true);
  };

  const supprimerEcheance = async (e) => {
    if (loading) return;

    const ok = window.confirm("Voulez-vous vraiment supprimer cette échéance ?");
    if (!ok) return;

    try {
      setLoading(true);
      await livrableApi.delete(`/echeances/${e.id}`);
      showToast("success", "Échéance supprimée avec succès.");
      await load();
    } catch (err) {
      showToast("error", getError(err, "Suppression impossible."));
    } finally {
      setLoading(false);
    }
  };

  const deposerLivrable = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!data.encadrementId) {
      showToast("error", "Veuillez choisir un encadrement actif.");
      return;
    }

    if (!file) {
      showToast("error", "Veuillez choisir un fichier.");
      return;
    }

    const fd = new FormData();
    fd.append("encadrementId", data.encadrementId);
    fd.append("typeLivrable", data.typeLivrable);
    fd.append("fichier", file);

    try {
      setLoading(true);

      await livrableApi.post("/livrables/deposer", fd);

      showToast("success", "Livrable déposé avec succès.");
      setShowLivrableModal(false);
      setData(emptyLivrableForm);
      setFile(null);
      await load();
    } catch (e) {
      showToast("error", getError(e, "Erreur lors du dépôt."));
    } finally {
      setLoading(false);
    }
  };

  const supprimerLivrable = async (livrable) => {
    if (loading) return;

    const ok = window.confirm("Voulez-vous vraiment supprimer ce livrable ?");
    if (!ok) return;

    try {
      setLoading(true);
      await livrableApi.delete(`/livrables/${livrable.id}`);
      showToast("success", "Livrable supprimé avec succès.");
      await load();
    } catch (e) {
      showToast("error", getError(e, "Suppression impossible."));
    } finally {
      setLoading(false);
    }
  };

  const download = async (livrable) => {
    if (loading) return;

    try {
      setProgress(0);

      const res = await livrableApi.get(`/livrables/${livrable.id}/download`, {
        responseType: "blob",
        onDownloadProgress: (event) => {
          if (!event.total) return;
          setProgress(Math.round((event.loaded * 100) / event.total));
        },
      });

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");

      const safeName = (
        livrable.nomFichierOriginal ||
        livrable.nomFichierStocke ||
        `livrable-${livrable.id}`
      ).replace(/[\\/:*?"<>|]/g, "_");

      a.href = url;
      a.download = safeName;

      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);

      showToast("success", "Téléchargement terminé.");
      setTimeout(() => setProgress(0), 1200);
    } catch (e) {
      showToast("error", getError(e, "Téléchargement impossible."));
      setProgress(0);
    }
  };

  const previewPdf = async (livrable) => {
    if (loading) return;

    try {
      const nom =
        livrable.nomFichierOriginal ||
        livrable.nomFichierStocke ||
        `livrable-${livrable.id}`;

      if (!nom.toLowerCase().endsWith(".pdf")) {
        showToast("error", "L’aperçu est disponible uniquement pour les PDF.");
        return;
      }

      const res = await livrableApi.get(`/livrables/${livrable.id}/download`, {
        responseType: "blob",
      });

      closePreview();

      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/pdf" })
      );

      setPreviewUrl(url);
      setPreviewName(nom);
    } catch (e) {
      showToast("error", getError(e, "Impossible d’ouvrir l’aperçu PDF."));
    }
  };

  const validerLivrable = async (livrable) => {
    if (loading) return;

    if (["VALIDE", "EVALUE", "REJETE"].includes(livrable.statut)) return;

    const ok = window.confirm("Voulez-vous vraiment valider ce livrable ?");
    if (!ok) return;

    try {
      setLoading(true);
      await livrableApi.put(`/livrables/${livrable.id}/valider`);
      showToast("success", "Livrable validé avec succès.");
      await load();
    } catch (e) {
      showToast("error", getError(e, "Validation impossible."));
    } finally {
      setLoading(false);
    }
  };

  const openRejectModal = (livrable) => {
    if (loading) return;

    if (["VALIDE", "EVALUE", "REJETE"].includes(livrable.statut)) return;

    setSelectedLivrable(livrable);
    setCommentaireRejet("");
    setShowRejectModal(true);
  };

  const rejeterLivrable = async (e) => {
    e.preventDefault();

    if (loading) return;
    if (!selectedLivrable) return;

    try {
      setLoading(true);

      await livrableApi.put(`/livrables/${selectedLivrable.id}/rejeter`, {
        commentaire: commentaireRejet.trim() || "Livrable rejeté.",
      });

      showToast("success", "Livrable rejeté.");
      setShowRejectModal(false);
      setSelectedLivrable(null);
      setCommentaireRejet("");
      await load();
    } catch (e) {
      showToast("error", getError(e, "Rejet impossible."));
    } finally {
      setLoading(false);
    }
  };

  const openEvaluationModal = (livrable) => {
    if (loading) return;

    if (livrable.statut !== "VALIDE") {
      showToast(
        "error",
        "Vous devez d’abord valider le livrable avant de l’évaluer."
      );
      return;
    }

    setSelectedLivrable(livrable);

    setEvaluation({
      note: livrable.note ?? "",
      commentaire: livrable.commentaireEvaluation || "",
    });

    setShowEvaluationModal(true);
  };

  const evaluerLivrable = async (e) => {
    e.preventDefault();

    if (loading) return;
    if (!selectedLivrable) return;

    const noteNumber = Number(evaluation.note);

    if (Number.isNaN(noteNumber) || noteNumber < 0 || noteNumber > 20) {
      showToast("error", "La note doit être comprise entre 0 et 20.");
      return;
    }

    try {
      setLoading(true);

      await livrableApi.put(`/livrables/${selectedLivrable.id}/evaluer`, {
        note: noteNumber,
        commentaireEvaluation: evaluation.commentaire.trim(),
      });

      showToast("success", "Livrable évalué avec succès.");
      setShowEvaluationModal(false);
      setSelectedLivrable(null);
      setEvaluation(emptyEvaluation);
      await load();
    } catch (e) {
      showToast("error", getError(e, "Évaluation impossible."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="livrables-page">
      {toast && (
        <div className={`toast-pro ${toast.type}`}>
          <div className="toast-icon">
            {toast.type === "success" ? (
              <Check size={18} />
            ) : (
              <AlertTriangle size={18} />
            )}
          </div>

          <span>{toast.message}</span>

          <button type="button" onClick={() => setToast(null)}>
            <X size={16} />
          </button>
        </div>
      )}

      {progress > 0 && (
        <div className="download-progress-card">
          <div className="download-progress-top">
            <span>Téléchargement</span>
            <strong>{progress}%</strong>
          </div>

          <div className="download-progress-track">
            <div
              className="download-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="page-header-pro">
        <div>
          <span className="page-kicker">4.4 Gestion des livrables</span>
          <h1>Livrables & échéances</h1>
          <p>
            Dépôt des propositions, rapports intermédiaires, rapports finaux,
            gestion des versions et respect des délais.
          </p>
        </div>

        <div className="header-actions">
          {isEtudiant && (
            <button
              type="button"
              className="primary-btn"
              onClick={() => setShowLivrableModal(true)}
              disabled={loading}
            >
              <FileUp size={17} />
              Déposer un livrable
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                resetEcheanceForm();
                setShowEcheanceModal(true);
              }}
              disabled={loading}
            >
              <Plus size={17} />
              Nouvelle échéance
            </button>
          )}
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <FileText size={22} />
          <div>
            <strong>{stats.total}</strong>
            <span>Livrables</span>
          </div>
        </div>

        <div className="stat-card">
          <CalendarDays size={22} />
          <div>
            <strong>{stats.echeances}</strong>
            <span>Échéances</span>
          </div>
        </div>

        <div className="stat-card warning">
          <AlertTriangle size={22} />
          <div>
            <strong>{stats.retards}</strong>
            <span>En retard</span>
          </div>
        </div>

        <div className="stat-card">
          <CheckCircle size={22} />
          <div>
            <strong>{stats.valides}</strong>
            <span>Validés</span>
          </div>
        </div>

        <div className="stat-card">
          <Star size={22} />
          <div>
            <strong>{stats.evalues}</strong>
            <span>Évalués</span>
          </div>
        </div>
      </div>

      <Card title="Échéances" subtitle="Dates et heures limites des dépôts">
        {echeances.length === 0 ? (
          <Empty text={loading ? "Chargement..." : "Aucune échéance disponible."} />
        ) : (
          <div className="echeance-grid">
            {echeances.map((e) => (
              <div className="echeance-card" key={e.id}>
                <div>
                  <strong>{typeLabel(e.typeLivrable)}</strong>
                  <p>{e.description}</p>
                </div>

                <div>
                  <span>{e.niveau}</span>
                  <small>
                    <CalendarDays size={14} />
                    {formatDateTime(e.dateLimite)}
                  </small>
                </div>

                {isAdmin && (
                  <div className="echeance-actions">
                    <button
                      type="button"
                      className="action-icon edit"
                      onClick={() => editEcheance(e)}
                      disabled={loading}
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      className="action-icon delete"
                      onClick={() => supprimerEcheance(e)}
                      disabled={loading}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Liste des livrables" subtitle="Versions, statut, délais et actions">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un sujet, étudiant, enseignant, fichier..."
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="TOUS">Tous les types</option>
            <option value="PROPOSITION">Proposition</option>
            <option value="RAPPORT_INTERMEDIAIRE">Rapport intermédiaire</option>
            <option value="RAPPORT_FINAL">Rapport final</option>
          </select>

          <select
            value={statutFilter}
            onChange={(e) => setStatutFilter(e.target.value)}
          >
            <option value="TOUS">Tous les statuts</option>
            <option value="DEPOSE">Déposé</option>
            <option value="EN_RETARD">En retard</option>
            <option value="VALIDE">Validé</option>
            <option value="REJETE">Rejeté</option>
            <option value="EVALUE">Évalué</option>
          </select>
        </div>

        {paginatedLivrables.length === 0 ? (
          <Empty text={loading ? "Chargement..." : "Aucun livrable trouvé."} />
        ) : (
          <>
            <div className="livrables-table-wrap">
              <table className="livrables-table">
                <thead>
                  <tr>
                    <th>Sujet</th>
                    <th>Étudiant</th>
                    <th>Encadreur</th>
                    <th>Type</th>
                    <th>Version</th>
                    <th>Statut</th>
                    <th>Délai</th>
                    <th>Note</th>
                    <th>Date dépôt</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedLivrables.map((l) => {
                    const delai = getStatutDelai(l);

                    const validationLocked =
                      loading ||
                      ["VALIDE", "EVALUE", "REJETE"].includes(l.statut);

                    const evaluationLocked =
                      loading || l.statut !== "VALIDE";

                    return (
                      <tr
                        key={l.id}
                        className={
                          delai.className === "warning" ? "late-row" : ""
                        }
                      >
                        <td className="subject-cell">{l.sujetTitre || "-"}</td>
                        <td>{l.etudiantNomComplet || "-"}</td>

                        <td>
                          <div className="encadreur-cell">
                            <span>{l.enseignantNomComplet || "-"}</span>

                            {l.typeEncadreur === "PRINCIPAL" && (
                              <small className="principal-badge">
                                Principal
                              </small>
                            )}

                            {l.typeEncadreur === "SECONDAIRE" && (
                              <small className="secondary-badge">
                                Secondaire
                              </small>
                            )}
                          </div>
                        </td>

                        <td>{typeLabel(l.typeLivrable)}</td>

                        <td>
                          <span className="version-pill">v{l.version || 1}</span>
                        </td>

                        <td>
                          <span
                            className={`status-pill ${getStatutClass(l.statut)}`}
                          >
                            {statutLabel(l.statut)}
                          </span>
                        </td>

                        <td>
                          <span className={`delay-badge ${delai.className}`}>
                            {delai.icon}
                            {delai.label}
                          </span>
                        </td>

                        <td>
                          {l.note != null ? (
                            <span
                              className={`note-badge ${
                                l.note >= 15
                                  ? "excellent"
                                  : l.note >= 10
                                  ? "good"
                                  : "danger"
                              }`}
                            >
                              {l.note}/20
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>

                        <td>{formatDateTime(l.dateDepot)}</td>

                        <td>
                          <div className="actions-icons">
                            <button
                              type="button"
                              className="action-icon view"
                              title="Aperçu PDF"
                              onClick={() => previewPdf(l)}
                              disabled={loading}
                            >
                              <Eye size={18} />
                            </button>

                            <button
                              type="button"
                              className="action-icon download"
                              title="Télécharger"
                              onClick={() => download(l)}
                              disabled={loading}
                            >
                              <Download size={18} />
                            </button>

                            {isAdmin && (
                              <button
                                type="button"
                                className="action-icon delete"
                                title="Supprimer"
                                onClick={() => supprimerLivrable(l)}
                                disabled={loading}
                              >
                                <Trash2 size={18} />
                              </button>
                            )}

                            {isEnseignant && (
                              <>
                                <button
                                  type="button"
                                  className="action-icon validate"
                                  title="Valider"
                                  onClick={() => validerLivrable(l)}
                                  disabled={validationLocked}
                                >
                                  <CheckCircle size={18} />
                                </button>

                                <button
                                  type="button"
                                  className="action-icon delete"
                                  title="Rejeter"
                                  onClick={() => openRejectModal(l)}
                                  disabled={validationLocked}
                                >
                                  <Ban size={18} />
                                </button>

                                <button
                                  type="button"
                                  className="action-icon edit"
                                  title="Évaluer"
                                  onClick={() => openEvaluationModal(l)}
                                  disabled={evaluationLocked}
                                >
                                  <Star size={18} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pagination-pro">
              <button
                type="button"
                disabled={page === 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Précédent
              </button>

              <span>
                Page {page} / {totalPages}
              </span>

              <button
                type="button"
                disabled={page === totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Suivant
              </button>
            </div>
          </>
        )}
      </Card>

      {showLivrableModal && (
        <div className="modal-backdrop" onClick={resetLivrableForm}>
          <div className="modal-pro" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>Déposer un livrable</h2>
                <p>Associer le fichier à un encadrement actif.</p>
              </div>

              <button type="button" onClick={resetLivrableForm} disabled={loading}>
                <X size={18} />
              </button>
            </div>

            <form className="form-grid" onSubmit={deposerLivrable}>
              <div className="form-group">
                <label>Encadrement actif</label>

                <select
                  value={data.encadrementId}
                  onChange={(e) =>
                    setData({
                      ...data,
                      encadrementId: e.target.value,
                    })
                  }
                  disabled={loading}
                >
                  <option value="">Choisir un encadrement</option>

                  {encadrements.length === 0 && (
                    <option disabled value="">
                      Aucun encadrement actif disponible
                    </option>
                  )}

                  {encadrements.map((enc) => (
                    <option key={enc.id} value={enc.id}>
                      {enc.sujetTitre
                        ? `${enc.sujetTitre} ${
                            enc.typeEncadreur ? `(${enc.typeEncadreur})` : ""
                          }`
                        : `Encadrement ${enc.id}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Type de livrable</label>
                <select
                  value={data.typeLivrable}
                  onChange={(e) =>
                    setData({ ...data, typeLivrable: e.target.value })
                  }
                  disabled={loading}
                >
                  <option value="PROPOSITION">Proposition</option>
                  <option value="RAPPORT_INTERMEDIAIRE">
                    Rapport intermédiaire
                  </option>
                  <option value="RAPPORT_FINAL">Rapport final</option>
                </select>
              </div>

              <div className="form-group full">
                <label>Fichier</label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  disabled={loading}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={resetLivrableForm}
                  disabled={loading}
                >
                  Annuler
                </button>

                <button type="submit" className="primary-btn" disabled={loading}>
                  <FileUp size={17} />
                  {loading ? "Dépôt..." : "Déposer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEcheanceModal && (
        <div className="modal-backdrop" onClick={closeEcheanceModal}>
          <div className="modal-pro" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>
                  {echeance.id ? "Modifier l’échéance" : "Nouvelle échéance"}
                </h2>
                <p>
                  Définir une date et une heure limite pour un type de livrable.
                </p>
              </div>

              <button type="button" onClick={closeEcheanceModal} disabled={loading}>
                <X size={18} />
              </button>
            </div>

            <form className="form-grid" onSubmit={enregistrerEcheance}>
              <div className="form-group">
                <label>Type de livrable</label>
                <select
                  value={echeance.typeLivrable}
                  onChange={(e) =>
                    setEcheance({ ...echeance, typeLivrable: e.target.value })
                  }
                  disabled={loading}
                >
                  <option value="PROPOSITION">Proposition</option>
                  <option value="RAPPORT_INTERMEDIAIRE">
                    Rapport intermédiaire
                  </option>
                  <option value="RAPPORT_FINAL">Rapport final</option>
                </select>

                {errors.typeLivrable && (
                  <small className="error-text">{errors.typeLivrable}</small>
                )}
              </div>

              <div className="form-group">
                <label>Niveau</label>
                <select
                  value={echeance.niveau}
                  onChange={(e) =>
                    setEcheance({ ...echeance, niveau: e.target.value })
                  }
                  disabled={loading}
                >
                  <option value="">Choisir un niveau</option>
                  <option value="M1">M1</option>
                  <option value="M2">M2</option>
                </select>

                {errors.niveau && (
                  <small className="error-text">{errors.niveau}</small>
                )}
              </div>

              <div className="form-group">
                <label>Date et heure limite</label>
                <input
                  type="datetime-local"
                  value={echeance.dateLimite}
                  onChange={(e) =>
                    setEcheance({ ...echeance, dateLimite: e.target.value })
                  }
                  disabled={loading}
                />

                {errors.dateLimite && (
                  <small className="error-text">{errors.dateLimite}</small>
                )}
              </div>

              <div className="form-group full">
                <label>Description</label>
                <textarea
                  value={echeance.description}
                  onChange={(e) =>
                    setEcheance({ ...echeance, description: e.target.value })
                  }
                  placeholder="Ex : Date limite pour déposer le rapport final"
                  disabled={loading}
                />

                {errors.description && (
                  <small className="error-text">{errors.description}</small>
                )}
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={closeEcheanceModal}
                  disabled={loading}
                >
                  Annuler
                </button>

                <button type="submit" className="primary-btn" disabled={loading}>
                  <Plus size={17} />
                  {loading
                    ? "Enregistrement..."
                    : echeance.id
                    ? "Modifier"
                    : "Créer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showRejectModal && (
        <div className="modal-backdrop" onClick={closeRejectModal}>
          <div className="modal-pro" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>Rejeter le livrable</h2>
                <p>Ajouter un commentaire pour expliquer le rejet.</p>
              </div>

              <button type="button" onClick={closeRejectModal} disabled={loading}>
                <X size={18} />
              </button>
            </div>

            <form className="form-grid" onSubmit={rejeterLivrable}>
              <div className="form-group full">
                <label>Commentaire</label>
                <textarea
                  value={commentaireRejet}
                  onChange={(e) => setCommentaireRejet(e.target.value)}
                  placeholder="Ex : Le rapport doit être corrigé avant validation."
                  disabled={loading}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={closeRejectModal}
                  disabled={loading}
                >
                  Annuler
                </button>

                <button type="submit" className="primary-btn" disabled={loading}>
                  <Ban size={17} />
                  {loading ? "Rejet..." : "Rejeter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEvaluationModal && (
        <div className="modal-backdrop" onClick={closeEvaluationModal}>
          <div className="modal-pro" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>Évaluer le livrable</h2>
                <p>Attribuer une note et une appréciation.</p>
              </div>

              <button
                type="button"
                onClick={closeEvaluationModal}
                disabled={loading}
              >
                <X size={18} />
              </button>
            </div>

            <form className="form-grid" onSubmit={evaluerLivrable}>
              <div className="form-group">
                <label>Note / 20</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={evaluation.note}
                  onChange={(e) =>
                    setEvaluation({ ...evaluation, note: e.target.value })
                  }
                  placeholder="Ex : 15"
                  disabled={loading}
                />
              </div>

              <div className="form-group full">
                <label>Commentaire</label>
                <textarea
                  value={evaluation.commentaire}
                  onChange={(e) =>
                    setEvaluation({
                      ...evaluation,
                      commentaire: e.target.value,
                    })
                  }
                  placeholder="Observation de l’enseignant..."
                  disabled={loading}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={closeEvaluationModal}
                  disabled={loading}
                >
                  Annuler
                </button>

                <button type="submit" className="primary-btn" disabled={loading}>
                  <Star size={17} />
                  {loading ? "Évaluation..." : "Évaluer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewUrl && (
        <div className="modal-backdrop" onClick={closePreview}>
          <div className="pdf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>Aperçu PDF</h2>
                <p>{previewName}</p>
              </div>

              <button type="button" onClick={closePreview}>
                <X size={18} />
              </button>
            </div>

            <iframe src={previewUrl} title="Aperçu PDF" className="pdf-frame" />
          </div>
        </div>
      )}
    </div>
  );
}