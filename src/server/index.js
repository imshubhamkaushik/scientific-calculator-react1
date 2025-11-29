const express = require("express");
const bodyParser = require("body-parser");
const helmet = require("helmet");
const cors = require("cors");
const db = require("./db");

const app = express();
app.use(helmet());
app.use(cors()); // tighten in prod to specific origin
app.use(bodyParser.json());

const PORT = process.env.PORT || 3001;

// API: evaluate expression (simple and careful)
function safeEval(expr) {
  // Very basic safe evaluator: disallow letters, only numbers and operators + - * / ^ ( ) . spaces
  if (!/^[0-9+\-*/().\s^]*$/.test(expr))
    throw new Error("Invalid characters in expression");
  // replace '^' with '**'
  const jsExpr = expr.replace(/\^/g, "**");
  // eslint-disable-next-line no-eval
  return eval(jsExpr);
}

app.post("/api/calc", async (req, res) => {
  try {
    const { expr } = req.body;
    if (!expr) return res.status(400).json({ error: "expr required" });

    // Local eval check (catch parse errors early)
    let result;
    try {
      result = safeEval(String(expr));
    } catch (evalErr) {
      console.error("EVAL ERROR:", evalErr && (evalErr.stack || evalErr));
      return res
        .status(400)
        .json({
          error: "evaluation error",
          detail: String(evalErr.message || evalErr),
        });
    }

    // Attempt DB insert and return result
    try {
      const q =
        "INSERT INTO calculations(expression, result) VALUES($1, $2) RETURNING id, created_at";
      const r = await db.query(q, [expr, String(result)]);
      console.log("DB INSERT OK id=", r.rows[0].id);
      return res.json({
        id: r.rows[0].id,
        result,
        created_at: r.rows[0].created_at,
      });
    } catch (dbErr) {
      console.error("DB ERROR:", dbErr && (dbErr.stack || dbErr));
      return res
        .status(500)
        .json({ error: "db error", detail: String(dbErr.message || dbErr) });
    }
  } catch (err) {
    console.error("UNEXPECTED ERROR:", err && (err.stack || err));
    return res
      .status(500)
      .json({ error: "unexpected", detail: String(err.message || err) });
  }
});

// API: get history

app.get("/api/history", async (req, res) => {
  try {
    const q =
      "SELECT id, expression, result, created_at FROM calculations ORDER BY created_at DESC LIMIT 50";
    const r = await db.query(q);
    return res.json(r.rows);
  } catch (err) {
    console.error("history error", err);
    return res.status(500).json({ error: "db error" });
  }
});

app.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});
