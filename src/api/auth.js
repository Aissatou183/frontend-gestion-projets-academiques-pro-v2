const TOKEN_KEY = "token";
const ROLE_KEY = "role";
const USER_ID_KEY = "userId";
const EMAIL_KEY = "email";
const NOM_KEY = "nomComplet";

/* ================= SAVE ================= */
export const saveAuth = (data) => {
  if (!data) return;

  if (data.token) localStorage.setItem(TOKEN_KEY, data.token);
  if (data.role) localStorage.setItem(ROLE_KEY, data.role);
  if (data.id) localStorage.setItem(USER_ID_KEY, String(data.id));
  if (data.email) localStorage.setItem(EMAIL_KEY, data.email);

  // 🔥 utile pour afficher dans le Layout
  const nomComplet =
    data.nomComplet ||
    `${data.prenom || ""} ${data.nom || ""}`.trim();

  if (nomComplet) localStorage.setItem(NOM_KEY, nomComplet);
};

/* ================= GET ================= */
export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const getRole = () =>
  localStorage.getItem(ROLE_KEY)?.replace("ROLE_", "") || "";

export const getUserId = () => localStorage.getItem(USER_ID_KEY);

export const getEmail = () => localStorage.getItem(EMAIL_KEY) || "";

export const getNomComplet = () =>
  localStorage.getItem(NOM_KEY) || getEmail() || "Utilisateur";

/* ================= CHECK ================= */
export const isAuthenticated = () => Boolean(getToken());

/* ================= LOGOUT ================= */
export const logout = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(USER_ID_KEY);
  localStorage.removeItem(EMAIL_KEY);
  localStorage.removeItem(NOM_KEY);

  // 🔥 redirection propre (mieux que reload)
  window.location.href = "/";
};