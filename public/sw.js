// Service worker do Atenddo: mostra os avisos do painel mesmo com a aba
// fechada e, ao tocar, abre a conversa certa.

self.addEventListener("push", (evento) => {
  let d = {};
  try {
    d = evento.data ? evento.data.json() : {};
  } catch {}
  evento.waitUntil(
    self.registration.showNotification(d.titulo || "Atenddo", {
      body: d.corpo || "",
      tag: d.etiqueta,
      renotify: Boolean(d.etiqueta),
      icon: "/icones/192.png",
      data: { url: d.url || "/painel" },
    }),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const url = new URL(evento.notification.data?.url || "/painel", self.location.origin);
  if (url.origin !== self.location.origin) return; // só abre páginas do próprio site
  evento.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if (new URL(j.url).origin === url.origin && "focus" in j) {
          j.navigate(url.href);
          return j.focus();
        }
      }
      return self.clients.openWindow(url.href);
    }),
  );
});
