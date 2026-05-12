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
} from "lucide-react";

import { soutenanceApi, encadrementApi, userApi } from "../api/api";
import { getRole } from "../api/auth";
import { Card, Badge, ErrorBox, SuccessBox, Empty } from "../components/UI";

const normalizeArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  return [];
};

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
    case "TERMINEE":
      return "success";
    case "ARCHIVEE":
      return "info";
    case "ANNULEE":
      return "danger";
    default:
      return "default";
  }
};

export default function SoutenancesPage() {
  const role = getRole();
  const isAdmin = role === "ADMINISTRATEUR";

  const [showForm, setShowForm] = useState(false);

  const [soutenances, setSoutenances] = useState([]);
  const [encadrements, setEncadrements] = useState([]);
  const [enseignants, setEnseignants] = useState([]);

  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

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

  const getError = (e) =>
    e?.response?.data?.message ||
    e?.response?.data?.error ||
    e?.userMessage ||
    "Erreur serveur ou service indisponible.";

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
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [role]);

  const resetForm = () => {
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

  const ajouterMembreLocal = () => {
    setError("");
    setMsg("");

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
  };

  const retirerMembre = (enseignantId) => {
    setMembres((prev) =>
      prev.filter((m) => Number(m.enseignantId) !== Number(enseignantId))
    );
  };

  const planifier = async (e) => {
    e.preventDefault();
    setError("");
    setMsg("");

    if (!isAdmin) {
      setError("Action réservée à l’administrateur.");
      return;
    }

    if (!form.encadrementId) return setError("Veuillez choisir un encadrement.");
    if (!form.dateSoutenance) return setError("Veuillez choisir une date.");
    if (!form.heureDebut) return setError("Veuillez choisir l’heure de début.");
    if (!form.heureFin) return setError("Veuillez choisir l’heure de fin.");
    if (!form.salle.trim()) return setError("Veuillez saisir la salle.");

    if (form.heureFin <= form.heureDebut) {
      setError("L’heure de fin doit être supérieure à l’heure de début.");
      return;
    }

    const hasPresident = membres.some((m) => m.roleJury === "PRESIDENT");
    const hasExaminateur = membres.some((m) => m.roleJury === "EXAMINATEUR");

    if (!hasPresident) {
      setError("Le jury doit contenir un président.");
      return;
    }

    if (!hasExaminateur) {
      setError("Le jury doit contenir au moins un examinateur.");
      return;
    }

    try {
      await soutenanceApi.post("/soutenances", {
        encadrementId: Number(form.encadrementId),
        dateSoutenance: form.dateSoutenance,
        heureDebut: form.heureDebut,
        heureFin: form.heureFin,
        salle: form.salle.trim(),
        membres: membres.map((m) => ({
          enseignantId: Number(m.enseignantId),
          roleJury: m.roleJury,
        })),
      });

      setMsg("Soutenance planifiée avec succès.");
      resetForm();
      setShowForm(false);
      await load();
    } catch (e) {
      setError(getError(e));
    }
  };

  const terminer = async (id) => {
    if (!window.confirm("Terminer cette soutenance ?")) return;

    try {
      await soutenanceApi.put(`/soutenances/${id}/terminer`);
      setMsg("Soutenance terminée avec succès.");
      await load();
    } catch (e) {
      setError(getError(e));
    }
  };

  const annuler = async (id) => {
    if (!window.confirm("Annuler cette soutenance ?")) return;

    try {
      await soutenanceApi.put(`/soutenances/${id}/annuler`);
      setMsg("Soutenance annulée avec succès.");
      await load();
    } catch (e) {
      setError(getError(e));
    }
  };

  const archiver = async (id) => {
    if (!window.confirm("Archiver le rapport final de cette soutenance ?")) return;

    try {
      await soutenanceApi.put(`/soutenances/${id}/archiver`);
      setMsg("Rapport final archivé avec succès.");
      await load();
    } catch (e) {
      setError(getError(e));
    }
  };

  const supprimer = async (id) => {
    if (!window.confirm("Supprimer définitivement cette soutenance ?")) return;

    try {
      await soutenanceApi.delete(`/soutenances/${id}`);
      setMsg("Soutenance supprimée avec succès.");
      await load();
    } catch (e) {
      setError(getError(e));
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
            Planification des soutenances, constitution des jurys et archivage
            final des rapports.
          </p>
        </div>

        <div className="card-actions">
          {isAdmin && (
            <button
              type="button"
              className="primary-btn"
              onClick={() => setShowForm((v) => !v)}
            >
              <CalendarDays size={16} />
              {showForm ? "Cacher le formulaire" : "Planifier une soutenance"}
            </button>
          )}

          <button className="secondary-btn" onClick={load} disabled={loading}>
            <RefreshCcw size={16} />
            Actualiser
          </button>
        </div>
      </div>

      {isAdmin && showForm && (
        <Card
          title="Planifier une soutenance"
          subtitle="L’encadreur principal est ajouté automatiquement côté backend."
        >
          <form className="form-grid" onSubmit={planifier}>
            <div className="form-group full">
              <label>Encadrement</label>
              <select
                value={form.encadrementId}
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
                onChange={(e) => setForm({ ...form, salle: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Enseignant jury</label>
              <select
                value={juryForm.enseignantId}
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
                onClick={ajouterMembreLocal}
              >
                <UserPlus size={16} />
                Ajouter membre
              </button>
            </div>

            <div className="form-group full">
              <label>Membres du jury choisis</label>

              {membres.length === 0 ? (
                <Empty text="Aucun membre ajouté. Ajoutez au moins un président et un examinateur." />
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
              <button type="submit" className="primary-btn">
                <CalendarDays size={16} />
                Enregistrer la soutenance
              </button>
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
                  </div>

                  {isAdmin && (
                    <div className="card-actions">
                      {s.statut !== "TERMINEE" &&
                        s.statut !== "ARCHIVEE" &&
                        s.statut !== "ANNULEE" && (
                          <button
                            className="success-btn"
                            onClick={() => terminer(s.id)}
                          >
                            <CheckCircle size={15} />
                            Terminer
                          </button>
                        )}

                      {s.statut === "TERMINEE" && !s.rapportArchive && (
                        <button
                          className="primary-btn"
                          onClick={() => archiver(s.id)}
                        >
                          <Archive size={15} />
                          Archiver
                        </button>
                      )}

                      {s.statut !== "ARCHIVEE" && s.statut !== "ANNULEE" && (
                        <button
                          className="secondary-btn"
                          onClick={() => annuler(s.id)}
                        >
                          <X size={15} />
                          Annuler
                        </button>
                      )}

                      {s.statut !== "ARCHIVEE" && (
                        <button
                          className="danger-btn"
                          onClick={() => supprimer(s.id)}
                        >
                          <Trash2 size={15} />
                          Supprimer
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}