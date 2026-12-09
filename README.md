# SnapBiz — Next.js + Tailwind + Supabase

Front (pages) + back (server actions, Supabase) dans un seul projet. À lancer dans VS Code en 4 étapes.

## 1. Supabase (une seule fois)
1. Supabase > **SQL Editor** > New query.
2. Ouvre `supabase/00_TOUT_EN_UN.sql`, **copie tout**, colle, clique **Run**. Le fichier est **relançable** sans erreur (`relation "plans" already exists` n'apparaît plus) : tu peux le relancer autant de fois que tu veux, tes données sont conservées. (Un seul fichier : il remplace les anciens `schema/extra/update2/update3`, rangés dans `supabase/archive/`.)
3. Supabase > Authentication > Providers > Email : désactive **Confirm email** (pour tester vite) ET vérifie que **Allow new users to sign up** est activé (sinon : « Email signups are disabled »).

## 2. Variables d'environnement
Copie `.env.example` en **`.env.local`** (à la racine, à côté de `package.json`) et remplis :
- `NEXT_PUBLIC_SUPABASE_URL` : Settings > API > Project URL → `https://xxxx.supabase.co` (sans `/rest/v1/`, sans espace)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` : clé « anon » / « publishable »
- `SUPABASE_SERVICE_ROLE_KEY` : clé « service_role » (secrète)
- `NEXT_PUBLIC_SITE_URL` : `http://localhost:3000`
- Stripe : facultatif pour voir l'appli (laisse vide)

## 3. Vérifier que tout est branché
```
npm install
npm run verifier
```
Le script affiche ✅ / ❌ avec la correction à faire (clé fausse, SQL pas exécuté, etc.).

## 4. Lancer
```
npm run dev
```
Ouvre http://localhost:3000 → « Essayer gratuitement » → crée un compte → tu arrives sur le tableau de bord.
Après chaque modification de `.env.local` : Ctrl+C puis `npm run dev` à nouveau.

## Devenir admin SnapBiz
Après inscription, dans le SQL Editor :
`insert into platform_admins select id from auth.users where email='TON_EMAIL';`

## Problèmes fréquents
| Message | Cause | Solution |
|---|---|---|
| `Invalid API key` / `fetch failed` | `.env.local` faux ou serveur pas relancé | `npm run verifier`, corrige, relance `npm run dev` |
| `permission denied for table …` | SQL pas exécuté en entier | Relance `00_TOUT_EN_UN.sql` (la fin donne les droits) |
| `ensure_business: …` | SQL ancien | Relance `00_TOUT_EN_UN.sql` |
| `relation "plans" already exists` | Ancienne version du SQL, déjà exécutée une fois | Utilise la nouvelle version de `00_TOUT_EN_UN.sql` (relançable) |
| `Compte créé. Confirme ton email` | Confirmation email active | Désactive « Confirm email » (étape 1.3) |
| Page blanche / redirection vers /connexion | Pas connecté | Connecte-toi sur `/connexion` |

Mise en ligne : voir `DEPLOY.md`.
