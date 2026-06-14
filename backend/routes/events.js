const express = require("express");
const router = express.Router();
const { getDb } = require("../config/firebase");
const QRCode = require("qrcode");

// GET all events
router.get("/", async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection("events").orderBy("createdAt", "desc").get();
    const events = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    res.json(events);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET active event
router.get("/active", async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection("events").where("isActive", "==", true).limit(1).get();
    if (snap.empty) return res.json(null);
    const doc = snap.docs[0];
    res.json({ id: doc.id, ...doc.data() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create event
router.post("/", async (req, res) => {
  try {
    const db = getDb();
    const { name, date, description } = req.body;

    if (!name) return res.status(400).json({ error: "name is required" });

    const eventId = db.collection("events").doc().id;

    // QR code encodes the event ID for self check-in
    const qrDataUrl = await QRCode.toDataURL(`EVENT:${eventId}`, {
      width: 300,
      margin: 2,
      color: { dark: "#4B0082", light: "#FFFFFF" },
    });

    const event = {
      name,
      date: date || new Date().toISOString().split("T")[0],
      description: description || "",
      isActive: false,
      qrDataUrl,
      createdAt: new Date().toISOString(),
    };

    await db.collection("events").doc(eventId).set(event);
    res.status(201).json({ id: eventId, ...event });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH set active event
router.patch("/:id/activate", async (req, res) => {
  try {
    const db = getDb();
    const batch = db.batch();

    // Deactivate all events
    const allSnap = await db.collection("events").where("isActive", "==", true).get();
    allSnap.docs.forEach((d) => batch.update(d.ref, { isActive: false }));

    // Activate target
    const targetRef = db.collection("events").doc(req.params.id);
    batch.update(targetRef, { isActive: true });

    await batch.commit();
    const updated = await targetRef.get();
    res.json({ id: updated.id, ...updated.data() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE event
router.delete("/:id", async (req, res) => {
  try {
    const db = getDb();
    await db.collection("events").doc(req.params.id).delete();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
