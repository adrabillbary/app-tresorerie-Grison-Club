/* ============================================================
   AUTH MODULE – Login / Register / Club creation
   ============================================================ */
const Auth = {
  currentUser: null,
  currentClubId: null,

  /* ---------- Init: listen auth state ---------- */
  init() {
    auth.onAuthStateChanged(async (user) => {
      if (user) {
        Auth.currentUser = user;
        try {
          await Auth._loadUserProfile(user);
        } catch (err) {
          console.error('Auth load error:', err);
          Toast.show('Erreur de chargement du profil.', 'error');
          Auth._showAuth();
        }
      } else {
        Auth.currentUser = null;
        Auth.currentClubId = null;
        Auth._showAuth();
      }
    });
  },

  /* ---------- Load user profile & club ---------- */
  async _loadUserProfile(user) {
    let userDoc;
    try {
      userDoc = await db.collection('users').doc(user.uid).get();
    } catch (err) {
      // permission-denied likely means the doc doesn't exist yet
      // (rules require auth.uid == userId, which is true, but doc may not exist)
      if (err.code === 'permission-denied') {
        console.warn('User doc not found or no permission — showing club creation');
        Auth._showClubCreation(user);
        return;
      }
      throw err;
    }

    if (!userDoc.exists || !userDoc.data().clubId) {
      // User exists in Auth but no club yet — show club creation
      Auth._showClubCreation(user);
      return;
    }
    const data = userDoc.data();
    Auth.currentClubId = data.clubId;

    // Load all club data into cache
    await DB.loadFromFirestore(Auth.currentClubId);

    // Show app
    Auth._showApp(data);
  },

  /* ---------- Show auth screen ---------- */
  _showAuth() {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('loading-screen').classList.add('hidden');
    Auth._showLoginForm();
  },

  _showLoginForm() {
    const container = document.getElementById('auth-form-container');
    container.innerHTML = `
      <form id="loginForm" onsubmit="Auth.login(event)">
        <div class="auth-title">Connexion</div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-control" type="email" name="email" required placeholder="votre@email.com" />
        </div>
        <div class="form-group">
          <label class="form-label">Mot de passe</label>
          <input class="form-control" type="password" name="password" required placeholder="••••••••" minlength="6" />
        </div>
        <div id="auth-error" class="auth-error hidden"></div>
        <button type="submit" class="btn btn-primary w-full" id="auth-submit-btn">Se connecter</button>
        <p class="auth-switch">
          Pas encore de compte ? <a href="#" onclick="Auth._showRegisterForm(); return false;">Créer un compte</a>
        </p>
      </form>
    `;
  },

  _showRegisterForm() {
    const container = document.getElementById('auth-form-container');
    container.innerHTML = `
      <form id="registerForm" onsubmit="Auth.register(event)">
        <div class="auth-title">Créer un compte</div>
        <div class="form-group">
          <label class="form-label">Nom complet</label>
          <input class="form-control" type="text" name="displayName" required placeholder="Prénom Nom" />
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-control" type="email" name="email" required placeholder="votre@email.com" />
        </div>
        <div class="form-group">
          <label class="form-label">Mot de passe</label>
          <input class="form-control" type="password" name="password" required placeholder="Minimum 6 caractères" minlength="6" />
        </div>
        <div class="form-group">
          <label class="form-label">Confirmer le mot de passe</label>
          <input class="form-control" type="password" name="passwordConfirm" required placeholder="••••••••" minlength="6" />
        </div>
        <div id="auth-error" class="auth-error hidden"></div>
        <button type="submit" class="btn btn-primary w-full" id="auth-submit-btn">Créer mon compte</button>
        <p class="auth-switch">
          Déjà un compte ? <a href="#" onclick="Auth._showLoginForm(); return false;">Se connecter</a>
        </p>
      </form>
    `;
  },

  /* ---------- Club creation screen ---------- */
  _showClubCreation(user) {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('loading-screen').classList.add('hidden');

    const container = document.getElementById('auth-form-container');
    container.innerHTML = `
      <form id="clubForm" onsubmit="Auth.createClub(event)">
        <div class="auth-title">Créer votre club</div>
        <p style="color:var(--gray-500);font-size:13px;margin-bottom:16px">
          Bienvenue ${Utils.escape(user.displayName || user.email)} ! Créez votre club pour commencer.
        </p>
        <div class="form-group">
          <label class="form-label">Nom du club *</label>
          <input class="form-control" type="text" name="clubName" required placeholder="Ex: Le Grison Club" />
        </div>
        <div class="form-group">
          <label class="form-label">Votre rôle</label>
          <input class="form-control" type="text" name="role" value="Trésorier" readonly />
        </div>
        <div id="auth-error" class="auth-error hidden"></div>
        <button type="submit" class="btn btn-primary w-full" id="auth-submit-btn">Créer le club</button>
      </form>
    `;
  },

  /* ---------- Show app (hide auth) ---------- */
  _showApp(userData) {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    // Update user info in sidebar
    const userNameEl = document.getElementById('user-display-name');
    const clubNameEl = document.getElementById('sidebar-club-name');
    if (userNameEl) userNameEl.textContent = userData.displayName || Auth.currentUser.email;
    if (clubNameEl) clubNameEl.textContent = userData.clubName || 'Mon Club';

    App.init();
  },

  /* ---------- Auth error display ---------- */
  _showError(msg) {
    const el = document.getElementById('auth-error');
    if (el) {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  },

  _setLoading(loading) {
    const btn = document.getElementById('auth-submit-btn');
    if (btn) {
      btn.disabled = loading;
      btn.style.opacity = loading ? '0.6' : '1';
    }
  },

  /* ---------- Login ---------- */
  async login(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = fd.get('email').trim();
    const password = fd.get('password');

    Auth._setLoading(true);
    try {
      await auth.signInWithEmailAndPassword(email, password);
      // onAuthStateChanged will handle the rest
    } catch (err) {
      Auth._setLoading(false);
      Auth._showError(Auth._translateError(err.code));
    }
  },

  /* ---------- Register ---------- */
  async register(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const displayName = fd.get('displayName').trim();
    const email = fd.get('email').trim();
    const password = fd.get('password');
    const passwordConfirm = fd.get('passwordConfirm');

    if (password !== passwordConfirm) {
      Auth._showError('Les mots de passe ne correspondent pas.');
      return;
    }

    Auth._setLoading(true);
    try {
      const cred = await auth.createUserWithEmailAndPassword(email, password);
      await cred.user.updateProfile({ displayName });
      // onAuthStateChanged will detect the user and show club creation
    } catch (err) {
      Auth._setLoading(false);
      Auth._showError(Auth._translateError(err.code));
    }
  },

  /* ---------- Create club ---------- */
  async createClub(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const clubName = fd.get('clubName').trim();

    if (!clubName) {
      Auth._showError('Le nom du club est obligatoire.');
      return;
    }

    Auth._setLoading(true);
    try {
      const user = Auth.currentUser;
      const clubRef = db.collection('clubs').doc();
      const clubId = clubRef.id;

      // Step 1: Create user doc FIRST (rules allow auth.uid == userId)
      // This links the user to the club so isClubMember() works in step 2
      await db.collection('users').doc(user.uid).set({
        displayName: user.displayName || '',
        email: user.email,
        clubId: clubId,
        clubName: clubName,
        role: 'treasurer',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      // Step 2: Now create all club docs in a batch
      // isClubMember() can now read /users/{uid}.clubId
      const batch = db.batch();

      batch.set(clubRef, {
        name: clubName,
        createdBy: user.uid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      batch.set(clubRef.collection('data').doc('settings'), {
        clubName: clubName,
        treasurerName: user.displayName || '',
        presidentName: '',
        siret: '',
        address: '',
        currentYear: new Date().getFullYear(),
        cotisationAnnuelle: 50000,
        currency: 'GNF',
        devise: 'GNF',
      });

      const defaultCats = [
        { id: '1', name: 'Cotisations', type: 'income', color: '#16a34a' },
        { id: '2', name: 'Subventions', type: 'income', color: '#0891b2' },
        { id: '3', name: 'Dons', type: 'income', color: '#7c3aed' },
        { id: '4', name: 'Événements', type: 'income', color: '#d97706' },
        { id: '5', name: 'Autres recettes', type: 'income', color: '#64748b' },
        { id: '6', name: 'Fournitures', type: 'expense', color: '#dc2626' },
        { id: '7', name: 'Location', type: 'expense', color: '#ea580c' },
        { id: '8', name: 'Matériel', type: 'expense', color: '#ca8a04' },
        { id: '9', name: 'Communication', type: 'expense', color: '#7c3aed' },
        { id: '10', name: 'Assurance', type: 'expense', color: '#0891b2' },
        { id: '11', name: 'Frais banc.', type: 'expense', color: '#64748b' },
        { id: '12', name: 'Autres dép.', type: 'expense', color: '#9ca3af' },
      ];
      batch.set(clubRef.collection('data').doc('categories'), { list: defaultCats });
      batch.set(clubRef.collection('data').doc('transactions'), { list: [] });
      batch.set(clubRef.collection('data').doc('members'), { list: [] });
      batch.set(clubRef.collection('data').doc('budget'), { list: [] });

      await batch.commit();

      // Reload profile
      await Auth._loadUserProfile(user);
    } catch (err) {
      console.error('Club creation error:', err);
      Auth._setLoading(false);
      Auth._showError('Erreur lors de la création du club: ' + err.message);
    }
  },

  /* ---------- Logout ---------- */
  async logout() {
    if (!confirm('Voulez-vous vous déconnecter ?')) return;
    DB.clearCache();
    await auth.signOut();
  },

  /* ---------- Error translation ---------- */
  _translateError(code) {
    const map = {
      'auth/email-already-in-use': 'Cet email est déjà utilisé.',
      'auth/invalid-email': 'Adresse email invalide.',
      'auth/user-not-found': 'Aucun compte trouvé avec cet email.',
      'auth/wrong-password': 'Mot de passe incorrect.',
      'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
      'auth/too-many-requests': 'Trop de tentatives. Réessayez plus tard.',
      'auth/network-request-failed': 'Erreur réseau. Vérifiez votre connexion.',
      'auth/invalid-credential': 'Email ou mot de passe incorrect.',
    };
    return map[code] || 'Une erreur est survenue. Réessayez.';
  },
};
