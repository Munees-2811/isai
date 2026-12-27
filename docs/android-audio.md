# ISAI Android background audio

## Status

The app is configured for background media playback, but physical-device behavior has not been verified in this workspace. Do not treat the feature as device-tested until the checklist below passes on a physical Android phone.

## Audio architecture

- `PlayerProvider` owns one Expo Audio `AudioPlaylist` for the app lifetime. Screen navigation does not create another playback instance.
- The audio session uses `doNotMix` and `shouldPlayInBackground`.
- The active playlist publishes current track metadata and enables Android media-session Play/Pause, Next, Previous, and seek actions. The same playlist drives the in-app queue.
- The MiniPlayer stays above the tab bar and displays artwork, title, artist, current progress, and buffering state.
- Android audio focus and output routing are delegated to Expo Audio and Android Media3. Standard wired/Bluetooth media buttons are supported when the device sends media-session commands. Expo Audio documents that playback stops when a wired or Bluetooth output is disconnected; ISAI does not claim automatic resume after the device is reconnected.

## Android configuration

`app.json` enables `expo-audio` background playback. Its config plugin adds the Android foreground-service and media-playback permissions, the media playback service, and audio settings permission. Microphone and background recording permissions are disabled because ISAI only plays audio.

The config plugin changes the native manifest. Expo Go can load the Expo Audio JavaScript API, but it does not apply ISAI's config-plugin manifest. Use a development build to verify the foreground media service, notification controls, and lock-screen behavior:

```sh
npx eas-cli@latest build --profile development --platform android
```

Install that build on the physical device. Keep the development server on the same network, then launch the app from the installed development build.

## Physical-device verification checklist

1. Start an authorized stream and confirm the system media notification appears with the correct artwork and metadata.
2. Minimize ISAI, open another app, and lock the screen. Confirm audio keeps playing.
3. Use notification and lock-screen Play/Pause, Next, and Previous. Confirm the in-app player and queue follow the same track.
4. Test standard headset and Bluetooth media buttons where available.
5. Interrupt playback with another app, a phone call, and a temporary network loss. Confirm audio focus behavior, buffering/error UI, and recovery after focus or network returns.
6. Navigate among tabs and the full player. Confirm playback and the MiniPlayer progress remain in sync.
7. Disconnect and reconnect a Bluetooth output. Expo Audio stops playback on output disconnection; confirm ISAI remains paused and can be resumed by the user.

Record device model, Android version, build profile, and results before marking Android background playback verified. This workspace currently has no Android SDK `adb` or attached physical device, so that verification remains outstanding.
