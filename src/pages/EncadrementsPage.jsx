import { useEffect, useMemo, useState } from "react";
import {
  Search,
  X,
  AlertTriangle,
  Users,
  CheckCircle,
  PauseCircle,
  TrendingUp,
  Trash2,
  Ban,
  RotateCcw,
  UserPlus,
} from "lucide-react";

import { encadrementApi, userApi } from "../api/api";
import { getRole } from "../api/auth";
import { Card, Badge, ErrorBox, SuccessBox, Empty } from "../components/UI";

const normalizeRole = (role = "") =>
  role.replace("ROLE_", "").trim().toUpperCase();

const normalizeArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  return [];
};

const getSujetId = (encadrement) =>
  encadrement?.sujetId ||
  encadrement?.idSujet ||
  encadrement?.sujet?.id ||
  null;

const formatQuotaMax = (max) => {
  if (max == null || Number(max) <= 0 || Number(max) >= 999999) {
    return "∞";
  }
  return String(max);
};

export default function EncadrementsPage() {
  const role = normalizeRole(getRole() || "");
  const isAdmin = role === "ADMINISTRATEUR";

  const [encadrements, setEncadrements] = useState([]);
  const [enseignants, setEnseignants] = useState([]);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [openSecondaire, setOpenSecondaire] = useState(false);
  const [selectedEncadrement, setSelectedEncadrement] = useState(null);
  const [enseignantSecondaireId, setEnseignantSecondaireId] = useState("");

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const getError = (e, fallback) => {
    if (e?.response?.status === 401) {
      return "Session expirée. Veuillez vous reconnecter.";
    }

    if (e?.response?.status === 403) {
      return "Erreur 403 : accès refusé. Vérifie que ton token est valide et que ton rôle est autorisé.";
    }

    return (
      e?.response?.data?.message ||
      e?.response?.data?.error ||
      e?.userMessage ||
      fallback
    );
  };

  const load = async () => {
    setError("");

    try {
      setLoading(true);

      const url =
        role === "ENSEIGNANT" || role === "ETUDIANT"
          ? "/encadrements/mes-encadrements"
          : "/encadrements";

      const res = await encadrementApi.get(url);

      const data = normalizeArray(res.data).sort(
        (a, b) => Number(b.id || 0) - Number(a.id || 0)
      );

      setEncadrements(data);

      if (isAdmin) {
        const ens = await userApi.get("/utilisateurs/enseignants");
        setEnseignants(normalizeArray(ens.data));
      }
    } catch (e) {
      setError(getError(e, "Erreur lors du chargement des encadrements."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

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

  const getNombreSecondaires = (sujetId) =>
    encadrements.filter(
      (e) =>
        Number(getSujetId(e)) === Number(sujetId) &&
        e.typeEncadreur === "SECONDAIRE"
    ).length;

  const quotaEnseignants = useMemo(() => {
    return enseignants.map((ens) => {
      const total = encadrements.filter(
        (e) =>
          Number(e.enseignantId) === Number(ens.id) &&
          e.statut === "ACTIF"
      ).length;

      const maxValue =
        ens.nombreMaxProjets == null || Number(ens.nombreMaxProjets) <= 0
          ? 999999
          : Number(ens.nombreMaxProjets);

      return {
        ...ens,
        total,
        maxValue,
        max: formatQuotaMax(maxValue),
        atteint: total >= maxValue,
      };
    });
  }, [enseignants, encadrements]);

  const getQuotaInfo = (enseignantId) => {
    const quota = quotaEnseignants.find(
      (q) => Number(q.id) === Number(enseignantId)
    );

    if (quota) return quota;

    const total = encadrements.filter(
      (e) =>
        Number(e.enseignantId) === Number(enseignantId) &&
        e.statut === "ACTIF"
    ).length;

    return {
      total,
      maxValue: 999999,
      max: "∞",
      atteint: false,
    };
  };

  const filteredEncadrements = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return encadrements;

    return encadrements.filter((e) =>
      `${getSujetId(e) || ""} ${e.sujetTitre || ""} ${
        e.etudiantNomComplet || ""
      } ${e.enseignantNomComplet || ""} ${e.statut || ""} ${
        e.typeEncadreur || ""
      }`
        .toLowerCase()
        .includes(q)
    );
  }, [encadrements, search]);

  const projetsPrincipaux = useMemo(() => {
    return filteredEncadrements.filter(
      (e) => e.typeEncadreur === "PRINCIPAL"
    );
  }, [filteredEncadrements]);

  const totalPages = Math.max(1, Math.ceil(projetsPrincipaux.length / pageSize));

  const paginatedEncadrements = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return projetsPrincipaux.slice(start, start + pageSize);
  }, [projetsPrincipaux, page, totalPages]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(1);
    }
  }, [page, totalPages]);

  const stats = useMemo(
    () => ({
      total: encadrements.length,
      actifs: encadrements.filter((e) => e.statut === "ACTIF").length,
      suspendus: encadrements.filter((e) => e.statut === "SUSPENDU").length,
      termines: encadrements.filter((e) => e.statut === "TERMINE").length,
      principaux: encadrements.filter((e) => e.typeEncadreur === "PRINCIPAL")
        .length,
      secondaires: encadrements.filter((e) => e.typeEncadreur === "SECONDAIRE")
        .length,
    }),
    [encadrements]
  );

  const ouvrirSecondaire = (encadrement) => {
    if (actionLoading) return;

    setSelectedEncadrement(encadrement);
    setEnseignantSecondaireId("");
    setOpenSecondaire(true);
    setError("");
    setMsg("");
  };

  const fermerSecondaire = () => {
    if (actionLoading) return;

    setOpenSecondaire(false);
    setSelectedEncadrement(null);
    setEnseignantSecondaireId("");
  };

  const enseignantsDejaAffectes = useMemo(() => {
    if (!selectedEncadrement) return [];

    const sujetId = getSujetId(selectedEncadrement);

    return encadrements
      .filter((e) => Number(getSujetId(e)) === Number(sujetId))
      .map((e) => Number(e.enseignantId));
  }, [selectedEncadrement, encadrements]);

  const ajouterSecondaire = async (e) => {
    e.preventDefault();

    if (actionLoading) return;

    setError("");
    setMsg("");

    if (!selectedEncadrement) {
      setError("Veuillez sélectionner un encadrement.");
      return;
    }

    if (!enseignantSecondaireId) {
      setError("Veuillez choisir un enseignant secondaire.");
      return;
    }

    const sujetId = getSujetId(selectedEncadrement);

    if (!sujetId) {
      setError("Sujet ID introuvable dans cet encadrement.");
      return;
    }

    const nombreSecondaires = getNombreSecondaires(sujetId);

    if (nombreSecondaires >= 3) {
      setError("Ce projet possède déjà 3 encadreurs secondaires.");
      return;
    }

    if (enseignantsDejaAffectes.includes(Number(enseignantSecondaireId))) {
      setError("Cet enseignant encadre déjà ce projet.");
      return;
    }

    try {
      setActionLoading(true);

      await encadrementApi.post("/encadrements/secondaire", {
        sujetId: Number(sujetId),
        enseignantSecondaireId: Number(enseignantSecondaireId),
      });

      setMsg("Encadreur secondaire ajouté avec succès.");
      setOpenSecondaire(false);
      setSelectedEncadrement(null);
      setEnseignantSecondaireId("");

      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de l’ajout de l’encadreur secondaire."));
    } finally {
      setActionLoading(false);
    }
  };

  const terminerEncadrement = async (id) => {
    if (actionLoading) return;
    if (!window.confirm("Confirmer la fin de cet encadrement ?")) return;

    setError("");
    setMsg("");

    try {
      setActionLoading(true);
      await encadrementApi.put(`/encadrements/${id}/terminer`);
      setMsg("Encadrement terminé avec succès.");
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de la finalisation."));
    } finally {
      setActionLoading(false);
    }
  };

  const suspendreEncadrement = async (id) => {
    if (actionLoading) return;
    if (!window.confirm("Confirmer la suspension de cet encadrement ?")) return;

    setError("");
    setMsg("");

    try {
      setActionLoading(true);
      await encadrementApi.put(`/encadrements/${id}/suspendre`);
      setMsg("Encadrement suspendu avec succès.");
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de la suspension."));
    } finally {
      setActionLoading(false);
    }
  };

  const reprendreEncadrement = async (id) => {
    if (actionLoading) return;
    if (!window.confirm("Reprendre cet encadrement ?")) return;

    setError("");
    setMsg("");

    try {
      setActionLoading(true);
      await encadrementApi.put(`/encadrements/${id}/reprendre`);
      setMsg("Encadrement repris avec succès.");
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de la reprise."));
    } finally {
      setActionLoading(false);
    }
  };

  const supprimerEncadrement = async (encadrement) => {
    if (actionLoading) return;

    if (encadrement.statut === "ACTIF") {
      setError("Impossible de supprimer un encadrement actif.");
      return;
    }

    if (!window.confirm("Supprimer définitivement cet encadrement ?")) return;

    setError("");
    setMsg("");

    try {
      setActionLoading(true);
      await encadrementApi.delete(`/encadrements/${encadrement.id}`);
      setMsg("Encadrement supprimé avec succès.");
      await load();
    } catch (e) {
      setError(getError(e, "Erreur lors de la suppression."));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="encadrements-page">
      <div className="page-header-pro">
        <div>
          <span className="page-kicker">4.3 Gestion des encadrements</span>
          <h1>Encadrements</h1>
          <p>
            Gestion des encadreurs principaux, encadreurs secondaires,
            affectations et limitation des quotas.
          </p>
        </div>
      </div>

      <ErrorBox message={error} />
      <SuccessBox message={msg} />

      <div className="stats-grid">
        <div className="stat-card">
          <Users size={24} />
          <div>
            <span>Total</span>
            <strong>{stats.total}</strong>
          </div>
        </div>

        <div className="stat-card">
          <CheckCircle size={24} />
          <div>
            <span>Actifs</span>
            <strong>{stats.actifs}</strong>
          </div>
        </div>

        <div className="stat-card">
          <Ban size={24} />
          <div>
            <span>Suspendus</span>
            <strong>{stats.suspendus}</strong>
          </div>
        </div>

        <div className="stat-card">
          <PauseCircle size={24} />
          <div>
            <span>Terminés</span>
            <strong>{stats.termines}</strong>
          </div>
        </div>

        <div className="stat-card">
          <TrendingUp size={24} />
          <div>
            <span>Principaux</span>
            <strong>{stats.principaux}</strong>
          </div>
        </div>

        <div className="stat-card">
          <UserPlus size={24} />
          <div>
            <span>Secondaires</span>
            <strong>{stats.secondaires}</strong>
          </div>
        </div>
      </div>

      <Card
        title="Projets encadrés"
        subtitle={`Liste des projets principaux : ${projetsPrincipaux.length}`}
        right={
          <button
            type="button"
            className="secondary-btn"
            onClick={load}
            disabled={loading || actionLoading}
          >
            {loading ? "Chargement..." : "Actualiser"}
          </button>
        }
      >
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              placeholder="Rechercher un encadrement..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {projetsPrincipaux.length === 0 ? (
          <Empty text={loading ? "Chargement..." : "Aucun encadrement trouvé."} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="pro-table">
                <thead>
                  <tr>
                    <th>Sujet ID</th>
                    <th>Sujet</th>
                    <th>Étudiant</th>
                    <th>Encadreur principal</th>
                    <th>Quota actif</th>
                    <th>Secondaires</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedEncadrements.map((encadrement) => {
                    const quota = getQuotaInfo(encadrement.enseignantId);
                    const sujetId = getSujetId(encadrement);
                    const nombreSecondaires = getNombreSecondaires(sujetId);

                    return (
                      <tr key={encadrement.id}>
                        <td>{sujetId || "ABSENT"}</td>

                        <td>
                          <span
                            className="sujet-title-compact"
                            title={encadrement.sujetTitre || "—"}
                          >
                            {encadrement.sujetTitre || "—"}
                          </span>
                        </td>

                        <td>{encadrement.etudiantNomComplet || "—"}</td>
                        <td>{encadrement.enseignantNomComplet || "—"}</td>

                        <td>
                          <span
                            className={
                              quota.atteint ? "quota-badge danger" : "quota-badge"
                            }
                          >
                            {quota.total}/{quota.max}
                            {quota.atteint ? " atteint" : ""}
                          </span>
                        </td>

                        <td>
                          <span
                            className={
                              nombreSecondaires >= 3
                                ? "quota-badge danger"
                                : "quota-badge"
                            }
                          >
                            {nombreSecondaires}/3
                          </span>
                        </td>

                        <td>
                          <Badge>{encadrement.statut || "—"}</Badge>
                        </td>

                        <td>
                          <div className="actions-cell">
                            {isAdmin &&
                              nombreSecondaires < 3 &&
                              encadrement.statut === "ACTIF" && (
                                <button
                                  type="button"
                                  className="icon-btn secondary-icon"
                                  title="Ajouter encadreur secondaire"
                                  onClick={() => ouvrirSecondaire(encadrement)}
                                  disabled={actionLoading}
                                >
                                  <UserPlus size={15} />
                                </button>
                              )}

                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  className="icon-btn success-icon"
                                  title="Terminer"
                                  disabled={
                                    actionLoading ||
                                    encadrement.statut === "TERMINE"
                                  }
                                  onClick={() =>
                                    terminerEncadrement(encadrement.id)
                                  }
                                >
                                  <CheckCircle size={15} />
                                </button>

                                <button
                                  type="button"
                                  className="icon-btn warning-icon"
                                  title="Suspendre"
                                  disabled={
                                    actionLoading ||
                                    encadrement.statut === "SUSPENDU" ||
                                    encadrement.statut === "TERMINE"
                                  }
                                  onClick={() =>
                                    suspendreEncadrement(encadrement.id)
                                  }
                                >
                                  <PauseCircle size={15} />
                                </button>

                                {encadrement.statut === "SUSPENDU" && (
                                  <button
                                    type="button"
                                    className="icon-btn success-icon"
                                    title="Reprendre"
                                    disabled={actionLoading}
                                    onClick={() =>
                                      reprendreEncadrement(encadrement.id)
                                    }
                                  >
                                    <RotateCcw size={15} />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  className="icon-btn danger-icon"
                                  title={
                                    encadrement.statut === "ACTIF"
                                      ? "Impossible de supprimer un encadrement actif"
                                      : "Supprimer"
                                  }
                                  disabled={
                                    actionLoading ||
                                    encadrement.statut === "ACTIF"
                                  }
                                  onClick={() =>
                                    supprimerEncadrement(encadrement)
                                  }
                                >
                                  <Trash2 size={15} />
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

            <div className="pagination">
              <button
                type="button"
                className="secondary-btn"
                disabled={page === 1 || loading || actionLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Précédent
              </button>

              <span>
                Page {page} / {totalPages}
              </span>

              <button
                type="button"
                className="secondary-btn"
                disabled={page === totalPages || loading || actionLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Suivant
              </button>
            </div>
          </>
        )}
      </Card>

      {isAdmin && quotaEnseignants.length > 0 && (
        <Card
          title="Limitation du nombre de projets par encadreur"
          subtitle="Seuls les encadrements actifs sont comptabilisés."
        >
          <div className="quota-grid">
            {quotaEnseignants.map((ens) => (
              <div
                key={ens.id}
                className={`quota-card ${ens.atteint ? "quota-danger" : ""}`}
              >
                <div>
                  <h3>
                    {ens.prenom} {ens.nom}
                  </h3>
                  <p>{ens.specialite || "Spécialité non renseignée"}</p>
                </div>

                <strong>
                  {ens.total}/{ens.max}
                </strong>

                {ens.atteint && (
                  <span className="quota-alert">
                    <AlertTriangle size={15} />
                    Quota atteint
                  </span>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {openSecondaire && selectedEncadrement && (
        <div className="modal-overlay" onClick={fermerSecondaire}>
          <div
            className="modal-card modal-medium"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2>Ajouter un encadreur secondaire</h2>
                <p>
                  Sujet : {selectedEncadrement.sujetTitre || "—"}
                  <br />
                  Sujet ID : {getSujetId(selectedEncadrement) || "ABSENT"}
                  <br />
                  Encadreurs secondaires :{" "}
                  {getNombreSecondaires(getSujetId(selectedEncadrement))}/3
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={fermerSecondaire}
                disabled={actionLoading}
              >
                <X size={20} />
              </button>
            </div>

            <form className="form-grid modal-form" onSubmit={ajouterSecondaire}>
              <div className="form-group full">
                <label>Enseignant secondaire</label>

                <select
                  value={enseignantSecondaireId}
                  onChange={(e) => setEnseignantSecondaireId(e.target.value)}
                  required
                  disabled={actionLoading}
                >
                  <option value="">Choisir un enseignant</option>

                  {quotaEnseignants
                    .filter(
                      (ens) =>
                        !enseignantsDejaAffectes.includes(Number(ens.id)) &&
                        !ens.atteint
                    )
                    .map((ens) => (
                      <option key={ens.id} value={ens.id}>
                        {ens.prenom} {ens.nom} —{" "}
                        {ens.specialite || "Sans spécialité"} — quota{" "}
                        {ens.total}/{ens.max}
                      </option>
                    ))}
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={fermerSecondaire}
                  disabled={actionLoading}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={actionLoading}
                >
                  <UserPlus size={17} />
                  {actionLoading ? "Ajout..." : "Ajouter secondaire"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}