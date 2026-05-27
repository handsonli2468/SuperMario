import FirebaseConfig, { FirebaseWebConfig } from "./FirebaseConfig";

declare const firebase: any;

interface FirebaseMarioPlugin {
    loadFirebaseSdk(): Promise<any>;
    getFirebase(): any;
}

declare global {
    interface Window {
        FirebaseMarioPlugin?: FirebaseMarioPlugin;
    }
}

export interface FirebaseUserProfile {
    uid: string;
    email: string;
    displayName: string;
}

export default class FirebaseService {
    private static initialized: boolean = false;
    private static initializing: Promise<void> = null;
    private static currentUser: FirebaseUserProfile = null;
    private static authStateCallbacks: Array<(user: FirebaseUserProfile) => void> = [];

    public static initialize(): Promise<void> {
        if (FirebaseService.initialized) {
            return Promise.resolve();
        }

        if (FirebaseService.initializing) {
            return FirebaseService.initializing;
        }

        FirebaseService.initializing = FirebaseService.loadSdk()
            .then(() => {
                if (FirebaseService.isPlaceholderConfig(FirebaseConfig)) {
                    throw new Error("Firebase config is not filled. Update assets/scripts/firebase/FirebaseConfig.ts.");
                }

                if (!firebase.apps || firebase.apps.length === 0) {
                    firebase.initializeApp(FirebaseConfig);
                }

                firebase.auth().onAuthStateChanged((user) => {
                    FirebaseService.currentUser = FirebaseService.toUserProfile(user);
                    FirebaseService.emitAuthStateChanged();
                });

                FirebaseService.initialized = true;
            });

        return FirebaseService.initializing;
    }

    public static onAuthStateChanged(callback: (user: FirebaseUserProfile) => void): void {
        if (FirebaseService.authStateCallbacks.indexOf(callback) === -1) {
            FirebaseService.authStateCallbacks.push(callback);
        }

        callback(FirebaseService.currentUser);
    }

    public static offAuthStateChanged(callback: (user: FirebaseUserProfile) => void): void {
        var index = FirebaseService.authStateCallbacks.indexOf(callback);
        if (index !== -1) {
            FirebaseService.authStateCallbacks.splice(index, 1);
        }
    }

    public static getCurrentUser(): FirebaseUserProfile {
        return FirebaseService.currentUser;
    }

    public static signUp(email: string, password: string, displayName: string): Promise<FirebaseUserProfile> {
        return FirebaseService.initialize()
            .then(() => firebase.auth().createUserWithEmailAndPassword(email, password))
            .then((credential) => {
                var user = credential.user;
                if (!user) {
                    throw new Error("Firebase signup succeeded but user is missing.");
                }

                var cleanName = FirebaseService.cleanDisplayName(displayName, email);
                return user.updateProfile({ displayName: cleanName })
                    .then(() => FirebaseService.saveBasicUserProfile(user.uid, email, cleanName)
                        .catch((error) => {
                            cc.warn("[FirebaseService] User profile was not saved.", error);
                        }))
                    .then(() => {
                        FirebaseService.currentUser = FirebaseService.toUserProfile(user);
                        FirebaseService.emitAuthStateChanged();
                        return FirebaseService.currentUser;
                    });
            });
    }

    public static login(email: string, password: string): Promise<FirebaseUserProfile> {
        return FirebaseService.initialize()
            .then(() => firebase.auth().signInWithEmailAndPassword(email, password))
            .then((credential) => {
                FirebaseService.currentUser = FirebaseService.toUserProfile(credential.user);
                FirebaseService.emitAuthStateChanged();
                return FirebaseService.currentUser;
            });
    }

    public static logout(): Promise<void> {
        return FirebaseService.initialize()
            .then(() => firebase.auth().signOut())
            .then(() => {
                FirebaseService.currentUser = null;
                FirebaseService.emitAuthStateChanged();
            });
    }

    private static loadSdk(): Promise<any> {
        if (typeof window !== "undefined" && window.FirebaseMarioPlugin) {
            return window.FirebaseMarioPlugin.loadFirebaseSdk();
        }

        if (typeof firebase !== "undefined") {
            return Promise.resolve(firebase);
        }

        return Promise.reject(new Error("Firebase plugin is missing. Check assets/firebase.js is imported as plugin."));
    }

    private static saveBasicUserProfile(uid: string, email: string, displayName: string): Promise<void> {
        return firebase.database().ref("users/" + uid + "/profile").update({
            uid: uid,
            email: email,
            displayName: displayName,
            updatedAt: firebase.database.ServerValue.TIMESTAMP,
        });
    }

    private static cleanDisplayName(displayName: string, email: string): string {
        var fallback = email ? email.split("@")[0] : "Player";
        var cleanName = (displayName || fallback || "Player").trim();
        return cleanName.length > 16 ? cleanName.substr(0, 16) : cleanName;
    }

    private static toUserProfile(user: any): FirebaseUserProfile {
        if (!user) {
            return null;
        }

        return {
            uid: user.uid,
            email: user.email || "",
            displayName: user.displayName || FirebaseService.cleanDisplayName("", user.email || ""),
        };
    }

    private static emitAuthStateChanged(): void {
        for (var i = 0; i < FirebaseService.authStateCallbacks.length; i++) {
            FirebaseService.authStateCallbacks[i](FirebaseService.currentUser);
        }
    }

    private static isPlaceholderConfig(config: FirebaseWebConfig): boolean {
        return !config
            || !config.apiKey
            || config.apiKey.indexOf("PASTE_") !== -1
            || !config.projectId
            || config.projectId.indexOf("PASTE_") !== -1;
    }
}
