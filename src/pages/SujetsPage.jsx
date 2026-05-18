import { useEffect, useMemo, useState } from "react";
import {
  X,
  Plus,
  BookOpen,
  Eye,
  Search,
  Pencil,
  Trash2,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Layers,
} from "lucide-react";

import { sujetApi } from "../api/api";
import { getRole } from "../api/auth";
import { Card, ErrorBox, SuccessBox, Empty } from "../components/UI";

const normalizeRole = (role = "") =>
  role.replace("ROLE_", "").trim().toUpperCase();

const normalizeArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  return [];
};

const emptyForm = {
  titre: "",
  domaine: "",
  niveau: "",
  description: "",
};

export default function SujetsPage() {
  const role = normalizeRole(getRole() || "");

  const [sujets, setSujets] = useState([]);
  const [search, setSearch] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("TOUS");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const [openForm, setOpenForm] = useState(false);
  const [openRejet, setOpenRejet] = useState(false);
  const [detailSujet, setDetailSujet] = useState(null);

  const [mode, setMode] = useState("CREATE");
  const [editingSujetId, setEditingSujetId] = useState(null);
  const [selectedSujetId, setSelectedSujetId] = useState(null);
  const [motif, setMotif] = useState("");
  const [loadingAction, setLoadingAction] = useState(false);

  const [form, setForm] = useState(emptyForm);

  const getError = (e, fallback) =>
    e?.response?.data?.message ||
    e?.response?.data?.error ||
    e?.userMessage ||
    fallback;

  const load = async () => {
    setError("");

    try {
      const url =
        role === "ETUDIANT"
          ? "/sujets/disponibles"
          : role === "ENSEIGNANT"
          ? "/sujets/mes-sujets"
          : "/sujets";

      const res = await sujetApi.get(url);

      const data = normalizeArray(res.data).sort(
        (a, b) => Number(b.id || 0) - Number(a.id || 0)
      );

      setSujets(data);
    } catch (e) {
      setError(getError(e, "Erreur lors du chargement des sujets."));
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, filtreStatut]);

  useEffect(() => {
    if (!msg) return;

    const timer = setTimeout(() => setMsg(""), 4000);
    return () => clearTimeout(timer);
  }, [msg]);

  useEffect(() => {
    if (!error) return;

    const timer = setTimeout(() => setError(""), 6000);
    return () => clearTimeout(timer);
  }, [error]);

  const resetForm = () => {
    setForm(emptyForm);
    setMode("CREATE");
    setEditingSujetId(null);
  };

  const closeFormModal = () => {
    if (loadingAction) return;
    setOpenForm(false);
    resetForm();
  };

  const closeRejetModal = () => {
    if (loadingAction) return;
    setOpenRejet(false);
    setSelectedSujetId(null);
    setMotif("");
  };

  const stats = useMemo(
    () => ({
      total: sujets.length,
      propose: sujets.filter((s) => s.statut === "PROPOSE").length,
      attente: sujets.filter((s) => s.statut === "EN_ATTENTE_VALIDATION")
        .length,
      valide: sujets.filter((s) => s.statut === "VALIDE").length,
      rejete: sujets.filter((s) => s.statut === "REJETE").length,
    }),
    [sujets]
  );

  const sujetsFiltres = useMemo(() => {
    const q = search.trim().toLowerCase();

    return sujets.filter((s) => {
      const texte = `
        ${s.titre || ""}
        ${s.domaine || ""}
        ${s.niveau || ""}
        ${s.statut || ""}
        ${s.enseignantNomComplet || ""}
        ${s.etudiantNomComplet || ""}
      `.toLowerCase();

      return (
        (!q || texte.includes(q)) &&
        (filtreStatut === "TOUS" || s.statut === filtreStatut)
      );
    });
  }, [sujets, search, filtreStatut]);

  const totalPages = Math.max(1, Math.ceil(sujetsFiltres.length / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const sujetsPage = sujetsFiltres.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const badgeClass = (statut) => {
    switch (statut) {
      case "EN_ATTENTE_VALIDATION":
        return "badge-status badge-attente";
      case "VALIDE":
        return "badge-status badge-valide";
      case "REJETE":
        return "badge-status badge-rejete";
      case "PROPOSE":
        return "badge-status badge-propose";
      default:
        return "badge-status";
    }
  };

  const ouvrirCreation = () => {
    resetForm();
    setOpenForm(true);
    setError("");
    setMsg("");
  };

  const ouvrirModification = (sujet) => {
    if (loadingAction) return;

    if (sujet.statut !== "PROPOSE" && sujet.statut !== "REJETE") {
      setError("Seuls les sujets proposés ou rejetés peuvent être modifiés.");
      return;
    }

    setMode("EDIT");
    setEditingSujetId(sujet.id);
    setForm({
      titre: sujet.titre || "",
      domaine: sujet.domaine || "",
      niveau: sujet.niveau || "",
      description: sujet.description || "",
    });

    setOpenForm(true);
    setError("");
    setMsg("");
  };

  const enregistrerSujet = async (e) => {
    e.preventDefault();
    if (loadingAction) return;

    setError("");
    setMsg("");

    if (
      !form.titre.trim() ||
      !form.domaine.trim() ||
      !form.niveau.trim() ||
      !form.description.trim()
    ) {
      setError("Veuillez remplir tous les champs.");
      return;
    }

    if (form.description.trim().length < 20) {
      setError("La description doit contenir au moins 20 caractères.");
      return;
    }

    const payload = {
      titre: form.titre.trim(),
      domaine: form.domaine.trim(),
      niveau: form.niveau.trim(),
      description: form.description.trim(),
    };

    try {
      setLoadingAction(true);

      if (mode === "EDIT" && editingSujetId) {
        await sujetApi.put(`/sujets/${editingSujetId}`, payload);
        setMsg("Sujet modifié avec succès.");
      } else {
        await sujetApi.post("/sujets", payload);
        setMsg("Sujet proposé avec succès.");
      }

      setOpenForm(false);
      resetForm();
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de l’enregistrement du sujet."));
    } finally {
      setLoadingAction(false);
    }
  };

  const choisir = async (id) => {
    if (loadingAction) return;
    if (!window.confirm("Voulez-vous choisir ce sujet ?")) return;

    setError("");
    setMsg("");

    try {
      setLoadingAction(true);
      await sujetApi.post(`/sujets/${id}/choisir`);
      setMsg("Sujet choisi avec succès. Il est en attente de validation.");
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors du choix du sujet."));
    } finally {
      setLoadingAction(false);
    }
  };

  const valider = async (id) => {
    if (loadingAction) return;

    if (
      !window.confirm("Voulez-vous valider ce sujet et créer l’encadrement ?")
    ) {
      return;
    }

    setError("");
    setMsg("");

    try {
      setLoadingAction(true);
      await sujetApi.put(`/sujets/${id}/valider`);
      setMsg("Sujet validé et encadrement principal créé avec succès.");
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de la validation du sujet."));
    } finally {
      setLoadingAction(false);
    }
  };

  const ouvrirRejet = (id) => {
    if (loadingAction) return;

    setSelectedSujetId(id);
    setMotif("");
    setOpenRejet(true);
    setError("");
    setMsg("");
  };

  const rejeter = async (e) => {
    e.preventDefault();
    if (loadingAction) return;

    setError("");
    setMsg("");

    if (!selectedSujetId) {
      setError("Aucun sujet sélectionné.");
      return;
    }

    if (!motif.trim()) {
      setError("Le motif du rejet est obligatoire.");
      return;
    }

    try {
      setLoadingAction(true);

      await sujetApi.put(`/sujets/${selectedSujetId}/rejeter`, {
        motif: motif.trim(),
      });

      setMsg("Sujet rejeté avec succès.");
      closeRejetModal();
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors du rejet du sujet."));
    } finally {
      setLoadingAction(false);
    }
  };

  const supprimer = async (id) => {
    if (loadingAction) return;
    if (!window.confirm("Voulez-vous supprimer ce sujet ?")) return;

    setError("");
    setMsg("");

    try {
      setLoadingAction(true);
      await sujetApi.delete(`/sujets/${id}`);
      setMsg("Sujet supprimé avec succès.");
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de la suppression du sujet."));
    } finally {
      setLoadingAction(false);
    }
  };

  return (
    <div className="sujets-page">
      <ErrorBox message={error} />
      <SuccessBox message={msg} />

      <div className="page-header-pro">
        <div>
          <span className="page-kicker">Gestion académique</span>
          <h1>Sujets de projets</h1>
          <p>Gestion complète des sujets académiques.</p>
        </div>

        {role === "ENSEIGNANT" && (
          <button
            className="primary-btn"
            onClick={ouvrirCreation}
            disabled={loadingAction}
          >
            <Plus size={18} />
            Proposer un sujet
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <Layers size={20} />
          <div>
            <strong>{stats.total}</strong>
            <span>Total</span>
          </div>
        </div>

        <div className="stat-card">
          <BookOpen size={20} />
          <div>
            <strong>{stats.propose}</strong>
            <span>Proposés</span>
          </div>
        </div>

        <div className="stat-card">
          <Clock size={20} />
          <div>
            <strong>{stats.attente}</strong>
            <span>En attente</span>
          </div>
        </div>

        <div className="stat-card">
          <CheckCircle size={20} />
          <div>
            <strong>{stats.valide}</strong>
            <span>Validés</span>
          </div>
        </div>

        <div className="stat-card">
          <XCircle size={20} />
          <div>
            <strong>{stats.rejete}</strong>
            <span>Rejetés</span>
          </div>
        </div>
      </div>

      <Card title="Liste des sujets" subtitle={`Total : ${sujetsFiltres.length}`}>
        <div className="sujets-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input
              type="text"
              placeholder="Recherche..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-box">
            <Filter size={18} />
            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
            >
              <option value="TOUS">Tous les statuts</option>
              <option value="PROPOSE">Proposé</option>
              <option value="EN_ATTENTE_VALIDATION">En attente</option>
              <option value="VALIDE">Validé</option>
              <option value="REJETE">Rejeté</option>
            </select>
          </div>
        </div>

        {sujetsFiltres.length === 0 ? (
          <Empty text="Aucun sujet trouvé." />
        ) : (
          <>
            <div className="table-container sujets-table-container">
              <table className="pro-table sujets-table compact-table">
                <thead>
                  <tr>
                    <th>Titre</th>
                    <th>Domaine</th>
                    <th>Niveau</th>
                    <th>Statut</th>
                    <th>Enseignant</th>
                    <th>Étudiant</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {sujetsPage.map((s) => (
                    <tr key={s.id}>
                      <td>{s.titre || "-"}</td>
                      <td>{s.domaine || "-"}</td>
                      <td>{s.niveau || "-"}</td>

                      <td>
                        <span className={badgeClass(s.statut)}>
                          {s.statut || "-"}
                        </span>
                      </td>

                      <td>{s.enseignantNomComplet || "-"}</td>
                      <td>{s.etudiantNomComplet || "-"}</td>

                      <td>
                        <div className="actions-cell">
                          <button
                            type="button"
                            className="icon-btn info-icon"
                            onClick={() => setDetailSujet(s)}
                            title="Voir la description"
                            disabled={loadingAction}
                          >
                            <Eye size={18} />
                          </button>

                          {role === "ENSEIGNANT" &&
                            (s.statut === "PROPOSE" ||
                              s.statut === "REJETE") && (
                              <button
                                type="button"
                                className="icon-btn edit-icon"
                                onClick={() => ouvrirModification(s)}
                                title="Modifier"
                                disabled={loadingAction}
                              >
                                <Pencil size={18} />
                              </button>
                            )}

                          {role === "ADMINISTRATEUR" && (
                            <button
                              type="button"
                              className="icon-btn danger-icon"
                              onClick={() => supprimer(s.id)}
                              title="Supprimer"
                              disabled={loadingAction}
                            >
                              <Trash2 size={18} />
                            </button>
                          )}

                          {role === "ETUDIANT" && s.statut === "PROPOSE" && (
                            <button
                              type="button"
                              className="primary-btn small-btn"
                              onClick={() => choisir(s.id)}
                              disabled={loadingAction}
                            >
                              Choisir
                            </button>
                          )}

                          {role === "ADMINISTRATEUR" &&
                            s.statut === "EN_ATTENTE_VALIDATION" && (
                              <>
                                <button
                                  type="button"
                                  className="icon-btn success-icon"
                                  onClick={() => valider(s.id)}
                                  title="Valider"
                                  disabled={loadingAction}
                                >
                                  ✓
                                </button>

                                <button
                                  type="button"
                                  className="icon-btn danger-icon"
                                  onClick={() => ouvrirRejet(s.id)}
                                  title="Rejeter"
                                  disabled={loadingAction}
                                >
                                  ×
                                </button>
                              </>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {sujetsFiltres.length > itemsPerPage && (
              <div className="pagination-container">
                <button
                  type="button"
                  className="pagination-btn"
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1 || loadingAction}
                >
                  ← Précédent
                </button>

                <div className="pagination-pages">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (page) => (
                      <button
                        type="button"
                        key={page}
                        className={`page-number ${
                          currentPage === page ? "active-page" : ""
                        }`}
                        onClick={() => setCurrentPage(page)}
                        disabled={loadingAction}
                      >
                        {page}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  className="pagination-btn"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(p + 1, totalPages))
                  }
                  disabled={currentPage === totalPages || loadingAction}
                >
                  Suivant →
                </button>
              </div>
            )}
          </>
        )}
      </Card>

      {openForm && (
        <div className="modal-overlay" onClick={closeFormModal}>
          <div
            className="modal-card modal-large"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2>
                  {mode === "EDIT" ? "Modifier le sujet" : "Proposer un sujet"}
                </h2>
                <p>
                  {mode === "EDIT"
                    ? "Modifiez les informations du sujet."
                    : "Ajoutez un nouveau sujet académique."}
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={closeFormModal}
                disabled={loadingAction}
              >
                <X size={20} />
              </button>
            </div>

            <form className="form-grid modal-form" onSubmit={enregistrerSujet}>
              <div className="form-group full">
                <label>Titre</label>
                <input
                  value={form.titre}
                  onChange={(e) => setForm({ ...form, titre: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Domaine</label>
                <input
                  value={form.domaine}
                  onChange={(e) =>
                    setForm({ ...form, domaine: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Niveau</label>
                <select
                  value={form.niveau}
                  onChange={(e) => setForm({ ...form, niveau: e.target.value })}
                  required
                >
                  <option value="">Choisir un niveau</option>
                  <option value="M1">M1</option>
                  <option value="M2">M2</option>
                </select>
              </div>

              <div className="form-group full">
                <label>Description complète du projet</label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  required
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={closeFormModal}
                  disabled={loadingAction}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={loadingAction}
                >
                  {mode === "EDIT" ? <Pencil size={17} /> : <Plus size={17} />}
                  {loadingAction
                    ? "Enregistrement..."
                    : mode === "EDIT"
                    ? "Modifier"
                    : "Proposer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailSujet && (
        <div className="modal-overlay" onClick={() => setDetailSujet(null)}>
          <div
            className="modal-card modal-large"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2>Description du projet</h2>
                <p>{detailSujet.titre || "Sujet académique"}</p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={() => setDetailSujet(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="description-block">
              <div className="description-content">
                {detailSujet.description || "Aucune description."}
              </div>
            </div>
          </div>
        </div>
      )}

      {openRejet && (
        <div className="modal-overlay" onClick={closeRejetModal}>
          <div
            className="modal-card modal-medium"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2>Rejeter le sujet</h2>
                <p>Indiquez le motif du rejet.</p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={closeRejetModal}
                disabled={loadingAction}
              >
                <X size={20} />
              </button>
            </div>

            <form className="form-grid modal-form" onSubmit={rejeter}>
              <div className="form-group full">
                <label>Motif du rejet</label>
                <textarea
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  required
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={closeRejetModal}
                  disabled={loadingAction}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="danger-btn"
                  disabled={loadingAction}
                >
                  {loadingAction ? "Rejet..." : "Rejeter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}