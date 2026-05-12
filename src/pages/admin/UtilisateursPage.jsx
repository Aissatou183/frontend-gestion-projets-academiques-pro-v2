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

const normalizeRole = (role = "") => role.replace("ROLE_", "");

export default function UtilisateursPage() {
  const role = normalizeRole(localStorage.getItem("role") || "");
  const isAdmin = role === "ADMINISTRATEUR";

  const [users, setUsers] = useState([]);
  const [activeTab, setActiveTab] = useState("ETUDIANT");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;

  const [modalOpen, setModalOpen] = useState(false);
  const [passwordModal, setPasswordModal] = useState(false);
  const [mode, setMode] = useState("CREATE");
  const [selectedUser, setSelectedUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const getError = (e) =>
    e?.response?.data?.message ||
    e?.response?.data?.error ||
    e?.userMessage ||
    "Erreur serveur ou service indisponible";

  const load = async () => {
    setError("");

    try {
      const endpoint = isAdmin ? "/utilisateurs" : "/utilisateurs/enseignants";
      const res = await userApi.get(endpoint);
      const data = res.data;

      setUsers(
        Array.isArray(data)
          ? data
          : Array.isArray(data?.content)
          ? data.content
          : []
      );
    } catch (e) {
      setError(getError(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search]);

  const enseignants = users.filter(
    (u) => normalizeRole(u.role) === "ENSEIGNANT"
  );

  const etudiants = isAdmin
    ? users.filter((u) => normalizeRole(u.role) === "ETUDIANT")
    : [];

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
  }, [users, activeTab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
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
      nombreMaxProjets: user.nombreMaxProjets || "",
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

    if (mode === "CREATE" && !form.motDePasse.trim()) {
      return "Le mot de passe est obligatoire.";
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
      if (!form.typeEnseignant) return "Le type d'enseignant est obligatoire.";
    }

    return "";
  };

  const submit = async (e) => {
    e.preventDefault();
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
            nombreMaxProjets: Number(form.nombreMaxProjets),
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
            nombreMaxProjets: Number(form.nombreMaxProjets),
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
    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    if (!window.confirm(`Supprimer ${user.prenom} ${user.nom} ?`)) return;

    setError("");
    setMsg("");

    try {
      await userApi.delete(`/utilisateurs/${user.id}`);
      setMsg("Utilisateur supprimé avec succès.");
      await load();
    } catch (e) {
      setError(getError(e));
    }
  };

  const openPassword = (user) => {
    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    setSelectedUser(user);
    setNewPassword("");
    setPasswordModal(true);
    setError("");
    setMsg("");
  };

  const updatePassword = async (e) => {
    e.preventDefault();
    setError("");
    setMsg("");

    if (!isAdmin) {
      setError("Action réservée à l'administrateur.");
      return;
    }

    if (!newPassword.trim()) {
      setError("Le nouveau mot de passe est obligatoire.");
      return;
    }

    try {
      await userApi.patch(`/utilisateurs/${selectedUser.id}/mot-de-passe`, {
        nouveauMotDePasse: newPassword,
      });

      setMsg("Mot de passe modifié avec succès.");
      setPasswordModal(false);
      setNewPassword("");
    } catch (e) {
      setError(getError(e));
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

        {isAdmin && (
          <div className="users-compact-actions">
            <button className="secondary-btn" onClick={() => openCreate("ETUDIANT")}>
              <Plus size={17} /> Étudiant
            </button>

            <button className="primary-btn" onClick={() => openCreate("ENSEIGNANT")}>
              <Plus size={17} /> Enseignant
            </button>
          </div>
        )}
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

                  <td>{u.email}</td>

                  <td>
                    <Badge>{normalizeRole(u.role)}</Badge>
                  </td>

                  {activeTab === "ETUDIANT" ? (
                    <>
                      <td>{u.matricule}</td>
                      <td>{u.filiere}</td>
                      <td>{u.niveau}</td>
                    </>
                  ) : (
                    <>
                      <td>{u.specialite}</td>
                      <td>{u.nombreMaxProjets}</td>
                      <td>{u.typeEnseignant}</td>
                    </>
                  )}

                  {isAdmin && (
                    <td>
                      <div className="clean-row-actions">
                        <button className="edit" onClick={() => openEdit(u)}>
                          <Pencil size={16} />
                        </button>

                        <button className="key" onClick={() => openPassword(u)}>
                          <KeyRound size={16} />
                        </button>

                        <button className="delete" onClick={() => del(u)}>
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
                    Aucun utilisateur trouvé.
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
              disabled={currentPage === 1}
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
              disabled={currentPage === totalPages}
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
            ? `Créer un ${activeTab === "ETUDIANT" ? "étudiant" : "enseignant"}`
            : `Modifier ${selectedUser?.prenom || ""} ${selectedUser?.nom || ""}`
        }
        subtitle={
          mode === "CREATE"
            ? "Formulaire vide pour ajouter un nouvel utilisateur."
            : "Tous les champs sont préremplis."
        }
        onClose={() => setModalOpen(false)}
      >
        <form className="clean-modal-form" onSubmit={submit}>
          <div className="two-cols">
            <input
              placeholder="Nom"
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
            />

            <input
              placeholder="Prénom"
              value={form.prenom}
              onChange={(e) => setForm({ ...form, prenom: e.target.value })}
            />
          </div>

          <input
            placeholder={
              activeTab === "ETUDIANT"
                ? "Email étudiant : a.drame123@zig.univ.sn"
                : "Email enseignant : m.gaye@univ-zig.sn"
            }
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          {mode === "CREATE" && (
            <input
              type="password"
              placeholder="Mot de passe"
              value={form.motDePasse}
              onChange={(e) => setForm({ ...form, motDePasse: e.target.value })}
            />
          )}

          {activeTab === "ETUDIANT" ? (
            <>
              <input
                placeholder="Matricule"
                value={form.matricule}
                onChange={(e) => setForm({ ...form, matricule: e.target.value })}
              />

              <div className="two-cols">
                <input
                  placeholder="Filière"
                  value={form.filiere}
                  onChange={(e) => setForm({ ...form, filiere: e.target.value })}
                />

                <input
                  placeholder="Niveau"
                  value={form.niveau}
                  onChange={(e) => setForm({ ...form, niveau: e.target.value })}
                />
              </div>
            </>
          ) : (
            <>
              <input
                placeholder="Spécialité"
                value={form.specialite}
                onChange={(e) => setForm({ ...form, specialite: e.target.value })}
              />

              <div className="two-cols">
                <input
                  type="number"
                  min="1"
                  placeholder="Nombre max projets"
                  value={form.nombreMaxProjets}
                  onChange={(e) =>
                    setForm({ ...form, nombreMaxProjets: e.target.value })
                  }
                />

                <select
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
        <form className="clean-modal-form" onSubmit={updatePassword}>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Nouveau mot de passe"
          />

          <div className="clean-modal-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setPasswordModal(false)}
            >
              <X size={17} /> Annuler
            </button>

            <button className="primary-btn">
              <KeyRound size={17} /> Modifier
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}