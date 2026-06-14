const express = require("express");
const router = express.Router();
const { getDb } = require("../config/firebase");

// GET analytics: attendance per event (for chart)
router.get("/analytics", async (req, res) => {
  try {
    const db = getDb();
    const eventsSnap = await db.collection("events").orderBy("date", "asc").get();
    const events = eventsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const results = await Promise.all(
      events.map(async (event) => {
        const attSnap = await db
          .collection("attendance")
          .where("eventId", "==", event.id)
          .get();
        const total = attSnap.size;
        const firstTime = attSnap.docs.filter((d) => d.data().isFirstTimeVisitor).length;
        return { eventName: event.name, date: event.date, total, firstTime };
      })
    );

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET report data for an event (used by frontend to generate PDF/Excel)
router.get("/event/:eventId", async (req, res) => {
  try {
    const db = getDb();
    const { eventId } = req.params;

    const eventDoc = await db.collection("events").doc(eventId).get();
    if (!eventDoc.exists) return res.status(404).json({ error: "Event not found" });
    const event = { id: eventDoc.id, ...eventDoc.data() };

    const attSnap = await db
      .collection("attendance")
      .where("eventId", "==", eventId)
      .orderBy("timestamp", "asc")
      .get();

    const attendees = attSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const firstTimeVisitors = attendees.filter((a) => a.isFirstTimeVisitor);

    res.json({
      event,
      totalAttendance: attendees.length,
      firstTimeVisitors: firstTimeVisitors.length,
      attendees,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
