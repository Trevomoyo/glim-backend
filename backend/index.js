const express = require("express");
const cors = require("cors");

const membersRouter = require("./routes/members");
const eventsRouter = require("./routes/events");
const attendanceRouter = require("./routes/attendance");
const reportsRouter = require("./routes/reports");

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/members", membersRouter);
app.use("/api/events", eventsRouter);
app.use("/api/attendance", attendanceRouter);
app.use("/api/reports", reportsRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`GLIM backend running on port ${PORT}`));
