// Diagnostic : npm run verifier
// Vérifie .env.local puis teste la connexion à Supabase et la présence des tables.
try { process.loadEnvFile('.env.local'); } catch { console.log('❌ Fichier .env.local introuvable à la racine du projet.\n   → Copie .env.example en .env.local puis remplis-le.'); process.exit(1); }
const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
const svc = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
let bad = 0; const ko = (m) => { console.log('❌ ' + m); bad++; }; const ok = (m) => console.log('✅ ' + m);

if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) ko('NEXT_PUBLIC_SUPABASE_URL doit ressembler à https://xxxx.supabase.co (sans /rest/v1/, sans espace). Actuel : "' + url + '"'); else ok('URL Supabase : ' + url);
if (anon.length < 20 || anon.startsWith('eyJ...')) ko('NEXT_PUBLIC_SUPABASE_ANON_KEY manquante (Supabase > Settings > API > clé anon / publishable)'); else ok('Clé anon présente');
if (svc.length < 20) ko('SUPABASE_SERVICE_ROLE_KEY manquante (clé service_role) — nécessaire pour les paiements/commandes publiques'); else ok('Clé service_role présente');
if (!process.env.NEXT_PUBLIC_SITE_URL) ko('NEXT_PUBLIC_SITE_URL manquante (http://localhost:3000 en local)');
if (bad) { console.log('\nCorrige .env.local puis relance : npm run verifier'); process.exit(1); }

const h = (k) => ({ apikey: k, Authorization: 'Bearer ' + k });
try {
  const r = await fetch(url + '/rest/v1/plans?select=code', { headers: h(anon) });
  const t = await r.text();
  if (r.status === 200) ok('Tables trouvées (plans : ' + JSON.parse(t).map((p) => p.code).join(', ') + ')');
  else if (/Invalid API key|JWT/i.test(t) || r.status === 401) ko('Clé anon refusée par Supabase → recopie la bonne clé du bon projet.');
  else if (/42P01|does not exist|schema cache/i.test(t)) ko('Les tables n\'existent pas → exécute supabase/00_TOUT_EN_UN.sql dans Supabase > SQL Editor.');
  else if (/42501|permission denied/i.test(t)) ko('Droits manquants → relance supabase/00_TOUT_EN_UN.sql (la fin du fichier donne les droits).');
  else ko('Réponse inattendue ' + r.status + ' : ' + t.slice(0, 200));
  const r2 = await fetch(url + '/rest/v1/store_settings?select=business_id&limit=1', { headers: h(svc) });
  if (r2.status === 200) ok('Clé service_role valide'); else ko('Clé service_role refusée (' + r2.status + ')');
  const r3 = await fetch(url + '/rest/v1/rpc/ensure_business', { method: 'POST', headers: { ...h(anon), 'Content-Type': 'application/json' }, body: '{"p_name":"x","p_slug":"x"}' });
  const t3 = await r3.text();
  if (/PGRST202|Could not find the function/i.test(t3)) ko('Fonction ensure_business absente → réexécute supabase/00_TOUT_EN_UN.sql (version complète).'); else ok('Fonction ensure_business présente');
} catch (e) { ko('Impossible de joindre Supabase (' + e.message + '). Vérifie ta connexion et l\'URL.'); }
console.log(bad ? '\n⚠️  Des points restent à corriger (voir ❌).' : '\n🎉 Tout est bon : lance npm run dev puis ouvre http://localhost:3000');
process.exit(bad ? 1 : 0);
