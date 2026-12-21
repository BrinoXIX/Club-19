self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("CLUB 19 · Task reminder", {
      body: "You have unfinished tasks due today or earlier. Tap to review them.",
      tag: "club-tasks",
      renotify: true,
      icon: "/club-192.png",
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow("/?view=tasks"));
});
