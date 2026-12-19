(function () {
    "use strict";

    var RESET_AFTER_RESTORE = "mdz_ios_reset_stick_after_restore";
    var POSITION_MIGRATED = "mdz_ios_stick_position_migrated";
    // SID and default from the pinned 2.3.9 game data.
    var STICK_POS_X_SID = "933127878521211";
    var DEFAULT_STICK_X = 160;
    var backup = window.MDZBackup;
    if (!backup) throw new Error("MDZBackup must load before the iOS app fixes");

    document.addEventListener("deviceready", function () {
        var files = window.cordova && window.cordova.file;
        if (files && files.documentsDirectory) files.dataDirectory = files.documentsDirectory;
        else window.console.error("Could not expose the iOS Documents folder for save exports");

        if (window.MDZNative && typeof window.MDZNative.configureAudio === "function") {
            window.MDZNative.configureAudio(function () {}, function (error) {
                window.console.error("Could not configure iOS game audio:", error);
            });
        } else {
            window.console.error("The iOS native audio plugin is unavailable");
        }
    }, false);

    function normalizeSave(record) {
        if (!record || typeof record.data !== "string") return false;
        var state = JSON.parse(record.data);
        var globals = state && state.events && state.events.vars;
        if (!globals || !Object.prototype.hasOwnProperty.call(globals, STICK_POS_X_SID)) return false;
        if (Number(globals[STICK_POS_X_SID]) === DEFAULT_STICK_X) return false;
        globals[STICK_POS_X_SID] = DEFAULT_STICK_X;
        record.data = JSON.stringify(state);
        return true;
    }

    var restoring = !!backup.restoring;
    Object.defineProperty(backup, "restoring", {
        configurable: true,
        enumerable: true,
        get: function () { return restoring; },
        set: function (value) {
            restoring = !!value;
            if (restoring) window.localStorage.setItem(RESET_AFTER_RESTORE, "1");
            else window.localStorage.removeItem(RESET_AFTER_RESTORE);
        }
    });

    var clearStorage = Storage.prototype.clear;
    Storage.prototype.clear = function () {
        clearStorage.call(this);
        if (this === window.localStorage && backup.restoring) this.setItem(RESET_AFTER_RESTORE, "1");
    };

    var put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
        var db = this.transaction && this.transaction.db;
        if (backup.restoring && db && db.name === "_C2SaveStates" && this.name === "saves") normalizeSave(value);
        return arguments.length > 1 ? put.call(this, value, key) : put.call(this, value);
    };

    function normalizeStoredSaves() {
        return new Promise(function (resolve, reject) {
            var request = window.indexedDB.open("_C2SaveStates");
            request.onerror = function () { reject(request.error || new Error("Could not open game saves")); };
            request.onsuccess = function () {
                var db = request.result;
                if (!db.objectStoreNames.contains("saves")) {
                    db.close();
                    resolve();
                    return;
                }

                var transaction;
                try {
                    transaction = db.transaction("saves", "readwrite");
                } catch (e) {
                    db.close();
                    reject(e);
                    return;
                }
                var cursor;
                try {
                    cursor = transaction.objectStore("saves").openCursor();
                } catch (e) {
                    db.close();
                    reject(e);
                    return;
                }
                var failure = null;
                cursor.onerror = function () { failure = cursor.error || new Error("Could not read game saves"); };
                cursor.onsuccess = function () {
                    var item = cursor.result;
                    if (!item) return;
                    try {
                        if (normalizeSave(item.value)) item.update(item.value);
                        item.continue();
                    } catch (e) {
                        failure = e;
                        transaction.abort();
                    }
                };
                transaction.oncomplete = function () { db.close(); resolve(); };
                transaction.onerror = transaction.onabort = function () {
                    db.close();
                    reject(failure || transaction.error || new Error("Could not update game saves"));
                };
            };
        });
    }

    if (window.localStorage.getItem(RESET_AFTER_RESTORE) !== "1" &&
        window.localStorage.getItem(POSITION_MIGRATED) === "1") return;

    var timer = window.setInterval(function () {
        var runtime = typeof window.cr_getC2Runtime === "function" ? window.cr_getC2Runtime() : null;
        if (!runtime || !runtime.wa || runtime.wa.name !== "Map" || !runtime.tD) return;

        var stickX = null;
        for (var i = 0; i < runtime.tD.length; i++) {
            if (runtime.tD[i] && runtime.tD[i].name === "stick_pos_X") {
                stickX = runtime.tD[i];
                break;
            }
        }
        if (!stickX) return;

        stickX.data = DEFAULT_STICK_X;
        normalizeStoredSaves().then(function () {
            window.localStorage.setItem(POSITION_MIGRATED, "1");
            window.localStorage.removeItem(RESET_AFTER_RESTORE);
            window.clearInterval(timer);
        }).catch(function (error) {
            window.console.error("Could not save the default movement stick position:", error);
            window.clearInterval(timer);
        });
    }, 500);
})();
