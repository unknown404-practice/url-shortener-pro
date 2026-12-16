import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ClickChart({ data = [] }) {
  if (!data.length) {
    return (
      <div className="cyber-alert cyber-alert--info" role="status">
        <div className="cyber-alert__body">
          <span className="cyber-alert__title">No daily clicks yet</span>
          Share your short link to see daily click traffic plotted here.
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: 280 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 16, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="seClickGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#00f0ff" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#00f0ff" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0, 240, 255, 0.14)" />
          <XAxis dataKey="date" stroke="#8aa0b8" tick={{ fill: "#8aa0b8", fontSize: 12 }} />
          <YAxis allowDecimals={false} stroke="#8aa0b8" tick={{ fill: "#8aa0b8", fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0a0f18",
              border: "1px solid rgba(0, 240, 255, 0.45)",
              borderRadius: "6px",
              color: "#e6f1ff",
            }}
          />
          <Area
            type="monotone"
            dataKey="clicks"
            stroke="#00f0ff"
            strokeWidth={2}
            dot={{ r: 3, fill: "#00f0ff", strokeWidth: 0 }}
            activeDot={{ r: 5, fill: "#00f0ff", stroke: "#0a0f18", strokeWidth: 2 }}
            fillOpacity={1}
            fill="url(#seClickGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
