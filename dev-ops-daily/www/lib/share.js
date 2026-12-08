// Hand text to the user: the Android share sheet in the app, the clipboard in a browser.
// No imports: Capacitor injects window.Capacitor and exposes installed plugins as Capacitor.Plugins.*,
// which keeps this a plain ES module with no bundler.
export async function shareText(fileName, text, env = globalThis) {
  const cap = env.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const { Filesystem, Share } = cap.Plugins ?? {};
    if (!Filesystem || !Share) throw new Error("The share sheet plugin is not available in this build.");
    const { uri } = await Filesystem.writeFile({ path: fileName, data: text, directory: "CACHE", encoding: "utf8" });
    await Share.share({ title: fileName, url: uri, dialogTitle: "Save or send" });
    return "shared";
  }
  if (!env.navigator?.clipboard?.writeText) throw new Error("This browser cannot copy to the clipboard.");
  await env.navigator.clipboard.writeText(text);
  return "copied";
}
