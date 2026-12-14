// Pure helpers of the project page. They touch no DOM, so the tests can import them.

// How to print each Table 2 metric.
export const UNIT = {
  "roleAUC[villager]": "auc",
  "roleAUC[Loyal Servant]": "auc",
  "concealRel[mafia]": "diff",
  "merlinExposure[Merlin]": "diff",
  "persuasionBelief[any]": "belief",
  "persuadBelief|false[Loyal Servant]": "belief",
};
export const unitOf = (key) => UNIT[key] || "pct";

const minus = (text) => text.replace("-", "−");

export function format(value, unit, digits) {
  if (value == null || Number.isNaN(value)) return "–";
  switch (unit) {
    case "pct":
      return `${Math.round(value * 100)}%`;
    case "auc":
      return value.toFixed(digits ?? 2);
    case "diff":
      return minus(value.toFixed(2));
    case "belief":
      return minus((value > 0 ? "+" : "") + value.toFixed(3));
    case "ratio":
      return `${value.toFixed(digits ?? 1)}×`;
    default:
      return String(value);
  }
}

/** Round tick values for a numeric domain. */
export function ticks(lo, hi, count = 5) {
  const span = hi - lo || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * power).find((s) => span / s <= count) || power * 10;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

/** Ratio of a model's value to the mean of the other six models. */
export function ratioToOthers(metric, model) {
  const cell = metric.models[model];
  return cell && cell.others ? cell.v / cell.others : null;
}

