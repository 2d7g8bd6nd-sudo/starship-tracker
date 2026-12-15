// STARSHIP TRACKER · lógica de la versión inicial.
// Los datos operativos se publicarán solo después de verificarlos en fuentes oficiales.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}