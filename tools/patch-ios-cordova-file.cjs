const fs = require("node:fs");
const path = require("node:path");

const pluginDir = process.argv[2];
if (!pluginDir) throw new Error("Pass the unpacked cordova-plugin-file directory");

const pkg = JSON.parse(fs.readFileSync(path.join(pluginDir, "package.json"), "utf8"));
if (pkg.name !== "cordova-plugin-file" || pkg.version !== "8.1.3") {
    throw new Error(`Expected cordova-plugin-file@8.1.3, got ${pkg.name}@${pkg.version}`);
}

function replaceOnce(file, before, after) {
    const fullPath = path.join(pluginDir, file);
    const content = fs.readFileSync(fullPath, "utf8");
    if (content.split(before).length !== 2) {
        throw new Error(`Could not uniquely patch ${file}`);
    }
    fs.writeFileSync(fullPath, content.replace(before, after));
}

replaceOnce(
    "plugin.xml",
    '        <header-file src="src/ios/CDVAssetLibraryFilesystem.h" />\n        <source-file src="src/ios/CDVAssetLibraryFilesystem.m" />\n',
    ""
);
replaceOnce("plugin.xml", '        <framework src="AssetsLibrary.framework" />\n', "");
replaceOnce("src/ios/CDVFile.m", '#import "CDVAssetLibraryFilesystem.h"\n', "");
replaceOnce(
    "src/ios/CDVFile.m",
    '    } else if ([[uri scheme] isEqualToString:kCDVAssetsLibraryScheme]) {\n        return @"assets-library";\n    }\n',
    "    }\n"
);
replaceOnce(
    "src/ios/CDVFile.m",
    '    } else if ([[uri scheme] isEqualToString:kCDVAssetsLibraryScheme]) {\n        return [[uri absoluteString] substringFromIndex:[kCDVAssetsLibraryScheme length]+2];\n    }\n',
    "    }\n"
);
replaceOnce(
    "src/ios/CDVFile.m",
    '    [self registerFilesystem:[[CDVAssetLibraryFilesystem alloc] initWithName:@"assets-library"]];\n',
    ""
);
