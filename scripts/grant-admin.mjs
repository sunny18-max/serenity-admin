// Gives the people in ADMIN_EMAILS the admin=true claim that firestore.rules checks.
// Run once per admin (they must sign out and in again afterwards):
//   FIREBASE_PROJECT_ID=... FIREBASE_CLIENT_EMAIL=... FIREBASE_PRIVATE_KEY="..." ADMIN_EMAILS=a@x.com,b@x.com node scripts/grant-admin.mjs
// The service-account values are the same ones the Serenity backend uses. Nothing is stored in the repository.
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, ADMIN_EMAILS } = process.env;
if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY || !ADMIN_EMAILS) {
  console.error("Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY and ADMIN_EMAILS.");
  process.exit(1);
}
initializeApp({ credential: cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") }) });

for (const email of ADMIN_EMAILS.split(",").map((e) => e.trim()).filter(Boolean)) {
  try {
    const user = await getAuth().getUserByEmail(email);
    await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true });
    console.log(`admin granted: ${email}`);
  } catch (err) {
    console.error(`could not grant ${email}: ${err.message}`);
  }
}
