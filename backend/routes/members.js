const express = require("express");
const router = express.Router();
const { getDb } = require("../config/firebase");
const { v4: uuidv4 } = require("uuid");
const QRCode = require("qrcode");

// GET all members (with optional search)
router.get("/", async (req, res) => {
  try {
    const db = getDb();
    const { search } = req.query;
    let snap = await db.collection("members").orderBy("createdAt", "desc").get();
    let members = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    if (search) {
      const q = search.toLowerCase();
      members = members.filter(
        (m) =>
          m.firstName?.toLowerCase().includes(q) ||
          m.surname?.toLowerCase().includes(q) ||
          m.glimId?.toLowerCase().includes(q)
      );
    }

    res.json(members);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single member
router.get("/:id", async (req, res) => {
  try {
    const db = getDb();
    const doc = await db.collection("members").doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: "Not found" });
    res.json({ id: doc.id, ...doc.data() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create member
router.post("/", async (req, res) => {
  try {
    const db = getDb();
    const { firstName, surname, assembly, contact, gender, dob, isFirstTimeVisitor } = req.body;

    if (!firstName || !surname) {
      return res.status(400).json({ error: "firstName and surname are required" });
    }

    const glimId = "GLIM-" + uuidv4().slice(0, 8).toUpperCase();

    // Generate QR code as data URL
    const qrDataUrl = await QRCode.toDataURL(glimId, {
      width: 300,
      margin: 2,
      color: { dark: "#4B0082", light: "#FFFFFF" },
    });

    const member = {
      firstName,
      surname,
      assembly: assembly || "",
      contact: contact || "",
      gender: gender || "",
      dob: dob || "",
      isFirstTimeVisitor: !!isFirstTimeVisitor,
      glimId,
      qrDataUrl,
      createdAt: new Date().toISOString(),
    };

    const ref = await db.collection("members").add(member);
    res.status(201).json({ id: ref.id, ...member });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE member
router.delete("/:id", async (req, res) => {
  try {
    const db = getDb();
    await db.collection("members").doc(req.params.id).delete();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
