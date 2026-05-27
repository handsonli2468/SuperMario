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

export interface FirebaseGameProgress {
    unlockedLevels: { [levelId: string]: boolean };
    completedLevels: { [levelId: string]: boolean };
    bestScores: { [levelId: string]: number };
}

export interface FirebaseLeaderboardEntry {
    uid: string;
    displayName: string;
    levelId: string;
    score: number;
    updatedAt?: number;
}

export default class FirebaseService {
    private static initialized: boolean = false;
    private static initializing: Promise<void> = null;
    private static currentUser: FirebaseUserProfile = null;
    private static authStateCallbacks: Array<(user: FirebaseUserProfile) => void> = [];
    private static readonly LOCAL_PROGRESS_KEY: string = "mario.firebase.progress";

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

    public static getGameProgress(): Promise<FirebaseGameProgress> {
        return FirebaseService.initialize()
            .then(() => {
                var user = FirebaseService.getActiveUserProfile();
                if (!user) {
                    return FirebaseService.getLocalProgress();
                }

                return firebase.database().ref("users/" + user.uid + "/progress").once("value")
                    .then((snapshot) => FirebaseService.normalizeProgress(snapshot.val()));
            })
            .catch((error) => {
                cc.warn("[FirebaseService] Failed to load progress. Using local progress.", error);
                return FirebaseService.getLocalProgress();
            });
    }

    public static markLevelCompleted(levelId: string, unlockedLevelId: string, score: number): Promise<FirebaseGameProgress> {
        return FirebaseService.getGameProgress()
            .then((progress) => {
                progress.completedLevels[levelId] = true;
                progress.unlockedLevels[levelId] = true;

                if (unlockedLevelId) {
                    progress.unlockedLevels[unlockedLevelId] = true;
                }

                var oldBest = progress.bestScores[levelId] || 0;
                progress.bestScores[levelId] = Math.max(oldBest, score || 0);
                FirebaseService.saveLocalProgress(progress);

                var user = FirebaseService.getActiveUserProfile();
                if (!user) {
                    return progress;
                }

                return firebase.database().ref("users/" + user.uid + "/progress").update({
                    unlockedLevels: progress.unlockedLevels,
                    completedLevels: progress.completedLevels,
                    bestScores: progress.bestScores,
                    updatedAt: firebase.database.ServerValue.TIMESTAMP,
                }).then(() => progress);
            });
    }

    public static submitLeaderboardScore(levelId: string, score: number): Promise<void> {
        return FirebaseService.initialize()
            .then(() => {
                var user = FirebaseService.getActiveUserProfile();
                if (!user || score <= 0) {
                    return;
                }

                var entryRef = firebase.database().ref("leaderboards/" + levelId + "/" + user.uid);
                return entryRef.once("value")
                    .then((snapshot) => {
                        var existing = snapshot.val();
                        if (existing && existing.score >= score) {
                            return;
                        }

                        return entryRef.set({
                            uid: user.uid,
                            displayName: user.displayName,
                            levelId: levelId,
                            score: score,
                            updatedAt: firebase.database.ServerValue.TIMESTAMP,
                        });
                    });
            })
            .catch((error) => {
                cc.warn("[FirebaseService] Failed to submit leaderboard score.", error);
            });
    }

    public static getLeaderboard(levelId: string, limit: number = 10): Promise<FirebaseLeaderboardEntry[]> {
        return FirebaseService.initialize()
            .then(() => firebase.database().ref("leaderboards/" + levelId).orderByChild("score").limitToLast(limit).once("value"))
            .then((snapshot) => {
                var entries: FirebaseLeaderboardEntry[] = [];
                snapshot.forEach((child) => {
                    var value = child.val();
                    if (value) {
                        entries.push({
                            uid: value.uid || child.key,
                            displayName: value.displayName || "Player",
                            levelId: value.levelId || levelId,
                            score: value.score || 0,
                            updatedAt: value.updatedAt || 0,
                        });
                    }
                    return false;
                });

                entries.sort((a, b) => b.score - a.score);
                return entries;
            })
            .catch((error) => {
                cc.warn("[FirebaseService] Failed to load leaderboard.", error);
                return [];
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

    private static getActiveUserProfile(): FirebaseUserProfile {
        if (FirebaseService.currentUser) {
            return FirebaseService.currentUser;
        }

        if (typeof firebase === "undefined" || !firebase.auth) {
            return null;
        }

        FirebaseService.currentUser = FirebaseService.toUserProfile(firebase.auth().currentUser);
        return FirebaseService.currentUser;
    }

    private static saveBasicUserProfile(uid: string, email: string, displayName: string): Promise<void> {
        return firebase.database().ref("users/" + uid + "/profile").update({
            uid: uid,
            email: email,
            displayName: displayName,
            updatedAt: firebase.database.ServerValue.TIMESTAMP,
        });
    }

    private static normalizeProgress(raw: any): FirebaseGameProgress {
        var progress: FirebaseGameProgress = {
            unlockedLevels: {},
            completedLevels: {},
            bestScores: {},
        };

        if (raw) {
            progress.unlockedLevels = raw.unlockedLevels || {};
            progress.completedLevels = raw.completedLevels || {};
            progress.bestScores = raw.bestScores || {};
        }

        progress.unlockedLevels["world_1_1"] = true;
        return progress;
    }

    private static getLocalProgress(): FirebaseGameProgress {
        if (typeof localStorage === "undefined") {
            return FirebaseService.normalizeProgress(null);
        }

        try {
            return FirebaseService.normalizeProgress(JSON.parse(localStorage.getItem(FirebaseService.LOCAL_PROGRESS_KEY) || "null"));
        } catch (error) {
            return FirebaseService.normalizeProgress(null);
        }
    }

    private static saveLocalProgress(progress: FirebaseGameProgress): void {
        if (typeof localStorage === "undefined") {
            return;
        }

        localStorage.setItem(FirebaseService.LOCAL_PROGRESS_KEY, JSON.stringify(progress));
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
