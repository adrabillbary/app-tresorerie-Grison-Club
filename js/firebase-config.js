/* ============================================================
   FIREBASE CONFIGURATION & INITIALIZATION
   ============================================================ */
const firebaseConfig = {
  apiKey: "AIzaSyAw5wImgrB1pRMuFRCBUHyrX5T68KAP0eM",
  authDomain: "grison-club.firebaseapp.com",
  projectId: "grison-club",
  storageBucket: "grison-club.firebasestorage.app",
  messagingSenderId: "764795726623",
  appId: "1:764795726623:web:ee9aa7a50f2d633e9a9e2a",
  measurementId: "G-BNGM1839BN"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db   = firebase.firestore();

// Offline persistence
db.enablePersistence({ synchronizeTabs: true }).catch(err => {
  if (err.code === 'failed-precondition') {
    console.warn('Firestore persistence: multiple tabs open');
  } else if (err.code === 'unimplemented') {
    console.warn('Firestore persistence: browser not supported');
  }
});
