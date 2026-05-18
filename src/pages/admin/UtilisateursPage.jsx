import { useEffect, useMemo, useState } from "react";
import { userApi } from "../../api/api";
import { Card, Badge, ErrorBox, SuccessBox, Modal } from "../../components/UI";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  KeyRound,
  X,
  Save,
} from "lucide-react";
import { getUserId } from "../../api/auth";

const emptyForm = {
  nom: "",
  prenom: "",
  email: "",
  motDePasse: "",
  matricule: "",
  filiere: "",
  niveau: "",
  specialite: "",
  nombreMaxProjets: "",
  typeEnseignant: "",
};

const normalizeRole = (role = "") =>
  role.replace("ROLE_", "").trim().toUpperCase();

const normalizeArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  return [];
};

export default function UtilisateursPage() {
  const role = normalizeRole(localStorage.getItem("role") || "");
  const isAdmin = role === "ADMINISTRATEUR";

  const [users, setUsers] = useState([]);
  const [activeTab, setActiveTab] = useState(
    isAdmin ? "ETUDIANT" : "ENSEIGNANT"
  );

  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const [modalOpen, setModalOpen] = useState(false);
  const [passwordModal, setPasswordModal] = useState(false);
  const [myPasswordModal, setMyPasswordModal] = useState(false);

  const [mode, setMode] = useState("CREATE");
  const [selectedUser, setSelectedUser] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [modifierPasswordForm, setModifierPasswordForm] = useState({
    nouveauMotDePasse: "",
    confirmationMotDePasse: "",
  });

  const [myPasswordForm, setMyPasswordForm] = useState({
    ancienMotDePasse: "",
    nouveauMotDePasse: "",
    confirmationMotDePasse: "",
  });

  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const getError = (e) =>
    e?.response?.data?.message ||
    e?.response?.data?.error ||
    e?.userMessage ||
    "Erreur serveur ou service indisponible.";

  const load = async () => {
    setError("");

    try {
      setLoading(true);

      const endpoint = isAdmin ? "/utilisateurs" : "/utilisateurs/enseignants";
      const res = await userApi.get(endpoint);

      setUsers(normalizeArray(res.data));
    } catch (e) {
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search]);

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

  const enseignants = useMemo(
    () => users.filter((u) => normalizeRole(u.role) === "ENSEIGNANT"),
    [users]
  );

  const etudiants = useMemo(
    () =>
      isAdmin
        ? users.filter((u) => normalizeRole(u.role) === "ETUDIANT")
        : [],
    [users, isAdmin]
  );

  const filtered = useMemo(() => {
    const source = activeTab === "ENSEIGNANT" ? enseignants : etudiants;
    const q = search.trim().toLowerCase();

    if (!q) return source;

    return source.filter((u) =>
      `${u.id || ""} ${u.nom || ""} ${u.prenom || ""} ${u.email || ""} ${
        u.matricule || ""
      } ${u.specialite || ""} ${u.filiere || ""} ${u.niveau || ""} ${
        u.typeEnseignant || ""
      }`
        .toLowerCase()
        .includes(q)
    );
  }, [activeTab, search, enseignants, etudiants]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentUsers = filtered.slice(startIndex, startIndex + itemsPerPage);

  const openCreate = (type) => {
    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    setMode("CREATE");
    setSelectedUser(null);
    setActiveTab(type);
    setForm(emptyForm);
    setModalOpen(true);
    setError("");
    setMsg("");
  };

  const openEdit = (user) => {
    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    const userRole = normalizeRole(user.role);

    setMode("EDIT");
    setSelectedUser(user);
    setActiveTab(userRole);

    setForm({
      nom: user.nom || "",
      prenom: user.prenom || "",
      email: user.email || "",
      motDePasse: "",
      matricule: user.matricule || "",
      filiere: user.filiere || "",
      niveau: user.niveau || "",
      specialite: user.specialite || "",
      nombreMaxProjets:
        user.nombreMaxProjets !== null && user.nombreMaxProjets !== undefined
          ? String(user.nombreMaxProjets)
          : "",
      typeEnseignant: user.typeEnseignant || "",
    });

    setModalOpen(true);
    setError("");
    setMsg("");
  };

  const validateForm = () => {
    if (!form.nom.trim()) return "Le nom est obligatoire.";
    if (!form.prenom.trim()) return "Le prénom est obligatoire.";
    if (!form.email.trim()) return "L'email est obligatoire.";

    if (!/\S+@\S+\.\S+/.test(form.email)) {
      return "L'email n'est pas valide.";
    }

    if (
      activeTab === "ETUDIANT" &&
      !/^[a-z]\.[a-z0-9]+@zig\.univ\.sn$/.test(
        form.email.trim().toLowerCase()
      )
    ) {
      return "Email étudiant invalide. Exemple : a.drame123@zig.univ.sn";
    }

    if (mode === "CREATE") {
      if (!form.motDePasse.trim()) return "Le mot de passe est obligatoire.";

      if (form.motDePasse.length < 6) {
        return "Le mot de passe doit contenir au moins 6 caractères.";
      }
    }

    if (activeTab === "ETUDIANT") {
      if (!form.matricule.trim()) return "Le matricule est obligatoire.";
      if (!form.filiere.trim()) return "La filière est obligatoire.";
      if (!form.niveau.trim()) return "Le niveau est obligatoire.";
    }

    if (activeTab === "ENSEIGNANT") {
      if (!form.specialite.trim()) return "La spécialité est obligatoire.";

      if (!form.nombreMaxProjets || Number(form.nombreMaxProjets) < 1) {
        return "Le nombre maximum de projets doit être supérieur ou égal à 1.";
      }

      if (!form.typeEnseignant) {
        return "Le type d'enseignant est obligatoire.";
      }
    }

    return "";
  };

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setMsg("");

    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setLoading(true);

      if (mode === "CREATE") {
        if (activeTab === "ETUDIANT") {
          await userApi.post("/utilisateurs/etudiants", {
            nom: form.nom.trim(),
            prenom: form.prenom.trim(),
            email: form.email.trim().toLowerCase(),
            motDePasse: form.motDePasse,
            matricule: form.matricule.trim(),
            filiere: form.filiere.trim(),
            niveau: form.niveau.trim(),
          });
        } else {
          await userApi.post("/utilisateurs/enseignants", {
            nom: form.nom.trim(),
            prenom: form.prenom.trim(),
            email: form.email.trim().toLowerCase(),
            motDePasse: form.motDePasse,
            specialite: form.specialite.trim(),
            nombreMaxProjets: Number(form.nombreMaxProjets || 0),
            typeEnseignant: form.typeEnseignant,
          });
        }

        setMsg("Utilisateur créé avec succès.");
      }

      if (mode === "EDIT" && selectedUser) {
        const userRole = normalizeRole(selectedUser.role);

        if (userRole === "ETUDIANT") {
          await userApi.put(`/utilisateurs/etudiants/${selectedUser.id}`, {
            nom: form.nom.trim(),
            prenom: form.prenom.trim(),
            email: form.email.trim().toLowerCase(),
            matricule: form.matricule.trim(),
            filiere: form.filiere.trim(),
            niveau: form.niveau.trim(),
          });
        } else {
          await userApi.put(`/utilisateurs/enseignants/${selectedUser.id}`, {
            nom: form.nom.trim(),
            prenom: form.prenom.trim(),
            email: form.email.trim().toLowerCase(),
            specialite: form.specialite.trim(),
            nombreMaxProjets: Number(form.nombreMaxProjets || 0),
            typeEnseignant: form.typeEnseignant,
          });
        }

        setMsg("Utilisateur modifié avec succès.");
      }

      setModalOpen(false);
      setForm(emptyForm);
      setSelectedUser(null);

      await load();
    } catch (e) {
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  const del = async (user) => {
    if (loading) return;

    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    if (String(user.id) === String(getUserId())) {
      setError("Impossible de supprimer votre propre compte.");
      return;
    }

    if (!window.confirm(`Supprimer ${user.prenom} ${user.nom} ?`)) return;

    setError("");
    setMsg("");

    try {
      setLoading(true);
      await userApi.delete(`/utilisateurs/${user.id}`);
      setMsg("Utilisateur supprimé avec succès.");
      await load();
    } catch (e) {
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  const openPassword = (user) => {
    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    if (normalizeRole(user.role) === "ADMINISTRATEUR") {
      setError("Impossible de modifier le mot de passe d'un administrateur.");
      return;
    }

    setSelectedUser(user);

    setModifierPasswordForm({
      nouveauMotDePasse: "",
      confirmationMotDePasse: "",
    });

    setPasswordModal(true);
    setError("");
    setMsg("");
  };

  const updatePassword = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setMsg("");

    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    if (!selectedUser?.id) {
      setError("Aucun utilisateur sélectionné.");
      return;
    }

    if (normalizeRole(selectedUser.role) === "ADMINISTRATEUR") {
      setError("Impossible de modifier le mot de passe d'un administrateur.");
      return;
    }

    if (!modifierPasswordForm.nouveauMotDePasse.trim()) {
      setError("Le nouveau mot de passe est obligatoire.");
      return;
    }

    if (modifierPasswordForm.nouveauMotDePasse.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    if (
      modifierPasswordForm.nouveauMotDePasse !==
      modifierPasswordForm.confirmationMotDePasse
    ) {
      setError("La confirmation du mot de passe ne correspond pas.");
      return;
    }

    try {
      setLoading(true);

      const response = await userApi.put(
        `/utilisateurs/${selectedUser.id}/mot-de-passe`,
        {
          nouveauMotDePasse: modifierPasswordForm.nouveauMotDePasse,
          confirmationMotDePasse: modifierPasswordForm.confirmationMotDePasse,
        }
      );

      setMsg(response?.data?.message || "Mot de passe modifié avec succès.");
      setPasswordModal(false);

      setModifierPasswordForm({
        nouveauMotDePasse: "",
        confirmationMotDePasse: "",
      });

      setSelectedUser(null);
    } catch (e) {
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  const openMyPasswordModal = () => {
    setMyPasswordForm({
      ancienMotDePasse: "",
      nouveauMotDePasse: "",
      confirmationMotDePasse: "",
    });

    setMyPasswordModal(true);
    setError("");
    setMsg("");
  };

  const changeMyPassword = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setMsg("");

    if (!myPasswordForm.ancienMotDePasse.trim()) {
      setError("L'ancien mot de passe est obligatoire.");
      return;
    }

    if (!myPasswordForm.nouveauMotDePasse.trim()) {
      setError("Le nouveau mot de passe est obligatoire.");
      return;
    }

    if (myPasswordForm.nouveauMotDePasse.length < 6) {
      setError("Le nouveau mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    if (
      myPasswordForm.nouveauMotDePasse !==
      myPasswordForm.confirmationMotDePasse
    ) {
      setError("La confirmation du mot de passe ne correspond pas.");
      return;
    }

    try {
      setLoading(true);

      await userApi.put("/utilisateurs/mon-mot-de-passe", {
        ancienMotDePasse: myPasswordForm.ancienMotDePasse,
        nouveauMotDePasse: myPasswordForm.nouveauMotDePasse,
        confirmationMotDePasse: myPasswordForm.confirmationMotDePasse,
      });

      setMsg("Votre mot de passe a été modifié avec succès.");
      setMyPasswordModal(false);

      setMyPasswordForm({
        ancienMotDePasse: "",
        nouveauMotDePasse: "",
        confirmationMotDePasse: "",
      });
    } catch (e) {
      setError(getError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="clean-users-page">
      <ErrorBox message={error} />
      <SuccessBox message={msg} />

      <div className="users-compact-header">
        <div>
          <h2>Utilisateurs</h2>
          <p>
            {isAdmin
              ? "Gestion des étudiants et enseignants"
              : "Consultation des enseignants disponibles"}
          </p>
        </div>

        <div className="users-compact-actions">
          <button className="ghost-btn" onClick={openMyPasswordModal}>
            <KeyRound size={17} /> Mon mot de passe
          </button>

          {isAdmin && (
            <>
              <button
                className="secondary-btn"
                onClick={() => openCreate("ETUDIANT")}
                disabled={loading}
              >
                <Plus size={17} /> Étudiant
              </button>

              <button
                className="primary-btn"
                onClick={() => openCreate("ENSEIGNANT")}
                disabled={loading}
              >
                <Plus size={17} /> Enseignant
              </button>
            </>
          )}
        </div>
      </div>

      <Card
        title="Liste des utilisateurs"
        subtitle={`Affichage ${
          filtered.length === 0 ? 0 : startIndex + 1
        } à ${Math.min(startIndex + itemsPerPage, filtered.length)} sur ${
          filtered.length
        } utilisateur(s).`}
        right={
          <div className="clean-search-box">
            <Search size={18} />
            <input
              autoComplete="off"
              placeholder="Rechercher nom, email, spécialité..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      >
        <div className="users-tabs">
          {isAdmin && (
            <button
              className={activeTab === "ETUDIANT" ? "active" : ""}
              onClick={() => setActiveTab("ETUDIANT")}
            >
              Étudiants <span>{etudiants.length}</span>
            </button>
          )}

          <button
            className={activeTab === "ENSEIGNANT" ? "active" : ""}
            onClick={() => setActiveTab("ENSEIGNANT")}
          >
            Enseignants <span>{enseignants.length}</span>
          </button>
        </div>

        <div className="users-table-wrap">
          <table className="clean-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Utilisateur</th>
                <th>Email</th>
                <th>Rôle</th>

                {activeTab === "ETUDIANT" ? (
                  <>
                    <th>Matricule</th>
                    <th>Filière</th>
                    <th>Niveau</th>
                  </>
                ) : (
                  <>
                    <th>Spécialité</th>
                    <th>Max projets</th>
                    <th>Type</th>
                  </>
                )}

                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {currentUsers.map((u) => (
                <tr key={u.id}>
                  <td className="user-id">{u.id}</td>

                  <td>
                    <strong>
                      {u.prenom} {u.nom}
                    </strong>
                  </td>

                  <td>{u.email || "—"}</td>

                  <td>
                    <Badge>{normalizeRole(u.role)}</Badge>
                  </td>

                  {activeTab === "ETUDIANT" ? (
                    <>
                      <td>{u.matricule || "—"}</td>
                      <td>{u.filiere || "—"}</td>
                      <td>{u.niveau || "—"}</td>
                    </>
                  ) : (
                    <>
                      <td>{u.specialite || "—"}</td>
                      <td>{u.nombreMaxProjets ?? "—"}</td>
                      <td>{u.typeEnseignant || "—"}</td>
                    </>
                  )}

                  {isAdmin && (
                    <td>
                      <div className="clean-row-actions">
                        <button
                          className="edit"
                          onClick={() => openEdit(u)}
                          disabled={loading}
                          title="Modifier"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="key"
                          onClick={() => openPassword(u)}
                          disabled={loading}
                          title="Modifier mot de passe"
                        >
                          <KeyRound size={16} />
                        </button>

                        <button
                          className="delete"
                          onClick={() => del(u)}
                          disabled={loading}
                          title="Supprimer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 9 : 7} className="empty-row">
                    {loading ? "Chargement..." : "Aucun utilisateur trouvé."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > itemsPerPage && (
          <div className="pagination-simple">
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1 || loading}
            >
              ← Précédent
            </button>

            <div className="pagination-info">
              <span>Page</span>
              <strong>{currentPage}</strong>
              <span>sur</span>
              <strong>{totalPages}</strong>
            </div>

            <button
              className="pagination-btn"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages || loading}
            >
              Suivant →
            </button>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        title={
          mode === "CREATE"
            ? `Créer un ${
                activeTab === "ETUDIANT" ? "étudiant" : "enseignant"
              }`
            : `Modifier ${selectedUser?.prenom || ""} ${selectedUser?.nom || ""}`
        }
        subtitle={
          mode === "CREATE"
            ? "Formulaire vide pour ajouter un nouvel utilisateur."
            : "Tous les champs sont préremplis."
        }
        onClose={() => setModalOpen(false)}
      >
        <form className="clean-modal-form" onSubmit={submit} autoComplete="off">
          <div className="two-cols">
            <input
              name="nom-utilisateur"
              autoComplete="off"
              placeholder="Nom"
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
            />

            <input
              name="prenom-utilisateur"
              autoComplete="off"
              placeholder="Prénom"
              value={form.prenom}
              onChange={(e) => setForm({ ...form, prenom: e.target.value })}
            />
          </div>

          <input
            type="text"
            name={`email-${activeTab}-${mode}`}
            autoComplete="off"
            placeholder={
              activeTab === "ETUDIANT" ? "Email étudiant" : "Email enseignant"
            }
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          {mode === "CREATE" && (
            <input
              type="password"
              name={`mot-de-passe-${activeTab}-${mode}`}
              autoComplete="new-password"
              placeholder="Mot de passe"
              value={form.motDePasse}
              onChange={(e) =>
                setForm({ ...form, motDePasse: e.target.value })
              }
            />
          )}

          {activeTab === "ETUDIANT" ? (
            <>
              <input
                name="matricule-etudiant"
                autoComplete="off"
                placeholder="Matricule"
                value={form.matricule}
                onChange={(e) =>
                  setForm({ ...form, matricule: e.target.value })
                }
              />

              <div className="two-cols">
                <input
                  name="filiere-etudiant"
                  autoComplete="off"
                  placeholder="Filière"
                  value={form.filiere}
                  onChange={(e) =>
                    setForm({ ...form, filiere: e.target.value })
                  }
                />

                <input
                  name="niveau-etudiant"
                  autoComplete="off"
                  placeholder="Niveau"
                  value={form.niveau}
                  onChange={(e) =>
                    setForm({ ...form, niveau: e.target.value })
                  }
                />
              </div>
            </>
          ) : (
            <>
              <input
                name="specialite-enseignant"
                autoComplete="off"
                placeholder="Spécialité"
                value={form.specialite}
                onChange={(e) =>
                  setForm({ ...form, specialite: e.target.value })
                }
              />

              <div className="two-cols">
                <input
                  type="number"
                  min="1"
                  name="nombre-max-projets"
                  autoComplete="off"
                  placeholder="Nombre max projets"
                  value={form.nombreMaxProjets}
                  onChange={(e) =>
                    setForm({ ...form, nombreMaxProjets: e.target.value })
                  }
                />

                <select
                  name="type-enseignant"
                  autoComplete="off"
                  value={form.typeEnseignant}
                  onChange={(e) =>
                    setForm({ ...form, typeEnseignant: e.target.value })
                  }
                >
                  <option value="">Type enseignant</option>
                  <option value="PERMANENT">PERMANENT</option>
                  <option value="VACATAIRE">VACATAIRE</option>
                </select>
              </div>
            </>
          )}

          <div className="clean-modal-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setModalOpen(false)}
              disabled={loading}
            >
              <X size={17} /> Annuler
            </button>

            <button className="primary-btn" disabled={loading}>
              <Save size={17} />
              {loading
                ? "Traitement..."
                : mode === "CREATE"
                ? "Enregistrer"
                : "Modifier"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={passwordModal}
        title="Modifier le mot de passe"
        subtitle={selectedUser ? `${selectedUser.prenom} ${selectedUser.nom}` : ""}
        onClose={() => setPasswordModal(false)}
      >
        <form
          className="clean-modal-form"
          onSubmit={updatePassword}
          autoComplete="off"
        >
          <input
            type="password"
            name="modifier-new-password"
            autoComplete="new-password"
            value={modifierPasswordForm.nouveauMotDePasse}
            onChange={(e) =>
              setModifierPasswordForm({
                ...modifierPasswordForm,
                nouveauMotDePasse: e.target.value,
              })
            }
            placeholder="Nouveau mot de passe"
          />

          <input
            type="password"
            name="modifier-confirm-password"
            autoComplete="new-password"
            value={modifierPasswordForm.confirmationMotDePasse}
            onChange={(e) =>
              setModifierPasswordForm({
                ...modifierPasswordForm,
                confirmationMotDePasse: e.target.value,
              })
            }
            placeholder="Confirmer le nouveau mot de passe"
          />

          <div className="clean-modal-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setPasswordModal(false)}
              disabled={loading}
            >
              <X size={17} /> Annuler
            </button>

            <button className="primary-btn" disabled={loading}>
              <KeyRound size={17} />
              {loading ? "Modification..." : "Modifier"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={myPasswordModal}
        title="Modifier mon mot de passe"
        subtitle="Cette action concerne votre propre compte."
        onClose={() => setMyPasswordModal(false)}
      >
        <form
          className="clean-modal-form"
          onSubmit={changeMyPassword}
          autoComplete="off"
        >
          <input
            type="password"
            name="ancien-mot-de-passe"
            autoComplete="current-password"
            placeholder="Ancien mot de passe"
            value={myPasswordForm.ancienMotDePasse}
            onChange={(e) =>
              setMyPasswordForm({
                ...myPasswordForm,
                ancienMotDePasse: e.target.value,
              })
            }
          />

          <input
            type="password"
            name="nouveau-mot-de-passe"
            autoComplete="new-password"
            placeholder="Nouveau mot de passe"
            value={myPasswordForm.nouveauMotDePasse}
            onChange={(e) =>
              setMyPasswordForm({
                ...myPasswordForm,
                nouveauMotDePasse: e.target.value,
              })
            }
          />

          <input
            type="password"
            name="confirmation-mot-de-passe"
            autoComplete="new-password"
            placeholder="Confirmer le nouveau mot de passe"
            value={myPasswordForm.confirmationMotDePasse}
            onChange={(e) =>
              setMyPasswordForm({
                ...myPasswordForm,
                confirmationMotDePasse: e.target.value,
              })
            }
          />

          <div className="clean-modal-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setMyPasswordModal(false)}
              disabled={loading}
            >
              <X size={17} /> Annuler
            </button>

            <button className="primary-btn" disabled={loading}>
              <KeyRound size={17} />
              {loading ? "Modification..." : "Modifier mon mot de passe"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}