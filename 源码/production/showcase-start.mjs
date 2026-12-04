// Called by the standalone full-station preview in its own browser context.
export function startShowcase(modules,media,levels,voiceText,voiceDurations){
  const host=modules.platform.webHost(document.querySelector('canvas'),media);
  const previewHost=modules['station-showcase'].stationShowcaseHost(host);
  modules.game.createGame(previewHost,levels,voiceText,voiceDurations);
}
