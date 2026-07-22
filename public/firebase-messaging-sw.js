importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const firebaseConfig = {
  projectId: "gen-lang-client-0901941127",
  appId: "1:394026033299:web:183bd13954e8947d52ad66",
  apiKey: "AIzaSyDjJl32agQ5krE3oFMEn3NJkVVqzYOBEKc",
  authDomain: "gen-lang-client-0901941127.firebaseapp.com",
  messagingSenderId: "394026033299"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);

  const notificationTitle = payload.notification?.title || 'New WebRTC Call';
  const notificationOptions = {
    body: payload.notification?.body || 'You have an incoming call or message.',
    icon: '/vite.svg',
    data: payload.data
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
