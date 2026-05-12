const BRIGHT_DATA_ENDPOINT = "https://api.brightdata.com/request";

export function getBrightDataConfig() {
  return {
    apiKey: process.env.BRIGHT_DATA_API_KEY || "",
    webUnlockerZone: process.env.BRIGHT_DATA_WEB_UNLOCKER_ZONE || "",
    serpZone: process.env.BRIGHT_DATA_SERP_ZONE || "",
    country: process.env.BRIGHT_DATA_COUNTRY || "us",
    mode: process.env.BRIGHT_DATA_MODE || "fallback"
  };
}

export function getBrightDataStatus() {
  const config = getBrightDataConfig();
  return {
    configured: Boolean(config.apiKey && (config.webUnlockerZone || config.serpZone)),
    webUnlockerConfigured: Boolean(config.apiKey && config.webUnlockerZone),
    serpConfigured: Boolean(config.apiKey && config.serpZone),
    mode: config.mode,
    country: config.country,
    endpoint: BRIGHT_DATA_ENDPOINT
  };
}

export async function fetchWithWebUnlocker(targetUrl, options = {}) {
  const config = getBrightDataConfig();
  if (!config.apiKey || !config.webUnlockerZone) {
    throw new Error("Bright Data Web Unlocker is not configured.");
  }

  const payload = {
    zone: config.webUnlockerZone,
    url: targetUrl,
    format: "raw",
    method: options.method || "GET",
    country: options.country || config.country
  };
  if (options.dataFormat) payload.data_format = options.dataFormat;

  const response = await fetch(BRIGHT_DATA_ENDPOINT, {
    method: "POST",
    headers: {
      "authorization": `Bearer ${config.apiKey}`,
      "content-type": "application/json",
      "accept": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Bright Data Web Unlocker HTTP ${response.status}: ${text.slice(0, 240)}`);
  }

  return {
    ok: true,
    status: response.status,
    body: text,
    url: targetUrl,
    viaBrightData: true
  };
}

export async function searchWithSerp(query, options = {}) {
  const config = getBrightDataConfig();
  if (!config.apiKey || !config.serpZone) {
    throw new Error("Bright Data SERP API is not configured.");
  }

  const searchUrl = new URL("https://www.google.com/search");
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("hl", options.language || "en");
  searchUrl.searchParams.set("gl", options.country || config.country);

  const response = await fetch(BRIGHT_DATA_ENDPOINT, {
    method: "POST",
    headers: {
      "authorization": `Bearer ${config.apiKey}`,
      "content-type": "application/json",
      "accept": "application/json"
    },
    body: JSON.stringify({
      zone: config.serpZone,
      url: searchUrl.toString(),
      format: "raw",
      method: "GET",
      country: options.country || config.country,
      data_format: "parsed_light"
    })
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Bright Data SERP HTTP ${response.status}: ${text.slice(0, 240)}`);
  }

  return JSON.parse(text);
}
