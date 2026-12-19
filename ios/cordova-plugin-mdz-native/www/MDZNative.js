var exec = require("cordova/exec");

exports.configureAudio = function (success, error) {
    exec(success, error, "MDZNative", "configureAudio", []);
};
