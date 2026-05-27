(function () {
    "use strict";

    var APP_URL = "https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js";
    var AUTH_URL = "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth-compat.js";
    var DATABASE_URL = "https://www.gstatic.com/firebasejs/10.12.5/firebase-database-compat.js";
    var sdkLoadPromise = null;

    function loadScript(url) {
        return new Promise(function (resolve, reject) {
            var existing = document.querySelector("script[src='" + url + "']");
            if (existing) {
                existing.addEventListener("load", function () {
                    resolve();
                });
                existing.addEventListener("error", function () {
                    reject(new Error("Failed to load " + url));
                });

                if (existing.getAttribute("data-loaded") === "true") {
                    resolve();
                }
                return;
            }

            var script = document.createElement("script");
            script.src = url;
            script.async = true;
            script.onload = function () {
                script.setAttribute("data-loaded", "true");
                resolve();
            };
            script.onerror = function () {
                reject(new Error("Failed to load " + url));
            };
            document.head.appendChild(script);
        });
    }

    function loadFirebaseSdk() {
        if (typeof window === "undefined" || typeof document === "undefined") {
            return Promise.reject(new Error("Firebase Web SDK requires a browser runtime."));
        }

        if (window.firebase && window.firebase.auth && window.firebase.database) {
            return Promise.resolve(window.firebase);
        }

        if (!sdkLoadPromise) {
            sdkLoadPromise = loadScript(APP_URL)
                .then(function () {
                    return loadScript(AUTH_URL);
                })
                .then(function () {
                    return loadScript(DATABASE_URL);
                })
                .then(function () {
                    if (!window.firebase) {
                        throw new Error("Firebase SDK loaded but window.firebase is missing.");
                    }

                    return window.firebase;
                });
        }

        return sdkLoadPromise;
    }

    window.FirebaseMarioPlugin = {
        loadFirebaseSdk: loadFirebaseSdk,
        getFirebase: function () {
            return window.firebase || null;
        }
    };
})();
