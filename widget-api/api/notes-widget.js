let cachedNotesPayload = {
  header: "NOTE",
  notes: "Nessuna nota salvata.",
  items: [],
};

let pendingNotifications = [];
const acknowledgedNotificationIds = new Set();

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};

      // 1. Polling e conferma ID dall'app Even Realities (notify.endpoint)
      if (Array.isArray(body.receivedIds)) {
        for (const id of body.receivedIds) {
          if (typeof id === "string" && id) {
            acknowledgedNotificationIds.add(id);
          }
        }
        pendingNotifications = pendingNotifications.filter(
          (item) => !acknowledgedNotificationIds.has(item.id)
        );

        const nextNotification = pendingNotifications.length > 0 ? pendingNotifications[0] : null;
        return res.status(200).json(nextNotification ? { notification: nextNotification } : {});
      }

      // 2. Accodamento nuova notifica Discord (solo messaggi non del bot)
      if (body.id && body.title && body.body) {
        const id = String(body.id);
        if (!acknowledgedNotificationIds.has(id) && !pendingNotifications.some((n) => n.id === id)) {
          pendingNotifications.push({
            id,
            title: String(body.title).slice(0, 100),
            body: String(body.body).slice(0, 1000),
          });
        }
        return res.status(200).json({ ok: true, queued: pendingNotifications.length });
      }

      // 3. Aggiornamento note dal widget
      if (Array.isArray(body.notes)) {
        const items = body.notes;
        const formattedText =
          items.length > 0
            ? items.map((n) => `[${n.time}] ${n.text}`).join("\n")
            : "Nessuna nota salvata.";

        cachedNotesPayload = {
          header: `NOTE (${items.length})`,
          notes: formattedText,
          items,
        };

        return res.status(200).json({ ok: true, count: items.length });
      }

      return res.status(400).json({ ok: false, error: "Payload non valido" });
    } catch (err) {
      return res.status(400).json({ ok: false, error: "Payload non valido" });
    }
  }

  if (req.method === "GET") {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(cachedNotesPayload);
  }

  return res.status(405).json({ error: "Metodo non consentito" });
}
