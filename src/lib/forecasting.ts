export interface ForecastInput {
  targetUnitSales: number;
  propertyChecksPerSale: number;
  leadsPerPropertyCheck: number;
  conversionRate: number;
  cpcAssumption: number;
}

export interface ForecastOutput {
  requiredLeads: number;
  requiredPropertyChecks: number;
  requiredTraffic: number;
  estimatedAdSpend: number;
}

export function calculateForecast(input: ForecastInput): ForecastOutput {
  const requiredPropertyChecks =
    input.targetUnitSales * input.propertyChecksPerSale;
  const requiredLeads =
    requiredPropertyChecks * input.leadsPerPropertyCheck;
  const requiredTraffic =
    input.conversionRate > 0 ? requiredLeads / (input.conversionRate / 100) : 0;
  const estimatedAdSpend = requiredTraffic * input.cpcAssumption;

  return {
    requiredLeads: Math.ceil(requiredLeads),
    requiredPropertyChecks: Math.ceil(requiredPropertyChecks),
    requiredTraffic: Math.ceil(requiredTraffic),
    estimatedAdSpend: Math.round(estimatedAdSpend * 100) / 100,
  };
}

export interface ActualVsTarget {
  metric: string;
  target: number;
  actual: number;
  percentage: number;
  status: "on_track" | "behind" | "ahead";
}

export function compareActualVsTarget(
  target: number,
  actual: number,
  metric: string
): ActualVsTarget {
  const percentage = target > 0 ? (actual / target) * 100 : 0;
  let status: "on_track" | "behind" | "ahead" = "on_track";
  if (percentage < 80) status = "behind";
  if (percentage > 110) status = "ahead";
  return { metric, target, actual, percentage, status };
}
