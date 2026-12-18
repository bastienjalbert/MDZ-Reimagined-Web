(function () {
    "use strict";

    var RESET_AFTER_RESTORE = "mdz_ios_reset_stick_after_restore";
    var backup = window.MDZBackup;
    if (!backup) throw new Error("MDZBackup must load before the iOS app fixes");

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

    if (window.localStorage.getItem(RESET_AFTER_RESTORE) !== "1") return;

    var timer = window.setInterval(function () {
        var runtime = typeof window.cr_getC2Runtime === "function" ? window.cr_getC2Runtime() : null;
        if (!runtime || !runtime.wa || runtime.wa.name !== "Map" || !runtime.tD) return;

        var stickX = null, stickY = null, deviceYMid = null, deviceY = null;
        for (var i = 0; i < runtime.tD.length; i++) {
            var global = runtime.tD[i];
            if (!global) continue;
            if (global.name === "stick_pos_X") stickX = global;
            else if (global.name === "stick_pos_Y") stickY = global;
            else if (global.name === "user_device_Y_mid") deviceYMid = global;
            else if (global.name === "user_device_Y") deviceY = global;
        }
        if (!stickX || !stickY || !deviceYMid || !deviceY) return;

        var defaultY = Number(deviceYMid.data) + Number(deviceY.data) + 4;
        if (!isFinite(defaultY) || defaultY <= 0) return;

        // Match the game's built-in stick anchor for this screen size.
        stickX.data = 160;
        stickY.data = defaultY;
        window.localStorage.removeItem(RESET_AFTER_RESTORE);
        window.clearInterval(timer);
    }, 500);
})();
