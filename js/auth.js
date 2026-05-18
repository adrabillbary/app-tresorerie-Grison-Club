/* ============================================================
   AUTH MODULE – Login / Register with Invite Code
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
      if (err.code === 'permission-denied') {
        console.warn('User doc not found or no permission — showing contact admin');
        Auth._showNoClub(user);
        return;
      }
      throw err;
    }

    if (!userDoc.exists || !userDoc.data().clubId) {
      // If authenticated via Google and no users doc yet, show invite code setup form
      const isGoogleUser = user.providerData.some(p => p.providerId === 'google.com');
      if (isGoogleUser && !userDoc.exists) {
        Auth._showGoogleSetupForm(user);
      } else {
        Auth._showNoClub(user);
      }
      return;
    }

    const data = userDoc.data();

    // Check if user account is active
    if (data.active === false) {
      Auth._showDeactivated(user);
      return;
    }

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
        <button type="button" class="btn-google" onclick="Auth.loginWithGoogle()">
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" width="18" height="18" alt="Google"/>
          Continuer avec Google
        </button>
        <div class="auth-divider"><span>ou</span></div>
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
        <button type="button" class="btn-google" onclick="Auth.loginWithGoogle()">
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" width="18" height="18" alt="Google"/>
          Créer un compte avec Google
        </button>
        <div class="auth-divider"><span>ou avec email</span></div>
        <div class="form-group">
          <label class="form-label">Code d'invitation *</label>
          <input class="form-control" type="text" name="inviteCode" required placeholder="Ex: X7K9-M2P5" style="text-transform:uppercase;letter-spacing:1px;font-weight:600;" />
          <small style="color:var(--gray-500);font-size:11px;margin-top:4px;display:block;">Code fourni par l'administrateur du réseau.</small>
        </div>
        <div class="form-group">
          <label class="form-label">Nom complet *</label>
          <input class="form-control" type="text" name="displayName" required placeholder="Mamadou Diallo" />
        </div>
        <div class="form-group">
          <label class="form-label">Email *</label>
          <input class="form-control" type="email" name="email" required placeholder="votre@email.com" />
        </div>
        <div class="form-group">
          <label class="form-label">Mot de passe *</label>
          <input class="form-control" type="password" name="password" required placeholder="Minimum 6 caractères" minlength="6" />
        </div>
        <div class="form-group">
          <label class="form-label">Confirmer le mot de passe *</label>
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

  /* ---------- Google Sign-In ---------- */
  async loginWithGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      await auth.signInWithPopup(provider);
      // onAuthStateChanged handles the rest
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') {
        Auth._showError(Auth._translateError(err.code));
      }
    }
  },

  /* ---------- Google user: enter invite code after Google auth ---------- */
  _showGoogleSetupForm(user) {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('loading-screen').classList.add('hidden');

    const container = document.getElementById('auth-form-container');
    container.innerHTML = `
      <form id="googleSetupForm" onsubmit="Auth.linkGoogleUser(event)">
        <div class="auth-title">Bienvenue !</div>
        <div style="display:flex;align-items:center;gap:10px;background:var(--gray-50);border-radius:10px;padding:10px 14px;margin-bottom:16px">
          ${user.photoURL ? `<img src="${user.photoURL}" width="36" height="36" style="border-radius:50%" />` : '<div style="width:36px;height:36px;border-radius:50%;background:var(--primary);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700">${Utils.escape(user.displayName||user.email).charAt(0)}</div>'}
          <div>
            <div style="font-weight:600;font-size:14px">${Utils.escape(user.displayName || '')}</div>
            <div style="color:var(--gray-500);font-size:12px">${Utils.escape(user.email)}</div>
          </div>
        </div>
        <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px">Saisissez votre code d'invitation pour rejoindre votre club.</p>
        <div class="form-group">
          <label class="form-label">Code d'invitation *</label>
          <input class="form-control" type="text" name="inviteCode" id="googleInviteCode" required placeholder="Ex: X7K9-M2P5" style="text-transform:uppercase;letter-spacing:1px;font-weight:600;" />
          <small style="color:var(--gray-500);font-size:11px;margin-top:4px;display:block;">Code fourni par l'administrateur du réseau.</small>
        </div>
        <div id="auth-error" class="auth-error hidden"></div>
        <button type="submit" class="btn btn-primary w-full" id="auth-submit-btn">Rejoindre mon club</button>
        <p style="margin-top:12px;text-align:center;font-size:12px;color:var(--gray-500)">
          Mauvais compte ? <a href="#" onclick="Auth.logout(); return false;" style="color:var(--primary)">Se déconnecter</a>
        </p>
      </form>
    `;
  },

  async linkGoogleUser(e) {
    e.preventDefault();
    const inviteCode = document.getElementById('googleInviteCode').value.trim().toUpperCase();
    if (!inviteCode) { Auth._showError('Le code d\'invitation est obligatoire.'); return; }

    Auth._setLoading(true);
    try {
      const user = Auth.currentUser;
      const codeDoc = await db.collection('inviteCodes').doc(inviteCode).get();
      if (!codeDoc.exists) { Auth._setLoading(false); Auth._showError('Code d\'invitation invalide.'); return; }
      const codeData = codeDoc.data();
      if (!codeData.active) { Auth._setLoading(false); Auth._showError('Ce code a été désactivé.'); return; }
      if (codeData.maxUses > 0 && codeData.usedCount >= codeData.maxUses) { Auth._setLoading(false); Auth._showError('Ce code a atteint le nombre maximum d\'utilisations.'); return; }

      await db.collection('users').doc(user.uid).set({
        displayName: user.displayName || '',
        email: user.email,
        clubId: codeData.clubId,
        clubName: codeData.clubName,
        role: 'treasurer',
        active: true,
        inviteCode: inviteCode,
        provider: 'google',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      await db.collection('inviteCodes').doc(inviteCode).update({
        usedCount: firebase.firestore.FieldValue.increment(1),
      });
      // Reload profile now that users doc exists
      await Auth._loadUserProfile(user);
    } catch (err) {
      Auth._setLoading(false);
      console.error(err);
      Auth._showError('Erreur : ' + err.message);
    }
  },

  /* ---------- No club / deactivated screens ---------- */
  _showNoClub(user) {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('loading-screen').classList.add('hidden');

    const container = document.getElementById('auth-form-container');
    container.innerHTML = `
      <div class="auth-title">Aucun club associé</div>
      <div style="text-align:center;padding:20px 0;">
        <div style="font-size:48px;margin-bottom:12px;">🔒</div>
        <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px;">
          Votre compte <strong>${Utils.escape(user.email)}</strong> n'est rattaché à aucun club.<br>
          Contactez l'administrateur du réseau pour obtenir un code d'invitation.
        </p>
        <button class="btn btn-outline" onclick="Auth.logout()" style="margin-top:8px;">Se déconnecter</button>
      </div>
    `;
  },

  _showDeactivated(user) {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('loading-screen').classList.add('hidden');

    const container = document.getElementById('auth-form-container');
    container.innerHTML = `
      <div class="auth-title">Accès désactivé</div>
      <div style="text-align:center;padding:20px 0;">
        <div style="font-size:48px;margin-bottom:12px;">🚫</div>
        <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px;">
          Votre accès a été désactivé par l'administrateur du réseau.<br>
          Si vous pensez qu'il s'agit d'une erreur, contactez votre responsable.
        </p>
        <button class="btn btn-outline" onclick="Auth.logout()" style="margin-top:8px;">Se déconnecter</button>
      </div>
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
      // onAuthStateChanged will handle the rest (including active check)
    } catch (err) {
      Auth._setLoading(false);
      Auth._showError(Auth._translateError(err.code));
    }
  },

  /* ---------- Register with invite code ---------- */
  async register(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const inviteCode = fd.get('inviteCode').trim().toUpperCase();
    const displayName = fd.get('displayName').trim();
    const email = fd.get('email').trim();
    const password = fd.get('password');
    const passwordConfirm = fd.get('passwordConfirm');

    if (password !== passwordConfirm) {
      Auth._showError('Les mots de passe ne correspondent pas.');
      return;
    }

    if (!inviteCode) {
      Auth._showError('Le code d\'invitation est obligatoire.');
      return;
    }

    Auth._setLoading(true);

    let cred = null;
    try {
      // Step 1: Create the Firebase Auth account FIRST (needed to read inviteCodes)
      cred = await auth.createUserWithEmailAndPassword(email, password);
      await cred.user.updateProfile({ displayName });

      // Step 2: Now verify invite code (user is authenticated, Firestore rules allow read)
      const codeDoc = await db.collection('inviteCodes').doc(inviteCode).get();

      if (!codeDoc.exists) {
        // Code invalid — delete the account we just created
        await cred.user.delete();
        Auth._setLoading(false);
        Auth._showError('Code d\'invitation invalide. Vérifiez le code et réessayez.');
        return;
      }

      const codeData = codeDoc.data();

      if (!codeData.active) {
        await cred.user.delete();
        Auth._setLoading(false);
        Auth._showError('Ce code d\'invitation a été désactivé.');
        return;
      }

      if (codeData.maxUses > 0 && codeData.usedCount >= codeData.maxUses) {
        await cred.user.delete();
        Auth._setLoading(false);
        Auth._showError('Ce code d\'invitation a atteint le nombre maximum d\'utilisations.');
        return;
      }

      // Step 3: Code is valid — create user doc linked to the club
      await db.collection('users').doc(cred.user.uid).set({
        displayName: displayName,
        email: email,
        clubId: codeData.clubId,
        clubName: codeData.clubName,
        role: 'treasurer',
        active: true,
        inviteCode: inviteCode,
        provider: 'email',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      // Step 4: Increment the invite code usage counter
      await db.collection('inviteCodes').doc(inviteCode).update({
        usedCount: firebase.firestore.FieldValue.increment(1),
      });

      // onAuthStateChanged will pick up the new user and load the club
    } catch (err) {
      Auth._setLoading(false);
      // If account was created but something else failed, clean up
      if (cred && cred.user) {
        try { await cred.user.delete(); } catch (_) {}
      }
      if (err.code) {
        Auth._showError(Auth._translateError(err.code));
      } else {
        console.error('Registration error:', err);
        Auth._showError('Erreur lors de l\'inscription: ' + err.message);
      }
    }
  },

  /* ---------- Logout ---------- */
  async logout() {
    Modal.confirm('Déconnexion', 'Voulez-vous vous déconnecter ?', 'Se déconnecter', async () => {
      DB.clearCache();
      await auth.signOut();
    });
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
