# WAVE - Secure Communication Platform

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![WebRTC](https://img.shields.io/badge/WebRTC-33691E?style=for-the-badge&logo=webrtc&logoColor=white)

## Overview

WAVE is a modern, secure communication platform built with React and TypeScript. It provides end-to-end encrypted messaging, voice/video calling, contact management, and group chat capabilities powered by Firebase.

## Features

- **Secure Messaging**: End-to-end encrypted chat with message history
- **Voice & Video Calls**: Real-time communication using WebRTC
- **Contact Management**: Search and manage your contacts with invite system
- **Group Chats**: Create and manage group conversations
- **User Profiles**: Customizable profiles with QR code sharing
- **Privacy Settings**: Fine-grained privacy controls
- **Multi-language Support**: i18n support for multiple languages
- **Real-time Updates**: Instant message delivery and notifications
- **Dark/Light Theme**: Configurable UI themes

## Tech Stack

- **Frontend**: React 18+ with TypeScript
- **Build Tool**: Vite
- **Backend**: Firebase (Firestore, Authentication, Storage)
- **Real-time Communication**: WebRTC
- **Encryption**: Client-side crypto implementation
- **Styling**: CSS with theme support
- **State Management**: Zustand (authStore, themeStore)

## Project Structure

```
src/
├── components/          # React components
│   ├── auth/           # Authentication components
│   ├── chat/           # Chat and messaging components
│   ├── contacts/       # Contact management
│   ├── profile/        # User profile components
│   └── settings/       # Settings and preferences
├── pages/              # Page components
│   ├── ChatRoom.tsx    # Main chat interface
│   ├── Dashboard.tsx   # Dashboard page
│   ├── ProfileSetup.tsx
│   ├── SplashLogin.tsx
│   └── VerifyEmail.tsx
├── hooks/              # Custom React hooks
├── lib/                # Utility libraries
├── store/              # State management
├── utils/              # Helper functions
└── server/             # Backend routes
    └── routes/         # API routes
```

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Firebase project (configuration in `firebase.json`)

### Installation

1. Clone the repository:
```bash
git clone http://gitlab.nqtuan0192.me/ulyssesllc/wave.git
cd wave
```

2. Install dependencies:
```bash
npm install
```

3. Configure Firebase:
   - Update `firebase-applet-config.json` with your Firebase credentials
   - Ensure `firebase.json` is properly configured

4. Run the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:5173` (or the port specified by Vite)

### Build for Production

```bash
npm run build
```

### Deploy

Firebase deployment is configured in `firebase.json`. Deploy using Firebase CLI:

```bash
firebase deploy
```

## Security Features

- **End-to-End Encryption**: Messages are encrypted before transmission
- **Firestore Security Rules**: Enforced access control via `firestore.rules`
- **Storage Security**: Protected file uploads via `storage.rules`
- **Group Security**: Role-based access control for group chats

## Contributing

We welcome contributions! Please follow these steps:

1. Create a feature branch: `git checkout -b feature/YourFeature`
2. Commit your changes: `git commit -m 'Add YourFeature'`
3. Push to the branch: `git push origin feature/YourFeature`
4. Open a merge request

## Support

For issues, questions, or suggestions, please create an issue in the GitLab repository.

## License

This project is licensed under the Creative Commons Attribution-ShareAlike 2.0 Generic license.
See [LICENSE](LICENSE) for the license notice and legal-code link.

## Project Status

WAVE is actively in development. We're continuously adding features and improvements.

