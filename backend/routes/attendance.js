const express = require("express");
const router = express.Router();
const { getDb } = require("../config/firebase");

// GET attendance for an event
router.get("/", async (req, res) => {
  try {
    const db = getDb();
    const { eventId, startDate, endDate } = req.query;

    let query = db.collection("attendance");
    if (eventId) query = query.where("eventId", "==", eventId);
    if (startDate) query = query.where("timestamp", ">=", startDate);
    if (endDate) query = query.where("timestamp", "<=", endDate + "T23:59:59Z");

    const snap = await query.orderBy("timestamp", "desc").get();
    const records = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST mark attendance (manual or QR scan)
router.post("/", async (req, res) => {
  try {
    const db = getDb();
    const { memberId, eventId, method } = req.body; // method: 'manual' | 'qr'

    if (!memberId || !eventId) {
      return res.status(400).json({ error: "memberId and eventId are required" });
    }

    // Prevent duplicate attendance for same member+event
    const existing = await db
      .collection("attendance")
      .where("memberId", "==", memberId)
      .where("eventId", "==", eventId)
      .limit(1)
      .get();

    if (!existing.empty) {
      return res.status(409).json({ error: "Already marked present", alreadyMarked: true });
    }

    // Fetch member details to store snapshot
    const memberDoc = await db.collection("members").doc(memberId).get();
    if (!memberDoc.exists) return res.status(404).json({ error: "Member not found" });
    const member = memberDoc.data();

    // Fetch event details
    const eventDoc = await db.collection("events").doc(eventId).get();
    if (!eventDoc.exists) return res.status(404).json({ error: "Event not found" });
    const event = eventDoc.data();

    const record = {
      memberId,
      eventId,
      memberName: `${member.firstName} ${member.surname}`,
      memberAssembly: member.assembly || "",
      glimId: member.glimId,
      isFirstTimeVisitor: member.isFirstTimeVisitor || false,
      eventName: event.name,
      method: method || "manual",
      timestamp: new Date().toISOString(),
    };

    const ref = await db.collection("attendance").add(record);
    res.status(201).json({ id: ref.id, ...record });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE attendance record
router.delete("/:id", async (req, res) => {
  try {
    const db = getDb();
    await db.collection("attendance").doc(req.params.id).delete();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
