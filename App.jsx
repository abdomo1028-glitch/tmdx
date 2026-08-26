import { useState, useRef, useEffect } from "react";
import { Paperclip, ArrowRight, AlertTriangle, Stethoscope, FileText, Plus } from "lucide-react";

const STATUS_WIDTH = {
  "Strongly supported": "90%",
  Supported: "65%",
  Possible: "40%",
  "Currently unlikely": "18%",
  "Insufficient evidence": "8%",
};
const STATUS_COLOR = {
  "Strongly supported": "#1D7A8C",
  Supported: "#4C9DAB",
  Possible: "#9DB4BC",
  "Currently unlikely": "#C9CFD3",
  "Insufficient evidence": "#E2E6EB",
};

function ActionBadge({ type }) {
  const map = {
    ask: ["Question", "#6B7785"],
    examine: ["Examine", "#1D7A8C"],
    measure: ["Measure", "#1D7A8C"],
    upload: ["Imaging", "#8A6D3B"],
    analysis: ["Assessment", "#0F1B2D"],
    other: [null, null],
  };
  const [label, color] = map[type] || [null, null];
  if (!label) return null;
  return (
    <span
      className="inline-block text-[10px] tracking-[0.14em] uppercase font-mono mb-1.5 px-2 py-0.5 rounded-full border"
      style={{ color, borderColor: color + "55", background: color + "0F" }}
    >
      {label}
    </span>
  );
}

function ReasoningPanel({ panel, redFlag }) {
  if (!panel) {
    return (
      <div className="text-sm text-[#8A94A0] font-serif italic leading-relaxed">
        The case picture will build here as the conversation unfolds.
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {redFlag && (
        <div className="flex gap-2 items-start rounded-lg border border-[#C1443C]/30 bg-[#C1443C]/[0.06] px-3 py-2.5">
          <AlertTriangle size={15} className="text-[#C1443C] mt-0.5 shrink-0" />
          <p className="text-[12.5px] leading-snug text-[#8A3730]">
            Potential red flag identified — consider urgent evaluation or referral.
          </p>
        </div>
      )}

      {panel.case_summary?.length > 0 && (
        <div>
          <h3 className="text-[10px] tracking-[0.14em] uppercase font-mono text-[#8A94A0] mb-2">
            Case picture
          </h3>
          <ul className="space-y-1">
            {panel.case_summary.map((s, i) => (
              <li key={i} className="text-[13px] text-[#1C2A3A] leading-snug">
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {panel.differentials?.length > 0 && (
        <div>
          <h3 className="text-[10px] tracking-[0.14em] uppercase font-mono text-[#8A94A0] mb-3">
            Current possibilities
          </h3>
          <div className="space-y-3">
            {panel.differentials.map((d, i) => (
              <div key={i}>
                <div className="flex justify-between items-baseline mb-1">
                  <span className="text-[13px] text-[#1C2A3A]">{d.name}</span>
                  <span className="text-[10.5px] font-mono text-[#8A94A0]">{d.status}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EDF0F3] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: STATUS_WIDTH[d.status] || "8%",
                      background: STATUS_COLOR[d.status] || "#E2E6EB",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {panel.missing_info?.length > 0 && (
        <div>
          <h3 className="text-[10px] tracking-[0.14em] uppercase font-mono text-[#8A94A0] mb-2">
            Still needed
          </h3>
          <ul className="space-y-1">
            {panel.missing_info.map((s, i) => (
              <li key={i} className="text-[13px] text-[#5B6672] leading-snug flex gap-1.5">
                <span className="text-[#C7CDD3]">·</span>
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[10.5px] text-[#B0B7BF] font-mono leading-relaxed pt-2 border-t border-[#EDF0F3]">
        AI confidence bands are non-numeric and not clinically validated estimates.
      </p>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState("home");
  const [homeInput, setHomeInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [panel, setPanel] = useState(null);
  const [redFlag, setRedFlag] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function callTMDX(history) {
    setLoading(true);
    setError(null);
    try {
      const apiMessages = history.map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Request failed (${res.status})`);
      }
      const parsed = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: parsed.reply || "…",
          action_type: parsed.action_type,
          why: parsed.why,
        },
      ]);
      if (parsed.reasoning_panel) setPanel(parsed.reasoning_panel);
      if (parsed.red_flag) setRedFlag(true);
    } catch (e) {
      setError(e.message || "Something went wrong reaching TMDX.");
    } finally {
      setLoading(false);
    }
  }

  function startCase() {
    const text = homeInput.trim();
    if (!text) return;
    setScreen("chat");
    const first = [{ role: "user", content: text }];
    setMessages(first);
    callTMDX(first);
  }

  function sendMessage() {
    const text = chatInput.trim();
    if (!text || loading) return;
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setChatInput("");
    callTMDX(next);
  }

  if (screen === "home") {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#F5F7FA] px-6">
        <div className="w-full max-w-[560px] flex flex-col items-center text-center">
          <div className="flex items-center gap-2 mb-8">
            <Stethoscope size={16} className="text-[#1D7A8C]" />
            <span className="text-[10px] tracking-[0.22em] uppercase font-mono text-[#6B7785]">
              Clinical decision support
            </span>
          </div>
          <h1
            className="text-[44px] leading-none text-[#0F1B2D] mb-3"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            TMDX AI
          </h1>
          <p className="text-[15px] text-[#5B6672] mb-10">
            AI-guided clinical reasoning for temporomandibular disorders.
          </p>

          <div className="w-full rounded-2xl border border-[#E2E6EB] bg-white shadow-[0_1px_2px_rgba(15,27,45,0.04)] p-4 text-left">
            <textarea
              value={homeInput}
              onChange={(e) => setHomeInput(e.target.value)}
              placeholder="Tell me about your patient… e.g. “27-year-old female with right-sided jaw pain for three months, worse on chewing, with clicking.”"
              rows={4}
              className="w-full resize-none text-[14px] text-[#1C2A3A] placeholder:text-[#A6ADB5] outline-none leading-relaxed bg-transparent"
            />
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#EDF0F3]">
              <button
                type="button"
                className="flex items-center gap-1.5 text-[12.5px] text-[#6B7785] hover:text-[#1D7A8C] transition-colors"
                title="Imaging analysis isn't wired up in this build yet"
              >
                <Paperclip size={13} />
                Add X-ray / MRI / CBCT
              </button>
              <button
                onClick={startCase}
                disabled={!homeInput.trim()}
                className="flex items-center gap-1.5 text-[13px] font-medium text-white bg-[#0F1B2D] disabled:bg-[#C7CDD3] rounded-full px-4 py-2 transition-colors"
              >
                Start clinical assessment
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#A6ADB5] mt-6 max-w-[440px] leading-relaxed">
            Not a validated diagnostic device. Clinical decision-support only — a qualified
            clinician remains responsible for the diagnosis. Concept &amp; project lead: Abdulrahman
            Meawad.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F5F7FA] flex">
      <div className="w-[180px] shrink-0 border-r border-[#E2E6EB] bg-white/60 px-4 py-5 hidden sm:flex flex-col">
        <div className="text-[17px] text-[#0F1B2D] mb-6" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>
          TMDX AI
        </div>
        <button
          onClick={() => {
            setScreen("home");
            setHomeInput("");
            setMessages([]);
            setPanel(null);
            setRedFlag(false);
            setError(null);
          }}
          className="flex items-center gap-1.5 text-[12.5px] text-[#1D7A8C] mb-6"
        >
          <Plus size={13} /> New case
        </button>
        <div className="text-[10px] tracking-[0.14em] uppercase font-mono text-[#B0B7BF] mb-2">
          This case
        </div>
        <div className="text-[12.5px] text-[#5B6672] flex items-center gap-1.5">
          <FileText size={12} /> Active conversation
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 sm:px-10 py-6 space-y-5">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className="max-w-[520px]">
                {m.role === "assistant" && <ActionBadge type={m.action_type} />}
                <div
                  className={
                    m.role === "user"
                      ? "rounded-2xl rounded-br-sm bg-[#0F1B2D] text-white px-4 py-2.5 text-[13.5px] leading-relaxed"
                      : "rounded-2xl rounded-bl-sm bg-white border border-[#E2E6EB] text-[#1C2A3A] px-4 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-wrap"
                  }
                >
                  {m.content}
                </div>
                {m.why && <p className="text-[11.5px] text-[#8A94A0] mt-1.5 pl-1 italic">Why: {m.why}</p>}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-sm bg-white border border-[#E2E6EB] px-4 py-2.5">
                <div className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="w-1.5 h-1.5 rounded-full bg-[#C7CDD3] animate-bounce"
                      style={{ animationDelay: `${i * 0.12}s` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          {error && (
            <div className="text-[12.5px] text-[#C1443C] bg-[#C1443C]/[0.06] border border-[#C1443C]/25 rounded-lg px-3 py-2">
              {error}
            </div>
          )}
        </div>

        <div className="border-t border-[#E2E6EB] bg-white px-5 sm:px-10 py-4">
          <div className="flex items-center gap-2 rounded-full border border-[#E2E6EB] px-4 py-2">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              placeholder="Reply to TMDX…"
              className="flex-1 text-[13.5px] outline-none placeholder:text-[#A6ADB5] bg-transparent"
            />
            <button title="Imaging analysis isn't wired up in this build yet" className="text-[#8A94A0] hover:text-[#1D7A8C]">
              <Paperclip size={14} />
            </button>
            <button onClick={sendMessage} disabled={loading || !chatInput.trim()} className="text-[#0F1B2D] disabled:text-[#C7CDD3]">
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="w-[300px] shrink-0 border-l border-[#E2E6EB] bg-white px-5 py-6 hidden lg:block overflow-y-auto">
        <h2 className="text-[10px] tracking-[0.14em] uppercase font-mono text-[#B0B7BF] mb-4">
          Clinical reasoning
        </h2>
        <ReasoningPanel panel={panel} redFlag={redFlag} />
      </div>
    </div>
  );
}
