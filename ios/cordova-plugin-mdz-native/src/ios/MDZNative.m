#import <AVFoundation/AVFoundation.h>
#import <Cordova/CDV.h>

@interface MDZNative : CDVPlugin
@end

@implementation MDZNative

- (void)configureAudio:(CDVInvokedUrlCommand *)command
{
    NSError *error = nil;
    AVAudioSession *session = [AVAudioSession sharedInstance];
    BOOL configured = [session setCategory:AVAudioSessionCategoryPlayback
                                      mode:AVAudioSessionModeDefault
                                   options:0
                                     error:&error];
    if (configured) {
        configured = [session setActive:YES error:&error];
    }

    CDVPluginResult *result;
    if (configured) {
        result = [CDVPluginResult resultWithStatus:CDVCommandStatus_OK];
    } else {
        result = [CDVPluginResult resultWithStatus:CDVCommandStatus_ERROR
                                   messageAsString:error.localizedDescription ?: @"Could not activate audio"];
    }
    [self.commandDelegate sendPluginResult:result callbackId:command.callbackId];
}

@end
