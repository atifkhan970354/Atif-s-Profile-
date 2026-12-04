const {onCall, HttpsError} = require("firebase-functions/v2/https");
const {defineSecret} = require("firebase-functions/params");
const {initializeApp} = require("firebase-admin/app");
const {getAuth} = require("firebase-admin/auth");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");
initializeApp();
const BOOTSTRAP_CODE = defineSecret("BOOTSTRAP_CODE");

/*
 * Secure first-admin bootstrap:
 * - The secret is stored in Cloud Functions Secret Manager, never in browser code.
 * - Firestore transaction makes the one-time claim race-safe.
 * - The first admin account is created with an admin custom claim.
 * Set a long random secret before deploying this function.
 */
exports.bootstrapFirstAdmin = onCall({secrets:[BOOTSTRAP_CODE], enforceAppCheck:true}, async (request) => {
  const {email, password, bootstrapCode} = request.data || {};
  if (typeof email !== "string" || !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)) {
    throw new HttpsError("invalid-argument", "Enter a valid email address.");
  }
  if (typeof password !== "string" || password.length < 12) {
    throw new HttpsError("invalid-argument", "Use a password with at least 12 characters.");
  }
  if (typeof bootstrapCode !== "string" || bootstrapCode !== BOOTSTRAP_CODE.value()) {
    throw new HttpsError("permission-denied", "Invalid first-admin setup code.");
  }
  const db = getFirestore();
  const lockRef = db.doc("system/adminBootstrap");
  const userRecord = await getAuth().createUser({email, password, emailVerified:false});
  try {
    await db.runTransaction(async (tx) => {
      const lock = await tx.get(lockRef);
      if (lock.exists && lock.data().claimed === true) {
        throw new HttpsError("already-exists", "First administrator has already been created.");
      }
      tx.set(lockRef, {claimed:true, uid:userRecord.uid, claimedAt:FieldValue.serverTimestamp()});
    });
    await getAuth().setCustomUserClaims(userRecord.uid, {admin:true});
    return {message:"First admin created. Sign in with the email and password."};
  } catch (error) {
    await getAuth().deleteUser(userRecord.uid).catch(()=>{});
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("internal", "Could not complete first-admin setup.");
  }
});


// Counts one view per browser installation. App Check is required; the visitor
// identifier is hashed server-side and is never stored in clear text.
const crypto = require("crypto");
const {FieldValue: FV} = require("firebase-admin/firestore");
exports.recordProfileView = onCall({enforceAppCheck:true}, async (request) => {
  const visitorId = request.data && request.data.visitorId;
  if (typeof visitorId !== "string" || visitorId.length < 16 || visitorId.length > 128) {
    throw new HttpsError("invalid-argument", "Invalid visitor identifier.");
  }
  const key = crypto.createHash("sha256").update(visitorId).digest("hex");
  const db = getFirestore();
  const visitorRef = db.doc(`analytics/visitors/${key}`);
  const counterRef = db.doc("analytics/public");
  await db.runTransaction(async (tx) => {
    const seen = await tx.get(visitorRef);
    if (seen.exists) return;
    tx.create(visitorRef, {createdAt: FV.serverTimestamp()});
    tx.set(counterRef, {views: FV.increment(1)}, {merge:true});
  });
  const result = await counterRef.get();
  return {views: Number(result.data()?.views || 0)};
});
