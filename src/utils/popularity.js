const SUPABASE_URL = "https://zjwvqwjcmskbavphmvqh.supabase.co/rest/v1";
const SUPABASE_KEY = "sb_publishable_jJiN-s_KiE4k-AdHO03ZAw_smfxh7p1";

const LOCAL_POPULARITY_KEY = "lv_popularity_scores_v1";
const SESSION_CLICKS_KEY = "lv_tracked_clicks_v1";

const EVENT_WEIGHTS = {
  click: 1,
  cart_add: 4,
  purchase: 6
};

let rpcMissingInSupabase = false;

export function getLocalPopularityMap() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return {};
    const raw = localStorage.getItem(LOCAL_POPULARITY_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveLocalPopularityIncrement(productId, points) {
  try {
    if (typeof window === "undefined" || !window.localStorage || !productId || !points) return;
    const map = getLocalPopularityMap();
    map[productId] = (Number(map[productId]) || 0) + points;
    localStorage.setItem(LOCAL_POPULARITY_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent("lv-popularity-updated", { detail: { productId, points } }));
  } catch (e) { }
}

function hasTrackedClickInSession(productId) {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return false;
    const raw = sessionStorage.getItem(SESSION_CLICKS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) && arr.includes(productId);
  } catch (e) {
    return false;
  }
}

function markClickInSession(productId) {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return;
    const raw = sessionStorage.getItem(SESSION_CLICKS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return;
    if (!arr.includes(productId)) {
      arr.push(productId);
      sessionStorage.setItem(SESSION_CLICKS_KEY, JSON.stringify(arr.slice(-150)));
    }
  } catch (e) { }
}

export async function fetchTopPopularity(limit = 60) {
  const localMap = getLocalPopularityMap();
  if (rpcMissingInSupabase) return localMap;

  try {
    if (typeof window !== "undefined" && localStorage.getItem("luna_viva_supabase_blocked_v2") === "true") {
      return localMap;
    }

    const res = await fetch(
      `${SUPABASE_URL}/product_popularity?select=product_id,score&order=score.desc&limit=${limit}`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      }
    );

    if (res.status === 404 || res.status === 400) {
      rpcMissingInSupabase = true;
      return localMap;
    }

    if (!res.ok) return localMap;

    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return localMap;

    const merged = { ...localMap };
    rows.forEach(row => {
      if (row && row.product_id) {
        const remoteScore = Number(row.score) || 0;
        merged[row.product_id] = Math.max(remoteScore, Number(merged[row.product_id]) || 0);
      }
    });
    return merged;
  } catch (e) {
    return localMap;
  }
}

export function trackProductEvent(productId, eventType = "click") {
  if (!productId || !EVENT_WEIGHTS[eventType]) return;

  if (eventType === "click") {
    if (hasTrackedClickInSession(productId)) return;
    markClickInSession(productId);
  }

  const points = EVENT_WEIGHTS[eventType];
  saveLocalPopularityIncrement(productId, points);

  if (rpcMissingInSupabase) return;
  try {
    if (typeof window !== "undefined" && localStorage.getItem("luna_viva_supabase_blocked_v2") === "true") {
      return;
    }
    fetch(`${SUPABASE_URL}/rpc/track_product_event`, {
      method: "POST",
      keepalive: true,
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        p_product_id: String(productId),
        p_event_type: eventType
      })
    }).then(res => {
      if (res.status === 404) {
        rpcMissingInSupabase = true;
      }
    }).catch(() => { });
  } catch (e) { }
}
