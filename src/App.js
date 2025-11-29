import React, { useState, useEffect } from "react";
import { evaluate } from "mathjs";
import Display from "./components/Display";
import Keypad from "./components/Keypad";
import "./App.css";

function normalizeExpression(inputStr) {
  return inputStr
    .replace(/÷/g, "/")
    .replace(/×/g, "*")
    .replace(/π/g, "pi")
    .replace(/e/g, "e")
    .replace(/xʸ/g, "^")
    .replace(/√/g, "sqrt")
    .replace(/log/g, "log10");
}

//append missing closing parenthesis to balance expression
function balanceParens(exp) {
  const openParens = (exp.match(/\(/g) || []).length;
  const closeParens = (exp.match(/\)/g) || []).length;
  if (openParens > closeParens) {
    return exp + ")".repeat(openParens - closeParens);
  }
  return exp;
}

function App() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // fetch history on mount (best-effort; ignore errors)
    (async () => {
      try {
        const res = await fetch("/api/history");
        if (!res.ok) return;
        const data = await res.json();
        setHistory(data);
      } catch (e) {
        // backend may not be present
        console.error("History Error - Could not fetch history", e);
      }
    })();
  }, []);

  // talk to backend, fallback to local eval on failure
  async function evaluateAndSave(rawInput) {
    setLoading(true);

    //produce expression string compatible with mathjs/backend
    let exp = normalizeExpression(rawInput);
    exp = balanceParens(exp);

    try {
      const resp = await fetch("/api/calc", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expr: exp }),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Calculation Error");

      // Backend returned authoritative result and id
      setOutput(String(data.result));
      // Update history (prepend)
      if (data) {
        setHistory((prev) => [
          {
            id: data.id ?? Date.now(),
            expression: rawInput,
            result: data.result,
            created_at: data.created_at,
          },
          ...prev,
        ]);
      }
    } catch (err) {
      // fallback to local evaluation (mathjs) if backend is not available or fails
      try {
        const localRes = evaluate(exp);
        setOutput(String(localRes));
      } catch (localErr) {
        setOutput("Error");
      } finally {
        setLoading(false);
      }
    }
  }

  const handleButtonClick = (btn) => {
    if (output === "Error") setOutput("");
    switch (btn) {
      case "C":
        setInput("");
        setOutput("");
        break;
      case "⌫":
        setInput(input.slice(0, -1));
        break;
      case "=":
        if (!input || input.trim() === "") return;
        evaluateAndSave(input);
        break;
      case "π":
        setInput(input + "π");
        break;
      case "e":
        setInput(input + "e");
        break;
      case "(":
        setInput(input + "(");
        break;
      case ")":
        setInput(input + ")");
        break;
      case "+":
        setInput(input + "+");
        break;
      case "-":
        setInput(input + "-");
        break;
      case "÷":
        setInput(input + "÷");
        break;
      case "×":
        setInput(input + "×");
        break;
      case "xʸ":
        setInput(input + "^"); // caret for exponent in mathjs
        break;
      case "√":
        setInput(input + "√("); // add opening paren immediately
        break;
      case "sin":
      case "cos":
      case "tan":
      case "log":
        setInput(input + btn + "(");
        break;
      default:
        setInput(input + btn);
    }
  };

  return (
    <div className="calc-container">
      <h2 className="calc-title">Scientific Calculator</h2>
      <Display input={input} output={output} />
      <Keypad onButtonClick={handleButtonClick} />

      <div style={{ marginTop: 20 }}>
        <button
          onClick={() => {
            // clear history in UI only not deleting from DB
            setHistory([]);
          }}
          style={{ marginBottom: 8 }}
        >
          Clear History (UI)
        </button>
        {loading && <div> Calculating...</div>}
        <div style={{ marginTop: 8 }}>
          <h3>Recent Calculations</h3>
          {history.length === 0 ? (
            <div>No History yet</div>
          ) : (
            <ul>
              {history.map((h) => (
                <li key={h.id ?? `${h.expression}-${h.created_at}`}>
                  <strong>{h.expression}</strong> = {String(h.result)}{" "}
                  <small style={{ color: "#666" }}>
                    {h.created_at
                      ? `(${h.created_at.slice?.(0, 19) ?? ""})`
                      : ""}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
