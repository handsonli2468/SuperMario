import FirebaseConfigEnv from "./FirebaseConfig.env";

export interface FirebaseWebConfig {
    apiKey: string;
    authDomain: string;
    databaseURL: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
}

var FirebaseConfig: FirebaseWebConfig = FirebaseConfigEnv;

export default FirebaseConfig;
