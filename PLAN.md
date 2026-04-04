# PLAN : Membres + Jointure Transactions

## Ce qui existe deja et qu'on garde tel quel
- Le member picker avec recherche dans le formulaire Transaction (OK)
- L'ajout rapide d'un membre depuis la page Transaction (OK)
- Si la personne n'est PAS membre : on remplit juste le libelle et les autres champs (OK)
- Les categories de recettes configurables dans Parametres (le tresorier ajoute ses activites) (OK)
- Les statistiques en haut de la page Membres (OK, a adapter)

---

## MODIFICATIONS A FAIRE

### 1. Formulaire d'inscription d'un nouveau membre (members.js)

Champs actuels qu'on garde :
- Nom*, Prenom*, Email, Telephone, Adresse, Date de naissance, Note

Champs a AJOUTER :
- **Pays de residence** (input texte, apres Adresse)
- **Frais d'adhesion** (montant, pre-rempli depuis les parametres, OBLIGATOIRE pour un nouveau membre)
- **Adhesion payee** (case a cocher : oui/non - obligatoire = oui avant adhesion)

Champs a RETIRER du formulaire :
- "Montant cotisation" (la cotisation est globale dans les parametres, pas par membre)
- "Statut cotisation" (sera calcule automatiquement via les transactions)
- "Date de paiement" (deduit des transactions)

**Contrainte unicite :** Verifier que Nom + Prenom n'existe pas deja (ignorer la casse). Si doublon -> erreur.

**Logique adhesion :** Quand on inscrit un nouveau membre, les frais d'adhesion sont obligatoires et le tresorier indique s'ils ont ete payes ou non.

---

### 2. Tableau des membres (members.js)

Colonnes du nouveau tableau :
| Nom Prenom | Email | Telephone | Pays | Adhesion | Total paye | Reste a payer | Statut | Actions |

- **Pays** : champ `country` du membre
- **Adhesion** : badge vert "Payee" ou rouge "Non payee"
- **Total paye** : somme de toutes les transactions (income) liees a ce membre pour l'annee en cours
- **Reste a payer** : cotisation annuelle (parametres) - total paye. Rouge si > 0, vert si = 0
- **Statut** : calcule automatiquement :
  - "Payee" : total paye >= cotisation annuelle
  - "En attente" : on est entre janvier et mars et pas encore paye
  - "En retard" : on est apres mars et pas encore totalement paye

---

### 3. Jointure Transactions -> Membres

Creer une fonction qui pour chaque membre :
- Cherche toutes les transactions de l'annee avec son `memberId`
- Filtre uniquement les `type: 'income'` (cotisation annuelle, adhesion, cotisation activite, etc.)
- Fait la somme des montants
- Cette somme sert a calculer le "Total paye" et le "Reste a payer"

Ainsi quand le tresorier enregistre une transaction (cotisation annuelle, frais d'adhesion, cotisation activite) en selectionnant un membre, ca se reflete automatiquement dans la page Membres.

---

### 4. Adapter les stats en haut de la page Membres

Les 4 cartes de stats existantes, adaptees :
- **Total membres** : nombre total (inchange)
- **Cotisations payees** : nombre de membres ayant paye >= cotisation annuelle (via transactions)
- **En attente / retard** : nombre de membres pas a jour (via calcul auto)
- **Cotisations percues** : somme reelle des transactions income liees aux membres

---

### 5. Ajout rapide depuis page Transaction

Quand le tresorier ajoute un membre rapidement depuis le formulaire transaction :
- Ajouter les champs `country: ''` et `adhesionFee: 0`, `adhesionPaid: false`
- Verifier l'unicite Nom+Prenom avant d'ajouter

---

### 6. Parametres du club (settings.js)

Ajouter un champ :
- **Frais d'adhesion par defaut** (`defaultAdhesionFee`) a cote de "Cotisation annuelle"
- Ce montant sera pre-rempli dans le formulaire d'ajout de membre

---

### 7. Export CSV membres

Ajouter dans l'export : Pays, Adhesion payee, Total paye, Reste a payer

---

## FICHIERS CONCERNES

| Fichier | Quoi |
|---------|------|
| `js/members.js` | Formulaire, tableau, stats, jointure, unicite, export |
| `js/transactions.js` | Quick-add : nouveaux champs + unicite |
| `js/settings.js` | Champ "Frais d'adhesion par defaut" |
| `css/style.css` | Ajustements mineurs colonnes |
| `index.html` | Bump cache ?v=5 |
| `js/data.js` | Aucun changement (les champs sont libres) |
